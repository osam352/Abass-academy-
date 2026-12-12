-- Adaptive quiz attempts: persist the exact approved questions selected for each attempt.
-- Apply through Supabase migrations after review; this file is not executed automatically.

alter table public.quizzes
  add column if not exists questions_per_attempt integer not null default 10;

alter table public.quizzes
  drop constraint if exists quizzes_questions_per_attempt_positive;
alter table public.quizzes
  add constraint quizzes_questions_per_attempt_positive
  check (questions_per_attempt > 0 and questions_per_attempt <= 100);

create table if not exists public.quiz_attempt_questions (
  attempt_id uuid not null references public.quiz_attempts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  position integer not null check (position > 0),
  primary key (attempt_id, question_id),
  unique (attempt_id, position)
);

alter table public.quiz_attempt_questions enable row level security;

-- Students read only the questions belonging to their own attempts (RLS applies).
grant select on table public.quiz_attempt_questions to authenticated;

drop policy if exists attempt_questions_select on public.quiz_attempt_questions;
create policy attempt_questions_select on public.quiz_attempt_questions
for select to authenticated
using (
  exists (
    select 1 from public.quiz_attempts a
    where a.id = quiz_attempt_questions.attempt_id
      and (
        a.user_id = (select auth.uid())
        or exists (
          select 1 from public.quizzes q
          where q.id = a.quiz_id and private.can_manage_course(q.course_id)
        )
      )
  )
);

create index if not exists quiz_attempt_questions_question_idx
  on public.quiz_attempt_questions(question_id);

-- Preserve the full question set for all attempts created before this migration.
insert into public.quiz_attempt_questions (attempt_id, question_id, position)
select a.id, qu.id, row_number() over (partition by a.id order by qu.position, qu.id)::integer
from public.quiz_attempts a
join public.questions qu on qu.quiz_id = a.quiz_id
on conflict (attempt_id, question_id) do nothing;

create or replace function public.start_quiz_attempt(qid uuid)
returns uuid
language plpgsql
security definer
set search_path to 'pg_catalog', 'private', 'public', 'auth'
as $function$
declare
  q public.quizzes;
  n integer;
  a uuid;
begin
  if auth.uid() is null then raise exception 'يجب تسجيل الدخول'; end if;

  select * into q
  from public.quizzes
  where id = qid and status = 'published';

  if not found or not private.can_access_course(q.course_id) then
    raise exception 'الاختبار غير متاح';
  end if;

  select id into a
  from public.quiz_attempts
  where quiz_id = qid and user_id = auth.uid() and status = 'in_progress'
    and (
      q.time_limit_minutes is null
      or started_at + make_interval(mins => q.time_limit_minutes) + interval '2 minutes' > now()
    )
  order by started_at desc
  limit 1;

  if a is not null then return a; end if;

  select count(*) into n
  from public.quiz_attempts
  where quiz_id = qid and user_id = auth.uid();

  if q.max_attempts is not null and n >= q.max_attempts then
    raise exception 'استنفدت عدد المحاولات';
  end if;

  insert into public.quiz_attempts (quiz_id, user_id)
  values (qid, auth.uid())
  returning id into a;

  -- Prioritize topics where this student has the lowest historical accuracy.
  -- Questions are sampled only from the teacher-published quiz's approved bank.
  with topic_performance as (
    select
      e.key as topic,
      sum(coalesce((e.value ->> 'correct')::integer, 0))::numeric
        / nullif(sum(coalesce((e.value ->> 'total')::integer, 0)), 0) as accuracy
    from public.quiz_attempts old_attempt
    join public.quizzes previous_quiz on previous_quiz.id = old_attempt.quiz_id
    cross join lateral jsonb_each(coalesce(old_attempt.topic_stats, '{}'::jsonb)) e
    where old_attempt.user_id = auth.uid()
      and previous_quiz.course_id = q.course_id
      and old_attempt.status = 'submitted'
    group by e.key
  ),
  ranked_questions as (
    select
      qu.id,
      row_number() over (
        order by coalesce(tp.accuracy, 1) asc, random()
      ) as rn
    from public.questions qu
    left join topic_performance tp on tp.topic = qu.topic
    where qu.quiz_id = qid
  )
  insert into public.quiz_attempt_questions (attempt_id, question_id, position)
  select a, id, rn::integer
  from ranked_questions
  where rn <= q.questions_per_attempt
  order by rn;

  if not exists (
    select 1 from public.quiz_attempt_questions where attempt_id = a
  ) then
    delete from public.quiz_attempts where id = a;
    raise exception 'لا توجد أسئلة معتمدة في هذا الاختبار';
  end if;

  return a;
end
$function$;

create or replace function public.submit_quiz_attempt(aid uuid, answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'private', 'public', 'auth'
as $function$
declare
  a public.quiz_attempts;
  q public.quizzes;
  r record;
  ans jsonb;
  k public.question_keys;
  ok boolean;
  pts numeric;
  total numeric := 0;
  got numeric := 0;
  late boolean;
  stats jsonb := '{}'::jsonb;
  t jsonb;
  oid uuid;
  txt text;
begin
  select * into a
  from public.quiz_attempts
  where id = aid and user_id = auth.uid()
  for update;

  if not found then raise exception 'المحاولة غير موجودة'; end if;
  if a.status = 'submitted' then raise exception 'تم تسليم هذه المحاولة من قبل'; end if;

  select * into q from public.quizzes where id = a.quiz_id;
  late := q.time_limit_minutes is not null
    and now() > a.started_at + make_interval(mins => q.time_limit_minutes) + interval '2 minutes';

  for r in
    select qu.*
    from public.quiz_attempt_questions aq
    join public.questions qu on qu.id = aq.question_id
    where aq.attempt_id = aid
    order by aq.position
  loop
    total := total + r.points;
    ok := false;
    oid := null;
    txt := null;

    select x into ans
    from jsonb_array_elements(coalesce(answers, '[]'::jsonb)) x
    where x ->> 'question_id' = r.id::text
    limit 1;

    if ans is not null and not late then
      txt := left(ans ->> 'answer_text', 1000);
      begin
        oid := nullif(ans ->> 'option_id', '')::uuid;
      exception when others then
        oid := null;
      end;

      select * into k from public.question_keys where question_id = r.id;
      if found then
        if r.type in ('mcq', 'true_false', 'parse') then
          ok := oid is not null
            and oid = k.correct_option_id
            and exists (
              select 1 from public.question_options o
              where o.id = oid and o.question_id = r.id
            );
        elsif r.type in ('fill_blank', 'extract') then
          ok := txt is not null
            and exists (
              select 1 from unnest(k.accepted_answers) z
              where public.norm_ar(z) = public.norm_ar(txt)
            );
        else
          ok := txt is not null
            and exists (
              select 1 from unnest(k.keywords) z
              where position(public.norm_ar(z) in public.norm_ar(txt)) > 0
            );
        end if;
      end if;
    end if;

    pts := case when ok then r.points else 0 end;
    got := got + pts;

    if oid is not null and not exists (
      select 1 from public.question_options o
      where o.id = oid and o.question_id = r.id
    ) then
      oid := null;
    end if;

    insert into public.quiz_answers
      (attempt_id, question_id, option_id, answer_text, is_correct, points_awarded)
    values (aid, r.id, oid, txt, ok, pts);

    t := coalesce(stats -> r.topic, '{"correct":0,"total":0}'::jsonb);
    stats := jsonb_set(
      stats,
      array[r.topic],
      jsonb_build_object(
        'correct', (t ->> 'correct')::integer + case when ok then 1 else 0 end,
        'total', (t ->> 'total')::integer + 1
      )
    );
  end loop;

  if total = 0 then raise exception 'لا توجد أسئلة محددة لهذه المحاولة'; end if;

  update public.quiz_attempts
  set status = 'submitted',
      submitted_at = now(),
      score = got,
      max_score = total,
      pct = round(got / total * 100, 2),
      topic_stats = stats
  where id = aid;

  insert into public.notifications (user_id, type, title, body, link)
  values (
    auth.uid(),
    'quiz_result',
    'نتيجة اختبار: ' || q.title,
    got || ' من ' || total,
    '/quizzes/' || q.id || '/result/' || aid
  );

  return jsonb_build_object(
    'attempt_id', aid,
    'score', got,
    'max_score', total,
    'pct', round(got / total * 100, 2),
    'topics', stats,
    'late', late
  );
end
$function$;

create or replace function public.get_attempt_review(aid uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'private', 'public', 'auth'
as $function$
declare
  a public.quiz_attempts;
  q public.quizzes;
begin
  select * into a from public.quiz_attempts where id = aid;
  if not found
    or (a.user_id <> auth.uid()
      and not private.can_manage_course((select course_id from public.quizzes where id = a.quiz_id)))
  then
    raise exception 'غير مسموح';
  end if;

  if a.status <> 'submitted' then raise exception 'سلّم الاختبار أولًا'; end if;

  select * into q from public.quizzes where id = a.quiz_id;
  if not q.review_allowed and a.user_id = auth.uid() then
    raise exception 'مراجعة الإجابات غير متاحة لهذا الاختبار';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'question_id', qu.id,
      'prompt', qu.prompt,
      'topic', qu.topic,
      'explanation', k.explanation,
      'your_answer', coalesce(
        qa.answer_text,
        (select label from public.question_options where id = qa.option_id)
      ),
      'is_correct', coalesce(qa.is_correct, false),
      'correct_answer', coalesce(
        (select label from public.question_options where id = k.correct_option_id),
        k.accepted_answers[1],
        array_to_string(k.keywords, ' / ')
      )
    ) order by aq.position)
    from public.quiz_attempt_questions aq
    join public.questions qu on qu.id = aq.question_id
    left join public.quiz_answers qa
      on qa.question_id = qu.id and qa.attempt_id = aid
    left join public.question_keys k on k.question_id = qu.id
    where aq.attempt_id = aid
  ), '[]'::jsonb);
end
$function$;

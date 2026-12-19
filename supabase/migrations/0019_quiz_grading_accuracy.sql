-- 0019 — دقة التصحيح: تطبيع عربي صحيح، ومطابقة لا ترفض إجابة صحيحة،
--        ومراجعة المعلم للأسئلة المقالية، وضبط عدد أسئلة المحاولة.
--
-- يُطبَّق بعد نشر تحديث الكود المرفق (شاشة المراجعة وحقل عدد الأسئلة)، لأن الأسئلة
-- المقالية تصبح «بانتظار مراجعة المعلم» بدل منحها درجة تلقائية.
-- للرجوع إلى السلوك القديم (كلمة مفتاحية واحدة) بدل المراجعة: استخدم الوضع
-- auto_keywords في عمود grading_mode لكل سؤال، أو بدّل الافتراضي في الدالة.
--
-- يعالج هذا الملف:
--   1) norm_ar لم تكن تحذف علامات الترقيم ولا توحّد (ؤ) و(ئ) ولا الأرقام العربية،
--      فكانت إجابة صحيحة مثل «كاتب » أو «مكتوبة.» تُحسب خطأ.
--   2) مطابقة «استخرج / أكمل» كانت حرفية، فإجابة صحيحة داخل جملة تُرفض.
--   3) كلمة مفتاحية واحدة كانت تمنح الدرجة الكاملة لسؤال يطلب عدة عناصر.
--   4) quiz_attempt_questions و questions_per_attempt مستخدمين في 0016 و0017
--      وغير منشأين في أي ميجريشن، فأي بيئة جديدة تفشل.
--   5) guard_profile كان يستدعي is_admin() بعد نقلها إلى مخطط private.

-- ١) ما يعتمد عليه 0016 و0017 ولم يُنشأ في أي ميجريشن
alter table public.quizzes add column if not exists questions_per_attempt int;
alter table public.quizzes drop constraint if exists quizzes_questions_per_attempt_check;
alter table public.quizzes add constraint quizzes_questions_per_attempt_check
    check (questions_per_attempt is null or questions_per_attempt between 1 and 200);

create table if not exists public.quiz_attempt_questions (
    attempt_id uuid not null references public.quiz_attempts (id) on delete cascade,
    question_id uuid not null references public.questions (id) on delete cascade,
    position int not null,
    primary key (attempt_id, question_id)
);
create index if not exists qaq_attempt_idx on public.quiz_attempt_questions (attempt_id, position);
alter table public.quiz_attempt_questions enable row level security;
revoke all on public.quiz_attempt_questions from anon, authenticated;
grant select on public.quiz_attempt_questions to authenticated;
drop policy if exists qaq_select on public.quiz_attempt_questions;
create policy qaq_select on public.quiz_attempt_questions for select to authenticated using (
    exists (
        select 1 from public.quiz_attempts a join public.quizzes q on q.id = a.quiz_id
        where a.id = attempt_id
          and (a.user_id = (select auth.uid()) or private.can_manage_course(q.course_id))
    )
);

-- ٢) تطبيع النص العربي: تشكيل وتطويل وهمزات وترقيم ومسافات وأرقام
create or replace function public.norm_ar(t text) returns text
language sql immutable set search_path = pg_catalog, pg_temp as $$
    select btrim(regexp_replace(
             regexp_replace(
               translate(
                 regexp_replace(coalesce(t, ''), E'[\\u064B-\\u065F\\u0670\\u0640\\u06D6-\\u06ED]', '', 'g'),
                 'إأآٱىةؤئ٠١٢٣٤٥٦٧٨٩', 'اااايهوي0123456789'),
               '[[:punct:]،؛؟…«»–—ـ]', ' ', 'g'),
             '[[:space:]]+', ' ', 'g'))
$$;

-- ٣) مطابقة لا ترفض إجابة صحيحة بسبب الترقيم أو لأنها داخل جملة
create or replace function public.answer_matches(accepted text[], answer text) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
    select coalesce(exists (
        select 1 from unnest(coalesce(accepted, '{}'::text[])) z
        where public.norm_ar(z) <> ''
          and (
              public.norm_ar(z) = public.norm_ar(answer)
              or (
                  position(' ' in public.norm_ar(z)) = 0
                  and (' ' || public.norm_ar(answer) || ' ') like '% ' || public.norm_ar(z) || ' %'
                  and not exists (
                      select 1 from unnest(array['لا', 'لم', 'لن', 'غير', 'ليس', 'ليست', 'ما', 'دون', 'بدون']) n
                      where (' ' || public.norm_ar(answer) || ' ') like '% ' || public.norm_ar(n) || ' %')
              )
          )
    ), false)
$$;

-- ٤) معيار التصحيح لكل سؤال
alter table public.question_keys add column if not exists grading_mode text;
alter table public.question_keys add column if not exists required_elements text[] not null default '{}';
alter table public.question_keys drop constraint if exists question_keys_grading_mode_check;
alter table public.question_keys add constraint question_keys_grading_mode_check
    check (grading_mode is null or grading_mode in ('auto_option', 'auto_exact', 'auto_elements', 'auto_keywords', 'manual'));

alter table public.quiz_attempts add column if not exists pending_count int not null default 0;
alter table public.quiz_answers add column if not exists needs_manual_review boolean not null default false;

-- ٥) بدء المحاولة: تختار أسئلة المحاولة مرة واحدة وتخزّنها.
--    بدونه تُرفض كل إجابات الطالب في 0017 لأن المحاولة بلا أسئلة مخصصة.
create or replace function public.start_quiz_attempt(qid uuid) returns uuid
language plpgsql security definer set search_path = pg_catalog, private, public, auth as $$
declare q public.quizzes; n int; a uuid; k int; total int;
begin
    if auth.uid() is null then raise exception 'يجب تسجيل الدخول'; end if;
    select * into q from public.quizzes where id = qid and status = 'published';
    if not found or not private.can_access_course(q.course_id) then raise exception 'الاختبار غير متاح'; end if;
    select id into a from public.quiz_attempts
        where quiz_id = qid and user_id = auth.uid() and status = 'in_progress'
          and (q.time_limit_minutes is null
               or started_at + make_interval(mins => q.time_limit_minutes) + interval '2 minutes' > now())
        order by started_at desc limit 1;
    if a is not null then return a; end if;
    select count(*) into n from public.quiz_attempts where quiz_id = qid and user_id = auth.uid();
    if q.max_attempts is not null and n >= q.max_attempts then raise exception 'استنفدت عدد المحاولات'; end if;
    insert into public.quiz_attempts (quiz_id, user_id) values (qid, auth.uid()) returning id into a;
    select count(*) into total from public.questions where quiz_id = qid;
    k := least(coalesce(q.questions_per_attempt, total), total);
    insert into public.quiz_attempt_questions (attempt_id, question_id, position)
    select a, t.id, t.ord from (
        select id, row_number() over (order by random()) as ord
        from public.questions where quiz_id = qid
    ) t where t.ord <= k;
    return a;
end $$;

-- ٦) التصحيح: نفس تحقق 0017 من أسئلة المحاولة، مع معيار صريح لكل سؤال ودرجة جزئية
create or replace function public.submit_quiz_attempt(aid uuid, answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'private', 'public', 'auth'
as $function$
declare
  a public.quiz_attempts; q public.quizzes; r record; ans jsonb; k public.question_keys;
  ok boolean; pts numeric; total numeric := 0; got numeric := 0; pending int := 0;
  late boolean; stats jsonb := '{}'::jsonb; t jsonb; oid uuid; txt text;
  mode text; matched int; need int;
begin
  select * into a from public.quiz_attempts where id = aid and user_id = auth.uid() for update;
  if not found then raise exception 'المحاولة غير موجودة'; end if;
  if a.status = 'submitted' then raise exception 'تم تسليم هذه المحاولة من قبل'; end if;
  if exists (select 1 from public.quiz_answers where attempt_id = aid) then raise exception 'تم تسليم هذه المحاولة من قبل'; end if;

  if jsonb_typeof(coalesce(answers, '[]'::jsonb)) <> 'array' then
    raise exception 'صيغة الإجابات غير صحيحة؛ لم يتم تسليم الاختبار';
  end if;
  if exists (
    select 1 from jsonb_array_elements(coalesce(answers, '[]'::jsonb)) x
    where x ->> 'question_id' is null
       or not exists (select 1 from public.quiz_attempt_questions aq
                      where aq.attempt_id = aid and aq.question_id::text = x ->> 'question_id')
  ) then
    raise exception 'توجد إجابة لسؤال غير مخصص لهذه المحاولة؛ لم يتم التسليم. أعد تحميل الاختبار وحاول مرة أخرى.';
  end if;
  if exists (
    select 1 from jsonb_array_elements(coalesce(answers, '[]'::jsonb)) x
    group by x ->> 'question_id' having count(*) > 1
  ) then
    raise exception 'توجد إجابات مكررة للسؤال نفسه؛ لم يتم التسليم.';
  end if;

  select * into q from public.quizzes where id = a.quiz_id;
  late := q.time_limit_minutes is not null
      and now() > a.started_at + make_interval(mins => q.time_limit_minutes) + interval '2 minutes';

  for r in
    select qu.* from public.questions qu
    join public.quiz_attempt_questions aq on aq.question_id = qu.id and aq.attempt_id = aid
    where qu.quiz_id = a.quiz_id order by aq.position
  loop
    total := total + coalesce(r.points, 0);
    ok := false; oid := null; txt := null; pts := 0;
    select x into ans from jsonb_array_elements(coalesce(answers, '[]'::jsonb)) x
      where x ->> 'question_id' = r.id::text limit 1;
    select * into k from public.question_keys where question_id = r.id;
    mode := coalesce(k.grading_mode,
      case
        when r.type in ('mcq', 'true_false', 'parse') then 'auto_option'
        when coalesce(array_length(k.accepted_answers, 1), 0) > 0 then 'auto_exact'
        when coalesce(array_length(k.keywords, 1), 0) > 0 then 'manual'
        else 'manual'
      end);
    if ans is not null then
      txt := left(ans ->> 'answer_text', 1000);
      begin oid := nullif(ans ->> 'option_id', '')::uuid; exception when others then oid := null; end;
      if oid is not null and not exists (select 1 from public.question_options o where o.id = oid and o.question_id = r.id) then
        oid := null;
      end if;
    end if;

    if not late and ans is not null and k.question_id is not null then
      if mode = 'auto_option' then
        ok := oid is not null and oid = k.correct_option_id;
        if ok then pts := r.points; end if;
      elsif mode = 'auto_exact' then
        ok := public.answer_matches(k.accepted_answers, txt);
        if ok then pts := r.points; end if;
      elsif mode = 'auto_keywords' then
        ok := txt is not null and exists (
          select 1 from unnest(coalesce(k.keywords, '{}'::text[])) z
          where public.norm_ar(z) <> '' and position(public.norm_ar(z) in public.norm_ar(txt)) > 0);
        if ok then pts := r.points; end if;
      elsif mode = 'auto_elements' then
        need := coalesce(array_length(k.required_elements, 1), 0);
        if need > 0 and txt is not null then
          select count(*) into matched from unnest(k.required_elements) z
            where position(public.norm_ar(z) in public.norm_ar(txt)) > 0;
          pts := round(r.points * matched / need, 2);
          ok := matched = need;
        end if;
      end if;
    end if;

    if mode = 'manual' then
      if txt is not null and btrim(txt) <> '' then pending := pending + 1; end if;
      ok := null; pts := 0;
    end if;

    got := got + pts;
    insert into public.quiz_answers (attempt_id, question_id, option_id, answer_text, is_correct, points_awarded, needs_manual_review)
      values (aid, r.id, oid, txt, ok, pts, (mode = 'manual' and txt is not null and btrim(txt) <> ''));
    if mode <> 'manual' then
      t := coalesce(stats -> r.topic, '{"correct":0,"total":0}'::jsonb);
      stats := jsonb_set(stats, array[r.topic], jsonb_build_object(
        'correct', (t ->> 'correct')::int + case when ok then 1 else 0 end,
        'total', (t ->> 'total')::int + 1));
    end if;
  end loop;

  update public.quiz_attempts set status = 'submitted', submitted_at = now(), score = got, max_score = total,
    pct = case when total > 0 then round(got / total * 100, 2) else 0 end,
    topic_stats = stats, pending_count = pending
    where id = aid;

  insert into public.notifications (user_id, type, title, body, link)
    values (auth.uid(), 'quiz_result', 'نتيجة اختبار: ' || q.title,
      case when pending > 0 then got || ' من ' || total || ' — ' || pending || ' سؤالًا بانتظار مراجعة المعلم'
           else got || ' من ' || total end,
      '/quizzes/' || q.id || '/result/' || aid);

  return jsonb_build_object('attempt_id', aid, 'score', got, 'max_score', total,
    'pct', case when total > 0 then round(got / total * 100, 2) else 0 end,
    'pending', pending, 'topics', stats, 'late', late);
end
$function$;

-- ٧) مراجعة المعلم: درجة السؤال المقالي ثم تحديث النتيجة النهائية
create or replace function public.grade_attempt_answer(aid uuid, qid uuid, pts numeric)
returns jsonb
language plpgsql security definer set search_path to 'pg_catalog', 'private', 'public', 'auth'
as $function$
declare a public.quiz_attempts; q public.quizzes; an public.quiz_answers; qu public.questions;
        got numeric; pend int;
begin
  select * into a from public.quiz_attempts where id = aid for update;
  if not found then raise exception 'المحاولة غير موجودة'; end if;
  select * into q from public.quizzes where id = a.quiz_id;
  if not private.can_manage_course(q.course_id) then raise exception 'غير مسموح'; end if;
  select * into an from public.quiz_answers where attempt_id = aid and question_id = qid for update;
  if not found then raise exception 'الإجابة غير موجودة'; end if;
  select * into qu from public.questions where id = qid;
  if pts is null or pts < 0 or pts > qu.points then
    raise exception 'الدرجة يجب أن تكون بين 0 و %', qu.points;
  end if;
  update public.quiz_answers set points_awarded = pts, is_correct = (pts >= qu.points), needs_manual_review = false where id = an.id;
  select coalesce(sum(points_awarded), 0) into got from public.quiz_answers where attempt_id = aid;
  select count(*) into pend from public.quiz_answers where attempt_id = aid and needs_manual_review;
  update public.quiz_attempts set score = got,
    pct = case when max_score > 0 then round(got / max_score * 100, 2) else 0 end,
    pending_count = pend where id = aid;
  if pend = 0 then
    insert into public.notifications (user_id, type, title, body, link)
      values (a.user_id, 'quiz_result', 'اكتملت مراجعة اختبار: ' || q.title,
        got || ' من ' || a.max_score, '/quizzes/' || q.id || '/result/' || aid);
  end if;
  return jsonb_build_object('score', got, 'pending', pend);
end
$function$;

-- ٨) مراجعة الإجابات: نفس أسئلة المحاولة، مع بيان الأسئلة المنتظرة للمعلم
create or replace function public.get_attempt_review(aid uuid)
returns jsonb
language plpgsql security definer set search_path to 'pg_catalog', 'private', 'public', 'auth'
as $function$
declare a public.quiz_attempts; q public.quizzes;
begin
  select * into a from public.quiz_attempts where id = aid;
  if not found or (a.user_id <> auth.uid() and not private.can_manage_course((select course_id from public.quizzes where id = a.quiz_id))) then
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
      'points', qu.points,
      'explanation', k.explanation,
      'your_answer', coalesce(qa.answer_text, (select o.label from public.question_options o where o.id = qa.option_id)),
      'is_correct', qa.is_correct,
      'pending', coalesce(qa.needs_manual_review, false),
      'needs_manual_review', coalesce(qa.needs_manual_review, false),
      'points_awarded', qa.points_awarded,
      'correct_answer', coalesce(
        (select o.label from public.question_options o where o.id = k.correct_option_id),
        k.accepted_answers[1],
        array_to_string(k.keywords, ' / ')
      )
    ) order by aq.position)
    from public.quiz_attempt_questions aq
    join public.questions qu on qu.id = aq.question_id
    left join public.quiz_answers qa on qa.question_id = qu.id and qa.attempt_id = aid
    left join public.question_keys k on k.question_id = qu.id
    where aq.attempt_id = aid
  ), '[]'::jsonb);
end
$function$;

-- ٩) إصلاح مسار البحث لدالة حماية الملف الشخصي (is_admin انتقلت إلى private في 0007)
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, auth as $$
begin
    if auth.uid() is not null
       and not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.is_active)
       and (new.role is distinct from old.role
            or new.is_active is distinct from old.is_active
            or new.id <> old.id) then
        raise exception 'غير مسموح بتغيير الدور أو حالة الحساب';
    end if;
    return new;
end $$;

-- ١٠) الصلاحيات
revoke all on function public.answer_matches(text[], text) from public, anon;
revoke all on function public.start_quiz_attempt(uuid) from public, anon;
grant execute on function public.start_quiz_attempt(uuid) to authenticated;
revoke all on function public.grade_attempt_answer(uuid, uuid, numeric) from public, anon;
grant execute on function public.submit_quiz_attempt(uuid, jsonb) to authenticated;
grant execute on function public.get_attempt_review(uuid) to authenticated;
grant execute on function public.grade_attempt_answer(uuid, uuid, numeric) to authenticated;
grant execute on function public.norm_ar(text) to anon, authenticated;

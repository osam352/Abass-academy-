-- ABASS ACADEMY — مسار المذاكرة: قراءة أسئلة الدرس المعتمدة بدون إجابات، وتصحيح الإجابات.
-- الدالتان SECURITY DEFINER عشان الطالب يقدر يذاكر مع إن جدول البنك مقفول عليه بـRLS،
-- وبيرجّعوا نص السؤال والخيارات بس؛ الإجابة الصحيحة بترجع فقط من دالة التصحيح.

create or replace function public.study_questions(p_lesson uuid)
returns table(id uuid, type text, prompt text, points int, options jsonb)
language sql
security definer
set search_path = public
as $$
  select q.id, q.type, q.prompt, q.points,
         coalesce((
           select jsonb_agg(jsonb_build_object('position', o.position, 'label', o.label) order by o.position)
           from public.question_bank_options o
           where o.question_id = q.id
         ), '[]'::jsonb) as options
  from public.question_bank q
  where q.status = 'approved' and q.lesson_id = p_lesson
  order by q.created_at
  limit 200;
$$;

create or replace function public.study_check(p_lesson uuid, p_answers jsonb)
returns table(id uuid, correct boolean, expected text, explanation text, quote text)
language sql
security definer
set search_path = public
as $$
  with keys as (
    select q.id, q.type, q.correct_option_position, q.accepted_answers, q.explanation, q.source_quote,
           coalesce((
             select jsonb_agg(o.label order by o.position)
             from public.question_bank_options o
             where o.question_id = q.id
           ), '[]'::jsonb) as labels
    from public.question_bank q
    where q.status = 'approved'
      and q.lesson_id = p_lesson
      and q.id::text in (select jsonb_object_keys(coalesce(p_answers, '{}'::jsonb)))
  ), graded as (
    select k.*, trim(coalesce(p_answers ->> k.id::text, '')) as given
    from keys k
  )
  select g.id,
         case when g.type = 'fill_blank'
              then exists (select 1 from unnest(coalesce(g.accepted_answers,'{}')) a
                           where btrim(a) <> '' and btrim(a) = g.given)
              else g.given <> '' and g.given = coalesce(g.labels ->> (coalesce(g.correct_option_position, 1) - 1), '')
         end as correct,
         case when g.type = 'fill_blank' then coalesce(g.accepted_answers[1], '')
              else coalesce(g.labels ->> (coalesce(g.correct_option_position, 1) - 1), '')
         end as expected,
         coalesce(g.explanation, '') as explanation,
         coalesce(g.source_quote, '') as quote
  from graded g;
$$;

revoke all on function public.study_questions(uuid) from public, anon;
revoke all on function public.study_check(uuid, jsonb) from public, anon;
grant execute on function public.study_questions(uuid) to authenticated;
grant execute on function public.study_check(uuid, jsonb) to authenticated;

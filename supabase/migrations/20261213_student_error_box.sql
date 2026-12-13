-- ABASS ACADEMY: student error box
-- Derive unresolved Arabic-curriculum mistakes from submitted quiz attempts.
create or replace function public.student_error_box()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'attempt_id', a.id,
        'question_id', qu.id,
        'quiz_id', q.id,
        'quiz_title', q.title,
        'course_title', c.title,
        'grade', c.grade,
        'prompt', qu.prompt,
        'topic', qu.topic,
        'your_answer', coalesce(
          qa.answer_text,
          (select o.label from public.question_options o where o.id = qa.option_id)
        ),
        'correct_answer', coalesce(
          (select o.label from public.question_options o where o.id = k.correct_option_id),
          k.accepted_answers[1],
          array_to_string(k.keywords, ' / ')
        ),
        'explanation', k.explanation,
        'submitted_at', a.submitted_at
      )
      order by a.submitted_at desc, qu.position
    ),
    '[]'::jsonb
  )
  into result
  from public.quiz_attempts a
  join public.quizzes q on q.id = a.quiz_id
  join public.courses c on c.id = q.course_id
  join public.quiz_answers qa on qa.attempt_id = a.id
  join public.questions qu on qu.id = qa.question_id
  left join public.question_keys k on k.question_id = qu.id
  where a.user_id = auth.uid()
    and a.status = 'submitted'
    and qa.is_correct = false
    and q.review_allowed = true
    and c.subject = 'اللغة العربية';

  return result;
end;
$$;

revoke all on function public.student_error_box() from public, anon, authenticated;
grant execute on function public.student_error_box() to authenticated;

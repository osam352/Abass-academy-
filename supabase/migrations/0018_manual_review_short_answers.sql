-- Mark short-answer responses as pending teacher review instead of awarding full marks
-- based on a single keyword. The live database function is updated in the same release.
alter table public.quiz_answers
  add column if not exists needs_manual_review boolean not null default false;

create or replace function public.get_attempt_review(aid uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'private', 'public', 'auth'
as $function$
declare a public.quiz_attempts; q public.quizzes;
begin
  select * into a from public.quiz_attempts where id=aid;
  if not found or (a.user_id<>auth.uid() and not private.can_manage_course((select course_id from public.quizzes where id=a.quiz_id))) then raise exception 'غير مسموح'; end if;
  if a.status<>'submitted' then raise exception 'سلّم الاختبار أولًا'; end if;
  select * into q from public.quizzes where id=a.quiz_id;
  if not q.review_allowed and a.user_id=auth.uid() then raise exception 'مراجعة الإجابات غير متاحة لهذا الاختبار'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
    'question_id',qu.id,'prompt',qu.prompt,'topic',qu.topic,'explanation',k.explanation,
    'your_answer',coalesce(qa.answer_text,(select o.label from public.question_options o where o.id=qa.option_id)),
    'is_correct',qa.is_correct,'needs_manual_review',coalesce(qa.needs_manual_review,false),
    'correct_answer',coalesce((select o.label from public.question_options o where o.id=k.correct_option_id),k.accepted_answers[1],array_to_string(k.keywords,' / '))
  ) order by aq.position)
  from public.quiz_attempt_questions aq join public.questions qu on qu.id=aq.question_id
  left join public.quiz_answers qa on qa.question_id=qu.id and qa.attempt_id=aid
  left join public.question_keys k on k.question_id=qu.id where aq.attempt_id=aid),'[]'::jsonb);
end
$function$;

-- submit_quiz_attempt must be deployed from the matching live SQL definition:
-- short_answer responses are saved with is_correct=NULL, points_awarded=0,
-- and needs_manual_review=true. The function rejects unknown/duplicate question IDs.

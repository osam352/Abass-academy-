-- Normalize quiz-result notification links to the existing student attempt route.
create or replace function public.normalize_quiz_result_notification_link()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.type = 'quiz_result'
     and new.link ~ '^/quizzes/[^/]+/result/[0-9a-fA-F-]{36}$' then
    new.link := '/dashboard/attempts/' || regexp_replace(new.link, '^.*/', '');
  end if;
  return new;
end;
$$;

drop trigger if exists normalize_quiz_result_notification_link on public.notifications;
create trigger normalize_quiz_result_notification_link
before insert or update of type, link on public.notifications
for each row
execute function public.normalize_quiz_result_notification_link();

update public.notifications
set link = '/dashboard/attempts/' || regexp_replace(link, '^.*/', '')
where type = 'quiz_result'
  and link ~ '^/quizzes/[^/]+/result/[0-9a-fA-F-]{36}$';

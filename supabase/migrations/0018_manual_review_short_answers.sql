alter table public.quiz_answers add column if not exists needs_manual_review boolean not null default false;

create or replace function public.submit_quiz_attempt(aid uuid, answers jsonb)
returns jsonb language plpgsql security definer
set search_path to 'pg_catalog','private','public','auth'
as $function$
declare
  a public.quiz_attempts; q public.quizzes; r record; ans jsonb; k public.question_keys;
  ok boolean; manual_review boolean; pts numeric; total numeric:=0; got numeric:=0;
  late boolean; stats jsonb:='{}'::jsonb; t jsonb; oid uuid; txt text;
begin
  select * into a from public.quiz_attempts where id=aid and user_id=auth.uid() for update;
  if not found then raise exception 'المحاولة غير موجودة'; end if;
  if a.status='submitted' then raise exception 'تم تسليم هذه المحاولة من قبل'; end if;
  if jsonb_typeof(coalesce(answers,'[]'::jsonb))<>'array' then raise exception 'صيغة الإجابات غير صحيحة؛ لم يتم التسليم'; end if;
  if exists(select 1 from jsonb_array_elements(coalesce(answers,'[]'::jsonb)) x
    where x->>'question_id' is null or not exists(select 1 from public.quiz_attempt_questions aq where aq.attempt_id=aid and aq.question_id::text=x->>'question_id')) then
    raise exception 'توجد إجابة لسؤال غير مخصص لهذه المحاولة؛ لم يتم تجاهل أي إجابة ولم يتم التسليم. أعد تحميل الاختبار وحاول مرة أخرى.';
  end if;
  if exists(select 1 from jsonb_array_elements(coalesce(answers,'[]'::jsonb)) x group by x->>'question_id' having count(*)>1) then
    raise exception 'توجد إجابات مكررة للسؤال نفسه؛ لم يتم التسليم.';
  end if;
  select * into q from public.quizzes where id=a.quiz_id;
  late:=q.time_limit_minutes is not null and now()>a.started_at+make_interval(mins=>q.time_limit_minutes)+interval '2 minutes';
  for r in select qu.* from public.questions qu join public.quiz_attempt_questions aq on aq.question_id=qu.id and aq.attempt_id=aid where qu.quiz_id=a.quiz_id order by aq.position loop
    total:=total+coalesce(r.points,0); ok:=false; manual_review:=false; oid:=null; txt:=null; ans:=null;
    select x into ans from jsonb_array_elements(coalesce(answers,'[]'::jsonb)) x where x->>'question_id'=r.id::text limit 1;
    if ans is not null and not late then
      txt:=left(ans->>'answer_text',1000);
      begin oid:=nullif(ans->>'option_id','')::uuid; exception when others then oid:=null; end;
      select * into k from public.question_keys where question_id=r.id;
      if found then
        if r.type in ('mcq','true_false','parse') then
          ok:=oid is not null and oid=k.correct_option_id and exists(select 1 from public.question_options o where o.id=oid and o.question_id=r.id);
        elsif r.type in ('fill_blank','extract') then
          ok:=txt is not null and exists(select 1 from unnest(k.accepted_answers) z where public.norm_ar(z)=public.norm_ar(txt));
        elsif r.type='short_answer' then
          manual_review:=true; ok:=null;
        else
          ok:=txt is not null and exists(select 1 from unnest(k.keywords) z where position(public.norm_ar(z) in public.norm_ar(txt))>0);
        end if;
      elsif r.type='short_answer' then manual_review:=true; ok:=null;
      end if;
    end if;
    pts:=case when ok is true then coalesce(r.points,0) else 0 end; got:=got+pts;
    if oid is not null and not exists(select 1 from public.question_options o where o.id=oid and o.question_id=r.id) then oid:=null; end if;
    insert into public.quiz_answers(attempt_id,question_id,option_id,answer_text,is_correct,points_awarded,needs_manual_review)
    values(aid,r.id,oid,txt,ok,pts,manual_review);
    t:=coalesce(stats->coalesce(r.topic,'غير مصنف'),'{"correct":0,"total":0}'::jsonb);
    stats:=jsonb_set(stats,array[coalesce(r.topic,'غير مصنف')],jsonb_build_object(
      'correct',(t->>'correct')::integer+case when ok is true then 1 else 0 end,
      'total',(t->>'total')::integer+1));
  end loop;
  if total=0 then raise exception 'لا توجد أسئلة محددة لهذه المحاولة'; end if;
  update public.quiz_attempts set status='submitted',submitted_at=now(),score=got,max_score=total,pct=round(got/total*100,2),topic_stats=stats where id=aid;
  insert into public.notifications(user_id,type,title,body,link) values(auth.uid(),'quiz_result','نتيجة اختبار: '||q.title,
    got||' من '||total||' (قد توجد إجابات مقالية قيد المراجعة)','/quizzes/'||q.id||'/result/'||aid);
  return jsonb_build_object('attempt_id',aid,'score',got,'max_score',total,'pct',round(got/total*100,2),'topics',stats,'late',late,
    'pending_manual_review',(select count(*) from public.quiz_answers where attempt_id=aid and needs_manual_review));
end
$function$;

create or replace function public.get_attempt_review(aid uuid)
returns jsonb language plpgsql security definer
set search_path to 'pg_catalog','private','public','auth'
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
  ) order by aq.position) from public.quiz_attempt_questions aq
  join public.questions qu on qu.id=aq.question_id
  left join public.quiz_answers qa on qa.question_id=qu.id and qa.attempt_id=aid
  left join public.question_keys k on k.question_id=qu.id where aq.attempt_id=aid),'[]'::jsonb);
end
$function$;

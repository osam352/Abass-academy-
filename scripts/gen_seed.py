# Generates supabase/seed.sql from the real lesson and quiz content (book passage + اسم الفاعل lesson).
import json
def q(s): return "'" + s.replace("'", "''") + "'"
courses = [
 dict(slug='aghla-min-althahab', title='نصوص القراءة: أغلى من الذهب', grade='الصف الثالث الإعدادي', level='متوسط',
      desc='درس من كتاب الوزارة (الترم الأول): القصة والأفكار والقيم، مع اختبار قصير.', unit='نص القراءة',
      lesson=dict(title='أغلى من الذهب', desc='قصة محمد رشوان في أولمبياد لوس أنجلوس 1984م.',
        body='نص قراءة عن البطل المصري محمد رشوان في أولمبياد لوس أنجلوس 1984م. في المباراة النهائية للجودو عرف أن ساق منافسه الياباني ياماشيتا مصابة، فتجنب الهجوم عليها. فاز ياماشيتا بالذهب ونال رشوان الميدالية الفضية، وكرّمه العالم بجائزة الروح الرياضية من لجنة اللعب النظيف التابعة لليونسكو عام 1985م.',
        rule='الذهب قد ينطفئ بريقه، لكن بريق الأخلاق يزداد لمعانًا بمرور الزمن.', secs=201),
      quiz=dict(title='اختبار: أغلى من الذهب', minutes=6, qs=[
        ('mcq','من البطل المصري صاحب القصة؟','فهم النص',['محمد رشوان','ياماشيتا','أحمد شوقي'],'محمد رشوان',[],[]),
        ('true_false','هاجم رشوان القدم المصابة لمنافسه في المباراة النهائية.','فهم النص',['صح','خطأ'],'خطأ',[],[]),
        ('fill_blank','أكمل: أولمبياد ........ عام 1984م.','معلومات النص',None,None,['لوس أنجلوس','لوس انجلوس'],[]),
        ('mcq','ما الجائزة التي نالها رشوان عام 1985م؟','معلومات النص',['جائزة الروح الرياضية','كأس العالم','وسام الجمهورية'],'جائزة الروح الرياضية',[],[]),
        ('extract','استخرج الفعل المضارع من العبارة: «الذهب قد ينطفئ بريقه».','اللغة',None,None,['ينطفئ'],[]),
        ('parse','أعرب «الأخلاقُ» في: تُعَدُّ الأخلاقُ السِّياجَ الواقيَ.','الإعراب',['فاعل مرفوع','نائب فاعل مرفوع','مبتدأ مرفوع'],'نائب فاعل مرفوع',[],[]),
        ('short_answer','اذكر قيمة واحدة أظهرها رشوان في المباراة.','القيم',None,None,[],['النزاه','الرحم','الأخلاق','اللعب النظيف','الشرف','المروءة']),
      ])),
 dict(slug='ism-al-faael', title='القواعد: اسم الفاعل', grade='الصف الثالث الإعدادي', level='أساسي',
      desc='شرح مبسط بالسبورة لاسم الفاعل من الثلاثي وغير الثلاثي، وتدريب فوري.', unit='المشتقات',
      lesson=dict(title='اسم الفاعل', desc='اسم الفاعل من الثلاثي وغير الثلاثي.',
        body='اسم الفاعل اسم يدل على من قام بالفعل. يُصاغ من الفعل الثلاثي غالبًا على وزن «فاعِل»، ومن غير الثلاثي بإبدال حرف المضارعة ميمًا مضمومة وكسر ما قبل الآخر.',
        rule='اسم الفاعل اسم يدل على من قام بالفعل.', secs=213),
      quiz=dict(title='اختبار: اسم الفاعل', minutes=5, qs=[
        ('mcq','اسم الفاعل من الفعل «زَرَعَ»','الثلاثي',['مَزْرُوع','زَارِع','مُزَارِع'],'زَارِع',[],[]),
        ('mcq','اسم الفاعل من الفعل «بَاعَ»','الأجوف',['بَايِع','بَائِع','مُبِيع'],'بَائِع',[],[]),
        ('mcq','اسم الفاعل من الفعل «اسْتَخْرَجَ»','غير الثلاثي',['مُسْتَخْرَج','مُسْتَخْرِج','مَسْتَخْرِج'],'مُسْتَخْرِج',[],[]),
        ('true_false','اسم الفاعل يدل على من وقع عليه الفعل.','التعريف',['صح','خطأ'],'خطأ',[],[]),
        ('fill_blank','أكمل: اسم الفاعل من «فَتَحَ» هو ........','الثلاثي',None,None,['فاتح'],[]),
        ('extract','استخرج اسم الفاعل من الجملة: «قرأ الطالبُ كتابًا مفيدًا».','الاستخراج',None,None,['الطالب','طالب'],[]),
      ])),
]
o = ["-- Seed: two real courses with lessons and quizzes. Run AFTER you create and promote the first admin (see README).",
     "-- Videos are not included: upload them in the admin dashboard (lesson media) and set the lesson video.",
     "do $$ declare t uuid; c uuid; u uuid; l uuid; z uuid; x uuid; o uuid; begin",
     "select id into t from profiles where role = 'admin' order by created_at limit 1;",
     "if t is null then raise exception 'No admin found in profiles. Sign up in the app, make that account admin, then run this again.'; end if;"]
for c in courses:
    o.append(f"insert into courses (slug,title,description,grade,level,teacher_id,is_free,status) values ({q(c['slug'])},{q(c['title'])},{q(c['desc'])},{q(c['grade'])},{q(c['level'])},t,true,'published') on conflict (slug) do nothing returning id into c;")
    o.append("if c is not null then")
    o.append(f"insert into units (course_id,title,position,status) values (c,{q(c['unit'])},1,'published') returning id into u;")
    L = c['lesson']
    o.append(f"insert into lessons (course_id,unit_id,title,description,body,rule_text,duration_seconds,position,is_free_preview,status) values (c,u,{q(L['title'])},{q(L['desc'])},{q(L['body'])},{q(L['rule'])},{L['secs']},1,true,'published') returning id into l;")
    Z = c['quiz']
    o.append(f"insert into quizzes (course_id,lesson_id,title,time_limit_minutes,max_attempts,review_allowed,status) values (c,l,{q(Z['title'])},{Z['minutes']},null,true,'published') returning id into z;")
    for i,(ty,pr,tp,opts,ans,acc,kw) in enumerate(Z['qs'],1):
        o.append(f"insert into questions (quiz_id,type,prompt,topic,position) values (z,{q(ty)}::question_type,{q(pr)},{q(tp)},{i}) returning id into x;")
        if opts:
            for j,ot in enumerate(opts,1):
                o.append(f"insert into question_options (question_id,label,position) values (x,{q(ot)},{j}) returning id into o;")
                if ot == ans: o.append("insert into question_keys (question_id,correct_option_id) values (x,o);")
        else:
            a = "array[" + ",".join(q(s) for s in acc) + "]::text[]" if acc else "'{}'::text[]"
            k = "array[" + ",".join(q(s) for s in kw) + "]::text[]" if kw else "'{}'::text[]"
            o.append(f"insert into question_keys (question_id,accepted_answers,keywords) values (x,{a},{k});")
    o.append("end if;")
o.append("end $$;")
open('supabase/seed.sql','w').write("\n".join(o)+"\n")
print(len(o),'lines')

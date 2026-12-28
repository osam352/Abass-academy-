import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { isActive, isStaffProfile } from '@/lib/roles';
import { db } from '@/lib/supabase';
import { AiError, aiConfigured, aiModel, callWorksheetModel } from '@/lib/worksheets/ai';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const json = (body: any, status = 200) => NextResponse.json(body, { status });

const clamp = (v: number, min: number, max: number, fallback: number) =>
  Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

const plain = (html: string) =>
  String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const SYSTEM = `أنت معلم لغة عربية خبير في المرحلة الإعدادية المصرية.
تولّد أسئلة امتحان قصير من نص الدرس المعطى فقط، دون أي معلومة من خارج النص.
أخرج JSON فقط، بلا أي شرح أو علامات تنسيق، بالشكل التالي:
{"questions":[{"type":"mcq","prompt":"نص السؤال","options":["خيار ١","خيار ٢","خيار ٣","خيار ٤"],"correct_option_position":1,"points":2,"difficulty":"سهل|متوسط|صعب","skill":"المهارة","explanation":"شرح مختصر للإجابة","source_quote":"اقتباس حرفي من نص الدرس"}]}
القواعد:
- الأنواع المسموحة: mcq (اختيار من متعدد، ٤ خيارات، correct_option_position من ١ إلى ٤)، true_false (بدون خيارات، correct_option_position = ١ لصح أو ٢ لخطأ)، fill_blank (بدون خيارات، accepted_answers: مصفوفة صيغ الإجابة المقبولة، من غير تشكيل).
- كل سؤال له points و difficulty و skill و explanation.
- الأسئلة بالعربية الفصحى، ومطابقة لنص الدرس حرفيًا في معلوماتها.
- أرفق مع كل سؤال source_quote: جملة قصيرة منقولة حرفيًا كما هي من نص الدرس، دون تغيير حرف أو كلمة أو تشكيل أو علامة ترقيم. لا تخترع اقتباسًا؛ إذا لم تجد جملة مناسبة فاكتب سلسلة فارغة.
- لا تكرر السؤال نفسه ولا تعِد صياغة سؤال آخر.`;

/** رسالة عربية قصيرة للمعلم بدل نص خطأ المزوّد الخام. */
function cleanAiMessage(err: AiError | null): string {
  if (!err) return 'تعذر توليد الامتحان. حاول مرة أخرى.';
  if (err.code === 'not_configured' || err.status === 503) return 'خدمة توليد الأسئلة غير متاحة حاليًا: مفتاح الذكاء الاصطناعي على السيرفر غير مضبوط أو غير صالح. راجع إعدادات المفتاح أو اكتب الأسئلة من أداة الاختبارات مباشرة.';
  if (err.code === 'rate_limited' || err.status === 429) return 'خدمة توليد الأسئلة مشغولة الآن (تجاوز حد الطلبات). جرّب بعد دقيقة.';
  if (err.code === 'timeout') return 'خدمة توليد الأسئلة بطيئة الآن. جرّب مرة أخرى.';
  if (err.code === 'blocked') return 'النموذج رفض محتوى هذا الدرس. راجع نص الدرس أو اكتب الأسئلة يدويًا.';
  if (err.code === 'empty') return 'النموذج رجع إجابة غير صالحة. جرّب تقليل عدد الأسئلة.';
  if (/401|403|غير صالح|UNAUTHENTICATED|API key/i.test(err.message)) return 'خدمة توليد الأسئلة غير متاحة حاليًا: مفتاح الذكاء الاصطناعي على السيرفر غير صالح أو منتهي. حدّث المفتاح من إعدادات الاستضافة.';
  return 'تعذر توليد الامتحان. حاول مرة أخرى.';
}

function sanitizeQuestions(input: any) {
  const list = Array.isArray(input?.questions) ? input.questions : [];
  const out: any[] = [];
  for (const raw of list) {
    const type = String(raw?.type ?? '').trim();
    const prompt = String(raw?.prompt ?? '').trim();
    if (!prompt || prompt.length < 5) continue;
    const points = Number(raw?.points);
    const base = {
      type,
      prompt: prompt.slice(0, 800),
      points: Number.isFinite(points) && points > 0 ? Math.min(10, points) : 2,
      difficulty: String(raw?.difficulty ?? 'متوسط').trim().slice(0, 20) || 'متوسط',
      skill: String(raw?.skill ?? 'عام').trim().slice(0, 60) || 'عام',
      explanation: String(raw?.explanation ?? '').trim().slice(0, 600),
      source_quote: String(raw?.source_quote ?? '').trim().slice(0, 1000),
    };
    if (type === 'mcq') {
      const options = (Array.isArray(raw?.options) ? raw.options : [])
        .map((o: unknown) => String(o ?? '').trim())
        .filter((o: string) => o.length > 0)
        .slice(0, 6);
      const pos = Number(raw?.correct_option_position);
      if (options.length < 2 || !Number.isFinite(pos) || pos < 1 || pos > options.length) continue;
      out.push({ ...base, options, correct_option_position: Math.round(pos) });
    } else if (type === 'true_false') {
      const pos = Number(raw?.correct_option_position);
      if (![1, 2].includes(Math.round(pos))) continue;
      out.push({ ...base, options: ['صح', 'خطأ'], correct_option_position: Math.round(pos) });
    } else if (type === 'fill_blank') {
      const accepted = (Array.isArray(raw?.accepted_answers) ? raw.accepted_answers : [])
        .map((a: unknown) => String(a ?? '').trim())
        .filter((a: string) => a.length > 0)
        .slice(0, 6);
      if (!accepted.length) continue;
      out.push({ ...base, options: [], accepted_answers: accepted });
    }
  }
  return out;
}

export async function POST(request: Request) {
  const { user, profile } = await session();
  if (!user || !profile) return json({ error: 'يجب تسجيل الدخول أولًا.' }, 401);
  if (!isActive(profile) || !isStaffProfile(profile)) return json({ error: 'أداة الامتحانات متاحة للمعلمين والإدارة فقط.' }, 403);
  if (!aiConfigured()) return json({ error: 'خدمة التوليد غير مضبوطة على السيرفر (لا يوجد مفتاح موديل).' }, 503);

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'طلب غير صالح.' }, 400);
  }

  const lessonId = String(body?.lessonId ?? '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(lessonId)) return json({ error: 'اختر درسًا صالحًا أولًا.' }, 400);

  const s = db();
  const { data: lesson, error } = await s
    .from('lessons')
    .select('id,title,body,rule_text,description,course_id,units(title),courses(title,grade,subject)')
    .eq('id', lessonId)
    .maybeSingle();
  if (error || !lesson) return json({ error: 'تعذر تحميل الدرس المحدد.' }, 404);

  const text = [plain(lesson.body || ''), plain(lesson.rule_text || '')].filter(Boolean).join('\n\n');
  if (text.length < 80) return json({ error: 'نص هذا الدرس قصير جدًا لتوليد امتحان منه. أضف محتوى للدرس أولًا.' }, 400);

  const count = clamp(Number(body?.count), 3, 25, 10);
  const mcq = clamp(Number(body?.mcq), 0, count, Math.round(count * 0.5));
  const tf = clamp(Number(body?.tf), 0, count, Math.round(count * 0.3));
  const fill = Math.max(0, count - mcq - tf);
  const difficulty = ['سهل', 'متوسط', 'صعب', 'مختلط'].includes(String(body?.difficulty)) ? String(body?.difficulty) : 'مختلط';

  const lessonTitle = String(lesson.title ?? '').slice(0, 160);
  const course: any = Array.isArray((lesson as any).courses) ? (lesson as any).courses[0] : (lesson as any).courses;
  const unit: any = Array.isArray((lesson as any).units) ? (lesson as any).units[0] : (lesson as any).units;

  const userText = [
    `الصف: ${course?.grade ?? 'غير محدد'} — المادة: ${course?.subject ?? 'اللغة العربية'}`,
    `الوحدة: ${unit?.title ?? '—'} — الدرس: ${lessonTitle}`,
    `عدد الأسئلة المطلوب: ${count} (اختيار من متعدد: ${mcq}، صح/خطأ: ${tf}، إكمال فراغ: ${fill})`,
    `مستوى الصعوبة: ${difficulty}`,
    '',
    'نص الدرس:',
    text.slice(0, 14000),
  ].join('\n');

  const parseModelJson = (raw: string) => {
    const cleaned = String(raw).trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
    try {
      return JSON.parse(cleaned);
    } catch {
      const start = cleaned.indexOf('{');
      const end = cleaned.lastIndexOf('}');
      if (start > -1 && end > start) {
        try {
          return JSON.parse(cleaned.slice(start, end + 1));
        } catch {
          return null;
        }
      }
      return null;
    }
  };

  const targets: { type: 'mcq' | 'true_false' | 'fill_blank'; total: number }[] = [
    { type: 'mcq', total: mcq },
    { type: 'true_false', total: tf },
    { type: 'fill_blank', total: fill },
  ];

  // ابدأ بالأسئلة المعتمدة والموثقة الموجودة بالفعل لهذا الدرس قبل توليد أسئلة جديدة.
  const { data: approvedRows } = await s.from('question_bank')
    .select('id,type,prompt,points,difficulty,skill,explanation,correct_option_position,accepted_answers')
    .eq('lesson_id', lessonId)
    .eq('status', 'approved')
    .eq('source_verified', true)
    .in('type', ['mcq','true_false','fill_blank'])
    .limit(count);
  const approvedIds = (approvedRows ?? []).map((row: any) => row.id);
  const { data: approvedOptions } = approvedIds.length
    ? await s.from('question_bank_options').select('question_id,position,label').in('question_id', approvedIds).order('position')
    : { data: [] as any[] };
  const approvedCandidates: any[] = (approvedRows ?? []).map((row: any) => ({
    type: row.type,
    prompt: row.prompt,
    options: (approvedOptions ?? []).filter((option: any) => option.question_id === row.id).map((option: any) => option.label),
    correct_option_position: row.correct_option_position ?? 1,
    accepted_answers: row.accepted_answers ?? [],
    points: Number(row.points) || 1,
    difficulty: row.difficulty === 'easy' ? 'سهل' : row.difficulty === 'hard' ? 'صعب' : 'متوسط',
    skill: row.skill ?? '',
    explanation: row.explanation ?? '',
    bank_question_id: row.id,
  })).filter((q: any) => q.prompt && (q.type === 'fill_blank' ? q.accepted_answers.length > 0 : q.options.length >= 2));
  // احترم توزيع الأنواع المطلوب؛ لا تستبدل أسئلة نوع بآخر لمجرد توفرها في البنك.
  const collected: any[] = targets.flatMap((target) =>
    approvedCandidates.filter((q) => q.type === target.type).slice(0, target.total)
  );
  let model = aiModel();
  try {
    for (let round = 0; round < 3; round += 1) {
      const missing = targets
        .map((target) => ({ type: target.type, left: target.total - collected.filter((q) => q.type === target.type).length }))
        .filter((target) => target.left > 0);
      if (!missing.length || collected.length >= count) break;
      for (const group of missing) {
        let left = Math.min(group.left, count - collected.length);
        while (left > 0) {
          const size = Math.min(3, left);
          const typeLabel = group.type === 'mcq' ? 'اختيار من متعدد (٤ خيارات)' : group.type === 'true_false' ? 'صح وخطأ' : 'إكمال فراغ';
          let got: any[] = [];
          for (let attempt = 0; attempt < 3 && !got.length; attempt += 1) {
            const ask = [
              `أنشئ ${size} ${size === 1 ? 'سؤالًا' : 'أسئلة'} من نوع «${typeLabel}» فقط من نص الدرس التالي.`,
              attempt === 0 ? '' : 'مهم: JSON مختصر فقط بلا أي نص خارجه، وشرح كل سؤال سطر واحد قصير.',
              '',
              userText,
            ].filter(Boolean).join('\n');
            let call;
            try {
              call = await callWorksheetModel({ system: SYSTEM, userText: ask, maxTokens: 4000, temperature: attempt === 0 ? 0.4 : 0.2 });
            } catch (error) {
              const busy = error instanceof AiError && error.status === 503;
              if (busy && attempt < 2) {
                await new Promise((r) => setTimeout(r, 3000 + attempt * 2000));
                call = await callWorksheetModel({ system: SYSTEM, userText: ask, maxTokens: 4000, temperature: 0.2 });
              } else {
                throw error;
              }
            }
            model = call.model;
            const parsed = parseModelJson(call.text);
            got = sanitizeQuestions(parsed).filter((q) => q.type === group.type).slice(0, size);
          }
          collected.push(...got);
          left -= size;
          if (collected.length >= count) break;
        }
      }
    }
    if (!collected.length) return json({ error: 'النموذج لم يُرجع أسئلة صالحة. جرّب مرة أخرى.', model }, 502);

    // كل سؤال مولّد يدخل البنك المركزي كمسودة؛ لا يُعتمد تلقائيًا لأن الاقتباس الحرفي
    // من كتاب الوزارة يحتاج مراجعة بشرية مستقلة قبل الاعتماد.
    const newlyGenerated = collected.slice(0, count).filter((q) => !q.bank_question_id);
    const bankQuestions = newlyGenerated.map((q) => ({
      grade: String(course?.grade ?? 'غير محدد'),
      subject: String(course?.subject ?? 'اللغة العربية'),
      lesson_id: lesson.id,
      lesson_title: lessonTitle,
      branch: String(q.skill ?? 'عام').slice(0, 100),
      type: q.type,
      prompt: q.prompt,
      points: q.points,
      difficulty: q.difficulty === 'سهل' ? 'easy' : q.difficulty === 'صعب' ? 'hard' : 'medium',
      skill: q.skill,
      explanation: q.explanation,
      grading_mode: q.type === 'fill_blank' ? 'auto_exact' : 'auto_option',
      correct_option_position: q.correct_option_position ?? null,
      accepted_answers: q.accepted_answers ?? [],
      source_verified: false,
      source_quote: q.source_quote && text.includes(q.source_quote) ? q.source_quote : '',
      status: 'draft',
      origin: 'ai',
      origin_ref: `ai:${lesson.id}:${crypto.randomUUID()}`,
      created_by: user.id,
    }));
    const { data: savedBank, error: bankError } = bankQuestions.length
      ? await s.from('question_bank').insert(bankQuestions).select('id')
      : { data: [] as any[], error: null };
    if (bankError || !savedBank || savedBank.length !== bankQuestions.length) {
      console.error('[exams-generate] bank save failed', bankError?.message ?? 'incomplete insert');
      return json({ error: 'تم توليد الأسئلة لكن تعذر حفظها في البنك المركزي. لم يتم تسليمها للنشر؛ حاول مرة أخرى.', code: 'bank_save_failed' }, 500);
    }
    const bankOptions = savedBank.flatMap((row: any, index: number) =>
      (newlyGenerated[index].options ?? []).map((label: string, optionIndex: number) => ({
        question_id: row.id, position: optionIndex + 1, label: String(label).slice(0, 500),
      }))
    );
    if (bankOptions.length) {
      const { error: optionsError } = await s.from('question_bank_options').insert(bankOptions);
      if (optionsError) {
        await s.from('question_bank').delete().in('id', savedBank.map((row: any) => row.id));
        console.error('[exams-generate] bank options save failed', optionsError.message);
        return json({ error: 'تعذر حفظ اختيارات الأسئلة في البنك المركزي. حاول مرة أخرى.', code: 'bank_options_save_failed' }, 500);
      }
    }
    const bankIds = savedBank.map((row: any) => row.id);
    let generatedIndex = 0;
    const questionsWithBankIds = collected.slice(0, count).map((q) => ({
      ...q,
      bank_question_id: q.bank_question_id ?? bankIds[generatedIndex++],
    }));
    return json({
      ok: true,
      model,
      bankUsed: questionsWithBankIds.filter((q) => !!q.bank_question_id && approvedIds.includes(q.bank_question_id)).length,
      bankSaved: bankIds.length,
      lesson: { id: lesson.id, title: lessonTitle, grade: course?.grade ?? null, subject: course?.subject ?? null },
      questions: questionsWithBankIds,
    });
  } catch (e) {
    const err = e instanceof AiError ? e : null;
    console.error('[exams-generate] failed', e instanceof Error ? e.message : 'unknown');
    const message = cleanAiMessage(err);
    return json({ error: message, code: err?.code ?? 'unknown', model: aiModel() }, err?.status && err.status >= 400 ? err.status : 502);
  }
}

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
{"questions":[{"type":"mcq","prompt":"نص السؤال","options":["خيار ١","خيار ٢","خيار ٣","خيار ٤"],"correct_option_position":1,"points":2,"difficulty":"سهل|متوسط|صعب","skill":"المهارة","explanation":"شرح مختصر للإجابة"}]}
القواعد:
- الأنواع المسموحة: mcq (اختيار من متعدد، ٤ خيارات، correct_option_position من ١ إلى ٤)، true_false (بدون خيارات، correct_option_position = ١ لصح أو ٢ لخطأ)، fill_blank (بدون خيارات، accepted_answers: مصفوفة صيغ الإجابة المقبولة، من غير تشكيل).
- كل سؤال له points و difficulty و skill و explanation.
- الأسئلة بالعربية الفصحى، ومطابقة لنص الدرس حرفيًا في معلوماتها.
- لا تكرر السؤال نفسه ولا تعِد صياغة سؤال آخر.`;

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

  try {
    let model = aiModel();
    let parsed: any = null;
    for (let attempt = 0; attempt < 2 && !parsed; attempt += 1) {
      const ask = attempt === 0
        ? userText
        : `${userText}\n\nمهم: أخرج JSON مختصرًا فقط بدون أي نص خارجه، واجعل الشرح في كل سؤال سطرًا واحدًا قصيرًا، والتزم بعدد الأسئلة المطلوب بالضبط.`;
      const call = await callWorksheetModel({ system: SYSTEM, userText: ask, maxTokens: 8000, temperature: attempt === 0 ? 0.4 : 0.2 });
      model = call.model;
      parsed = parseModelJson(call.text);
    }
    if (!parsed) return json({ error: 'إخراج النموذج لم يكن JSON صالحًا. جرّب مرة أخرى أو قلّل عدد الأسئلة.', model }, 502);
    const questions = sanitizeQuestions(parsed);
    if (!questions.length) return json({ error: 'النموذج لم يُرجع أسئلة صالحة. جرّب مرة أخرى أو قلّل عدد الأسئلة.' }, 502);
    return json({
      ok: true,
      model,
      lesson: { id: lesson.id, title: lessonTitle, grade: course?.grade ?? null, subject: course?.subject ?? null },
      questions,
    });
  } catch (e) {
    const err = e instanceof AiError ? e : null;
    if (!err) console.error('[exams-generate] failed', e instanceof Error ? e.message : 'unknown');
    return json({ error: err?.message || 'تعذر توليد الامتحان. حاول مرة أخرى.', model: aiModel() }, err?.status && err.status >= 400 ? err.status : 502);
  }
}

import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { isActive, isStaffProfile } from '@/lib/roles';
import { GRADES } from '@/lib/ar';
import { AiError, aiConfigured, aiEnabled, aiModel, aiProvider, callWorksheetModel } from '@/lib/worksheets/ai';
import { buildRepairText, buildUserText, systemPrompt } from '@/lib/worksheets/prompt';
import { normalizeWorksheet, parseModelJson } from '@/lib/worksheets/validate';
import { verifyWorksheet } from '@/lib/worksheets/verify';
import {
  ANSWER_SPACES,
  DIFFICULTIES,
  QUESTION_KINDS,
  WORKSHEET_TYPES,
  defaultMeta,
  defaultSettings,
  type GenerateRequest,
  type QuestionKind,
  type WorksheetMeta,
  type WorksheetSettings,
} from '@/lib/worksheets/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const json = (body: any, status = 200) => NextResponse.json(body, { status });

const clamp = (value: number, min: number, max: number, fallback: number) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

function sanitizeMeta(input: any): WorksheetMeta {
  const base = defaultMeta();
  const grade = String(input?.grade ?? '').trim();
  const branch = String(input?.branch ?? '').trim().slice(0, 60);
  return {
    grade: GRADES.includes(grade as (typeof GRADES)[number]) ? grade : base.grade,
    subject: String(input?.subject ?? base.subject).trim().slice(0, 60) || base.subject,
    branch: branch || base.branch,
    lesson: String(input?.lesson ?? '').trim().slice(0, 160),
    title: String(input?.title ?? '').trim().slice(0, 160),
    teacherName: String(input?.teacherName ?? base.teacherName).trim().slice(0, 80) || base.teacherName,
    term: String(input?.term ?? base.term).trim().slice(0, 60) || base.term,
  };
}

function sanitizeSettings(input: any): WorksheetSettings {
  const base = defaultSettings();
  const type = String(input?.type ?? base.type);
  const difficulty = String(input?.difficulty ?? base.difficulty);
  const answerSpace = String(input?.answerSpace ?? base.answerSpace);
  const kinds = Array.isArray(input?.kinds)
    ? input.kinds.map((kind: unknown) => String(kind)).filter((kind: string) => (QUESTION_KINDS as Record<string, string>)[kind])
    : base.kinds;
  return {
    type: (Object.keys(WORKSHEET_TYPES).includes(type) ? type : base.type) as WorksheetSettings['type'],
    count: Math.round(clamp(Number(input?.count), 1, 40, base.count)),
    difficulty: (Object.keys(DIFFICULTIES).includes(difficulty) ? difficulty : base.difficulty) as WorksheetSettings['difficulty'],
    minutes: Math.round(clamp(Number(input?.minutes), 1, 300, base.minutes)),
    totalMarks: Math.round(clamp(Number(input?.totalMarks), 1, 300, base.totalMarks) * 2) / 2,
    kinds: (kinds.length ? kinds : base.kinds) as QuestionKind[],
    answerSpace: (Object.keys(ANSWER_SPACES).includes(answerSpace) ? answerSpace : base.answerSpace) as WorksheetSettings['answerSpace'],
    sourceOnly: input?.sourceOnly !== false,
  };
}

export async function POST(request: Request) {
  const { user, profile } = await session();
  if (!user || !profile) return json({ error: 'يجب تسجيل الدخول أولًا.' }, 401);
  if (!isActive(profile) || !isStaffProfile(profile)) return json({ error: '«ورقتي جاهزة» متاحة للمعلمين والإدارة فقط.' }, 403);

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'طلب غير صالح.' }, 400);
  }

  const meta = sanitizeMeta(body?.meta);
  const settings = sanitizeSettings(body?.settings);
  const text = String(body?.source?.text ?? '').trim().slice(0, 20000);
  const images = Array.isArray(body?.source?.images)
    ? body.source.images
        .filter((image: any) => typeof image?.dataUrl === 'string' && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(image.dataUrl))
        .slice(0, 6)
        .map((image: any) => ({ mime: String(image.mime ?? 'image/jpeg'), dataUrl: String(image.dataUrl) }))
    : [];
  if (!text && !images.length) {
    return json({ error: 'ارفع صورة أو ملفًا من المنهج، أو اكتب النص التعليمي أولًا.' }, 400);
  }
  const totalImageBytes = images.reduce((sum: number, image: any) => sum + image.dataUrl.length, 0);
  if (totalImageBytes > 3_600_000) {
    return json({ error: 'حجم الصور أكبر من الحد المسموح. ارفع عدد صفحات أقل (٤ صفحات كحد أقصى) أو صورًا أوضح وأصغر.' }, 413);
  }
  if (!aiEnabled()) {
    return json({ error: 'التوليد بالذكاء الاصطناعي مقفول حاليًا. تقدر تعمل الورقة يدويًا وتضيف الأسئلة بنفسك، والطباعة والحفظ شغالين عادي.', code: 'ai_disabled' }, 503);
  }
  if (!aiConfigured()) {
    return json({ error: 'خدمة الذكاء الاصطناعي غير مضبوطة على السيرفر. راسل الإدارة لضبط المفتاح.', code: 'not_configured' }, 503);
  }

  const mode = body?.mode === 'single' ? 'single' : 'full';
  const existing = Array.isArray(body?.existing)
    ? body.existing
        .filter((question: any) => question?.prompt)
        .slice(0, 40)
        .map((question: any) => ({
          kind: ((QUESTION_KINDS as Record<string, string>)[String(question.kind)] ? question.kind : 'short_answer') as QuestionKind,
          prompt: String(question.prompt).slice(0, 600),
        }))
    : [];
  const singleKind = (QUESTION_KINDS as Record<string, string>)[String(body?.singleKind)]
    ? (String(body.singleKind) as QuestionKind)
    : undefined;

  const req: GenerateRequest = {
    meta,
    settings: mode === 'single' ? { ...settings, count: 1 } : settings,
    source: { text, images, files: Array.isArray(body?.source?.files) ? body.source.files.slice(0, 8).map((name: unknown) => String(name).slice(0, 120)) : [], pages: Number(body?.source?.pages) || images.length },
    mode,
    existing,
    singleKind,
    hint: String(body?.hint ?? '').slice(0, 500),
  };

  try {
    const first = await callWorksheetModel({
      system: systemPrompt(),
      userText: buildUserText(req),
      images,
      maxTokens: mode === 'single' ? 1600 : 8000,
      temperature: mode === 'single' ? 0.7 : 0.45,
    });

    let raw: any;
    try {
      raw = parseModelJson(first.text);
    } catch (parseError) {
      const repair = await callWorksheetModel({
        system: systemPrompt(),
        userText: buildRepairText(first.text, parseError instanceof Error ? parseError.message : 'خطأ في الصيغة'),
        maxTokens: mode === 'single' ? 1600 : 8000,
        temperature: 0.2,
      });
      raw = parseModelJson(repair.text);
    }

    const { worksheet, warnings } = normalizeWorksheet(raw, req, first.model);
    // مرحلة ثانية: توثيق المصدر ومراجعة كل إجابة على المقطع المصدر فقط.
    const verified = await verifyWorksheet(worksheet, text);
    if (mode === 'single') {
      const question = verified.worksheet.questions[0];
      return json({ question, warnings: [...warnings, ...verified.warnings], model: first.model });
    }
    return json({ worksheet: verified.worksheet, warnings: [...warnings, ...verified.warnings], model: first.model });
  } catch (error) {
    if (error instanceof AiError) {
      const message = error.code === 'not_configured'
        ? 'خدمة الذكاء الاصطناعي غير مضبوطة على السيرفر.'
        : error.code === 'timeout'
          ? 'التوليد خد وقتًا أطول من المسموح. جرّب عدد أسئلة أقل أو صفحة واحدة من المصدر.'
          : error.code === 'rate_limited'
            ? 'خدمة التوليد المجانية وصلت حد الطلبات دلوقتي. استنى دقيقة وحاول تاني، أو قلّل عدد الأسئلة.'
            : error.code === 'blocked'
              ? 'المحتوى المرفوع اترفض من خدمة التوليد. جرّب صفحة أوضح أو نص مختلف.'
              : 'تعذر توليد الورقة من خدمة الذكاء الاصطناعي. حاول مرة أخرى بعد لحظات.';
      console.error('[worksheets:generate]', error.code, error.message);
      return json({ error: message, code: error.code, detail: error.message.slice(0, 300) }, error.status);
    }
    const message = error instanceof Error ? error.message : 'خطأ غير معروف';
    console.error('[worksheets:generate] failed', message);
    return json({ error: `تعذر تجهيز الورقة: ${message.slice(0, 240)}`, code: 'invalid_output' }, 502);
  }
}

export async function GET() {
  return json({ ready: aiConfigured(), aiEnabled: aiEnabled(), provider: aiProvider(), model: aiModel() });
}

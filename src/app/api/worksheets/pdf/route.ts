import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { isActive, isStaffProfile } from '@/lib/roles';
import { renderWorksheetPdf, sanitizeText, type WorksheetPdfVariant } from '@/lib/worksheets/pdf';
import type { Worksheet } from '@/lib/worksheets/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const json = (body: any, status = 200) => NextResponse.json(body, { status });

/** تقليم الحقول النصية قبل الرسم حتى لا يتحول طلب ضخم إلى ملف PDF ضخم. */
function trimWorksheet(input: any): Worksheet | null {
  if (!input || typeof input !== 'object') return null;
  const meta = input.meta;
  const settings = input.settings;
  const questions = input.questions;
  if (!meta || !settings || !Array.isArray(questions)) return null;
  if (questions.length === 0 || questions.length > 60) return null;
  const str = (value: unknown, max = 400) => sanitizeText(String(value ?? '')).slice(0, max);
  const num = (value: unknown, fallback = 0) => (Number.isFinite(Number(value)) ? Number(value) : fallback);
  return {
    meta: {
      grade: str(meta.grade, 60),
      subject: str(meta.subject, 60),
      branch: str(meta.branch, 60),
      lesson: str(meta.lesson, 160),
      title: str(meta.title, 160),
      teacherName: str(meta.teacherName, 80),
      term: str(meta.term, 60),
    },
    settings: {
      type: settings.type,
      count: num(settings.count, questions.length),
      difficulty: settings.difficulty,
      minutes: num(settings.minutes, 30),
      totalMarks: num(settings.totalMarks, 20),
      kinds: Array.isArray(settings.kinds) ? settings.kinds.slice(0, 12) : [],
      answerSpace: settings.answerSpace,
      sourceOnly: Boolean(settings.sourceOnly),
    },
    questions: questions.slice(0, 60).map((question: any, index: number) => ({
      id: str(question?.id, 80) || `q-${index + 1}`,
      kind: question?.kind,
      prompt: str(question?.prompt, 1200),
      options: Array.isArray(question?.options) ? question.options.slice(0, 6).map((option: unknown) => str(option, 300)) : [],
      answer: str(question?.answer, 800),
      accepted: Array.isArray(question?.accepted) ? question.accepted.slice(0, 8).map((item: unknown) => str(item, 200)) : [],
      explanation: str(question?.explanation, 800),
      marks: num(question?.marks, 1),
      difficulty: question?.difficulty ?? 'medium',
      topic: str(question?.topic, 80),
      answerLines: Math.min(10, Math.max(0, Math.round(num(question?.answerLines, 0)))),
    })),
    source: {
      mode: 'text',
      excerpt: '',
      files: [],
      pages: 0,
      chars: 0,
    },
    generatedAt: str(input.generatedAt, 40),
    model: str(input.model, 60),
    notes: [],
  } as Worksheet;
}

const fileName = (worksheet: Worksheet, variant: WorksheetPdfVariant) => {
  const base = worksheet.meta.lesson || worksheet.meta.title || 'ورقة-عمل';
  const clean = sanitizeText(base).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-').slice(0, 60) || 'ورقة-عمل';
  return variant === 'key' ? `نموذج-الإجابة-${clean}.pdf` : `ورقة-الطالب-${clean}.pdf`;
};

export async function POST(request: Request) {
  const { user, profile } = await session();
  if (!user) return json({ error: 'يجب تسجيل الدخول أولًا.' }, 401);
  if (!isActive(profile) || !isStaffProfile(profile)) return json({ error: 'تحميل ملف PDF متاح للمعلمين والإدارة فقط.' }, 403);

  let body: any = null;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'طلب غير صالح.' }, 400);
  }

  const worksheet = trimWorksheet(body?.worksheet);
  if (!worksheet) return json({ error: 'الورقة غير مكتملة أو مافيهاش أسئلة.' }, 400);
  const variant: WorksheetPdfVariant = body?.variant === 'key' ? 'key' : 'student';

  // العلامة المائية: اسم المعلم في نسخة المعلم، واسم الطالب لو الطالب هو اللي بيحمّل نسخته، وإلا اسم الأكاديمية.
  const profileName = String((profile as any)?.full_name ?? (profile as any)?.name ?? '').trim();
  const watermark = variant === 'key'
    ? (worksheet.meta.teacherName || 'عباس أكاديمي')
    : (isStaffProfile(profile) ? 'عباس أكاديمي' : (profileName || 'عباس أكاديمي'));

  try {
    const pdf = await renderWorksheetPdf(worksheet, variant, { watermark });
    const name = fileName(worksheet, variant);
    return new NextResponse(Buffer.from(pdf), {
      status: 200,
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': `attachment; filename="worksheet-${variant}.pdf"; filename*=UTF-8''${encodeURIComponent(name)}`,
        'content-length': String(pdf.byteLength),
        'cache-control': 'no-store',
      },
    });
  } catch (error) {
    console.error('worksheet pdf failed', error);
    return json({ error: 'تعذر تجهيز ملف PDF. جرّب تاني بعد لحظة.' }, 500);
  }
}

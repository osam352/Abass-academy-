import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { isActive, isStaffProfile } from '@/lib/roles';
import { buildWorksheetDocx, docxFileName, type DocxVariant } from '@/lib/worksheets/docx';
import type { Worksheet } from '@/lib/worksheets/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const json = (body: any, status = 200) => NextResponse.json(body, { status });

export async function POST(request: Request) {
  const { user, profile } = await session();
  if (!user || !profile) return json({ error: 'يجب تسجيل الدخول أولًا.' }, 401);
  if (!isActive(profile) || !isStaffProfile(profile)) return json({ error: 'تصدير Word متاح للمعلمين والإدارة فقط.' }, 403);

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'طلب غير صالح.' }, 400);
  }

  const worksheet = body?.worksheet as Worksheet | undefined;
  const variant: DocxVariant = body?.variant === 'key' ? 'key' : 'student';
  if (!worksheet || !Array.isArray(worksheet.questions) || !worksheet.questions.length) {
    return json({ error: 'مفيش ورقة لتصديرها.' }, 400);
  }
  if (worksheet.questions.length > 60) return json({ error: 'عدد الأسئلة أكبر من المسموح في ملف واحد.' }, 400);

  try {
    const bytes = buildWorksheetDocx(worksheet, variant);
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(docxFileName(worksheet, variant))}`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('[worksheets-docx] failed', error instanceof Error ? error.message : 'unknown');
    return json({ error: 'تعذر إنشاء ملف Word. حاول مرة أخرى.' }, 500);
  }
}

import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { isActive, isStaffProfile } from '@/lib/roles';
import { db } from '@/lib/supabase';
import { RESOURCE_BUCKET, loadWorksheet, pathsFor } from '@/lib/worksheets/store';
import { renderWorksheetPdf } from '@/lib/worksheets/pdf';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: { id: string } }) {
  const { user, profile } = await session();
  if (!user || !profile) return NextResponse.json({ error: 'يجب تسجيل الدخول أولًا.' }, { status: 401 });
  if (!isActive(profile) || !isStaffProfile(profile)) {
    // الطالب لا يصل إلى نموذج الإجابة أبدًا، وحتى نسخة الطالب تُقرأ من المكتبة وليس من هنا.
    return NextResponse.json({ error: 'هذا الملف متاح للمعلمين فقط.' }, { status: 403 });
  }
  const variant = new URL(request.url).searchParams.get('variant') === 'key' ? 'key' : 'student';
  const path = variant === 'key' ? pathsFor(params.id).key : pathsFor(params.id).student;
  const supabase = db();
  const { data: resource } = await supabase.from('resources').select('id,title,status').eq('id', params.id).maybeSingle();
  if (!resource) return NextResponse.json({ error: 'الورقة غير موجودة.' }, { status: 404 });
  const fileName = `${variant === 'key' ? 'نموذج-الإجابة' : 'ورقة-عمل'}-${params.id.slice(0, 8)}.pdf`;
  // الورقة تُحفظ كـMarkdown في التخزين؛ نعيد بناء بياناتها ونصدّرها PDF حقيقي بدل تنزيل نص خام.
  try {
    const { worksheet } = await loadWorksheet(supabase, params.id);
    if (worksheet) {
      const bytes = await renderWorksheetPdf(worksheet, variant, {
        watermark: String((profile as any)?.full_name ?? '') || undefined,
      });
      return new NextResponse(Buffer.from(bytes), {
        headers: {
          'content-type': 'application/pdf',
          'content-disposition': `attachment; filename="worksheet-${params.id.slice(0, 8)}-${variant}.pdf"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
          'cache-control': 'no-store',
        },
      });
    }
  } catch (error) {
    console.error('[worksheets:file:pdf]', error instanceof Error ? error.message : 'unknown');
  }
  const { data: signed, error } = await supabase.storage.from(RESOURCE_BUCKET).createSignedUrl(path, 3600, {
    download: `${variant === 'key' ? 'نموذج-الإجابة' : 'ورقة'}-${params.id.slice(0, 8)}.md`,
  });
  if (error || !signed?.signedUrl) return NextResponse.json({ error: 'تعذر تجهيز رابط التنزيل.' }, { status: 500 });
  return NextResponse.redirect(signed.signedUrl);
}

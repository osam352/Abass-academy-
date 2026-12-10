import { NextResponse } from 'next/server';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  await requireStaff();
  try {
    const body = await request.json();
    const title = String(body?.title ?? '').trim().slice(0, 160);
    const description = String(body?.description ?? '').trim().slice(0, 1000);
    const content = String(body?.content ?? '').trim();
    if (title.length < 2 || content.length < 30) {
      return NextResponse.json({ error: 'العنوان والمحتوى مطلوبان، ويجب ألا يقل المحتوى عن 30 حرفًا.' }, { status: 400 });
    }
    const supabase = db();
    const { data: resource, error: readError } = await supabase.from('resources').select('id,file_path,status').eq('id', params.id).maybeSingle();
    if (readError || !resource?.file_path || !resource.file_path.toLowerCase().endsWith('.md')) {
      return NextResponse.json({ error: 'الملف غير موجود أو لا يمكن تعديله.' }, { status: 404 });
    }
    const upload = await supabase.storage.from('resources').upload(
      resource.file_path,
      new Blob([content], { type: 'text/markdown;charset=utf-8' }),
      { contentType: 'text/markdown', upsert: true }
    );
    if (upload.error) return NextResponse.json({ error: 'تعذر حفظ محتوى الملف.' }, { status: 500 });
    const { error: updateError } = await supabase.from('resources').update({ title, description }).eq('id', params.id);
    if (updateError) return NextResponse.json({ error: 'تم تحديث المحتوى لكن تعذر تحديث بيانات الملف.' }, { status: 500 });
    return NextResponse.json({ ok: true, id: params.id, status: resource.status });
  } catch (error) {
    if (error instanceof Error && error.message.includes('NEXT_REDIRECT')) throw error;
    return NextResponse.json({ error: 'حدث خطأ أثناء حفظ التعديلات.' }, { status: 500 });
  }
}

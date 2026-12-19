import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { isActive, isStaffProfile } from '@/lib/roles';
import { db } from '@/lib/supabase';
import { RESOURCE_BUCKET, pathsFor } from '@/lib/worksheets/store';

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
  const { data: signed, error } = await supabase.storage.from(RESOURCE_BUCKET).createSignedUrl(path, 3600, {
    download: `${variant === 'key' ? 'نموذج-الإجابة' : 'ورقة'}-${params.id.slice(0, 8)}.md`,
  });
  if (error || !signed?.signedUrl) return NextResponse.json({ error: 'تعذر تجهيز رابط التنزيل.' }, { status: 500 });
  return NextResponse.redirect(signed.signedUrl);
}

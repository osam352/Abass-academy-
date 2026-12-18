import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { isActive, isAdminProfile, isStaffProfile } from '@/lib/roles';
import { db } from '@/lib/supabase';
import { RESOURCE_BUCKET, loadWorksheet, pathsFor } from '@/lib/worksheets/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (body: any, status = 200) => NextResponse.json(body, { status });

async function guard() {
  const { user, profile } = await session();
  if (!user || !profile) return { error: json({ error: 'يجب تسجيل الدخول أولًا.' }, 401) };
  if (!isActive(profile) || !isStaffProfile(profile)) return { error: json({ error: 'هذه الورقة متاحة للمعلمين فقط.' }, 403) };
  return { user, profile };
}

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const guarded = await guard();
  if ('error' in guarded) return guarded.error;
  const supabase = db();
  const { worksheet, resource } = await loadWorksheet(supabase, params.id);
  if (!resource) return json({ error: 'الورقة غير موجودة.' }, 404);
  if (!worksheet) return json({ error: 'لا يوجد ملف بيانات لهذه الورقة (ورقة قديمة أو ملف مكتبة عادي).', resource }, 404);
  return json({ worksheet, resource });
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const guarded = await guard();
  if ('error' in guarded) return guarded.error;
  const { user, profile } = guarded;
  const supabase = db();
  const { data: resource } = await supabase.from('resources').select('id,uploaded_by').eq('id', params.id).maybeSingle();
  if (!resource) return json({ error: 'الورقة غير موجودة.' }, 404);
  if (!isAdminProfile(profile) && resource.uploaded_by && resource.uploaded_by !== user.id) {
    return json({ error: 'لا يمكنك حذف ورقة أنشأها معلم آخر.' }, 403);
  }
  const paths = pathsFor(params.id);
  await supabase.storage.from(RESOURCE_BUCKET).remove([paths.student, paths.key, paths.data]);
  const { error } = await supabase.from('resources').delete().eq('id', params.id);
  if (error) return json({ error: `تعذر حذف الورقة: ${error.message}` }, 500);
  return json({ ok: true });
}

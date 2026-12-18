import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { isActive, isAdminProfile, isStaffProfile } from '@/lib/roles';
import { db } from '@/lib/supabase';
import { assertWorksheet, saveWorksheet } from '@/lib/worksheets/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (body: any, status = 200) => NextResponse.json(body, { status });

export async function POST(request: Request) {
  const { user, profile } = await session();
  if (!user || !profile) return json({ error: 'يجب تسجيل الدخول أولًا.' }, 401);
  if (!isActive(profile) || !isStaffProfile(profile)) return json({ error: 'الحفظ في المكتبة متاح للمعلمين والإدارة فقط.' }, 403);

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'طلب غير صالح.' }, 400);
  }

  let worksheet;
  try {
    worksheet = assertWorksheet(body?.worksheet);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'بيانات الورقة غير صالحة.' }, 400);
  }
  const status = body?.status === 'published' ? 'published' : 'draft';
  const id = typeof body?.id === 'string' && body.id.trim() ? body.id.trim() : undefined;

  const supabase = db();
  if (id) {
    const { data: existing } = await supabase.from('resources').select('id,uploaded_by,kind').eq('id', id).maybeSingle();
    if (!existing) return json({ error: 'الورقة غير موجودة.' }, 404);
    if (!isAdminProfile(profile) && existing.uploaded_by && existing.uploaded_by !== user.id) {
      return json({ error: 'لا يمكنك تعديل ورقة أنشأها معلم آخر.' }, 403);
    }
    if (!['worksheet', 'exam', 'revision'].includes(String(existing.kind))) {
      return json({ error: 'هذا الملف ليس ورقة من «ورقتي جاهزة».' }, 400);
    }
  }

  try {
    const result = await saveWorksheet(supabase, { worksheet, status, id, userId: user.id });
    return json({ ok: true, ...result, status });
  } catch (error) {
    console.error('[worksheets:save]', error instanceof Error ? error.message : 'unknown');
    return json({ error: `تعذر الحفظ في المكتبة: ${error instanceof Error ? error.message : 'خطأ غير معروف'}` }, 500);
  }
}

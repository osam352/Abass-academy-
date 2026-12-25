import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { isActive, isStaffProfile } from '@/lib/roles';
import { db } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type DbError = { code?: string; message?: string } | null;

const isMissingTable = (error: DbError) =>
  !!error && (error.code === '42P01' || /motion_projects/i.test(error.message || '') && /does not exist/i.test(error.message || ''));

async function guard() {
  const { user, profile } = await session();
  if (!user || !profile || !isActive(profile)) return { error: NextResponse.json({ error: 'سجّل الدخول بحساب نشط أولًا.' }, { status: 401 }) };
  if (!isStaffProfile(profile)) return { error: NextResponse.json({ error: 'ليس لديك صلاحية استخدام الاستوديو.' }, { status: 403 }) };
  return { user, profile };
}

export async function GET() {
  try {
    const auth = await guard();
    if (auth.error) return auth.error;
    const { data, error } = await db()
      .from('motion_projects')
      .select('id,title,style,ratio,data,updated_at')
      .eq('owner_id', auth.user!.id)
      .order('updated_at', { ascending: false })
      .limit(50);
    if (isMissingTable(error)) return NextResponse.json({ available: false, projects: [], note: 'جدول المشاريع لم يُطبَّق بعد.' });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ available: true, projects: data ?? [] });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'حدث خطأ غير متوقع.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await guard();
    if (auth.error) return auth.error;
    const body = await request.json();
    const title = String(body.title || '').trim().slice(0, 160) || 'مشروع بدون عنوان';
    const style = ['cinematic', 'blackboard', 'story'].includes(String(body.style)) ? String(body.style) : 'cinematic';
    const ratio = ['16:9', '9:16'].includes(String(body.ratio)) ? String(body.ratio) : '16:9';
    const data = body.data && typeof body.data === 'object' && !Array.isArray(body.data) ? body.data : null;
    if (!data || !Array.isArray(data.scenes) || data.scenes.length < 1 || data.scenes.length > 100) {
      return NextResponse.json({ error: 'بيانات المشاهد غير صالحة؛ يجب أن يحتوي المشروع على 1 إلى 100 مشهد.' }, { status: 400 });
    }
    if (JSON.stringify(data).length > 400_000) return NextResponse.json({ error: 'المشروع أكبر من الحد المسموح.' }, { status: 413 });

    const s = db();
    const id = typeof body.id === 'string' && /^[0-9a-f-]{36}$/i.test(body.id) ? body.id : null;
    if (id) {
      const { data: updated, error } = await s
        .from('motion_projects')
        .update({ title, style, ratio, data, updated_at: new Date().toISOString() })
        .eq('id', id)
        .eq('owner_id', auth.user!.id)
        .select('id,title,style,ratio,data,updated_at')
        .maybeSingle();
      if (isMissingTable(error)) return NextResponse.json({ available: false, error: 'جدول المشاريع لم يُطبَّق بعد.' }, { status: 200 });
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      if (!updated) return NextResponse.json({ error: 'لم يتم العثور على المشروع أو لا تملك صلاحية تعديله.' }, { status: 404 });
      return NextResponse.json({ available: true, project: updated });
    }
    const { data: created, error } = await s
      .from('motion_projects')
      .insert({ owner_id: auth.user!.id, title, style, ratio, data })
      .select('id,title,style,ratio,data,updated_at')
      .maybeSingle();
    if (isMissingTable(error)) return NextResponse.json({ available: false, error: 'جدول المشاريع لم يُطبَّق بعد.' }, { status: 200 });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ available: true, project: created });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'حدث خطأ غير متوقع.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await guard();
    if (auth.error) return auth.error;
    const id = new URL(request.url).searchParams.get('id') || '';
    if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'معرّف المشروع غير صحيح.' }, { status: 400 });
    const { data: deleted, error } = await db()
      .from('motion_projects')
      .delete()
      .eq('id', id)
      .eq('owner_id', auth.user!.id)
      .select('id')
      .maybeSingle();
    if (isMissingTable(error)) return NextResponse.json({ available: false, deleted: false });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!deleted) return NextResponse.json({ error: 'لم يتم العثور على المشروع أو لا تملك صلاحية حذفه.' }, { status: 404 });
    return NextResponse.json({ available: true, deleted: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'حدث خطأ غير متوقع.' }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (body: any, status = 200) => NextResponse.json(body, { status });

const STATUSES = ['open', 'in_progress', 'done', 'canceled'] as const;
type TaskStatus = (typeof STATUSES)[number];

/** عميل بمفتاح الخدمة: الجدول مقفول بـ RLS، والوصول كله من السيرفر. */
function serverClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function authorized(request: Request): boolean {
  const expected = (process.env.TASKS_API_TOKEN || '').trim();
  if (!expected) return false;
  const header = request.headers.get('authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  const given = match ? match[1].trim() : '';
  if (!given || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

const clean = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);

/** POST /api/tasks — إضافة أو تحديث مهمة (upsert على id اللي بيجي من العميل). */
export async function POST(request: Request) {
  if (!authorized(request)) return json({ error: 'غير مصرح: توكن غير صالح أو غير مضبوط على السيرفر.' }, 401);
  const s = serverClient();
  if (!s) return json({ error: 'السيرفر غير مضبوط: مفتاح الخدمة (SUPABASE_SERVICE_ROLE_KEY) غير موجود.' }, 503);

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'طلب غير صالح.' }, 400);
  }

  const id = clean(body?.id, 40);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return json({ error: 'id المهمة مطلوب ويجب أن يكون UUID.' }, 400);
  const title = clean(body?.title, 300);
  if (!title) return json({ error: 'اكتب عنوان المهمة.' }, 400);
  const status = STATUSES.includes(clean(body?.status, 20) as TaskStatus) ? (clean(body?.status, 20) as TaskStatus) : 'open';
  const dueDate = clean(body?.due_date, 10);
  if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return json({ error: 'صيغة التاريخ يجب أن تكون YYYY-MM-DD.' }, 400);

  const row = {
    id,
    title,
    note: clean(body?.note, 4000),
    due_date: dueDate || null,
    assignee: clean(body?.assignee, 80) || 'main',
    status,
    source: clean(body?.source, 60) || 'osama-ai',
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await s.from('app_tasks').upsert(row, { onConflict: 'id' }).select('*').single();
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true, task: data }, 201);
}

/** GET /api/tasks — كل المهام بكل الحالات، و?status=open لتضييق النتيجة. */
export async function GET(request: Request) {
  if (!authorized(request)) return json({ error: 'غير مصرح: توكن غير صالح أو غير مضبوط على السيرفر.' }, 401);
  const s = serverClient();
  if (!s) return json({ error: 'السيرفر غير مضبوط: مفتاح الخدمة (SUPABASE_SERVICE_ROLE_KEY) غير موجود.' }, 503);

  const url = new URL(request.url);
  const wanted = clean(url.searchParams.get('status'), 20);
  let query = s.from('app_tasks').select('*').order('created_at', { ascending: true }).limit(500);
  if (wanted && STATUSES.includes(wanted as TaskStatus)) query = query.eq('status', wanted);

  const { data, error } = await query;
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true, count: data?.length ?? 0, tasks: data ?? [] });
}

/** PATCH /api/tasks — تغيير حالة مهمة (أو تعديل عنوانها/ملاحظتها). */
export async function PATCH(request: Request) {
  if (!authorized(request)) return json({ error: 'غير مصرح: توكن غير صالح أو غير مضبوط على السيرفر.' }, 401);
  const s = serverClient();
  if (!s) return json({ error: 'السيرفر غير مضبوط: مفتاح الخدمة (SUPABASE_SERVICE_ROLE_KEY) غير موجود.' }, 503);

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'طلب غير صالح.' }, 400);
  }

  const id = clean(body?.id, 40);
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: 'رقم المهمة غير صحيح.' }, 400);

  const patch: Record<string, unknown> = {};
  const status = clean(body?.status, 20);
  if (status) {
    if (!STATUSES.includes(status as TaskStatus)) return json({ error: 'الحالة يجب أن تكون open أو in_progress أو done أو canceled.' }, 400);
    patch.status = status;
  }
  if (body?.title !== undefined) patch.title = clean(body.title, 300);
  if (body?.note !== undefined) patch.note = clean(body.note, 4000);
  if (body?.assignee !== undefined) patch.assignee = clean(body.assignee, 80);
  if (!Object.keys(patch).length) return json({ error: 'لا يوجد أي تغيير في الطلب.' }, 400);

  const { data, error } = await s.from('app_tasks').update(patch).eq('id', id).select('*').maybeSingle();
  if (error) return json({ error: error.message }, 500);
  if (!data) return json({ error: 'المهمة غير موجودة.' }, 404);
  return json({ ok: true, task: data });
}

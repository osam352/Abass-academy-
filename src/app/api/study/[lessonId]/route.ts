import { NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { session } from '@/lib/auth';
import { isActive } from '@/lib/roles';
import { buildStages, type StudyQuestion, type StudyType } from '@/lib/study/path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (body: any, status = 200) => NextResponse.json(body, { status });

/** عميل بمفتاح الخدمة: أسئلة البنك مقفولة على الطالب بـRLS، فالسيرفر هو اللي يقرأها ويبعتها بدون إجابات. */
export function serverClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function GET(_request: Request, { params }: { params: { lessonId: string } }) {
  const { user, profile } = await session();
  if (!user || !profile) return json({ error: 'يجب تسجيل الدخول أولًا.' }, 401);
  if (!isActive(profile)) return json({ error: 'حسابك لسه بانتظار التفعيل.' }, 403);

  const lessonId = String(params.lessonId || '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(lessonId)) return json({ error: 'درس غير صالح.' }, 400);

  const s = serverClient();
  if (!s) return json({ error: 'السيرفر غير مضبوط: مفتاح الخدمة غير موجود.' }, 503);

  const { data: lesson } = await s.from('lessons').select('id,title,body,description,status').eq('id', lessonId).maybeSingle();
  if (!lesson || String(lesson.status) !== 'published') return json({ error: 'الدرس غير متاح.' }, 404);

  const { data, error } = await s
    .from('question_bank')
    .select('id,type,prompt,points,options:question_bank_options(position,label)')
    .eq('status', 'approved')
    .eq('lesson_id', lessonId)
    .limit(200);
  if (error) return json({ error: 'تعذر قراءة أسئلة الدرس: ' + error.message }, 500);

  const rows: StudyQuestion[] = (data ?? []).map((row: any) => ({
    id: String(row.id),
    type: (['mcq', 'true_false', 'fill_blank'].includes(String(row.type)) ? row.type : 'mcq') as StudyType,
    prompt: String(row.prompt ?? ''),
    options: (Array.isArray(row.options) ? row.options : [])
      .slice()
      .sort((a: any, b: any) => Number(a.position) - Number(b.position))
      .map((option: any) => String(option.label)),
    points: Number(row.points) || 2,
  }));

  const stages = buildStages(rows.filter((row) => row.prompt.trim().length > 0));
  return json({
    lesson: {
      id: lesson.id,
      title: lesson.title,
      excerpt: String(lesson.body || lesson.description || '').replace(/\s+/g, ' ').trim().slice(0, 900),
    },
    stages,
    total: stages.reduce((sum, stage) => sum + stage.questions.length, 0),
  });
}

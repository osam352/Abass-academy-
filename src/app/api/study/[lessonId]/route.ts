import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { isActive } from '@/lib/roles';
import { db } from '@/lib/supabase';
import { buildStages, type StudyQuestion, type StudyType } from '@/lib/study/path';
import { serverClient } from '@/lib/study/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (body: any, status = 200) => NextResponse.json(body, { status });

const shape = (row: any): StudyQuestion => ({
  id: String(row.id),
  type: (['mcq', 'true_false', 'fill_blank'].includes(String(row.type)) ? row.type : 'mcq') as StudyType,
  prompt: String(row.prompt ?? ''),
  options: (Array.isArray(row.options) ? row.options : [])
    .slice()
    .sort((a: any, b: any) => Number(a.position) - Number(b.position))
    .map((option: any) => String(option.label)),
  points: Number(row.points) || 2,
});

export async function GET(_request: Request, { params }: { params: { lessonId: string } }) {
  const { user, profile } = await session();
  if (!user || !profile) return json({ error: 'يجب تسجيل الدخول أولًا.' }, 401);
  if (!isActive(profile)) return json({ error: 'حسابك لسه بانتظار التفعيل.' }, 403);

  const lessonId = String(params.lessonId || '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(lessonId)) return json({ error: 'درس غير صالح.' }, 400);

  const s = db();

  // المسار الأساسي: دالة القاعدة (0035) — بترجّع السؤال والخيارات بدون أي إجابة، وشغالة للطالب.
  const rpc = await s.rpc('study_questions', { p_lesson: lessonId });
  let rows: any[] = [];
  if (!rpc.error && Array.isArray(rpc.data)) {
    rows = rpc.data as any[];
  } else {
    // احتياطي قبل تطبيق 0035: مفتاح الخدمة على السيرفر، أو جلسة المعلم.
    const admin = serverClient() ?? s;
    const { data, error } = await admin
      .from('question_bank')
      .select('id,type,prompt,points,options:question_bank_options(position,label)')
      .eq('status', 'approved')
      .eq('lesson_id', lessonId)
      .limit(200);
    if (error) return json({ error: 'تعذر قراءة أسئلة الدرس: ' + error.message }, 500);
    rows = (data ?? []) as any[];
  }

  const { data: lesson } = await s.from('lessons').select('id,title,body,description,status').eq('id', lessonId).maybeSingle();
  if (!lesson || String(lesson.status) !== 'published') return json({ error: 'الدرس غير متاح.' }, 404);

  const stages = buildStages(rows.map(shape).filter((row) => row.prompt.trim().length > 0));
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

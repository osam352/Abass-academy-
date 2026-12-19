import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';

const ANSWER_KEY = [1,1,1,0,2,1,2,1,1,1,1,1,1,1,0,1,1,2,2,1,1,1,1,0,1,1,0,2,1,0];

export async function POST(request: Request) {
  try {
    const supabase = db();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: 'سجّل الدخول أولًا لحفظ نتيجتك.' }, { status: 401 });

    const { data: profile, error: profileError } = await supabase
      .from('profiles').select('id, grade, is_active, role').eq('id', user.id).single();
    if (profileError || !profile || !profile.is_active || profile.role !== 'student') {
      return NextResponse.json({ error: 'يجب أن يكون حساب الطالب نشطًا لحفظ النتيجة.' }, { status: 403 });
    }

    const body = await request.json();
    const answers = body?.answers;
    if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
      return NextResponse.json({ error: 'الإجابات غير صالحة.' }, { status: 400 });
    }
    const keys = Object.keys(answers);
    if (keys.length !== ANSWER_KEY.length || ANSWER_KEY.some((_, i) =>
      !Number.isInteger(answers[String(i)]) || answers[String(i)] < 0 || answers[String(i)] > 3
    )) {
      return NextResponse.json({ error: 'أكمل الإجابة عن جميع الأسئلة أولًا.' }, { status: 400 });
    }

    const score = ANSWER_KEY.reduce((sum, answer, i) => sum + (answers[String(i)] === answer ? 1 : 0), 0);
    const pct = Number(((score / ANSWER_KEY.length) * 100).toFixed(2));
    const { data, error } = await supabase.from('exam_attempts').insert({
      user_id: user.id,
      exam_slug: 'second-prep-grammar',
      exam_title: 'الشامل في النحو',
      grade: 'الصف الثاني الإعدادي',
      score,
      max_score: ANSWER_KEY.length,
      pct,
      answers,
      topic_stats: { exam: 'الشامل في النحو', grade: 'الصف الثاني الإعدادي' },
    }).select('id, score, max_score, pct, submitted_at').single();

    if (error) throw error;
    return NextResponse.json({ success: true, attempt: data });
  } catch (error) {
    console.error('Save exam attempt failed:', error);
    return NextResponse.json({ error: 'تعذر حفظ النتيجة الآن. حاول مرة أخرى.' }, { status: 500 });
  }
}

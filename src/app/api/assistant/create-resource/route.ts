import { NextResponse } from 'next/server';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const GRADES = [
  'الصف الأول الابتدائي', 'الصف الثاني الابتدائي', 'الصف الثالث الابتدائي',
  'الصف الرابع الابتدائي', 'الصف الخامس الابتدائي', 'الصف السادس الابتدائي',
  'الصف الأول الإعدادي', 'الصف الثاني الإعدادي', 'الصف الثالث الإعدادي'
];

type QuestionRow = {
  id: string;
  prompt: string;
  type: string;
  topic: string;
  points: number;
  quiz_id: string;
};

function escapeMarkdown(value: unknown): string {
  return String(value ?? '').replace(/\r/g, '').trim();
}

function questionText(
  question: QuestionRow,
  options: Array<{ id: string; label: string }>,
  index: number
): string {
  const typeLabels: Record<string, string> = {
    mcq: 'اختر الإجابة الصحيحة',
    true_false: 'حدد صواب أو خطأ',
    short_answer: 'أجب إجابة قصيرة',
    fill_blank: 'أكمل',
    extract: 'استخرج',
    parse: 'أعرب'
  };
  const lines = [
    `### السؤال ${index + 1} — ${typeLabels[question.type] ?? 'أجب عن السؤال'}`,
    escapeMarkdown(question.prompt),
    `الدرجة: ${Number(question.points) || 1}`
  ];
  if (options.length) {
    lines.push(...options.map((option, optionIndex) =>
      `${(['أ', 'ب', 'ج', 'د', 'هـ', 'و'][optionIndex] ?? String(optionIndex + 1))}. ${escapeMarkdown(option.label)}`
    ));
  }
  return lines.join('\n');
}

export async function POST(request: Request) {
  const { user } = await requireStaff();

  try {
    const body = await request.json().catch(() => null);
    const grade = String(body?.grade ?? '');
    const topic = String(body?.topic ?? '').trim().slice(0, 180);
    const title = String(body?.title ?? '').trim().slice(0, 150);
    const kind = body?.kind === 'exam' ? 'exam' : 'worksheet';
    const requestedCount = Number(body?.count);
    const count = Math.min(20, Math.max(5, Number.isFinite(requestedCount) ? requestedCount : 10));

    if (!GRADES.includes(grade) || topic.length < 2 || title.length < 2) {
      return NextResponse.json({ error: 'أكمل الصف والعنوان وموضوع الورقة.' }, { status: 400 });
    }

    const supabase = db();
    const { data: courses, error: coursesError } = await supabase
      .from('courses')
      .select('id,title')
      .eq('grade', grade)
      .eq('status', 'published');

    if (coursesError) throw coursesError;
    const courseIds = (courses ?? []).map((course: any) => course.id);
    if (!courseIds.length) {
      return NextResponse.json({ error: 'لا توجد كورسات منشورة لهذا الصف يمكن أخذ الأسئلة منها.' }, { status: 409 });
    }

    const { data: quizzes, error: quizzesError } = await supabase
      .from('quizzes')
      .select('id,title,course_id')
      .in('course_id', courseIds)
      .eq('status', 'published');

    if (quizzesError) throw quizzesError;
    const quizIds = (quizzes ?? []).map((quiz: any) => quiz.id);
    if (!quizIds.length) {
      return NextResponse.json({ error: 'لا توجد اختبارات منشورة لهذا الصف حتى الآن.' }, { status: 409 });
    }

    const { data: questionRows, error: questionsError } = await supabase
      .from('questions')
      .select('id,prompt,type,topic,points,quiz_id,position')
      .in('quiz_id', quizIds)
      .order('position')
      .limit(300);

    if (questionsError) throw questionsError;
    const topicWords = topic.toLocaleLowerCase('ar').split(/\s+/).filter((word: string) => word.length > 2);
    const relevantQuestions = (questionRows ?? []).filter((question: any) => {
      if (!topicWords.length) return true;
      const searchable = `${question.topic ?? ''} ${question.prompt ?? ''}`.toLocaleLowerCase('ar');
      return topicWords.some((word: string) => searchable.includes(word));
    });
    const pool = relevantQuestions;
    if (!pool.length) {
      return NextResponse.json({ error: 'لم أجد أسئلة منشورة مرتبطة بالموضوع الذي أدخلته. راجع الموضوع أو أضف أسئلة مناسبة في بنك الأسئلة.' }, { status: 409 });
    }

    const selected = [...pool]
      .sort((a: any, b: any) => Number(b.position ?? 0) - Number(a.position ?? 0))
      .slice(0, 0);
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const chosen = shuffled.slice(0, Math.min(count, shuffled.length));
    const questionIds = chosen.map((question: any) => question.id);

    const [{ data: options, error: optionsError }, { data: keys, error: keysError }] = await Promise.all([
      supabase.from('question_options').select('id,question_id,label,position').in('question_id', questionIds).order('position'),
      supabase.from('question_keys').select('question_id,correct_option_id,accepted_answers,keywords,explanation').in('question_id', questionIds)
    ]);
    if (optionsError) throw optionsError;
    if (keysError) throw keysError;

    const courseMap = new Map((courses ?? []).map((course: any) => [course.id, course.title]));
    const quizMap = new Map((quizzes ?? []).map((quiz: any) => [quiz.id, quiz]));
    const optionGroups = new Map<string, any[]>();
    for (const option of options ?? []) {
      const group = optionGroups.get(option.question_id) ?? [];
      group.push(option);
      optionGroups.set(option.question_id, group);
    }
    const keyMap = new Map((keys ?? []).map((key: any) => [key.question_id, key]));
    const missingKeys = chosen.filter((question: any) => !keyMap.has(question.id));
    if (missingKeys.length) {
      return NextResponse.json({ error: 'بعض الأسئلة المختارة لا تحتوي على مفتاح إجابة محفوظ. راجع بنك الأسئلة وأكمل مفاتيح الإجابة أولًا.' }, { status: 409 });
    }
    const invalidChoiceQuestions = chosen.filter((question: any) => {
      if (!['mcq', 'true_false', 'parse'].includes(question.type)) return false;
      const key: any = keyMap.get(question.id);
      return !(optionGroups.get(question.id) ?? []).some(option => option.id === key?.correct_option_id);
    });
    if (invalidChoiceQuestions.length) {
      return NextResponse.json({ error: 'بعض أسئلة الاختيار لا تحتوي على إجابة صحيحة مرتبطة بأحد الاختيارات. أصلحها في بنك الأسئلة أولًا.' }, { status: 409 });
    }

    const studentQuestions = chosen.map((question: any, index: number) =>
      questionText(question, optionGroups.get(question.id) ?? [], index)
    );
    const answerSections = chosen.map((question: any, index: number) => {
      const key: any = keyMap.get(question.id);
      const questionOptions = optionGroups.get(question.id) ?? [];
      const correctOption = questionOptions.find(option => option.id === key?.correct_option_id);
      const accepted = Array.isArray(key?.accepted_answers) ? key.accepted_answers.filter(Boolean).join('، ') : '';
      const keywords = Array.isArray(key?.keywords) ? key.keywords.filter(Boolean).join('، ') : '';
      const answer = correctOption?.label || accepted || keywords || 'لم تُسجّل إجابة نموذجية لهذا السؤال في بنك الأسئلة.';
      return [
        `### إجابة السؤال ${index + 1}`,
        `الإجابة: ${escapeMarkdown(answer)}`,
        key?.explanation ? `التفسير: ${escapeMarkdown(key.explanation)}` : ''
      ].filter(Boolean).join('\n');
    });

    const courseNames = [...new Set(chosen.map((question: any) => {
      const quiz: any = quizMap.get(question.quiz_id);
      return quiz ? courseMap.get(quiz.course_id) : '';
    }).filter(Boolean))];

    const studentMarkdown = [
      '# ABASS ACADEMY',
      'الأستاذ أسامة عباس · معلم خبير لغة عربية',
      '',
      `# ${title}`,
      `${kind === 'exam' ? 'امتحان' : 'ورقة عمل'} — ${grade}`,
      `الموضوع المطلوب: ${topic}`,
      '',
      'اسم الطالب: ........................................',
      'التاريخ: ........................................',
      '',
      '## التعليمات',
      'أجب عن الأسئلة الآتية، وراجع إجاباتك قبل التسليم.',
      '',
      ...studentQuestions,
      '',
      `عدد الأسئلة: ${chosen.length}`,
      `مصدر الأسئلة: بنك الأسئلة المنشور بالأكاديمية (${courseNames.join('، ') || 'اللغة العربية'}).`
    ].join('\n');

    const teacherMarkdown = [
      '# ABASS ACADEMY — نسخة المعلم',
      `# نموذج الإجابة: ${title}`,
      `الصف: ${grade}`,
      `الموضوع: ${topic}`,
      '',
      ...answerSections,
      '',
      'ملاحظة: تم تجميع هذه الأسئلة والإجابات من بنك الأسئلة المنشور. راجعها قبل اعتماد الورقة.'
    ].join('\n');

    const studentPath = `generated/${crypto.randomUUID()}-student.md`;
    const teacherPath = `generated/${crypto.randomUUID()}-teacher.md`;
    const studentUpload = await supabase.storage.from('resources').upload(
      studentPath,
      new Blob([studentMarkdown], { type: 'text/markdown;charset=utf-8' }),
      { contentType: 'text/markdown', upsert: false }
    );
    if (studentUpload.error) {
      return NextResponse.json({ error: 'تعذر حفظ نسخة الطالب في المكتبة: ' + studentUpload.error.message }, { status: 500 });
    }

    const teacherUpload = await supabase.storage.from('resources').upload(
      teacherPath,
      new Blob([teacherMarkdown], { type: 'text/markdown;charset=utf-8' }),
      { contentType: 'text/markdown', upsert: false }
    );
    if (teacherUpload.error) {
      await supabase.storage.from('resources').remove([studentPath]);
      return NextResponse.json({ error: 'تعذر حفظ نموذج الإجابة: ' + teacherUpload.error.message }, { status: 500 });
    }

    const inserted = await supabase.from('resources').insert([
      {
        title,
        description: `${kind === 'exam' ? 'امتحان' : 'ورقة عمل'} · ${grade} · ${topic} · من بنك الأسئلة`,
        kind, grade, subject: 'اللغة العربية',
        file_path: studentPath, status: 'draft', uploaded_by: user.id
      },
      {
        title: `نموذج إجابة المعلم — ${title}`,
        description: `نسخة خاصة بالمعلم · ${grade} · لا تظهر في مكتبة الطلاب`,
        kind: 'note', grade, subject: 'اللغة العربية',
        file_path: teacherPath, status: 'draft', uploaded_by: user.id
      }
    ]).select('id,title,status');

    if (inserted.error || !inserted.data || inserted.data.length !== 2) {
      await supabase.storage.from('resources').remove([studentPath, teacherPath]);
      return NextResponse.json({ error: 'تعذر تسجيل الملفين في المكتبة: ' + (inserted.error?.message || 'نتيجة حفظ غير مكتملة') }, { status: 500 });
    }

    const studentResource = inserted.data.find((item: any) => item.title === title);
    const teacherResource = inserted.data.find((item: any) => String(item.title).startsWith('نموذج إجابة المعلم'));
    return NextResponse.json({
      ok: true,
      id: studentResource?.id,
      title,
      grade,
      kind,
      questionCount: chosen.length,
      teacherAnswerSaved: Boolean(teacherResource?.id),
      requiresApproval: true,
      teacherResourceId: teacherResource?.id ?? null
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('NEXT_REDIRECT')) throw error;
    console.error('[assistant-local] resource generation failed', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ error: 'حدث خطأ أثناء إنشاء الملف وحفظه.' }, { status: 500 });
  }
}

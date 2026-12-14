import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type ChatMessage = { role: 'user' | 'assistant'; content: string };

function normalizeArabic(value: string): string {
  return value
    .toLocaleLowerCase('ar')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getKeywords(value: string): string[] {
  const ignored = new Set([
    'من', 'في', 'على', 'الى', 'عن', 'ما', 'ماذا', 'كيف', 'هل', 'انا',
    'لي', 'هذا', 'هذه', 'ذلك', 'تلك', 'هو', 'هي', 'مع', 'او', 'ثم',
    'اشرح', 'شرح', 'اريد', 'عاوز', 'عاوز', 'ممكن', 'لو', 'سمحت',
    'درس', 'الدرس', 'المنهج', 'الصف', 'اعمل', 'اعطني', 'اعطيني'
  ]);
  return [...new Set(normalizeArabic(value).split(' ').filter(word => word.length > 2 && !ignored.has(word)))];
}

function streamAnswer(answer: string): Response {
  const encoder = new TextEncoder();
  const pieces = Array.from(answer.match(/.{1,110}/gu) ?? [answer]);
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const piece of pieces) {
        const event = { choices: [{ delta: { content: piece } }] };
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      }
      controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      controller.close();
    }
  });

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    }
  });
}

export async function POST(request: Request) {
  const { profile } = await requireUser();

  try {
    const body = await request.json().catch(() => null);
    const messages: ChatMessage[] = Array.isArray(body?.messages)
      ? body.messages
          .filter((message: any) =>
            (message?.role === 'user' || message?.role === 'assistant') &&
            typeof message?.content === 'string'
          )
          .slice(-10)
          .map((message: any) => ({
            role: message.role,
            content: message.content.trim().slice(0, 3000)
          }))
          .filter((message: ChatMessage) => message.content.length > 0)
      : [];

    const latestQuestion = [...messages].reverse().find(message => message.role === 'user')?.content;
    if (!latestQuestion) {
      return NextResponse.json({ error: 'اكتب سؤالك أولاً.' }, { status: 400 });
    }

    const grade = typeof profile?.grade === 'string' ? profile.grade : '';
    const teacherMode = ['admin', 'teacher'].includes(String(profile?.role ?? '').toLowerCase());
    if (!grade && !teacherMode) {
      return streamAnswer('لم يُحدد صفك الدراسي في حسابك بعد. اطلب من إدارة الأكاديمية مراجعة بيانات حسابك حتى أعرض لك دروس صفك بدقة.');
    }

    const supabase = db();
    let lessonQuery = supabase
      .from('lessons')
      .select('title, description, body, rule_text, courses!inner(title, grade, status)')
      .eq('status', 'published')
      .eq('courses.status', 'published')
      .limit(60);

    if (grade) lessonQuery = lessonQuery.eq('courses.grade', grade);

    const { data: lessons, error } = await lessonQuery;
    if (error) {
      console.error('[assistant-local] lesson lookup failed', error.message);
      return NextResponse.json({ error: 'تعذر تحميل دروس الأكاديمية الآن. حاول مرة أخرى.' }, { status: 500 });
    }

    const available = (lessons ?? []).map((lesson: any) => {
      const course = Array.isArray(lesson.courses) ? lesson.courses[0] : lesson.courses;
      return {
        title: String(lesson.title ?? ''),
        description: String(lesson.description ?? ''),
        ruleText: String(lesson.rule_text ?? ''),
        body: String(lesson.body ?? ''),
        courseTitle: String(course?.title ?? ''),
        grade: String(course?.grade ?? '')
      };
    });

    const keywords = getKeywords(latestQuestion);
    const ranked = available
      .map(lesson => {
        const title = normalizeArabic(lesson.title);
        const description = normalizeArabic(lesson.description);
        const bodyText = normalizeArabic(lesson.body);
        const ruleText = normalizeArabic(lesson.ruleText);
        const score = keywords.reduce((total, word) =>
          total +
          (title.includes(word) ? 8 : 0) +
          (description.includes(word) ? 3 : 0) +
          (ruleText.includes(word) ? 2 : 0) +
          (bodyText.includes(word) ? 1 : 0), 0);
        return { lesson, score };
      })
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    if (!ranked.length) {
      const lessonList = available.slice(0, 12).map((lesson, index) =>
        `${index + 1}. ${lesson.title} — ${lesson.courseTitle}`
      ).join('\n');
      const answer = lessonList
        ? `أنا المساعد التعليمي المجاني للأكاديمية، وأبحث في الدروس المنشورة فقط حتى لا أقدّم لك معلومة غير موثقة. لم أجد درسًا يطابق سؤالك بوضوح.\n\nهذه بعض الدروس المتاحة في صفك:\n${lessonList}\n\nاكتب اسم الدرس كما يظهر في القائمة، أو افتح القاموس العربي للبحث عن معنى كلمة.`
        : 'لا توجد دروس منشورة متاحة لهذا الصف في قاعدة بيانات الأكاديمية حتى الآن. لا أريد اختلاق شرح غير موجود في المحتوى. يمكنك مراجعة إدارة الأكاديمية للتأكد من نشر الدروس.';
      return streamAnswer(answer);
    }

    const selected = ranked.map(({ lesson }) => lesson);
    const lessonSections = selected.map((lesson, index) => {
      const content = [lesson.description, lesson.ruleText, lesson.body]
        .filter(Boolean)
        .join('\n\n')
        .slice(0, 4200);
      return `الدرس ${index + 1}: ${lesson.title}\nالكورس: ${lesson.courseTitle}\nالصف: ${lesson.grade}\nالمحتوى المنشور:\n${content || 'لا يوجد نص تفصيلي محفوظ لهذا الدرس.'}`;
    });

    const answer = [
      'وجدت محتوى مرتبطًا بسؤالك داخل دروس ABASS ACADEMY. سأعرض لك ما هو منشور في المنصة دون إضافة معلومات على أنها من كتاب الوزارة:',
      '',
      ...lessonSections,
      '',
      'إذا أردت شرح جزء محدد، اكتب عنوانه أو انسخ الفقرة هنا، وسأساعدك في تنظيمها وفهمها. هذا الإصدار يعمل محليًا بالبحث في محتوى الأكاديمية، ولا يستخدم نموذجًا مدفوعًا أو يرسل سؤالك إلى خدمة ذكاء اصطناعي خارجية.'
    ].join('\n');

    return streamAnswer(answer);
  } catch (error) {
    if (error instanceof Error && error.message.includes('NEXT_REDIRECT')) throw error;
    console.error('[assistant-local] request failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json({ error: 'حدث خطأ غير متوقع. حاول مرة أخرى.' }, { status: 500 });
  }
}

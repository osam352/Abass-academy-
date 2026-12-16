import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/supabase';
import { buildLessonReply, findDictionaryAnswer } from '@/lib/assistant-knowledge';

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

    const userQuestions = messages.filter(message => message.role === 'user').map(message => message.content);
    const latestQuestion = userQuestions[userQuestions.length - 1];
    if (!latestQuestion) {
      return NextResponse.json({ error: 'اكتب سؤالك أولاً.' }, { status: 400 });
    }

    // Keep short follow-up questions connected to the student's previous topic.
    // This improves natural multi-turn use without inventing missing lesson content.
    const previousQuestion = userQuestions[userQuestions.length - 2];
    const normalizedLatest = normalizeArabic(latestQuestion);
    const isFollowUp = normalizedLatest.split(' ').length <= 4 ||
      /^(اشرحها|وضحها|اكمل|اكمل الشرح|مثال|هات مثال|ما معناها|ما معناه|لماذا|كيف ذلك|اعربها|اعربه|حلها|راجعها)$/.test(normalizedLatest);
    const questionForSearch = isFollowUp && previousQuestion
      ? `${previousQuestion}\n${latestQuestion}`
      : latestQuestion;

    const grade = typeof profile?.grade === 'string' ? profile.grade : '';
    const teacherMode = ['admin', 'teacher'].includes(String(profile?.role ?? '').toLowerCase());
    const dictionaryAnswer = findDictionaryAnswer(questionForSearch);
    if (dictionaryAnswer) return streamAnswer(dictionaryAnswer);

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

    const keywords = getKeywords(questionForSearch);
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
      .slice(0, 1);

    if (!ranked.length) {
      const lessonList = available.slice(0, 12).map((lesson, index) =>
        `${index + 1}. ${lesson.title} — ${lesson.courseTitle}`
      ).join('\n');
      const answer = lessonList
        ? `لم أجد تطابقًا واضحًا مع سؤالك داخل الدروس المنشورة. هذه بعض الدروس المتاحة في صفك:\n\n${lessonList}\n\nاكتب عنوان الدرس أو كلمة من محتواه بصورة أدق، وسأبحث فيها. ويمكنك استخدام القاموس العربي لمعاني الكلمات.`
        : 'لا توجد دروس منشورة متاحة لهذا الصف في قاعدة بيانات الأكاديمية حتى الآن. لا أريد اختلاق شرح غير موجود في المحتوى.';
      return streamAnswer(answer);
    }

    const selected = ranked.map(({ lesson }) => lesson);
    const answer = buildLessonReply(selected);
    return streamAnswer(answer);
  } catch (error) {
    if (error instanceof Error && error.message.includes('NEXT_REDIRECT')) throw error;
    console.error('[assistant-local] request failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json({ error: 'حدث خطأ غير متوقع. حاول مرة أخرى.' }, { status: 500 });
  }
}

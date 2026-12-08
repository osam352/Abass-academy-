import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type ChatMessage = { role: 'user' | 'assistant'; content: string };

const SYSTEM_PROMPT = `أنت «مساعد عباس أكاديمي»، مساعد تعليمي متخصص في اللغة العربية للمرحلة الإعدادية في مصر.
- أجب بالعربية الواضحة المناسبة للطلاب، واشرح خطوة خطوة مع أمثلة قصيرة.
- اعتمد أولاً على سياق الدروس المرفق. لا تخترع معلومة وتنسبها إلى درس غير موجود.
- إذا لم تجد الإجابة في الدروس المتاحة، قل بوضوح إن محتوى المنصة لا يحتوي على المعلومة الكافية، ثم قدم شرحاً عاماً بحذر واطلب الرجوع إلى المعلم عند الحاجة.
- لا تدّعِ أنك المعلم أو أنك صححت درجات رسمية. لا تكشف إجابات اختبارات أو مفاتيح تصحيح سرية.
- عند شرح النحو: اذكر القاعدة، ثم مثالاً، ثم تطبيقاً صغيراً للطالب.
- لا تعطِ إجابة مقتضبة إذا كان الطالب يطلب شرحاً؛ ولا تخرج عن موضوع اللغة العربية والتعليم.`;

function validBaseUrl(value: string) {
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  try {
    const { profile } = await requireUser();
    const body = await request.json().catch(() => null);
    const messages = Array.isArray(body?.messages)
      ? body.messages
          .filter((m: any) => (m?.role === 'user' || m?.role === 'assistant') && typeof m?.content === 'string')
          .slice(-10)
          .map((m: any) => ({ role: m.role, content: m.content.trim().slice(0, 3000) } as ChatMessage))
          .filter((m: ChatMessage) => m.content.length > 0)
      : [];

    if (!messages.length || !messages.some((m: ChatMessage) => m.role === 'user')) {
      return NextResponse.json({ error: 'اكتب سؤالك أولاً.' }, { status: 400 });
    }

    const baseUrl = process.env.LOCALAI_BASE_URL?.trim().replace(/\/+$/, '');
    const model = process.env.LOCALAI_MODEL?.trim();
    const apiKey = process.env.LOCALAI_API_KEY?.trim();
    if (!baseUrl || !model || !apiKey || !validBaseUrl(baseUrl)) {
      return NextResponse.json({
        error: 'واجهة المساعد جاهزة، لكن محرك الذكاء الاصطناعي لم يُوصَل بعد. يلزم ضبط LOCALAI_BASE_URL وLOCALAI_MODEL وLOCALAI_API_KEY في إعدادات الخادم.'
      }, { status: 503 });
    }

    const supabase = db();
    const grade = typeof profile?.grade === 'string' ? profile.grade : '';
    let lessonContext = 'لا توجد دروس منشورة متاحة لهذا الصف حتى الآن.';
    if (grade) {
      const { data } = await supabase
        .from('lessons')
        .select('title, description, body, rule_text, courses!inner(title, grade, status)')
        .eq('status', 'published')
        .eq('courses.status', 'published')
        .eq('courses.grade', grade)
        .limit(8);
      if (data?.length) {
        lessonContext = data.map((lesson: any) => {
          const course = Array.isArray(lesson.courses) ? lesson.courses[0] : lesson.courses;
          return [
            `الكورس: ${course?.title ?? ''}`,
            `الدرس: ${lesson.title ?? ''}`,
            lesson.description ?? '',
            lesson.rule_text ?? '',
            lesson.body ?? ''
          ].filter(Boolean).join('\n');
        }).join('\n\n---\n\n').slice(0, 14000);
      }
    }

    const upstream = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: `${SYSTEM_PROMPT}\n\nالصف الدراسي: ${grade || 'غير محدد'}\n\nمحتوى الدروس المنشورة المتاح لهذا الطالب:\n${lessonContext}` },
          ...messages
        ],
        temperature: 0.35,
        max_tokens: 900
      }),
      signal: AbortSignal.timeout(45000)
    });

    if (!upstream.ok) {
      return NextResponse.json({ error: 'تعذر الاتصال بمحرك المساعد الآن. حاول مرة أخرى بعد قليل.' }, { status: 502 });
    }
    const result = await upstream.json();
    const answer = result?.choices?.[0]?.message?.content;
    if (typeof answer !== 'string' || !answer.trim()) {
      return NextResponse.json({ error: 'وصل رد غير مكتمل من محرك المساعد. أعد المحاولة.' }, { status: 502 });
    }
    return NextResponse.json({ answer: answer.trim() });
  } catch (error) {
    if (error instanceof Error && error.message.includes('NEXT_REDIRECT')) throw error;
    return NextResponse.json({ error: 'حدث خطأ غير متوقع. حاول مرة أخرى.' }, { status: 500 });
  }
}

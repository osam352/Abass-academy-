import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type ChatMessage = { role: 'user' | 'assistant'; content: string };

// Verified against Vercel AI Gateway's live model catalog.
const MODEL = 'google/gemini-3-flash';

const SYSTEM_PROMPT = `أنت «مساعد عباس أكاديمي»، مساعد تعليمي متخصص في اللغة العربية للمرحلة الإعدادية في مصر.
- أجب بالعربية الواضحة المناسبة للطلاب، واشرح خطوة خطوة مع أمثلة قصيرة.
- اعتمد أولاً على سياق الدروس المرفق. لا تخترع معلومة وتنسبها إلى درس غير موجود.
- إذا لم تجد الإجابة في الدروس المتاحة، قل بوضوح إن محتوى المنصة لا يحتوي على المعلومة الكافية، ثم قدم شرحاً عاماً بحذر واطلب الرجوع إلى المعلم عند الحاجة.
- لا تدّعِ أنك المعلم أو أنك صححت درجات رسمية. لا تكشف إجابات اختبارات أو مفاتيح تصحيح سرية.
- عند شرح النحو: اذكر القاعدة، ثم مثالاً، ثم تطبيقاً صغيراً للطالب.
- لا تعطِ إجابة مقتضبة إذا كان الطالب يطلب شرحاً؛ ولا تخرج عن موضوع اللغة العربية والتعليم.`;

export async function POST(request: Request) {
  const { profile } = await requireUser();

  try {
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

    // Vercel injects the short-lived OIDC token as a request header in deployed functions.
    // Keep the environment-variable fallback for local development only.
    // No provider API key is stored in the repository or exposed to the browser.
    const oidcToken = request.headers.get('x-vercel-oidc-token')?.trim()
      || process.env.VERCEL_OIDC_TOKEN?.trim();
    if (!oidcToken) {
      return NextResponse.json({
        error: 'خدمة المساعد غير مفعّلة في بيئة التشغيل الحالية. يرجى مراجعة إعدادات ربط Vercel AI Gateway.'
      }, { status: 503 });
    }

    const supabase = db();
    const grade = typeof profile?.grade === 'string' ? profile.grade : '';
    let lessonContext = 'لا توجد دروس منشورة متاحة لهذا الصف حتى الآن.';

    if (grade) {
      const { data, error } = await supabase
        .from('lessons')
        .select('title, description, body, rule_text, courses!inner(title, grade, status)')
        .eq('status', 'published')
        .eq('courses.status', 'published')
        .eq('courses.grade', grade)
        .limit(8);

      if (!error && data?.length) {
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

    const gatewayMessages = [
      {
        role: 'system',
        content: `${SYSTEM_PROMPT}\n\nالصف الدراسي: ${grade || 'غير محدد'}\n\nمحتوى الدروس المنشورة المتاح لهذا الطالب:\n${lessonContext}`
      },
      ...messages.map((message: ChatMessage) => ({
        role: message.role,
        content: message.content
      }))
    ];

    const upstream = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${oidcToken}`
      },
      body: JSON.stringify({
        model: MODEL,
        messages: gatewayMessages,
        temperature: 0.35,
        max_tokens: 900
      }),
      signal: AbortSignal.timeout(45000)
    });

    if (!upstream.ok) {
      // Keep credentials and provider internals out of the response shown to students.
      if (upstream.status === 401 || upstream.status === 403) {
        return NextResponse.json({ error: 'تعذر التحقق من خدمة المساعد. راجع ربط Vercel AI Gateway.' }, { status: 503 });
      }
      if (upstream.status === 402) {
        return NextResponse.json({ error: 'خدمة المساعد تحتاج إلى تفعيل الرصيد أو إعدادات الفوترة في AI Gateway.' }, { status: 503 });
      }
      if (upstream.status === 429) {
        return NextResponse.json({ error: 'طلبات المساعد كثيرة حالياً. انتظر قليلاً ثم أعد المحاولة.' }, { status: 429 });
      }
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

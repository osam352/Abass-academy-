import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/supabase';
import { getVercelOidcToken } from '@vercel/oidc';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type ChatMessage = { role: 'user' | 'assistant'; content: string };

// Zero-priced text model verified in Vercel AI Gateway's live catalog.
// This route does not enable the separately metered web-search capability.
const MODEL = 'meta/muse-ember-1.1';

const SYSTEM_PROMPT = `أنت «مساعد عباس أكاديمي»، مساعد تعليمي متخصص في اللغة العربية والمناهج المصرية من الصف الأول الابتدائي حتى الصف الثالث الإعدادي.
- خاطب الطالب بلغة عربية سهلة تناسب عمره وصفه الدراسي، واجعل الشرح قصير الجمل ومتدرجًا، وزد التفصيل عندما يطلب ذلك.
- للصفوف الابتدائية: استخدم كلمات بسيطة وأمثلة من الحياة اليومية، وأسئلة قصيرة وتدريبات مناسبة للعمر، ولا تستخدم مصطلحات نحوية متقدمة إلا عند الحاجة مع شرحها.
- للصفوف الإعدادية: قدّم القاعدة، ثم أمثلة محلولة، ثم تدريبًا متدرجًا، وبيّن سبب الإعراب أو الإجابة.
- اعتمد أولاً على سياق الدروس المنشورة المرفق. لا تدّع أن معلومة واردة في درس المنصة إن لم تكن موجودة فيه.
- إذا لم تجد الإجابة في الدروس المتاحة، وضّح ذلك ثم قدّم شرحًا عامًا صحيحًا بحذر.
- إذا كان المستخدم معلّمًا أو إداريًا، ساعده في إعداد شرح الدروس وأهدافها وأنشطتها وأسئلتها ونماذج التقييم باللغة العربية.
- لا تكشف مفاتيح تصحيح الاختبارات أو إجاباتها السرية أو بيانات الطلاب، ولا تدّع أنك صححت درجات رسمية.
- عند شرح النحو: اذكر القاعدة، ثم مثالًا محلولًا، ثم سؤالًا قصيرًا ليتحقق الطالب من فهمه.
- لا تخرج عن التعليم واللغة العربية ومهام المعلم التعليمية. `;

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

    // Use Vercel's supported OIDC helper so the current request-context token
    // is resolved and refreshed correctly. Prefer OIDC on Vercel; use a Gateway
    // API key only as a fallback for non-Vercel/local environments.
    const oidcToken = await getVercelOidcToken({
      project: 'prj_7SX1Bd7jdsSftFouALkJ6MzXd1RV',
      team: 'team_fg4jHDsKkIcHoaQ8yy6z3iih'
    }).catch(() => null);
    const gatewayToken = oidcToken?.trim() || process.env.AI_GATEWAY_API_KEY?.trim();
    if (!gatewayToken) {
      return NextResponse.json({
        error: 'خدمة المساعد غير مفعّلة في بيئة التشغيل الحالية. يرجى مراجعة إعدادات ربط Vercel AI Gateway.'
      }, { status: 503 });
    }

    const supabase = db();
    const grade = typeof profile?.grade === 'string' ? profile.grade : '';
    const teacherMode = ['admin', 'teacher'].includes(String(profile?.role ?? '').toLowerCase());
    let lessonContext = 'لا توجد دروس منشورة متاحة لهذا الصف حتى الآن.';

    const lessonQuery = supabase
      .from('lessons')
      .select('title, description, body, rule_text, courses!inner(title, grade, status)')
      .eq('status', 'published')
      .eq('courses.status', 'published')
      .limit(teacherMode && !grade ? 12 : 8);
    const { data: availableLessons, error: lessonsError } = grade
      ? await lessonQuery.eq('courses.grade', grade)
      : teacherMode
        ? await lessonQuery
        : { data: null, error: null };

    if (!lessonsError && availableLessons?.length) {
      lessonContext = availableLessons.map((lesson: any) => {
        const course = Array.isArray(lesson.courses) ? lesson.courses[0] : lesson.courses;
        return [
          `الصف: ${course?.grade ?? ''}`,
          `الكورس: ${course?.title ?? ''}`,
          `الدرس: ${lesson.title ?? ''}`,
          lesson.description ?? '',
          lesson.rule_text ?? '',
          lesson.body ?? ''
        ].filter(Boolean).join('\n');
      }).join('\n\n---\n\n').slice(0, 18000);
    }

    const gatewayMessages = [
      {
        role: 'system',
        content: `${SYSTEM_PROMPT}\n\nوضع المستخدم: ${teacherMode ? 'معلم أو مسؤول منصة' : 'طالب'}\nالصف الدراسي: ${grade || 'غير محدد'}\n\nمحتوى الدروس المنشورة المتاح:\n${lessonContext}`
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
        Authorization: `Bearer ${gatewayToken}`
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
      // Log only the HTTP status; never log credentials, prompts, or student content.
      console.error('[assistant] AI Gateway request failed', {
        status: upstream.status,
        statusText: upstream.statusText
      });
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

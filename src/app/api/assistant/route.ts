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

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash';
    if (!apiKey || !/^[a-zA-Z0-9._-]+$/.test(model)) {
      return NextResponse.json({
        error: 'المساعد جاهز، ويتبقى ربط مفتاح Gemini API في إعدادات Vercel باسم GEMINI_API_KEY.'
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

    const contents = messages.map((message: ChatMessage) => ({
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: message.content }]
    }));
    const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: `${SYSTEM_PROMPT}\n\nالصف الدراسي: ${grade || 'غير محدد'}\n\nمحتوى الدروس المنشورة المتاح لهذا الطالب:\n${lessonContext}` }]
        },
        contents,
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 900
        }
      }),
      signal: AbortSignal.timeout(45000)
    });

    if (!upstream.ok) {
      return NextResponse.json({ error: 'تعذر الاتصال بمحرك Gemini الآن. تحقق من المفتاح أو حاول مرة أخرى.' }, { status: 502 });
    }
    const result = await upstream.json();
    const answer = result?.candidates?.[0]?.content?.parts?.map((part: any) => part.text ?? '').join('');
    if (typeof answer !== 'string' || !answer.trim()) {
      return NextResponse.json({ error: 'وصل رد غير مكتمل من محرك المساعد. أعد المحاولة.' }, { status: 502 });
    }
    return NextResponse.json({ answer: answer.trim() });
  } catch (error) {
    if (error instanceof Error && error.message.includes('NEXT_REDIRECT')) throw error;
    return NextResponse.json({ error: 'حدث خطأ غير متوقع. حاول مرة أخرى.' }, { status: 500 });
  }
}

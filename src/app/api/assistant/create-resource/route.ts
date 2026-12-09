import { NextResponse } from 'next/server';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MODEL = `google/${process.env.GEMINI_MODEL?.trim() || 'gemini-3-flash'}`;
const GRADES = [
  'الصف الأول الابتدائي', 'الصف الثاني الابتدائي', 'الصف الثالث الابتدائي',
  'الصف الرابع الابتدائي', 'الصف الخامس الابتدائي', 'الصف السادس الابتدائي',
  'الصف الأول الإعدادي', 'الصف الثاني الإعدادي', 'الصف الثالث الإعدادي'
];

export async function POST(request: Request) {
  const { user } = await requireStaff();
  try {
    const body = await request.json().catch(() => null);
    const grade = String(body?.grade ?? '');
    const topic = String(body?.topic ?? '').trim().slice(0, 180);
    const title = String(body?.title ?? '').trim().slice(0, 150);
    const kind = body?.kind === 'exam' ? 'exam' : 'worksheet';
    const count = Math.min(20, Math.max(5, Number(body?.count) || 10));
    if (!GRADES.includes(grade) || topic.length < 2 || title.length < 2) {
      return NextResponse.json({ error: 'أكمل الصف والعنوان وموضوع الورقة.' }, { status: 400 });
    }

    const token = request.headers.get('x-vercel-oidc-token')?.trim()
      || process.env.VERCEL_OIDC_TOKEN?.trim();
    if (!token) return NextResponse.json({ error: 'خدمة الذكاء الاصطناعي غير مفعّلة في بيئة التشغيل.' }, { status: 503 });

    const prompt = kind === 'exam'
      ? `أنشئ امتحان لغة عربية متوازنًا للصف ${grade} بعنوان "${title}" حول "${topic}". اكتب باللغة العربية، بتنسيق Markdown واضح، يتضمن بيانات الطالب، تعليمات، ${count} سؤالًا متنوعة مناسبة للصف، توزيع درجات ومجموعًا نهائيًا، ثم نموذج إجابة منفصل في نهاية الملف للمعلم. اجعل الأسئلة دقيقة ومتدرجة ولا تكررها.`
      : `أنشئ ورقة عمل لغة عربية للصف ${grade} بعنوان "${title}" حول "${topic}". اكتب باللغة العربية، بتنسيق Markdown واضح، تتضمن هدفًا تعليميًا وتعليمات ومثالًا محلولًا ثم ${count} تدريبًا متنوعًا متدرجًا وخلاصة قصيرة، ثم نموذج إجابة منفصل في نهاية الملف للمعلم. راعِ مستوى الصف.`;

    const upstream = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: 'أنت خبير مناهج اللغة العربية المصرية ومصمم تقييمات تعليمية. أخرج محتوى تعليميًا أصليًا صحيحًا ومنظمًا بصيغة Markdown فقط. لا تضف إجابات بجوار أسئلة الطالب؛ اجمع نموذج الإجابة في قسم مستقل للمعلم.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.35,
        max_tokens: 5000
      }),
      signal: AbortSignal.timeout(60000)
    });
    if (!upstream.ok) {
      const message = upstream.status === 402
        ? 'خدمة الذكاء الاصطناعي تحتاج إلى تفعيل الرصيد.'
        : upstream.status === 429 ? 'الطلبات كثيرة الآن، حاول بعد قليل.'
        : 'تعذر إنشاء الملف الآن. تحقق من إعدادات خدمة الذكاء الاصطناعي.';
      return NextResponse.json({ error: message }, { status: upstream.status === 429 ? 429 : 503 });
    }
    const result = await upstream.json();
    const content = result?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || content.trim().length < 100) {
      return NextResponse.json({ error: 'لم يصل محتوى تعليمي مكتمل. أعد المحاولة.' }, { status: 502 });
    }

    const supabase = db();
    const path = `generated/${crypto.randomUUID()}.md`;
    const file = new Blob([content.trim()], { type: 'text/markdown;charset=utf-8' });
    const uploaded = await supabase.storage.from('resources').upload(path, file, {
      contentType: 'text/markdown',
      upsert: false
    });
    if (uploaded.error) {
      return NextResponse.json({ error: 'تم إنشاء المحتوى لكن تعذر حفظ الملف في المكتبة: ' + uploaded.error.message }, { status: 500 });
    }
    const inserted = await supabase.from('resources').insert({
      title,
      description: `${kind === 'exam' ? 'امتحان' : 'ورقة عمل'} مولد بالذكاء الاصطناعي · ${grade} · ${topic}`,
      kind,
      grade,
      subject: 'اللغة العربية',
      file_path: path,
      status: 'published',
      uploaded_by: user.id
    }).select('id').single();

    if (inserted.error) {
      await supabase.storage.from('resources').remove([path]);
      return NextResponse.json({ error: 'تعذر تسجيل الملف في المكتبة: ' + inserted.error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, id: inserted.data.id, title, grade, kind });
  } catch (error) {
    if (error instanceof Error && error.message.includes('NEXT_REDIRECT')) throw error;
    return NextResponse.json({ error: 'حدث خطأ أثناء إنشاء الملف وحفظه.' }, { status: 500 });
  }
}

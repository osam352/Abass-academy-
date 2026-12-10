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

function splitAnswerKey(markdown: string) {
  const lines = markdown.trim().split(/\r?\n/);
  const marker = /^(?:#{1,4}\s*)?(?:نموذج\s+الإجابة|الإجابات\s+النموذجية|الإجابة\s+النموذجية|مفتاح\s+الإجابة)(?:\s|$)/i;
  const index = lines.findIndex((line) => marker.test(line.trim()));
  if (index < 0) return null;
  const student = lines.slice(0, index).join('\n').trim();
  const teacher = lines.slice(index).join('\n').trim();
  if (student.length < 80 || teacher.length < 30) return null;
  return { student, teacher };
}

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
      ? `أنشئ امتحان لغة عربية متوازنًا للصف ${grade} بعنوان "${title}" حول "${topic}". اكتب باللغة العربية، بتنسيق Markdown واضح، يتضمن بيانات الطالب، تعليمات، ${count} سؤالًا متنوعة مناسبة للصف، توزيع درجات ومجموعًا نهائيًا. اختم بقسم مستقل عنوانه حرفيًا "## نموذج الإجابة" وضع فيه إجابات جميع الأسئلة للمعلم فقط. لا تضع أي إجابة في قسم أسئلة الطالب.`
      : `أنشئ ورقة عمل لغة عربية للصف ${grade} بعنوان "${title}" حول "${topic}". اكتب باللغة العربية، بتنسيق Markdown واضح، تتضمن هدفًا تعليميًا وتعليمات ومثالًا محلولًا ثم ${count} تدريبًا متنوعًا متدرجًا وخلاصة قصيرة. اختم بقسم مستقل عنوانه حرفيًا "## نموذج الإجابة" وضع فيه إجابات جميع التدريبات للمعلم فقط. لا تضع إجابات التدريبات في قسم الطالب.`;

    const upstream = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: 'أنت خبير مناهج اللغة العربية المصرية ومصمم تقييمات تعليمية. أخرج محتوى أصليًا صحيحًا ومنظمًا بصيغة Markdown فقط. افصل أسئلة الطالب تمامًا عن نموذج إجابة المعلم، واستخدم عنوان ## نموذج الإجابة حرفيًا.' },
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

    const sections = splitAnswerKey(content);
    if (!sections) {
      return NextResponse.json({ error: 'لم يتمكن المساعد من فصل نموذج الإجابة بأمان. أعد المحاولة حتى لا تظهر الإجابات ضمن نسخة الطالب.' }, { status: 502 });
    }

    const supabase = db();
    const studentPath = `generated/${crypto.randomUUID()}-student.md`;
    const teacherPath = `generated/${crypto.randomUUID()}-teacher.md`;
    const studentUpload = await supabase.storage.from('resources').upload(studentPath, new Blob([sections.student], { type: 'text/markdown;charset=utf-8' }), { contentType: 'text/markdown', upsert: false });
    if (studentUpload.error) return NextResponse.json({ error: 'تعذر حفظ نسخة الطالب في المكتبة: ' + studentUpload.error.message }, { status: 500 });

    const teacherUpload = await supabase.storage.from('resources').upload(teacherPath, new Blob([sections.teacher], { type: 'text/markdown;charset=utf-8' }), { contentType: 'text/markdown', upsert: false });
    if (teacherUpload.error) {
      await supabase.storage.from('resources').remove([studentPath]);
      return NextResponse.json({ error: 'تعذر حفظ نموذج الإجابة: ' + teacherUpload.error.message }, { status: 500 });
    }

    const inserted = await supabase.from('resources').insert([
      {
        title,
        description: `${kind === 'exam' ? 'امتحان' : 'ورقة عمل'} · ${grade} · ${topic}`,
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
      teacherAnswerSaved: Boolean(teacherResource?.id),
      requiresApproval: true,
      teacherResourceId: teacherResource?.id ?? null
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('NEXT_REDIRECT')) throw error;
    return NextResponse.json({ error: 'حدث خطأ أثناء إنشاء الملف وحفظه.' }, { status: 500 });
  }
}

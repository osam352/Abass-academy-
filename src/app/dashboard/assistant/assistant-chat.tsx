'use client';

import { FormEvent, useMemo, useState } from 'react';
import Link from 'next/link';
import AssistantTeacherTools from './assistant-teacher-tools';

type Message = { role: 'user' | 'assistant'; content: string };

// تنسيق بسيط لرد المساعد: العناوين والتعداد والنص العريض بدل ما تظهر رموز الماركداون كما هي.
function inlineFormat(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4
      ? <strong key={index} className="font-extrabold text-blue-950">{part.slice(2, -2)}</strong>
      : <span key={index}>{part}</span>
  );
}

function renderAssistantText(text: string) {
  const lines = text.replace(/\r/g, '').split('\n');
  // بعض الردود بتجيب علامة التعداد لوحدها في سطر والمحتوى في السطر اللي بعده — بنلحمهم.
  for (let index = 0; index < lines.length - 1; index += 1) {
    if (/^[-*•]$/.test(lines[index].trim()) && lines[index + 1].trim()) {
      lines[index] = `• ${lines[index + 1].trim()}`;
      lines[index + 1] = '';
    }
  }
  return lines.map((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={index} className="h-2" />;
    if (/^-{3,}$/.test(trimmed)) return <hr key={index} className="my-3 border-blue-200" />;
    const heading = /^#{1,6}\s*(.+)$/.exec(trimmed);
    if (heading) return <p key={index} className="mt-2 font-extrabold text-blue-950">{inlineFormat(heading[1])}</p>;
    const bullet = /^[-*•]\s+(.+)$/.exec(trimmed);
    if (bullet) return <div key={index} className="flex gap-2"><span className="text-blue-700">•</span><span className="min-w-0">{inlineFormat(bullet[1])}</span></div>;
    return <p key={index}>{inlineFormat(trimmed)}</p>;
  });
}

const studentStarters = [
  'ابحث عن درس منشور في منهجي',
  'ما معنى كلمة الأمانة؟',
  'ما جمع كلمة كتاب؟',
  'اعرض محتوى درس الصداقة'
];
const teacherStarters = [
  'ابحث عن درس نحوي منشور',
  'اعرض محتوى درس القراءة',
  'ما معنى كلمة من القاموس؟',
  'ما المفرد أو الجمع لكلمة موثقة؟'
];

// أوامر الدراسة السريعة: كل زر بيبعت للمساعد تعليمات ثابتة بدل ما الطالب يكتبها.
// البداية بتلاتة أوامر بس؛ الباقي متجهّز ومخفي لحد ما نقرر نظهره.
const studyCommands: { label: string; icon: string; prompt: string; live: boolean; command: string; sticky?: boolean }[] = [
  { label: 'حاكيلي امتحان', icon: '⏱️', prompt: 'اعمل لي امتحان على الدرس الحالي بمؤقت ودرجات، واسألني سؤال ورا سؤال.', live: true , command: 'exam'},
  { label: 'حلل أخطائي', icon: '🔍', prompt: 'راجع إجاباتي الغلط في الاختبارات الأخيرة، وطلّع نمط الخطأ المتكرر عندي وسببه.', live: true , command: 'analyze'},
  { label: 'اكشف الثغرات', icon: '🕳️', prompt: 'قوللي أنا مش فاهم إيه بالظبط في الدرس الحالي، نقطة نقطة، وابدأ بأهم ثغرة.', live: true , command: 'gaps'},
  { label: 'اسألني', icon: '❓', prompt: 'اسألني أسئلة على الدرس الحالي بدل ما تعطيني الجواب، وسؤال واحد في كل مرة.', live: true, command: 'socratic', sticky: true },
  { label: 'اشرح واختبرني', icon: '🧠', prompt: 'اشرح الدرس الحالي بطريقة فاينمان ببساطة، وبعد الشرح اختبر فهمي بأسئلة قصيرة.', live: false, command: '' },
  { label: 'ناقضني', icon: '⚖️', prompt: 'ناقش إجابتي على السؤال الأخير واختبر صحتها بدل ما توافقني، وبيّن لو فيها خلل.', live: false, command: '' },
  { label: 'قيّمني', icon: '📝', prompt: 'قيّم إجابتي الأخيرة زي مصحح، بدرجة من كام وتوزيع الدرجات وأسباب الخصم.', live: false, command: '' },
  { label: 'طبق عليّ', icon: '🎯', prompt: 'هاتلي مسألة جديدة على نفس فكرة الدرس الحالي عشان أحلها بنفسي.', live: false, command: '' },
  { label: 'اسألني من ذاكرتي', icon: '🗂️', prompt: 'اختبرني من ذاكرتي على الدرس الحالي من غير ما تعرضلي محتواه.', live: false, command: '' },
  { label: 'كمّل لحد ما أتقن', icon: '🏅', prompt: 'فضل تدربني على الدرس الحالي سؤال ورا سؤال لحد ما أوصل لمستوى الإتقان، وقوللي نسبة إتقاني كل مرة.', live: false, command: '' }
];

export default function AssistantChat({ grade, isTeacher }: { grade: string; isTeacher: boolean }) {
  const welcome = isTeacher
    ? 'أهلاً بك في مساعد عباس أكاديمي 🌟\nأساعدك في البحث داخل الدروس المنشورة والقاموس العربي، وأعرض المحتوى الموثق دون اختلاق معلومات.'
    : 'أهلاً بك في مساعد عباس أكاديمي 🌟\nاسأل عن درس منشور أو معنى كلمة أو مفردها وجمعها. أبحث في محتوى صفك وأعرض ما هو موثق في الأكاديمية.';
  const [messages, setMessages] = useState<Message[]>([{ role: 'assistant', content: welcome }]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [examCard, setExamCard] = useState<{ attemptId: string; title: string; timeLimitMinutes: number | null; url: string } | null>(null);
  // الوضع اللاصق: بعد «اسألني» كل ردود الطالب تفضل جزء من نفس الحوار السقراطي.
  const [stickyCommand, setStickyCommand] = useState('');
  const starters = useMemo(() => isTeacher ? teacherStarters : studentStarters, [isTeacher]);

  async function send(text = input, command = '') {
    const question = text.trim();
    if (!question || busy) return;
    const activeCommand = command || stickyCommand;
    if (command === 'socratic') setStickyCommand('socratic');
    const next: Message[] = [...messages, { role: 'user', content: question }];
    setMessages([...next, { role: 'assistant', content: '' }]);
    setInput('');
    setError('');
    setBusy(true);
    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next.slice(-10), mode: 'chat', ...(activeCommand ? { command: activeCommand } : {}) })
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data?.error || 'تعذر إرسال السؤال.');
      }
      // أمر الامتحان بيرجع JSON فيه بيانات المحاولة بدل الرد المتدفق.
      if ((response.headers.get('content-type') || '').includes('application/json')) {
        const data = await response.json().catch(() => null);
        if (data?.kind === 'exam') {
          setExamCard({ attemptId: data.attemptId, title: data.title, timeLimitMinutes: data.timeLimitMinutes ?? null, url: data.url });
          setMessages([...next, { role: 'assistant', content: `جهزت لك امتحان «${data.title}»${data.timeLimitMinutes ? ` بمؤقت ${data.timeLimitMinutes} دقيقة` : ''}. دوس «ابدأ الامتحان» تحت، ولما تخلّص ارجع هنا وقوللي «حلل أخطائي» عشان أشوف نتيجتك.` }]);
          return;
        }
        throw new Error(data?.error || 'تعذر تجهيز الامتحان.');
      }
      if (!response.body) throw new Error('المتصفح لا يدعم استقبال الرد المتدفق.');
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let answer = '';
      let finished = false;
      while (!finished) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;
          try {
            const event = JSON.parse(payload);
            const piece = event?.choices?.[0]?.delta?.content;
            if (typeof piece === 'string' && piece) {
              answer += piece;
              setMessages([...next, { role: 'assistant', content: answer }]);
            }
          } catch {
            // Ignore non-JSON SSE control frames.
          }
        }
        if (done) finished = true;
      }
      if (buffer.startsWith('data:')) {
        const payload = buffer.slice(5).trim();
        if (payload && payload !== '[DONE]') {
          try {
            const event = JSON.parse(payload);
            const piece = event?.choices?.[0]?.delta?.content;
            if (typeof piece === 'string') answer += piece;
          } catch {}
        }
      }
      if (!answer.trim()) throw new Error('وصل رد فارغ من المساعد. حاول مرة أخرى.');
      setMessages([...next, { role: 'assistant', content: answer }]);
    } catch (e) {
      setMessages(next);
      setError(e instanceof Error ? e.message : 'حدث خطأ. حاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send();
  }

  function resetChat() {
    if (busy) return;
    setMessages([{ role: 'assistant', content: welcome }]);
    setError('');
    setInput('');
    setStickyCommand('');
  }

  async function copyAnswer(content: string) {
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      setError('تعذر النسخ تلقائيًا على هذا المتصفح. يمكنك تحديد النص ونسخه.');
    }
  }

  return (
    <section dir="rtl" className="mx-auto max-w-4xl space-y-4">
      <div className="overflow-hidden rounded-3xl bg-gradient-to-l from-slate-950 via-blue-950 to-blue-800 p-5 text-white shadow-lg sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-bold tracking-widest text-amber-300">ABASS ACADEMY · AI ARABIC TUTOR</div>
          <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs">{isTeacher ? 'وضع المعلم' : grade || 'مساعد الطالب'}</span>
        </div>
        <h1 className="mt-3 text-2xl font-extrabold sm:text-3xl">المساعد الذكي للغة العربية</h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-blue-100">
          {isTeacher ? 'اشرح الدروس، وحلّل الأمثلة، وأنشئ التدريبات، مع الاستناد إلى محتوى الأكاديمية والقاموس.' : 'اسأل بحرية عن النحو والصرف والإملاء والقراءة والنصوص والتعبير. يشرح لك Gemini ويستعين بالدروس المنشورة والقاموس العربي.'}
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs text-blue-100">
          <span className="rounded-lg bg-amber-300 px-3 py-2 font-bold text-slate-950">المساعد التعليمي</span>
          <Link href="/dashboard/dictionary" className="rounded-lg bg-white/10 px-3 py-2 transition hover:bg-white/20">📖 افتح القاموس العربي</Link>
          <span className="rounded-lg bg-white/10 px-3 py-2">شرح مبسط</span>
          <span className="rounded-lg bg-white/10 px-3 py-2">أمثلة محلولة</span>
          <span className="rounded-lg bg-white/10 px-3 py-2">تدريبات تفاعلية</span>
          {isTeacher && <span className="rounded-lg bg-white/10 px-3 py-2">إعداد الدروس</span>}
        </div>
      </div>

      {isTeacher && (
        <Link href="/dashboard/assistant/create" className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950 transition hover:bg-amber-100">
          <span><strong className="block">إنشاء ورقة عمل أو امتحان من بنك الأسئلة</strong><span className="mt-1 block text-xs">اختيار أسئلة منشورة وحفظ نسخة الطالب ونموذج المعلم للمراجعة</span></span>
          <span aria-hidden="true" className="text-xl">←</span>
        </Link>
      )}

      {isTeacher && <AssistantTeacherTools />}

      <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3 sm:p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-amber-950">⚡ أوامر الدراسة السريعة</h2>
          <p className="text-[11px] text-amber-800">دوس على الأمر والمساعد يبدأ على طول</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {studyCommands.filter((command) => command.live).map((command, index) => (
            <button
              key={command.label}
              type="button"
              onClick={() => void send(command.prompt, command.command)}
              disabled={busy}
              title={command.prompt}
              className="flex items-center gap-2 rounded-xl border border-amber-200 bg-white px-2.5 py-2 text-right text-[13px] font-bold text-slate-800 transition hover:border-amber-400 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-amber-100 text-[11px] font-extrabold text-amber-900">{index + 1}</span>
              <span className="min-w-0 truncate">{command.icon} {command.label}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="font-extrabold text-slate-900">محادثتك التعليمية</h2>
            <p className="mt-1 text-xs text-slate-500">يمكنك طرح سؤال جديد في أي وقت</p>
            {stickyCommand === 'socratic' && <p className="mt-1 text-xs font-bold text-emerald-700">❓ وضع الحوار السقراطي شغال على الدرس الحالي — دوس «محادثة جديدة» للخروج منه</p>}
          </div>
          <button type="button" onClick={resetChat} disabled={busy} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50">محادثة جديدة</button>
        </div>
        <div className="min-h-[340px] space-y-4 sm:min-h-[420px]" aria-live="polite">
          {messages.map((message, index) => (
            <div key={index} className={message.role === 'user' ? 'flex justify-start' : 'flex justify-end'}>
              <div className={message.role === 'user'
                ? 'max-w-[90%] whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-slate-100 px-4 py-3 text-slate-800'
                : 'max-w-[96%] whitespace-pre-wrap rounded-2xl rounded-tl-sm border border-blue-100 bg-blue-50 px-4 py-3 leading-8 text-slate-800 sm:px-5'}>
                <div className="mb-1 flex items-center justify-between gap-4 text-xs font-bold text-blue-950">
                  <span>{message.role === 'user' ? 'سؤالك' : 'مساعد عباس أكاديمي'}</span>
                  {message.role === 'assistant' && index > 0 && message.content && <button type="button" onClick={() => void copyAnswer(message.content)} className="text-blue-700 underline">نسخ الرد</button>}
                </div>
                {message.role === 'assistant' && message.content ? renderAssistantText(message.content) : (message.content || (busy && index === messages.length - 1 ? 'يكتب الآن...' : ''))}
              </div>
            </div>
          ))}
          {busy && <div className="text-xs text-blue-700" role="status">يصل الرد تدريجيًا...</div>}
        </div>
        {messages.length === 1 && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="mb-3 text-sm font-bold text-slate-700">{isTeacher ? 'ابدأ بمهمة تعليمية:' : 'جرّب أحد الأسئلة:'}</p>
            <div className="flex flex-wrap gap-2">
              {starters.map((starter) => (
                <button key={starter} type="button" onClick={() => void send(starter)} disabled={busy}
                  className="rounded-full border border-blue-200 bg-white px-3 py-2 text-sm text-blue-900 transition hover:bg-blue-50 disabled:opacity-50">
                  {starter}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {examCard && (
        <div className="rounded-2xl border-2 border-blue-300 bg-blue-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-bold text-blue-800">⏱️ امتحان جاهز</div>
              <div className="mt-1 truncate font-extrabold text-slate-900">{examCard.title}</div>
              <div className="mt-1 text-xs text-slate-600">
                {examCard.timeLimitMinutes ? `المؤقت ${examCard.timeLimitMinutes} دقيقة · ` : 'بدون مؤقت · '}
                التصحيح والدرجة بيتحسبوا تلقائيًا بعد التسليم
              </div>
            </div>
            <div className="flex gap-2">
              <Link href={examCard.url} className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white hover:bg-blue-900">ابدأ الامتحان</Link>
              <button type="button" onClick={() => setExamCard(null)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold text-slate-600 hover:bg-white">إلغاء</button>
            </div>
          </div>
        </div>
      )}
      {error && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900" role="alert">{error}</div>}
      <form onSubmit={onSubmit} className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <textarea value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }}
          placeholder={isTeacher ? 'اكتب طلب إعداد الدرس أو الاختبار...' : 'اكتب سؤالك في اللغة العربية...'} maxLength={3000} rows={2}
          className="min-w-0 flex-1 resize-y rounded-xl border-0 bg-transparent px-3 py-2 leading-7 outline-none focus:ring-0"
          aria-label="اكتب رسالتك" />
        <button type="submit" disabled={busy || !input.trim()}
          className="rounded-xl bg-slate-950 px-5 py-3 font-bold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-40">
          {busy ? '...' : 'إرسال'}
        </button>
      </form>
      <p className="text-xs leading-6 text-slate-500">يستخدم المساعد نموذج Gemini من Google، ويستعين بمحتوى الأكاديمية عند توفره. راجع المعلم في المسائل التي تحتاج اعتمادًا دراسيًا، ولا ترسل بيانات شخصية أو كلمات مرور.</p>
    </section>
  );
}

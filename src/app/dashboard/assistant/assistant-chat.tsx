'use client';

import { FormEvent, useMemo, useState } from 'react';
import Link from 'next/link';

type Message = { role: 'user' | 'assistant'; content: string };

const studentStarters = [
  'اشرح لي درسًا من منهجي بطريقة سهلة',
  'درّبني على الإعراب خطوة خطوة',
  'ما الفرق بين الفاعل ونائب الفاعل؟',
  'اعمل لي اختبارًا قصيرًا في النحو'
];
const teacherStarters = [
  'أعدّ لي شرحًا مبسطًا لدرس نحوي',
  'صمّم أهدافًا وأنشطة لدرس لغة عربية',
  'أنشئ 10 أسئلة متنوعة مع نموذج الإجابة',
  'اقترح تمهيدًا مشوقًا لدرس القراءة'
];

export default function AssistantChat({ grade, isTeacher }: { grade: string; isTeacher: boolean }) {
  const welcome = isTeacher
    ? 'أهلاً بك في مساعد عباس أكاديمي 🌟\nأنا مساعدك في إعداد الدروس والأنشطة والتدريبات والاختبارات، ويمكنك طلب شرح يناسب أي صف من الصفوف التسعة.'
    : 'أهلاً بك في مساعد عباس أكاديمي 🌟\nاسألني عن دروس اللغة العربية، وسأشرح لك بما يناسب صفك، ثم أقدّم لك أمثلة وتدريبات تساعدك على الفهم.';
  const [messages, setMessages] = useState<Message[]>([{ role: 'assistant', content: welcome }]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [dictionaryMode, setDictionaryMode] = useState(false);
  const [error, setError] = useState('');
  const starters = useMemo(() => isTeacher ? teacherStarters : studentStarters, [isTeacher]);

  async function send(text = input) {
    const question = text.trim();
    if (!question || busy) return;
    const next: Message[] = [...messages, { role: 'user', content: question }];
    setMessages([...next, { role: 'assistant', content: '' }]);
    setInput('');
    setError('');
    setBusy(true);
    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next.slice(-10), mode: dictionaryMode ? 'dictionary' : 'chat' })
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data?.error || 'تعذر إرسال السؤال.');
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
          <div className="text-xs font-bold tracking-widest text-amber-300">ABASS ACADEMY · AI</div>
          <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs">{isTeacher ? 'وضع المعلم' : grade || 'مساعد الطالب'}</span>
        </div>
        <h1 className="mt-3 text-2xl font-extrabold sm:text-3xl">{dictionaryMode ? 'القاموس الذكي' : 'المساعد الذكي للغة العربية'}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-blue-100">
          {dictionaryMode ? 'اكتب أي كلمة عربية لمعرفة معناها، وجذرها، ومرادفاتها وأضدادها، مع مثال واضح يناسب مرحلتك الدراسية.' : isTeacher
            ? 'مساعد لإعداد الشروح والأهداف والأنشطة والتدريبات والاختبارات للصفوف من الأول الابتدائي حتى الثالث الإعدادي.'
            : 'اسأل، افهم، وتدرّب. شروح وأمثلة وتدريبات تراعي صفك الدراسي ومحتوى دروس المنصة.'}
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs text-blue-100">
          <button type="button" onClick={() => setDictionaryMode(false)} aria-pressed={!dictionaryMode} className={`rounded-lg px-3 py-2 transition ${!dictionaryMode ? 'bg-amber-300 font-bold text-slate-950' : 'bg-white/10'}`}>المساعد التعليمي</button>
          <button type="button" onClick={() => setDictionaryMode(true)} aria-pressed={dictionaryMode} className={`rounded-lg px-3 py-2 transition ${dictionaryMode ? 'bg-amber-300 font-bold text-slate-950' : 'bg-white/10'}`}>📖 القاموس الذكي</button>
          {!dictionaryMode && <span className="rounded-lg bg-white/10 px-3 py-2">شرح مبسط</span>}
          <span className="rounded-lg bg-white/10 px-3 py-2">أمثلة محلولة</span>
          <span className="rounded-lg bg-white/10 px-3 py-2">تدريبات تفاعلية</span>
          {isTeacher && <span className="rounded-lg bg-white/10 px-3 py-2">إعداد الدروس</span>}
        </div>
      </div>

      {isTeacher && (
        <Link href="/dashboard/assistant/create" className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950 transition hover:bg-amber-100">
          <span><strong className="block">إنشاء ورقة عمل أو امتحان بالذكاء الاصطناعي</strong><span className="mt-1 block text-xs">إنشاء الملف وحفظه مباشرة في المكتبة التعليمية</span></span>
          <span aria-hidden="true" className="text-xl">←</span>
        </Link>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div><h2 className="font-extrabold text-slate-900">محادثتك التعليمية</h2><p className="mt-1 text-xs text-slate-500">يمكنك طرح سؤال جديد في أي وقت</p></div>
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
                {message.content || (busy && index === messages.length - 1 ? 'يكتب الآن...' : '')}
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

      {error && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900" role="alert">{error}</div>}
      <form onSubmit={onSubmit} className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <textarea value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }}
          placeholder={dictionaryMode ? 'اكتب الكلمة التي تريد معرفة معناها...' : isTeacher ? 'اكتب طلب إعداد الدرس أو الاختبار...' : 'اكتب سؤالك في اللغة العربية...'} maxLength={3000} rows={2}
          className="min-w-0 flex-1 resize-y rounded-xl border-0 bg-transparent px-3 py-2 leading-7 outline-none focus:ring-0"
          aria-label="اكتب رسالتك" />
        <button type="submit" disabled={busy || !input.trim()}
          className="rounded-xl bg-slate-950 px-5 py-3 font-bold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-40">
          {busy ? '...' : 'إرسال'}
        </button>
      </form>
      <p className="text-xs leading-6 text-slate-500">المساعد أداة تعليمية مساندة وقد يخطئ أحيانًا. لا ترسل بيانات شخصية أو كلمات مرور، وراجع المعلم عند الحاجة.</p>
    </section>
  );
}

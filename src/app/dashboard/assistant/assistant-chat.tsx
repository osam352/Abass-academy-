'use client';

import { FormEvent, useState } from 'react';

type Message = { role: 'user' | 'assistant'; content: string };

const starters = [
  'اشرح لي اسم الفاعل مع أمثلة',
  'ما الفرق بين الفاعل ونائب الفاعل؟',
  'أعطني تدريباً على إعراب الجمل',
  'ساعدني أفهم درساً صعباً'
];

export default function AssistantChat() {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', content: 'أهلاً بك في مساعد عباس أكاديمي 🌟\nاسألني عن النحو أو القراءة أو النصوص، وسأشرح لك خطوة خطوة وأعطيك أمثلة وتدريبات.' }
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function send(text = input) {
    const question = text.trim();
    if (!question || busy) return;
    const next: Message[] = [...messages, { role: 'user', content: question }];
    setMessages(next);
    setInput('');
    setError('');
    setBusy(true);
    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next.slice(-10) })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || 'تعذر إرسال السؤال.');
      setMessages([...next, { role: 'assistant', content: data.answer }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'حدث خطأ. حاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send();
  }

  return (
    <section className="mx-auto max-w-3xl">
      <div className="mb-5 rounded-2xl bg-navy p-5 text-white shadow">
        <div className="text-sm text-gold">ABASS ACADEMY</div>
        <h1 className="mt-1 text-2xl font-extrabold">المساعد الذكي للغة العربية</h1>
        <p className="mt-2 text-sm leading-7 text-white/85">معلّم مساعد يشرح القواعد، ويبسط النصوص، ويصمم لك تدريبات تناسب صفك.</p>
      </div>

      <div className="min-h-[360px] space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        {messages.map((message, index) => (
          <div key={index} className={message.role === 'user' ? 'flex justify-start' : 'flex justify-end'}>
            <div className={message.role === 'user'
              ? 'max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-slate-100 px-4 py-3 text-slate-800'
              : 'max-w-[92%] whitespace-pre-wrap rounded-2xl rounded-tl-sm bg-blue-50 px-4 py-3 leading-8 text-slate-800'}>
              <div className="mb-1 text-xs font-bold text-blue-900">{message.role === 'user' ? 'أنت' : 'مساعد عباس أكاديمي'}</div>
              {message.content}
            </div>
          </div>
        ))}
        {busy && <div className="text-sm text-slate-500" role="status">المساعد يجهز الشرح...</div>}
        {error && <div className="rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-900">{error}</div>}
      </div>

      {messages.length === 1 && (
        <div className="my-4 flex flex-wrap gap-2">
          {starters.map((starter) => (
            <button key={starter} type="button" onClick={() => void send(starter)} disabled={busy}
              className="rounded-full border border-blue-200 bg-white px-3 py-2 text-sm text-blue-900 hover:bg-blue-50 disabled:opacity-50">
              {starter}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={onSubmit} className="mt-4 flex gap-2">
        <input value={input} onChange={(e) => setInput(e.target.value)}
          placeholder="اكتب سؤالك في اللغة العربية..." maxLength={3000}
          className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-blue-600"
          aria-label="اكتب سؤالك" />
        <button type="submit" disabled={busy || !input.trim()}
          className="rounded-xl bg-navy px-5 py-3 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
          إرسال
        </button>
      </form>
      <p className="mt-3 text-xs leading-6 text-slate-500">المساعد أداة للتعلم والمراجعة، وقد يخطئ أحياناً؛ راجع شرح المعلم عند وجود تعارض. لا ترسل بيانات شخصية أو كلمات مرور.</p>
    </section>
  );
}

'use client';

import { useState } from 'react';

type Word = { word: string; kind: string; role: string; irab: string; sign: string };
type Result = { sentence: string; words: Word[]; note?: string; model?: string };

const EXAMPLES = [
  { label: 'جملة اسمية', text: 'العلمُ نورٌ' },
  { label: 'جملة فعلية', text: 'كتبَ الطالبُ الدرسَ' },
  { label: 'فيها مفعول به', text: 'قرأَ محمدٌ الكتابَ في المكتبةِ' },
  { label: 'فيها ضمير', text: 'هو يذاكرُ دروسَه كلَّ يومٍ' }
];

const KIND_STYLES: Record<string, string> = {
  'اسم': 'bg-sky-100 text-sky-900 border-sky-200',
  'فعل': 'bg-emerald-100 text-emerald-900 border-emerald-200',
  'حرف': 'bg-amber-100 text-amber-900 border-amber-200'
};

function kindStyle(kind: string) {
  const key = Object.keys(KIND_STYLES).find((k) => kind.includes(k));
  return key ? KIND_STYLES[key] : 'bg-slate-100 text-slate-800 border-slate-200';
}

export default function IrabClient() {
  const [sentence, setSentence] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(text?: string) {
    const value = (text ?? sentence).trim();
    if (!value || busy) return;
    setSentence(value);
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const response = await fetch('/api/irab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sentence: value })
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) {
        throw new Error(data?.error || 'مش قادر أعرب الجملة دلوقتي. جرّب تاني.');
      }
      setResult(data as Result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حصل خطأ غير متوقع. جرّب تاني.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <label htmlFor="irab-sentence" className="block text-sm font-extrabold text-navy">اكتب الجملة اللي عايز تعربها</label>
        <textarea
          id="irab-sentence"
          value={sentence}
          onChange={(event) => setSentence(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); void submit(); }
          }}
          rows={3}
          maxLength={200}
          placeholder="مثال: كتبَ الطالبُ الدرسَ"
          className="w-full resize-y rounded-xl border border-navy/15 bg-white px-3 py-2 text-base leading-8 outline-none focus:border-gold focus:ring-2 focus:ring-gold/30"
          disabled={busy}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-navy/60">{sentence.trim().length}/٢٠٠ حرف</span>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={busy || sentence.trim().length < 3}
            className="btn-gold min-w-[9rem] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'بيفكّك الجملة…' : 'أعرب الجملة'}
          </button>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-navy/10 pt-3">
          <span className="text-xs font-bold text-navy/60">جرّب:</span>
          {EXAMPLES.map((example) => (
            <button
              key={example.label}
              type="button"
              onClick={() => void submit(example.text)}
              disabled={busy}
              className="rounded-full border border-gold/40 bg-[#fffaf0] px-3 py-1 text-xs font-bold text-navy transition hover:border-gold disabled:opacity-50"
            >
              {example.label}
            </button>
          ))}
        </div>
      </div>

      <div aria-live="polite">
        {busy && (
          <div className="card flex items-center gap-3 text-sm font-bold text-navy/70">
            <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-gold border-t-transparent" aria-hidden="true" />
            بجهّز الإعراب… لحظة واحدة
          </div>
        )}

        {error && !busy && (
          <div className="card border border-red-300 bg-red-50 text-red-800">
            <b className="block">تعذر إتمام الطلب</b>
            <span className="mt-1 block text-sm">{error}</span>
            <button type="button" onClick={() => void submit()} className="btn mt-3 border-red-300 text-red-800">جرّب تاني</button>
          </div>
        )}

        {result && !busy && (
          <div className="space-y-3">
            <div className="card border-gold/40 bg-[#fffaf0]">
              <p className="text-xs font-bold text-gold-700">الجملة</p>
              <p className="mt-1 text-lg font-extrabold text-navy">{result.sentence}</p>
              {result.note ? <p className="mt-2 rounded-lg bg-white/70 px-3 py-2 text-sm text-navy/75">ملاحظة: {result.note}</p> : null}
            </div>

            {result.words.length === 0 ? (
              <div className="card text-sm text-navy/70">مفيش كلمات اتعرّبت. جرّب تكتب جملة كاملة واضحة.</div>
            ) : (
              <ol className="space-y-2">
                {result.words.map((word, index) => (
                  <li key={`${word.word}-${index}`} className="card">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy text-xs font-extrabold text-white">{index + 1}</span>
                      <span className="text-lg font-extrabold text-navy">{word.word}</span>
                      {word.kind ? <span className={`rounded-full border px-2 py-0.5 text-xs font-bold ${kindStyle(word.kind)}`}>{word.kind}</span> : null}
                      {word.role ? <span className="rounded-full bg-navy/5 px-2 py-0.5 text-xs font-bold text-navy/80">{word.role}</span> : null}
                    </div>
                    <p className="mt-2 text-sm leading-7 text-navy/85">{word.irab}</p>
                    {word.sign ? <p className="mt-1 text-xs font-bold text-gold-700">علامة الإعراب: {word.sign}</p> : null}
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}

        {!busy && !error && !result && (
          <div className="card text-sm text-navy/60">
            اكتب جملة واضغط «أعرب الجملة»، والمساعد هيشرحلك كل كلمة لوحدها: نوعها، ووظيفتها، وإعرابها، وعلامة إعرابها.
          </div>
        )}
      </div>
    </div>
  );
}

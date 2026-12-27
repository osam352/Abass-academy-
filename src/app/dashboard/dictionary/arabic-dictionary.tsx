'use client';

import { useEffect, useMemo, useState } from 'react';

import { classicalDictionaryReference, dictionaryEntries, searchDictionaryWithRelated } from '@/lib/dictionary';

export default function ArabicDictionary() {
  const [query, setQuery] = useState('');
  const [showIndex, setShowIndex] = useState(false);
  const [semanticWords, setSemanticWords] = useState<string[]>([]);
  const result = useMemo(() => searchDictionaryWithRelated(query), [query]);
  const total = result.matches.length;

  // بحث بالمعنى: بيشتغل لما المطابقة الحرفية متجيبش حاجة، وبيسكت لو الخدمة واقعة.
  useEffect(() => {
    const term = query.trim();
    if (term.length < 3 || total > 0) {
      setSemanticWords([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      fetch('/api/dictionary/semantic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: term }),
      })
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => {
          if (cancelled || !data?.ok || !Array.isArray(data.results)) return;
          setSemanticWords(data.results.map((item: any) => String(item.word)));
        })
        .catch(() => { /* هدوء: البحث الحرفي يكفي */ });
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, total]);

  const semanticEntries = useMemo(
    () => semanticWords.map((word) => dictionaryEntries.find((entry) => entry.word === word)).filter(Boolean) as typeof dictionaryEntries,
    [semanticWords],
  );

  return (
    <section dir="rtl" className="mx-auto max-w-4xl space-y-5">
      <header className="rounded-3xl bg-gradient-to-l from-slate-950 via-blue-950 to-blue-800 p-6 text-white shadow-lg">
        <p className="text-xs font-bold tracking-widest text-amber-300">ABASS ACADEMY</p>
        <h1 className="mt-2 text-3xl font-black">📖 القاموس العربي</h1>
        <p className="mt-2 leading-7 text-blue-100">ابحث عن الكلمة لتتعرف إلى معناها ونوعها وجذرها ومرادفها ومضادها مع مثال.</p>
      </header>

      <label className="block">
        <span className="mb-2 block font-bold text-slate-800">اكتب كلمة للبحث</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="مثال: كتاب، الأمانة، الصبر، السياج..."
          className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-4 text-lg outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
        />
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <div>
          <p className="font-black text-slate-900">مداخل القاموس الموثقة</p>
          <p className="mt-1 text-sm text-slate-600">عدد المداخل المتاحة حاليًا: {dictionaryEntries.length}</p>
        </div>
        <button type="button" onClick={() => setShowIndex((value) => !value)} aria-expanded={showIndex}
          className="rounded-xl bg-blue-800 px-4 py-2 text-sm font-bold text-white hover:bg-blue-900">
          {showIndex ? 'إخفاء فهرس الكلمات' : 'تصفح الكلمات'}
        </button>
      </div>

      {showIndex && (
        <div className="rounded-2xl border border-blue-100 bg-white p-4 shadow-sm">
          <p className="mb-3 text-sm leading-6 text-slate-600">اختر كلمة لعرض معناها ومصدرها. الكلمات غير المدرجة لا تُعرض لها معانٍ تخمينية.</p>
          <div className="flex flex-wrap gap-2">
            {dictionaryEntries.map((entry) => (
              <button key={entry.word} type="button" onClick={() => { setQuery(entry.word); setShowIndex(false); }}
                className="rounded-full border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-bold text-blue-900 hover:bg-blue-100">
                {entry.word}
              </button>
            ))}
          </div>
        </div>
      )}

      {query.trim() ? (
        <div className="space-y-4">
          <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm font-bold text-slate-700" aria-live="polite">
            عدد الكلمات المطابقة: {total}
          </p>

          {total > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {result.matches.map((item) => (
                <article key={item.word} className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
                  <h2 className="text-xl font-black text-blue-950">{item.word}</h2>
                  <p className="mt-3 leading-7">{item.meaning}</p>

                  {item.lexicalMeaning && (
                    <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50 p-3 text-sm leading-6">
                      <b>من القاموس المحيط:</b> {item.lexicalMeaning}
                      {item.lexicalRoot && <span className="block">الجذر المعجمي: {item.lexicalRoot}</span>}
                      {item.lexicalSource && (
                        <span className="mt-1 block text-xs text-slate-600">
                          {item.lexicalSource}
                          {item.lexicalSourceUrl && <> · <a href={item.lexicalSourceUrl} target="_blank" rel="noreferrer" className="font-bold underline">توثيق المادة</a></>}
                        </span>
                      )}
                    </div>
                  )}

                  <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    <div><dt className="text-slate-500">نوع الكلمة</dt><dd className="font-bold">{item.kind}</dd></div>
                    {item.root && <div><dt className="text-slate-500">الجذر</dt><dd className="font-bold">{item.root}</dd></div>}
                    {item.singular && <div><dt className="text-slate-500">المفرد</dt><dd className="font-bold">{item.singular}</dd></div>}
                    {item.plural && <div><dt className="text-slate-500">الجمع</dt><dd className="font-bold">{item.plural}</dd></div>}
                    {item.grade && <div><dt className="text-slate-500">الصف</dt><dd className="font-bold">{item.grade}</dd></div>}
                    {item.lesson && <div><dt className="text-slate-500">الدرس</dt><dd className="font-bold">{item.lesson}</dd></div>}
                    {item.synonym && <div><dt className="text-slate-500">مرادف</dt><dd className="font-bold">{item.synonym}</dd></div>}
                    {item.antonym && <div><dt className="text-slate-500">مضاد</dt><dd className="font-bold">{item.antonym}</dd></div>}
                  </dl>

                  {item.example ? <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-950"><b>مثال:</b> {item.example}</p> : null}
                  <p className="mt-3 text-xs text-slate-500">
                    المصدر: {item.source}
                    {item.sourceUrl && <> · <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="font-bold text-blue-700 underline">عرض المصدر</a></>}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-amber-200 bg-amber-50 p-5 leading-7 text-amber-950">
              لم نعثر على مدخل مطابق لهذه الكلمة في القاموس الموثق. لن نعرض كلمة أخرى بدلًا منها أو معنى غير موثق.
            </p>
          )}

          {semanticEntries.length > 0 && (
            <section className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <div>
                <h2 className="font-black text-emerald-950">كلمات قريبة بالمعنى</h2>
                <p className="mt-1 text-sm leading-6 text-emerald-900">مفيش مطابقة حرفية لكلامك، ودي أقرب مداخل القاموس بالمعنى — كل معنى منها موثق بمصدره.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {semanticEntries.map((item) => (
                  <article key={'sem-' + item.word} className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
                    <h3 className="text-xl font-black text-blue-950">{item.word}</h3>
                    <p className="mt-3 leading-7">{item.meaning}</p>
                    <p className="mt-3 text-xs leading-6 text-slate-500">المصدر: {item.source}</p>
                    <button type="button" onClick={() => setQuery(item.word)} className="mt-3 rounded-lg bg-blue-800 px-3 py-2 text-sm font-bold text-white hover:bg-blue-900">افتح المدخل</button>
                  </article>
                ))}
              </div>
            </section>
          )}

          {result.related.length > 0 && (
            <section className="rounded-2xl border border-indigo-100 bg-indigo-50 p-5">
              <h2 className="font-black text-indigo-950">كلمات قريبة</h2>
              <p className="mt-1 text-sm text-indigo-900">هذه الكلمات مرتبطة بالمرادف أو المضاد، وليست هي الكلمة التي بحثت عنها.</p>
              <ul className="mt-3 space-y-2">
                {result.related.map(({ entry, relation }) => (
                  <li key={entry.word} className="rounded-xl bg-white px-3 py-2 text-sm">
                    <b>{entry.word}</b> — {relation} للكلمة التي بحثت عنها
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-slate-600">
          ابدأ بكتابة كلمة عربية. تظهر المطابقات للكلمة أو جذرها أولًا، وتظهر المرادفات والأضداد في قسم مستقل.
        </div>
      )}

      <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-4 text-sm leading-6 text-indigo-950">
        <b>المرجع المعجمي المساعد:</b> {classicalDictionaryReference.title} — {classicalDictionaryReference.author}. {classicalDictionaryReference.description}
        <a href={classicalDictionaryReference.url} target="_blank" rel="noreferrer" className="mr-2 font-bold underline">فتح فهرس القاموس</a>
        <a href={classicalDictionaryReference.searchUrl} target="_blank" rel="noreferrer" className="mr-2 inline-flex rounded-lg bg-indigo-700 px-3 py-2 font-bold text-white underline-offset-2 hover:bg-indigo-800">فتح النص الكامل للقاموس المحيط</a>
        <p className="mt-2 text-xs">أُضيف رابط لفتح نص القاموس المحيط عبر المكتبة الإسلامية. نتائج البحث الخارجي تُفتح في مصدرها، أما قاعدة الأكاديمية المحلية فتضم المداخل التي جرى توثيقها وإدخالها فقط. المعنى الدراسي من كتاب المنهج يظل أولًا.</p>
      </div>
      <p className="text-xs leading-6 text-slate-500">قاموس تعليمي من إعداد ABASS ACADEMY. المعاني مبسطة وقد يتغير معنى الكلمة بحسب سياق النص.</p>
    </section>
  );
}

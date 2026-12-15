'use client';

import { useMemo, useState } from 'react';

import { searchDictionary } from '@/lib/dictionary';



export default function ArabicDictionary() {
 const [query,setQuery]=useState('');
 const results=useMemo(()=>searchDictionary(query),[query]);
 return <section dir="rtl" className="mx-auto max-w-4xl space-y-5">
  <header className="rounded-3xl bg-gradient-to-l from-slate-950 via-blue-950 to-blue-800 p-6 text-white shadow-lg"><p className="text-xs font-bold tracking-widest text-amber-300">ABASS ACADEMY</p><h1 className="mt-2 text-3xl font-black">📖 القاموس العربي</h1><p className="mt-2 leading-7 text-blue-100">ابحث عن الكلمة لتتعرف إلى معناها ونوعها وجذرها ومرادفها ومضادها مع مثال.</p></header>
  <label className="block"><span className="mb-2 block font-bold text-slate-800">اكتب كلمة للبحث</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="مثال: الأمانة، الازدهار، شاسع..." className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-4 text-lg outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" /></label>
  {!query.trim()?<div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-slate-600">ابدأ بكتابة كلمة عربية. القاموس الحالي يضم مجموعة كلمات تعليمية، وسيُضاف إليه محتوى معتمد بعد مراجعته.</div>:results.length?<div className="grid gap-3 sm:grid-cols-2">{results.map(item=><article key={item.word} className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm"><h2 className="text-xl font-black text-blue-950">{item.word}</h2><p className="mt-3 leading-7">{item.meaning}</p><dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-slate-500">نوع الكلمة</dt><dd className="font-bold">{item.kind}</dd></div>{item.root&&<div><dt className="text-slate-500">الجذر</dt><dd className="font-bold">{item.root}</dd></div>}{item.singular&&<div><dt className="text-slate-500">المفرد</dt><dd className="font-bold">{item.singular}</dd></div>}{item.plural&&<div><dt className="text-slate-500">الجمع</dt><dd className="font-bold">{item.plural}</dd></div>}{item.grade&&<div><dt className="text-slate-500">الصف</dt><dd className="font-bold">{item.grade}</dd></div>}{item.lesson&&<div><dt className="text-slate-500">الدرس</dt><dd className="font-bold">{item.lesson}</dd></div>}{item.synonym&&<div><dt className="text-slate-500">مرادف</dt><dd className="font-bold">{item.synonym}</dd></div>}{item.antonym&&<div><dt className="text-slate-500">مضاد</dt><dd className="font-bold">{item.antonym}</dd></div>}</dl><p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-950"><b>مثال:</b> {item.example}</p>{item.source&&<p className="mt-3 text-xs text-slate-500">المصدر: {item.source}{item.sourceUrl&&<> · <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="font-bold text-blue-700 underline">عرض المعجم</a></>}</p>}</article>)}</div>:<div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 leading-7 text-amber-950">لم نعثر على هذه الكلمة في النسخة الحالية من القاموس. لا نعرض معنى تخمينيًا؛ راجع معلمك أو ابحث عن كلمة أخرى.</div>}
  <p className="text-xs leading-6 text-slate-500">قاموس تعليمي أولي من إعداد عباس أكاديمي. المعاني مختصرة، وقد يتغير معنى الكلمة بحسب سياق النص.</p>
 </section>;
}

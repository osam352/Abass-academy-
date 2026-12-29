'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { browserDb } from '@/lib/supabase-browser';

type Battle = {
  code: string; title: string; phase: string; round_index: number; rounds_total: number;
  question_seconds: number; seconds_left: number; question: null | { prompt: string; options: string[]; correct?: number; explanation?: string; distribution?: number[] };
  players: { name: string; team: string; score: number; answered: boolean }[];
  player_count: number; answered_count: number;
  teams: { a: {score:number;players:number}; b: {score:number;players:number} };
};
const phaseName: Record<string,string> = { lobby:'انتظار اللاعبين', question:'السؤال مفتوح', reveal:'كشف الإجابة', ended:'انتهت المسابقة' };

export default function BattleAdminPage() {
  const [title,setTitle]=useState('معركة الإعراب');
  const [grade,setGrade]=useState('الصف الثالث الإعدادي');
  const [count,setCount]=useState(10);
  const [seconds,setSeconds]=useState(25);
  const [battle,setBattle]=useState<Battle|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const db=browserDb();

  async function refresh(code:string) {
    const {data,error}=await db.rpc('battle_board',{p_code:code});
    if(error) { setError(error.message); return; }
    setBattle(data as Battle);
  }
  useEffect(()=>{ if(!battle?.code || battle.phase==='ended') return; const id=setInterval(()=>refresh(battle.code),1800); return ()=>clearInterval(id); },[battle?.code,battle?.phase]);

  async function createRoom(){
    setBusy(true);setError('');setNotice('');
    const {data,error}=await db.rpc('battle_create',{p_lesson_ids:[],p_count:count,p_seconds:seconds,p_title:title,p_include_drafts:false,p_grade:grade});
    setBusy(false);
    if(error){setError(error.message);return;}
    setNotice('تم إنشاء غرفة المسابقة بنجاح.');
    await refresh(data.code);
  }
  async function advance(action:string){
    if(!battle) return;
    setBusy(true);setError('');
    const {error}=await db.rpc('battle_advance',{p_code:battle.code,p_action:action});
    setBusy(false);
    if(error){setError(error.message);return;}
    await refresh(battle.code);
  }
  const base=typeof window!=='undefined'?window.location.origin:'';
  return <div dir="rtl" className="space-y-6">
    <div><p className="text-sm font-bold text-amber-700">نشاط تفاعلي مباشر</p><h1 className="text-2xl font-black text-slate-900">⚔️ معركة الإعراب</h1><p className="mt-1 text-sm text-slate-600">مسابقة فريقين، والأسئلة تُسحب من بنك الأسئلة المركزي المعتمد.</p></div>
    {!battle ? <section className="card max-w-2xl space-y-4">
      <div><label className="mb-1 block text-sm font-bold">عنوان المسابقة</label><input className="w-full rounded-xl border p-3" value={title} onChange={e=>setTitle(e.target.value)} maxLength={90}/></div>
      <div><label className="mb-1 block text-sm font-bold">الصف الدراسي (لتصفية الأسئلة)</label><input className="w-full rounded-xl border p-3" value={grade} onChange={e=>setGrade(e.target.value)} placeholder="مثال: الصف الثالث الإعدادي"/></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="mb-1 block text-sm font-bold">عدد الأسئلة</label><select className="w-full rounded-xl border p-3" value={count} onChange={e=>setCount(Number(e.target.value))}>{[5,10,15,20].map(n=><option key={n} value={n}>{n} أسئلة</option>)}</select></div>
        <div><label className="mb-1 block text-sm font-bold">زمن السؤال</label><select className="w-full rounded-xl border p-3" value={seconds} onChange={e=>setSeconds(Number(e.target.value))}>{[15,20,25,30,45,60].map(n=><option key={n} value={n}>{n} ثانية</option>)}</select></div>
      </div>
      <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">سيتم اختيار الأسئلة المعتمدة فقط، من نوع الاختيار من متعدد أو صح وخطأ. لا تُعرض الإجابة الصحيحة للطلاب قبل الكشف.</p>
      <button disabled={busy} onClick={createRoom} className="btn-gold w-full disabled:opacity-50">{busy?'جارٍ الإنشاء…':'إنشاء غرفة المسابقة'}</button>
    </section> : <section className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-4">
        <div><p className="text-sm text-slate-500">كود دخول الطلاب</p><div className="text-4xl font-black tracking-[.18em] text-slate-900">{battle.code}</div><p className="mt-1 text-sm text-slate-600">{battle.title} · {phaseName[battle.phase]||battle.phase}</p></div>
        <div className="flex flex-wrap gap-2"><button className="btn-ghost" onClick={()=>navigator.clipboard?.writeText(battle.code)}>نسخ الكود</button><Link className="btn-ghost" href={`/battle/board/${battle.code}`} target="_blank">فتح شاشة السبورة</Link><Link className="btn-ghost" href={`/battle/join?code=${battle.code}`} target="_blank">صفحة الطالب</Link></div>
      </div>
      <div className="grid grid-cols-2 gap-3"><div className="card text-center"><div className="text-sm text-slate-500">الفريق الأزرق</div><div className="text-3xl font-black text-blue-700">{battle.teams?.a?.score??0}</div><div className="text-xs text-slate-500">{battle.teams?.a?.players??0} لاعب</div></div><div className="card text-center"><div className="text-sm text-slate-500">الفريق الأحمر</div><div className="text-3xl font-black text-rose-700">{battle.teams?.b?.score??0}</div><div className="text-xs text-slate-500">{battle.teams?.b?.players??0} لاعب</div></div></div>
      <div className="card space-y-3"><div className="flex flex-wrap justify-between gap-2"><b>إدارة الجولة</b><span className="text-sm text-slate-500">{phaseName[battle.phase]} · {battle.round_index+1}/{battle.rounds_total}</span></div>
        <p className="text-sm text-slate-600">اللاعبون: {battle.player_count} · أجابوا: {battle.answered_count} · الوقت: {battle.seconds_left} ثانية</p>
        {battle.question&&<div className="rounded-xl bg-slate-50 p-4"><p className="font-bold">{battle.question.prompt}</p><ol className="mt-2 list-decimal space-y-1 pr-6 text-sm">{battle.question.options?.map((o,i)=><li key={i}>{o}</li>)}</ol>{battle.question.correct!=null&&<p className="mt-3 font-bold text-emerald-700">الإجابة الصحيحة: {battle.question.options[battle.question.correct-1]}</p>}{battle.question.explanation&&<p className="mt-1 text-sm text-slate-600">{battle.question.explanation}</p>}</div>}
        <div className="flex flex-wrap gap-2">
          {battle.phase==='lobby'&&<button disabled={busy||battle.player_count===0} onClick={()=>advance('start')} className="btn-gold disabled:opacity-40">ابدأ المسابقة</button>}
          {battle.phase==='question'&&<button disabled={busy} onClick={()=>advance('reveal')} className="btn-gold">اكشف الإجابة</button>}
          {battle.phase==='reveal'&&<button disabled={busy} onClick={()=>advance('next')} className="btn-gold">{battle.round_index+1>=battle.rounds_total?'إنهاء وعرض النتيجة':'السؤال التالي'}</button>}
          {battle.phase!=='ended'&&<button disabled={busy} onClick={()=>advance('end')} className="btn-ghost">إنهاء المسابقة</button>}
          {battle.phase==='ended'&&<button onClick={()=>{setBattle(null);setNotice('يمكنك إنشاء مسابقة جديدة.')}} className="btn-gold">إنشاء مسابقة أخرى</button>}
        </div>
      </div>
      <div className="card"><h2 className="mb-3 font-bold">الطلاب المشاركون ({battle.player_count})</h2><div className="grid gap-2 sm:grid-cols-2">{battle.players?.map((p,i)=><div key={i} className="flex items-center justify-between rounded-lg bg-slate-50 p-3 text-sm"><span>{p.name} <small className={p.team==='a'?'text-blue-700':'text-rose-700'}>({p.team==='a'?'الأزرق':'الأحمر'})</small></span><span>{battle.phase==='reveal'||battle.phase==='ended'?p.score+' نقطة':p.answered?'أجاب ✓':'ينتظر'}</span></div>)}</div></div>
    </section>}
    {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {notice&&<p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
  </div>;
}

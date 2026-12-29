'use client';

import { useCallback, useEffect, useState } from 'react';

type Player = { name: string; score: number; answered: number; step: number; total: number; finished: boolean };
type Board = { code: string; title: string; total: number; players: Player[] };

/** متابعة المعلم في التحدي الفردي: كل طالب وصل فين وكام نقطة. */
export default function SoloMonitor({ code }: { code: string }) {
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState('');
  const [joinUrl, setJoinUrl] = useState('');

  useEffect(() => {
    setJoinUrl(`${window.location.origin}/games`);
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/games/control', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'solo-board', code }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) { setError(json.error ?? 'تعذر تحديث اللوحة.'); return; }
      setBoard(json.board as Board);
      setError('');
    } catch {
      setError('مشكلة في الاتصال.');
    }
  }, [code]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 2500);
    return () => clearInterval(timer);
  }, [load]);

  const players = board?.players ?? [];
  const finished = players.filter((player) => player.finished).length;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-navy p-5 text-white">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <p className="text-xs font-bold tracking-wide text-gold">كود اللعبة</p>
            <p className="font-mono text-5xl font-extrabold tracking-[0.35em] text-gold" dir="ltr">{code}</p>
          </div>
          <div className="flex-1" />
          <div className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-center">
            <p className="text-xs text-white/70">لاعبين</p>
            <p className="text-xl font-extrabold">{players.length}</p>
          </div>
          <div className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-center">
            <p className="text-xs text-white/70">خلصوا</p>
            <p className="text-xl font-extrabold">{finished}</p>
          </div>
        </div>
        <p className="mt-3 text-sm text-white/70">دخول الطلبة: <span dir="ltr" className="font-mono text-white">{joinUrl}</span> — وبعدين الكود {code}</p>
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-800">{error}</p>}

      <div className="card">
        <h2 className="mb-2 text-sm font-extrabold text-navy/70">الترتيب اللحظي</h2>
        {players.length === 0 && <p className="text-sm text-navy/60">لسه محدش دخل. قول للطلبة يدخلوا بالكود.</p>}
        <div className="space-y-2">
          {players.map((player, index) => (
            <div key={player.name} className="flex items-center gap-3">
              <span className="w-5 text-center text-sm font-bold text-navy/40">{index + 1}</span>
              <span className="flex-1 text-sm font-bold">{player.name}</span>
              <span className="w-24 text-xs text-navy/50">{player.finished ? 'خلص ✓' : `سؤال ${player.step + 1} من ${player.total}`}</span>
              <div className="h-2 w-24 overflow-hidden rounded-full bg-navy/10">
                <div className="h-full bg-gold" style={{ width: `${player.total ? Math.min(100, Math.round((player.step / player.total) * 100)) : 0}%` }} />
              </div>
              <span className="w-12 text-left text-sm font-extrabold">{player.score}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

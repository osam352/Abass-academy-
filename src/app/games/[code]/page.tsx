'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SoloPlayer from './solo-player';
import type { GameKind } from '@/lib/games/types';

export default function GameEntry({ params }: { params: { code: string } }) {
  const code = String(params.code ?? '').toUpperCase();
  const router = useRouter();
  const [kind, setKind] = useState<GameKind | null>(null);
  const [error, setError] = useState('');
  const [notReady, setNotReady] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch(`/api/games/lookup?room=${encodeURIComponent(code)}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => {
        if (!alive) return;
        if (!json.ok) {
          if (json.notReady) { setNotReady(true); setError(json.error ?? 'الألعاب لسه بتتجهز، جرّب تاني قريب.'); return; }
          setError(json.error ?? 'اللعبة مش موجودة.'); return;
        }
        const found = String(json.game.kind) as GameKind;
        if (found === 'team') { router.replace(`/battle/${code}`); return; }
        setKind(found);
      })
      .catch(() => setError('مشكلة في الاتصال.'));
    return () => { alive = false; };
  }, [code, router]);

  if (error) {
    return (
      <div className="mx-auto max-w-md">
        <div className="card text-center">
          {notReady && <p className="text-4xl">🎮</p>}
          <p className={`text-lg font-extrabold ${notReady ? 'text-navy' : 'text-red-700'}`}>{error}</p>
          <Link href="/games" className="btn-gold mt-3">{notReady ? 'رجوع لصفحة الألعاب' : 'جرّب كود تاني'}</Link>
        </div>
      </div>
    );
  }

  if (kind === 'wheel') {
    return (
      <div className="mx-auto max-w-md">
        <div className="card text-center">
          <p className="text-4xl">🎡</p>
          <p className="mt-2 text-lg font-extrabold">دي عجلة أسئلة</p>
          <p className="mt-1 text-sm text-navy/60">العجلة بتتلف على شاشة الفصل — بص على البروجيكتور.</p>
          <Link href={`/games/${code}/screen`} className="btn-gold mt-3 w-full">افتح شاشة الفصل</Link>
        </div>
      </div>
    );
  }

  if (kind === 'solo') return <SoloPlayer code={code} />;
  return <p className="card text-center text-sm text-navy/60">بنفتح اللعبة…</p>;
}

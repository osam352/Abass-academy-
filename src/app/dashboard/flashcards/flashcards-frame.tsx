'use client';

import { useEffect, useRef, useState } from 'react';

type FrameState = 'loading' | 'ready' | 'slow';

export default function FlashcardsFrame({ url }: { url: string }) {
  const [state, setState] = useState<FrameState>('loading');
  const [reloadKey, setReloadKey] = useState(0);
  const frameRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    setState('loading');
    const timer = window.setTimeout(() => {
      setState((current) => (current === 'loading' ? 'slow' : current));
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [reloadKey]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-navy/60">
          التطبيق بيفتح جوه المنصة. لو مش ظاهر، افتحه في تاب جديد من الزرار.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="rounded-xl border border-navy/15 px-3 py-2 text-xs font-bold text-navy transition hover:bg-navy hover:text-white"
          >
            إعادة تحميل
          </button>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-gold px-3 py-2 text-xs"
          >
            افتح البطاقات في تاب جديد
          </a>
        </div>
      </div>

      {state === 'slow' && (
        <div className="card border border-amber-300 bg-amber-50 text-amber-900">
          <b className="block">التطبيق مفتحش بسرعة</b>
          <span className="mt-1 block text-sm">
            ممكن يكون المتصفح مانع عرض التطبيق جوه الصفحة. دوس «افتح البطاقات في تاب جديد» وهتلاقي كل البطاقات شغالة.
          </span>
          <a href={url} target="_blank" rel="noopener noreferrer" className="btn-gold mt-3 inline-flex">افتح البطاقات</a>
        </div>
      )}

      <div className="relative overflow-hidden rounded-2xl border border-navy/10 bg-white shadow-sm">
        {state === 'loading' && (
          <div className="absolute inset-x-0 top-0 z-10 flex items-center gap-2 bg-white/90 px-3 py-2 text-xs font-bold text-navy/70">
            <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-gold border-t-transparent" aria-hidden="true" />
            بنجهّز البطاقات…
          </div>
        )}
        <iframe
          key={reloadKey}
          ref={frameRef}
          src={url}
          title="بطاقات عباس أكاديمي"
          onLoad={() => setState('ready')}
          allow="fullscreen; clipboard-write"
          referrerPolicy="no-referrer-when-downgrade"
          className="h-[70vh] min-h-[520px] w-full border-0 sm:h-[78vh]"
        />
      </div>
    </div>
  );
}

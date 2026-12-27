'use client';

/**
 * «شاطر» — شخصية التطبيق. SVG محلي، بدون أي صور مولّدة في وقت التشغيل.
 * المزاج بيتغيّر حسب الموقف: مرح، بيفكر، بيشجّع، أو بيطبطب بعد الغلط.
 */
export type MascotMood = 'happy' | 'thinking' | 'cheer' | 'oops';

export function ShatterMascot({ mood = 'happy', size = 96, className = '' }: { mood?: MascotMood; size?: number; className?: string }) {
  const eye = mood === 'thinking' ? 4.2 : 5.2;
  const eyeY = mood === 'thinking' ? 45 : 44;
  const mouth =
    mood === 'oops'
      ? 'M40 62 Q50 56 60 62'
      : mood === 'thinking'
        ? 'M42 63 h16'
        : 'M38 58 Q50 70 62 58';
  const arm = mood === 'cheer' ? 'M18 58 q-10 -14 2 -20' : 'M20 66 q-9 -2 -11 6';

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={`shatter-mascot ${mood === 'cheer' ? 'is-cheer' : ''} ${className}`}
      role="img"
      aria-label="شاطر"
    >
      <defs>
        <radialGradient id="sh-body" cx="38%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#FFE7A8" />
          <stop offset="55%" stopColor="#FFC24B" />
          <stop offset="100%" stopColor="#F59E0B" />
        </radialGradient>
        <linearGradient id="sh-cap" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="92" rx="26" ry="5" fill="#0f2347" opacity="0.10" />
      <path d="M50 10 q6 8 2 14" stroke="#059669" strokeWidth="3.4" fill="none" strokeLinecap="round" />
      <circle cx="54" cy="9" r="5.2" fill="url(#sh-cap)" />
      <circle cx="50" cy="54" r="34" fill="url(#sh-body)" />
      <circle cx="23" cy="58" r="6" fill="#FCD34D" opacity="0.55" />
      <circle cx="77" cy="58" r="6" fill="#FCD34D" opacity="0.55" />
      <ellipse cx="30" cy="63" rx="6" ry="4" fill="#FB7185" opacity="0.45" />
      <ellipse cx="70" cy="63" rx="6" ry="4" fill="#FB7185" opacity="0.45" />
      <circle cx="38" cy={eyeY} r={eye} fill="#0F172A" />
      <circle cx="62" cy={eyeY} r={eye} fill="#0F172A" />
      <circle cx="39.6" cy={eyeY - 1.8} r="1.7" fill="#fff" />
      <circle cx="63.6" cy={eyeY - 1.8} r="1.7" fill="#fff" />
      <path d={mouth} stroke="#0F172A" strokeWidth="3.2" fill="none" strokeLinecap="round" />
      <path d={arm} stroke="#F59E0B" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M82 66 q9 -2 11 6" stroke="#F59E0B" strokeWidth="5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** نجمة التقدّم — بتظهر لما الطالب يجاوب صح. */
export function Star({ filled = true, size = 22 }: { filled?: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path
        d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4 6.2 20.5l1.1-6.5L2.6 9.4l6.5-.9z"
        fill={filled ? '#F59E0B' : 'none'}
        stroke={filled ? '#B45309' : '#CBD5E1'}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

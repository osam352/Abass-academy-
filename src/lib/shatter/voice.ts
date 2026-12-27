'use client';

/**
 * الإجابة بالصوت — بتعتمد على التعرف على الكلام المدمج في المتصفح نفسه (ar-EG).
 * مفيش أي صوت بيتبعت لأي سيرفر عندنا: اللي بيحصل هو اللي المتصفح بيعمله أصلًا.
 * لو المتصفح مش داعم أو الإذن مرفوض، بنرجع سبب واضح والطالب يكمّل بالضغط عادي.
 */

type RecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
};

function Ctor(): (new () => RecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as any;
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) as (new () => RecognitionLike) | null;
}

export function voiceSupported(): boolean {
  return Boolean(Ctor());
}

export type VoiceResult =
  | { kind: 'heard'; transcript: string }
  | { kind: 'unsupported' }
  | { kind: 'denied' }
  | { kind: 'no-speech' }
  | { kind: 'error'; reason: string };

const ONCE_MS = 8000;

/** يفتح المايك مرة واحدة ويستنى جملة واحدة. */
export function listenOnce(): Promise<VoiceResult> {
  const Recognition = Ctor();
  if (!Recognition) return Promise.resolve({ kind: 'unsupported' });

  return new Promise<VoiceResult>((resolve) => {
    let settled = false;
    const finish = (value: VoiceResult) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        recognition.abort();
      } catch {
        /* تجاهل */
      }
      resolve(value);
    };

    const recognition = new Recognition();
    recognition.lang = 'ar-EG';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;

    recognition.onresult = (event: any) => {
      const results = event?.results?.[0];
      const transcript = String(results?.[0]?.transcript ?? '').trim();
      if (!transcript) return finish({ kind: 'no-speech' });
      finish({ kind: 'heard', transcript });
    };
    recognition.onerror = (event: any) => {
      const code = String(event?.error ?? '');
      if (code === 'not-allowed' || code === 'service-not-allowed') return finish({ kind: 'denied' });
      if (code === 'no-speech') return finish({ kind: 'no-speech' });
      if (code === 'aborted') return finish({ kind: 'no-speech' });
      finish({ kind: 'error', reason: code || 'unknown' });
    };
    recognition.onend = () => finish({ kind: 'no-speech' });

    const timer = window.setTimeout(() => finish({ kind: 'no-speech' }), ONCE_MS);

    try {
      recognition.start();
    } catch {
      finish({ kind: 'error', reason: 'start-failed' });
    }
  });
}

/** تطبيع عربي بسيط للمقارنة. */
export function normalizeSpoken(value: string): string {
  return String(value ?? '')
    .toLocaleLowerCase('ar')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const NUMBER_WORDS: Record<string, number> = {
  'واحد': 0, 'الاول': 0, 'اول': 0, 'اولي': 0, '١': 0, '1': 0,
  'اتنين': 1, 'اثنين': 1, 'تنين': 1, 'التاني': 1, 'تاني': 1, 'ثاني': 1, '٢': 1, '2': 1,
  'تلاته': 2, 'ثلاثه': 2, 'التالت': 2, 'تالت': 2, 'ثالث': 2, '٣': 2, '3': 2,
  'اربعه': 3, 'الرابع': 3, 'رابع': 3, '٤': 3, '4': 3,
  'خمسه': 4, 'الخامس': 4, 'خامس': 4, '٥': 4, '5': 4,
  'سته': 5, 'السادس': 5, 'سادس': 5, '٦': 5, '6': 5
};

/**
 * يحوّل اللي المتصفح سمعه لرقم خيار: بالرقم اللي اتقال، أو بنص الخيار نفسه.
 * بيرجع -1 لو مش واضح.
 */
export function pickOption(transcript: string, options: string[]): number {
  const spoken = normalizeSpoken(transcript);
  if (!spoken) return -1;

  const words = spoken.split(' ');
  for (const word of words) {
    if (Object.prototype.hasOwnProperty.call(NUMBER_WORDS, word)) {
      const index = NUMBER_WORDS[word];
      if (index < options.length) return index;
    }
  }

  // نص الخيار نفسه: أعلى تطابق بين الخيار والكلام.
  let best = -1;
  let bestScore = 0;
  options.forEach((option, index) => {
    const label = normalizeSpoken(option);
    if (label.length < 2) return;
    if (spoken.includes(label) || label.includes(spoken)) {
      if (label.length > bestScore) {
        bestScore = label.length;
        best = index;
      }
      return;
    }
    const words = label.split(' ').filter((word) => word.length > 2);
    const hits = words.filter((word) => spoken.includes(word)).length;
    const score = words.length ? hits / words.length : 0;
    if (score >= 0.6 && score * label.length > bestScore) {
      bestScore = score * label.length;
      best = index;
    }
  });
  return best;
}

'use client';

/**
 * مؤثرات «شاطر» الصوتية — كلها بتتولد في المتصفح بـ Web Audio API،
 * مفيش ملفات صوت ولا تكلفة. قصيرة، هادية، ومش حادة.
 *
 * • صح: نغمتين طالعتين (دافيّة).
 * • غلط: نغمتين هابطتين بنعومة — بدون أزيز أو صوت إنذار.
 * • نجمة: لمعة سريعة عالية.
 * • نهاية الدرس: أربع نغمات قصيرة.
 *
 * لو الجهاز في وضع صامت أو المتصفح مش مدعوم، بنسكت بهدوء (مفيش محاولة إجبار الصوت).
 */

const STORE_KEY = 'shatter.sound.v1';

let ctx: AudioContext | null = null;
let muted = false;

function AudioCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return (window.AudioContext || (window as any).webkitAudioContext || null) as typeof AudioContext | null;
}

export function readMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(STORE_KEY) === 'off';
  } catch {
    return false;
  }
}

export function setMuted(value: boolean) {
  muted = value;
  try {
    window.localStorage.setItem(STORE_KEY, value ? 'off' : 'on');
  } catch {
    /* التخزين مقفول — الاختيار بيفضل للجلسة */
  }
}

/**
 * لازم يتنادى جوه ضغطة المستخدم عشان المتصفح يسمح بالصوت.
 * بيرجع حالة السياق الحقيقية عشان الواجهة تقول الحقيقة لو المتصفح رافض.
 */
export function primeAudio(): 'running' | 'suspended' | 'unsupported' | 'muted' {
  if (typeof window === 'undefined') return 'unsupported';
  muted = readMuted();
  const Ctor = AudioCtor();
  if (!Ctor) return 'unsupported';
  if (!ctx) {
    try {
      ctx = new Ctor();
    } catch {
      ctx = null;
      return 'unsupported';
    }
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  return muted ? 'muted' : (ctx.state === 'running' ? 'running' : 'suspended');
}

/** حالة الصوت الظاهرة للمستخدم. */
export function audioStatus(): 'running' | 'suspended' | 'unsupported' | 'muted' | 'none' {
  if (typeof window === 'undefined') return 'none';
  if (!AudioCtor()) return 'unsupported';
  if (readMuted()) return 'muted';
  if (!ctx) return 'none';
  return ctx.state === 'running' ? 'running' : 'suspended';
}

/**
 * بيرجع السياق بس لو فعلاً شغال. لو المتصفح لسه موقّفه، بنحاول نشغّله
 * (مسموح لأن النداء جاي من ضغطة)، ولو فضل موقوف بنسكت — من غير أي إجبار.
 */
async function ready(): Promise<AudioContext | null> {
  if (muted) return null;
  const Ctor = AudioCtor();
  if (!Ctor) return null;
  if (!ctx) {
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      /* المتصفح رافض */
    }
  }
  if (ctx.state !== 'running') return null;
  return ctx;
}

type ToneArgs = { freq: number; at: number; dur: number; gain?: number; type?: OscillatorType; glideTo?: number };

function tone(context: AudioContext, { freq, at, dur, gain = 0.09, type = 'sine', glideTo }: ToneArgs) {
  const start = context.currentTime + at;
  const osc = context.createOscillator();
  const amp = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, start + dur);
  // مظروف ناعم: مفيش طقطقة في الأول ولا في الآخر.
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.02);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(amp).connect(context.destination);
  osc.start(start);
  osc.stop(start + dur + 0.03);
}

/** إجابة صح — نغمتان طالعتان، أقل من نص ثانية. */
export async function playCorrect() {
  const context = await ready();
  if (!context) return;
  tone(context, { freq: 523.25, at: 0, dur: 0.16, gain: 0.085, type: 'triangle' });
  tone(context, { freq: 783.99, at: 0.11, dur: 0.22, gain: 0.075, type: 'triangle' });
}

/** إجابة غلط — هابطة بنعومة، بدون أزيز. */
export async function playWrong() {
  const context = await ready();
  if (!context) return;
  tone(context, { freq: 392, at: 0, dur: 0.2, gain: 0.06, type: 'sine', glideTo: 329.63 });
  tone(context, { freq: 261.63, at: 0.13, dur: 0.26, gain: 0.05, type: 'sine' });
}

/** نجمة — لمعة قصيرة. */
export async function playStar() {
  const context = await ready();
  if (!context) return;
  tone(context, { freq: 1046.5, at: 0, dur: 0.1, gain: 0.05, type: 'sine' });
  tone(context, { freq: 1318.5, at: 0.07, dur: 0.1, gain: 0.045, type: 'sine' });
  tone(context, { freq: 1567.98, at: 0.14, dur: 0.16, gain: 0.04, type: 'sine' });
}

/** نهاية الدرس — أربع نغمات قصيرة (أقل من ثانية). */
export async function playFinish() {
  const context = await ready();
  if (!context) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, index) => {
    tone(context, { freq, at: index * 0.13, dur: index === notes.length - 1 ? 0.32 : 0.18, gain: 0.08, type: 'triangle' });
  });
}

/** للاختبار: هل الصوت شغال فعلًا في الجلسة دي؟ */
export function audioState(): string {
  return ctx ? ctx.state : 'none';
}

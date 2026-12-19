'use client';

import { useEffect, useRef, useState } from 'react';

type Props = {
  title: string;
  text: string;
  audioUrl?: string | null;
};

function arabicSpeechText(value: string) {
  return value
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^\`]*`/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/www\.\S+/gi, ' ')
    .replace(/\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+[.)]\s+/gm, '')
    .replace(/\b(?:const|let|var|function|return|import|export|from|async|await|true|false|null|undefined|class|interface|type|select|insert|update|delete|where|public|storage|supabase|react|nextjs|typescript|javascript|html|css|sql|api|url|uuid|json)\b/gi, ' ')
    .replace(/[^\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0660-\u0669\u06F0-\u06F9\d\s،؛؟.!:()«»“”\-]/g, ' ')
    .replace(/[A-Za-z_{}<>/=\[\]$#@]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitText(value: string, maxLength = 180) {
  const clean = arabicSpeechText(value);
  if (!clean) return [];
  const sentences = clean.match(/[^.!?؟؛]+[.!?؟؛]?/g) ?? [clean];
  const chunks: string[] = [];
  let current = '';
  for (const sentence of sentences) {
    const part = sentence.trim();
    if (!part) continue;
    if ((current + ' ' + part).trim().length <= maxLength) {
      current = (current + ' ' + part).trim();
      continue;
    }
    if (current) chunks.push(current);
    if (part.length <= maxLength) {
      current = part;
      continue;
    }
    for (let i = 0; i < part.length; i += maxLength) chunks.push(part.slice(i, i + maxLength));
    current = '';
  }
  if (current) chunks.push(current);
  return chunks;
}

export function LessonAudioButton({ title, text, audioUrl }: Props) {
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const chunksRef = useRef<string[]>([]);
  const indexRef = useRef(0);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function stopReading() {
    window.speechSynthesis.cancel();
    chunksRef.current = [];
    indexRef.current = 0;
    setSpeaking(false);
    setPaused(false);
  }

  function chooseArabicMaleVoice() {
    const voices = window.speechSynthesis.getVoices();
    const arabicVoices = voices.filter(voice => voice.lang.toLowerCase().startsWith('ar'));
    const maleHints = /male|hamed|hamid|majed|maged|tarik|tariq|naayf|nayef|salim|sami|omar|ahmed|yousef|يوسف|أحمد|عمر|حامد|ماجد|طارق|سالم/i;
    return arabicVoices.find(voice => maleHints.test(voice.name));
  }

  function speakNext() {
    const chunk = chunksRef.current[indexRef.current];
    if (!chunk) {
      setSpeaking(false);
      setPaused(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(chunk);
    utterance.lang = 'ar-EG';
    utterance.rate = 0.9;
    utterance.pitch = 1;
    const arabicVoice = chooseArabicMaleVoice();
    if (!arabicVoice) {
      setSpeaking(false);
      setUnsupported(true);
      return;
    }
    utterance.voice = arabicVoice;
    utterance.onend = () => {
      indexRef.current += 1;
      speakNext();
    };
    utterance.onerror = () => {
      setSpeaking(false);
      setPaused(false);
    };
    window.speechSynthesis.speak(utterance);
  }

  function startReading() {
    if (!('speechSynthesis' in window)) {
      setUnsupported(true);
      return;
    }
    stopReading();
    chunksRef.current = splitText(title + '. ' + text);
    indexRef.current = 0;
    if (!chunksRef.current.length) {
      setUnsupported(true);
      return;
    }
    setUnsupported(false);
    setSpeaking(true);
    setPaused(false);
    speakNext();
  }

  if (audioUrl) {
    return (
      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-3 sm:p-4" aria-label="الاستماع إلى الدرس">
        <div className="mb-2 flex items-center gap-2 font-extrabold text-amber-950">🔊 استمع إلى قراءة الدرس</div>
        <audio src={audioUrl} controls preload="metadata" className="w-full" aria-label={`الصوت المصاحب لدرس ${title}`} />
      </section>
    );
  }

  return (
    <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 sm:p-4" aria-label="القراءة الصوتية للدرس">
      <div className="min-w-0 flex-1">
        <div className="font-extrabold text-amber-950">🔊 استمع إلى قراءة الدرس</div>
        <p className="mt-1 text-xs leading-6 text-amber-900">سيُستخدم صوت عربي رجالي معروف على جهازك فقط. إذا لم يتوفر، لن نشغّل صوتًا نسائيًا بدلًا منه.</p>
      </div>
      {!speaking ? (
        <button type="button" onClick={startReading} className="rounded-xl bg-amber-600 px-4 py-2 font-bold text-white hover:bg-amber-700">
          ▶ اقرأ الدرس
        </button>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { if (paused) { window.speechSynthesis.resume(); setPaused(false); } else { window.speechSynthesis.pause(); setPaused(true); } }} className="rounded-xl bg-amber-600 px-4 py-2 font-bold text-white">
            {paused ? 'استكمال' : 'إيقاف مؤقت'}
          </button>
          <button type="button" onClick={stopReading} className="rounded-xl border border-amber-300 bg-white px-4 py-2 font-bold text-amber-950">
            إيقاف
          </button>
        </div>
      )}
      {unsupported && <p role="status" className="w-full text-sm text-red-700">لا يتوفر صوت عربي رجالي معروف على هذا الجهاز، أو لا يوجد نص عربي قابل للقراءة. استخدم التسجيل الصوتي المعتمد عند توفره.</p>}
    </section>
  );
}

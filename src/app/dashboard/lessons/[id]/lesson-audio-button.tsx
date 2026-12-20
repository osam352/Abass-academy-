'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { narrationText, splitForSpeech } from '@/lib/narration';

type Props = {
  title: string;
  text: string;
  audioUrl?: string | null;
  hasVideo?: boolean;
};

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return minutes + ':' + String(rest).padStart(2, '0');
}

/**
 * زر «استمع إلى الدرس» بجوار الفيديو.
 * - لو فيه تسجيل معتمد: مشغّل صوت كامل (تشغيل/إيقاف مؤقت/استكمال/إعادة) بشريط تقدم ومدة.
 * - لو مفيش تسجيل: رسالة واضحة إن الصوت غير متاح، مع قراءة تجريبية بصوت الجهاز
 *   فقط لو الجهاز عنده صوت عربي رجالي معروف (عمر ما نشغّل صوت نسائي بديل).
 */
export function LessonAudioButton({ title, text, audioUrl, hasVideo }: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const chunksRef = useRef<string[]>([]);
  const indexRef = useRef(0);

  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);

  const [deviceReading, setDeviceReading] = useState(false);
  const [devicePaused, setDevicePaused] = useState(false);
  const [deviceUnavailable, setDeviceUnavailable] = useState(false);

  const narration = useMemo(() => narrationText(title, [text]), [title, text]);

  const stopDeviceReading = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    chunksRef.current = [];
    indexRef.current = 0;
    setDeviceReading(false);
    setDevicePaused(false);
  }, []);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, []);

  function pauseAudio() {
    audioRef.current?.pause();
  }

  function openPlayer() {
    setOpen(true);
    setError('');
  }

  function handleMainClick() {
    if (!audioUrl) { setOpen(true); setError(''); return; }
    if (!open) {
      openPlayer();
      const el = audioRef.current;
      if (el) {
        setLoading(true);
        const attempt = el.play();
        if (attempt && typeof attempt.catch === 'function') {
          attempt.catch(() => {
            setLoading(false);
            setPlaying(false);
            setError('تعذّر تشغيل التسجيل على هذا الجهاز. اضغط زر التشغيل في المشغّل أو افتح الرابط مباشرة.');
          });
        }
      }
      return;
    }
    togglePlay();
  }

  function togglePlay() {
    const el = audioRef.current;
    if (!el) return;
    setError('');
    if (el.paused) {
      setLoading(true);
      const attempt = el.play();
      if (attempt && typeof attempt.catch === 'function') {
        attempt.catch(() => {
          setLoading(false);
          setPlaying(false);
          setError('تعذّر تشغيل التسجيل على هذا الجهاز. جرّب مرة أخرى أو افتح الرابط مباشرة.');
        });
      }
    } else {
      el.pause();
    }
  }

  function restart() {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = 0;
    setCurrent(0);
    if (el.paused) togglePlay();
  }

  function seek(value: number) {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = value;
    setCurrent(value);
  }

  function chooseArabicMaleVoice() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return undefined;
    const voices = window.speechSynthesis.getVoices();
    const arabicVoices = voices.filter(voice => voice.lang.toLowerCase().startsWith('ar'));
    const maleHints = /male|hamed|hamid|majed|maged|tarik|tariq|naayf|nayef|salim|sami|omar|ahmed|yousef|يوسف|أحمد|عمر|حامد|ماجد|طارق|سالم/i;
    return arabicVoices.find(voice => maleHints.test(voice.name));
  }

  function speakNext() {
    const chunk = chunksRef.current[indexRef.current];
    if (!chunk) {
      setDeviceReading(false);
      setDevicePaused(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(chunk);
    utterance.lang = 'ar-EG';
    utterance.rate = 0.9;
    utterance.pitch = 1;
    const voice = chooseArabicMaleVoice();
    if (!voice) {
      setDeviceReading(false);
      setDeviceUnavailable(true);
      return;
    }
    utterance.voice = voice;
    utterance.onend = () => {
      indexRef.current += 1;
      speakNext();
    };
    utterance.onerror = () => {
      setDeviceReading(false);
      setDevicePaused(false);
    };
    window.speechSynthesis.speak(utterance);
  }

  function startDeviceReading() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setDeviceUnavailable(true);
      return;
    }
    stopDeviceReading();
    chunksRef.current = splitForSpeech(narration);
    indexRef.current = 0;
    if (!chunksRef.current.length || !chooseArabicMaleVoice()) {
      setDeviceUnavailable(true);
      return;
    }
    setDeviceUnavailable(false);
    setDeviceReading(true);
    setDevicePaused(false);
    speakNext();
  }

  const percent = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;

  return (
    <section className="lesson-media-bar" aria-label="الاستماع إلى الدرس">
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="metadata"
          className="lesson-audio-src"
          onPlay={() => { setPlaying(true); setLoading(false); }}
          onPause={() => setPlaying(false)}
          onWaiting={() => setLoading(true)}
          onPlaying={() => setLoading(false)}
          onCanPlay={() => setLoading(false)}
          onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
          onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime || 0)}
          onEnded={() => { setPlaying(false); setCurrent(0); }}
          onError={() => { setLoading(false); setPlaying(false); setError('تعذّر تحميل ملف التسجيل. تأكد من الرابط أو أعد رفع الصوت.'); }}
        />
      )}
      <div className="flex flex-wrap items-center gap-2">
        {audioUrl ? (
          <button
            type="button"
            onClick={handleMainClick}
            className="btn-audio"
            aria-expanded={open}
          >
            <span aria-hidden="true">🔊</span>
            {playing ? 'إيقاف مؤقت' : 'استمع إلى الدرس'}
          </button>
        ) : (
          <button type="button" disabled aria-disabled="true" title="التسجيل الصوتي غير متاح بعد" className="btn-audio btn-audio-idle is-disabled">
            <span aria-hidden="true">🔇</span>
            الاستماع غير متاح
          </button>
        )}
        {hasVideo && (
          <a href="#lesson-video" className="btn-ghost" onClick={pauseAudio}>
            <span aria-hidden="true">🎬</span>
            شاهد الفيديو
          </a>
        )}
        <span className={'lesson-audio-state ' + (audioUrl ? 'is-ready' : 'is-missing')}>
          {audioUrl ? 'التسجيل الصوتي متاح' : 'التسجيل الصوتي غير متاح بعد'}
        </span>
      </div>

      {open && audioUrl && (
        <div className="lesson-audio-player">
          <div className="flex items-center gap-2">
            <button type="button" onClick={togglePlay} className="lesson-audio-control" aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل'}>
              <span aria-hidden="true">{loading ? '…' : playing ? '⏸' : '▶'}</span>
            </button>
            <button type="button" onClick={restart} className="lesson-audio-control" aria-label="إعادة من البداية">
              <span aria-hidden="true">↺</span>
            </button>
            <div className="min-w-0 flex-1">
              <input
                type="range"
                min={0}
                max={duration || 0}
                step={0.5}
                value={current}
                onChange={(event) => seek(Number(event.target.value))}
                className="lesson-audio-range"
                style={{ ['--audio-progress' as any]: percent + '%' }}
                aria-label="موضع التشغيل"
                dir="ltr"
                disabled={!duration}
              />
              <div className="lesson-audio-time" dir="ltr">
                <span>{formatTime(current)}</span>
                <span>{duration ? formatTime(duration) : '--:--'}</span>
              </div>
            </div>
          </div>
          {loading && !error && <p className="lesson-audio-note">جارٍ تحميل التسجيل…</p>}
          {error && <p className="lesson-audio-error" role="status">{error}</p>}
        </div>
      )}

      {open && !audioUrl && (
        <div className="lesson-audio-player">
          <p className="lesson-audio-note">
            لم يُرفع تسجيل صوتي معتمد لهذا الدرس بعد. سيظهر زر التشغيل تلقائيًا بمجرد إضافة التسجيل من استوديو الصوت.
          </p>
          {!deviceUnavailable ? (
            <div className="flex flex-wrap items-center gap-2">
              {!deviceReading ? (
                <button type="button" onClick={startDeviceReading} className="btn-ghost">قراءة تجريبية بصوت الجهاز</button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (devicePaused) { window.speechSynthesis.resume(); setDevicePaused(false); }
                      else { window.speechSynthesis.pause(); setDevicePaused(true); }
                    }}
                    className="btn-ghost"
                  >
                    {devicePaused ? 'استكمال' : 'إيقاف مؤقت'}
                  </button>
                  <button type="button" onClick={stopDeviceReading} className="btn-ghost">إيقاف</button>
                </>
              )}
              <span className="text-xs text-amber-900">تُستخدم قراءة الجهاز فقط لو كان به صوت عربي رجالي معروف.</span>
            </div>
          ) : (
            <p className="lesson-audio-error" role="status">
              لا يوجد صوت عربي رجالي معروف على هذا الجهاز، ولن نشغّل صوتًا نسائيًا بدلًا منه. استخدم التسجيل الصوتي المعتمد عند إضافته.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

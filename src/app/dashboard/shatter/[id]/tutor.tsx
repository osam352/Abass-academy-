'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ShatterMascot, Star } from '@/components/shatter/mascot';
import type { PublicLesson, ShatterProgress } from '@/lib/shatter/types';
import { completeShatterLesson } from './actions';
import { playCorrect, playWrong, playStar, playFinish, primeAudio, readMuted, setMuted } from '@/lib/shatter/sfx';
import { listenOnce, pickOption, voiceSupported } from '@/lib/shatter/voice';

type Phase = 'ask' | 'right' | 'wrong' | 'reask' | 'reask-right' | 'reask-wrong' | 'done';

const STORE = (id: string) => `shatter.v1.${id}`;

function readProgress(id: string): ShatterProgress {
  if (typeof window === 'undefined') return { stars: 0, firstTry: 0, done: false, updatedAt: 0 };
  try {
    const raw = window.localStorage.getItem(STORE(id));
    if (!raw) return { stars: 0, firstTry: 0, done: false, updatedAt: 0 };
    const parsed = JSON.parse(raw) as ShatterProgress;
    return {
      stars: Number(parsed?.stars ?? 0) || 0,
      firstTry: Number(parsed?.firstTry ?? 0) || 0,
      done: Boolean(parsed?.done),
      updatedAt: Number(parsed?.updatedAt ?? 0) || 0
    };
  } catch {
    return { stars: 0, firstTry: 0, done: false, updatedAt: 0 };
  }
}

function writeProgress(id: string, value: ShatterProgress) {
  try {
    window.localStorage.setItem(STORE(id), JSON.stringify(value));
  } catch {
    /* التخزين المحلي ممكن يكون مقفول — التقدم بيفضل في الصفحة */
  }
}

/** صوت عربي من المتصفح نفسه: مجاني، من غير أي خدمة خارجية. */
function pickArabicVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices() ?? [];
  const arabic = voices.filter((voice) => String(voice.lang || '').toLowerCase().startsWith('ar'));
  if (!arabic.length) return null;
  return arabic.find((voice) => /ar-eg|egypt/i.test(voice.lang + ' ' + voice.name)) ?? arabic[0];
}

export default function Tutor({ lesson, autoRead, platformLessonId }: { lesson: PublicLesson; autoRead: boolean; platformLessonId?: string }) {
  const total = lesson.questions.length;
  const [started, setStarted] = useState(false);
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState<Phase>('ask');
  const [selected, setSelected] = useState<number | null>(null);
  const [result, setResult] = useState<{ correct: boolean; correctIndex: number; why: string } | null>(null);
  const [explain, setExplain] = useState<string | null>(null);
  const [explainFrom, setExplainFrom] = useState<'ai' | 'bank' | null>(null);
  const [explainLoading, setExplainLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stars, setStars] = useState(0);
  const [firstTry, setFirstTry] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [soundOn, setSoundOn] = useState(autoRead);
  const [voiceInfo, setVoiceInfo] = useState<'unknown' | 'arabic' | 'no-arabic' | 'none'>('unknown');
  const [audioNote, setAudioNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMutedState] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [micBusy, setMicBusy] = useState(false);
  const [heard, setHeard] = useState<string | null>(null);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const touched = useRef(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const question = lesson.questions[step];
  const isReask = phase === 'reask' || phase === 'reask-right' || phase === 'reask-wrong';
  const options = isReask && question?.reask ? question.reask.options : question?.options ?? [];
  const prompt = isReask && question?.reask ? question.reask.prompt : question?.prompt ?? '';

  useEffect(() => {
    setMutedState(readMuted());
    setMicOn(voiceSupported());
  }, []);

  async function listen() {
    if (micBusy || busy) return;
    touched.current = true;
    primeAudio();
    stopSpeaking();
    setVoiceNote(null);
    setHeard(null);
    setMicBusy(true);
    const result = await listenOnce();
    setMicBusy(false);
    if (result.kind === 'unsupported') {
      setMicOn(false);
      setVoiceNote('الإجابة بالصوت مش متاحة على المتصفح ده — دوس على الإجابة عادي.');
      return;
    }
    if (result.kind === 'denied') {
      setVoiceNote('المايك مش مسموح. اسمح بالمايك من إعدادات المتصفح، أو دوس على الإجابة عادي.');
      return;
    }
    if (result.kind === 'no-speech') {
      setVoiceNote('مسمعتش حاجة. دوس على المايك تاني واتكلم واضح، أو دوس على الإجابة.');
      return;
    }
    if (result.kind === 'error') {
      setVoiceNote('المايك مش شغال دلوقتي. دوس على الإجابة عادي.');
      return;
    }
    const index = pickOption(result.transcript, options.map((option) => option.label));
    setHeard(result.transcript);
    if (index < 0) {
      setVoiceNote('مش عارف أطابق اللي قلته بخيار. قول رقم الخيار (واحد، اتنين، تلاتة) أو دوس على الإجابة.');
      return;
    }
    void answer(index, phase === 'reask');
  }

  function toggleSound() {
    const next = !muted;
    setMutedState(next);
    setMuted(next);
    if (!next) {
      const state = primeAudio();
      setAudioNote(state === 'running' ? null : state === 'suspended' ? 'المتصفح لسه مانع الصوت — دوس على الشاشة تاني.' : null);
      void playStar();
    }
  }

  useEffect(() => {
    const saved = readProgress(lesson.id);
    setStars(saved.stars);
    setFirstTry(saved.firstTry);
  }, [lesson.id]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      setVoiceInfo('none');
      return;
    }
    const check = () => {
      const voices = window.speechSynthesis.getVoices() ?? [];
      if (!voices.length) return setVoiceInfo('unknown');
      setVoiceInfo(voices.some((voice) => String(voice.lang || '').toLowerCase().startsWith('ar')) ? 'arabic' : 'no-arabic');
    };
    check();
    window.speechSynthesis.addEventListener?.('voiceschanged', check);
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', check);
  }, []);

  const speak = useCallback((text: string) => {
    if (!text) return;
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      setVoiceInfo('none');
      return;
    }
    const voices = window.speechSynthesis.getVoices() ?? [];
    if (!voices.length) {
      // مفيش أي صوت كلام على الجهاز: بنقولها بصراحة بدل زرار بيوهم إنه شغال.
      setVoiceInfo('none');
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickArabicVoice();
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
      setVoiceInfo('arabic');
    } else {
      // مفيش صوت عربي: بنقرأ بأي صوت متاح، وبنقول للمستخدم إن النطق ممكن يكون مش واضح.
      utterance.voice = voices[0];
      utterance.lang = voices[0].lang || 'ar-EG';
      setVoiceInfo('no-arabic');
    }
    utterance.rate = 0.92;
    utterance.pitch = 1.05;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }, []);

  const questionSpeech = useMemo(() => {
    if (!question) return '';
    return [prompt, ...options.map((option) => option.label)].join('. ');
  }, [prompt, options]);

  useEffect(() => {
    if (!soundOn || !touched.current || !question) return;
    const timer = window.setTimeout(() => speak(questionSpeech), 350);
    return () => window.clearTimeout(timer);
  }, [soundOn, question, questionSpeech, speak]);

  function stopSpeaking() {
    if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
    setSpeaking(false);
  }

  async function answer(choice: number, variant: boolean) {
    if (busy || !question) return;
    touched.current = true;
    const audioState = primeAudio();
    if (audioState === 'suspended') setAudioNote('المتصفح مانع الأصوات لحد ما تدوس على الشاشة — دوس تاني.');
    if (audioState === 'unsupported') setAudioNote('المتصفح ده مش بيدعم أصوات التشجيع — الشرح والنجوم شغالين عادي.');
    setBusy(true);
    setError(null);
    setSelected(choice);
    stopSpeaking();
    try {
      const response = await fetch('/api/shatter/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lesson: lesson.id, question: question.id, choice, variant })
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) throw new Error(data?.error || 'مش عارف أرد دلوقتي');
      setResult(data);
      if (data.correct) {
        setStars((value) => value + 1);
        if (!variant) setFirstTry((value) => value + 1);
        setPhase(variant ? 'reask-right' : 'right');
        void playCorrect();
        window.setTimeout(() => { void playStar(); }, 180);
        if (soundOn) window.setTimeout(() => speak('برافو عليك'), 150);
      } else {
        setPhase(variant ? 'reask-wrong' : 'wrong');
        void playWrong();
        void loadExplanation(choice, variant);
      }
    } catch {
      setError('مشكلة في الاتصال. جرّب تاني.');
      setSelected(null);
    } finally {
      setBusy(false);
    }
  }

  async function loadExplanation(choice: number, variant: boolean) {
    if (!question) return;
    setExplain(null);
    setExplainFrom(null);
    setExplainLoading(true);
    try {
      const response = await fetch('/api/shatter/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lesson: lesson.id, question: question.id, choice, variant })
      });
      const data = await response.json().catch(() => null);
      if (response.ok && data?.explanation) {
        setExplain(String(data.explanation));
        setExplainFrom(data.source === 'ai' ? 'ai' : 'bank');
        if (soundOn) window.setTimeout(() => speak(String(data.explanation)), 250);
        return;
      }
      setExplain(null);
    } catch {
      setExplain(null);
    } finally {
      setExplainLoading(false);
    }
  }

  function next() {
    stopSpeaking();
    setSelected(null);
    setResult(null);
    setExplain(null);
    setExplainFrom(null);
    setHeard(null);
    setVoiceNote(null);
    if (step + 1 >= total) {
      const finalStars = stars;
      writeProgress(lesson.id, { stars: finalStars, firstTry, done: true, updatedAt: Date.now() });
      setPhase('done');
      void playFinish();
      if (platformLessonId) {
        void completeShatterLesson(platformLessonId).catch(() => undefined);
      }
      return;
    }
    setStep(step + 1);
    setPhase('ask');
  }

  function startReask() {
    setSelected(null);
    setResult(null);
    setExplain(null);
    setExplainFrom(null);
    setPhase('reask');
  }

  function restart() {
    stopSpeaking();
    setStep(0);
    setSelected(null);
    setResult(null);
    setExplain(null);
    setPhase('ask');
  }

  if (!started) {
    return (
      <div className="sh-intro">
        <div className="sh-intro-art">
          <ShatterMascot mood="happy" size={150} />
        </div>
        <p className="sh-intro-kicker">مدرّسك الخصوصي</p>
        <h1 className="sh-intro-title">{lesson.title}</h1>
        <p className="sh-intro-sub">{lesson.subtitle}</p>
        <div className="sh-intro-meta">
          <span>{lesson.grade}</span>
          <span>·</span>
          <span>{total} أسئلة قصيرة</span>
        </div>
        <button
          type="button"
          className="sh-btn sh-btn-main sh-btn-big"
          onClick={() => {
            touched.current = true;
            primeAudio();
            setStarted(true);
            setPhase('ask');
            if (soundOn) window.setTimeout(() => speak('يلا نبدأ'), 120);
          }}
        >
          يلا نبدأ
        </button>
        <button type="button" className={`sh-sound sh-sound-intro ${muted ? 'is-off' : ''}`} onClick={toggleSound} aria-pressed={!muted}>
          {muted ? '🔇 الأصوات مقفولة' : '🔈 الأصوات شغالة'}
        </button>
        <p className="sh-intro-note">لو غلطت مش هيحصلك حاجة — شاطر هيشرحلك ويجرّب معاك تاني.</p>
      </div>
    );
  }

  if (phase === 'done') {
    const all = total;
    return (
      <div className="sh-done">
        <ShatterMascot mood="cheer" size={128} />
        <h2>خلصت الدرس يا بطل!</h2>
        <p className="sh-done-sub">{lesson.title}</p>
        <div className="sh-stars-big">
          {Array.from({ length: all }).map((_, index) => (
            <Star key={index} filled={index < stars} size={30} />
          ))}
        </div>
        <p className="sh-done-note">
          جمعت <b>{stars}</b> من <b>{all}</b> نجمة · حليت <b>{firstTry}</b> من غير مساعدة
        </p>
        <div className="sh-done-actions">
          <button type="button" className="sh-btn sh-btn-ghost" onClick={restart}>
            أعد الدرس
          </button>
          <Link href="/dashboard/shatter" className="sh-btn sh-btn-main">
            درس تاني
          </Link>
        </div>
      </div>
    );
  }

  const currentOptions = isReask && result ? null : options;
  const showingCorrect = result && !result.correct;
  const mood = phase === 'right' || phase === 'reask-right' ? 'cheer' : showingCorrect || phase === 'reask-wrong' ? 'oops' : explainLoading ? 'thinking' : 'happy';

  return (
    <div className="sh-app" onPointerDown={() => { const state = primeAudio(); if (state === 'unsupported') setAudioNote('المتصفح ده مش بيدعم أصوات التشجيع — الشرح والنجوم شغالين عادي.'); }}>
      <div className="sh-top">
        <Link href="/dashboard/shatter" className="sh-back" aria-label="رجوع">
          ›
        </Link>
        <div className="sh-top-text">
          <span className="sh-top-course">{lesson.course}</span>
          <h1 className="sh-top-title">{lesson.title}</h1>
        </div>
        <button
          type="button"
          className={`sh-sound ${muted ? 'is-off' : ''}`}
          onClick={toggleSound}
          aria-pressed={!muted}
          aria-label={muted ? 'تشغيل أصوات التشجيع' : 'إسكات أصوات التشجيع'}
          title={muted ? 'شغّل الأصوات' : 'اسكت الأصوات'}
        >
          {muted ? '🔇' : '🔈'}
        </button>
        <div className="sh-score" aria-label={`${stars} نجمة`}>
          <Star size={18} />
          <span>{stars}</span>
        </div>
      </div>

      {muted && (
        <button type="button" className="sh-mute-banner" onClick={toggleSound}>
          🔇 الأصوات مقفولة — اضغط هنا لتشغيل أصوات التشجيع
        </button>
      )}
      {!muted && audioNote && <p className="sh-mute-banner is-warn">{audioNote}</p>}

      <div className="sh-progress" aria-hidden="true">
        {lesson.questions.map((item, index) => (
          <span key={item.id} className={`sh-dot ${index < step ? 'is-done' : ''} ${index === step ? 'is-now' : ''}`} />
        ))}
      </div>

      <div className="sh-card" ref={cardRef}>
        <div className="sh-ask-row">
          <ShatterMascot mood={mood as any} size={64} />
          <p className="sh-question">{prompt}</p>
        </div>
        {isReask && (
          <p className="sh-reask-label">نفس الفكرة بطريقة تانية — جرب تاني 💪</p>
        )}

        <div className="sh-tools">
          <button
            type="button"
            className={`sh-speak ${speaking ? 'is-on' : ''}`}
            onClick={() => {
              touched.current = true;
              if (speaking) stopSpeaking();
              else speak(questionSpeech);
            }}
            aria-label="اسمع السؤال"
          >
            <span aria-hidden="true">{speaking ? '⏹' : '🔊'}</span>
            {speaking ? 'وقف' : 'اسمع السؤال'}
          </button>
          <button
            type="button"
            className={`sh-toggle ${soundOn ? 'is-on' : ''}`}
            onClick={() => {
              touched.current = true;
              setSoundOn(!soundOn);
              if (soundOn) stopSpeaking();
            }}
            aria-pressed={soundOn}
          >
            {soundOn ? '🔔 بيقرأ لوحده' : '🔕 مش بيقرأ لوحده'}
          </button>
        </div>
        {voiceInfo === 'no-arabic' && <p className="sh-hint">مفيش صوت عربي مثبّت على الجهاز — بنقرأ بأي صوت متاح، وممكن النطق يطلع مش واضح. الصور والشرح شغالين عادي.</p>}
        {voiceInfo === 'none' && <p className="sh-hint">الجهاز ده مفيهوش أصوات كلام، فالقراءة بالصوت مش هتشتغل. الصور والشرح شغالين عادي.</p>}
        {voiceInfo === 'arabic' && <p className="sh-hint">القراءة بصوت عربي متاحة ✓</p>}
        {audioNote && <p className="sh-hint sh-hint-warn">{audioNote}</p>}

        {(phase === 'ask' || phase === 'reask') && (
          <div className={`sh-options ${options.some((option) => option.emoji) ? 'is-visual' : ''}`}>
            {options.map((option, index) => (
              <button
                key={`${question?.id}-${index}`}
                type="button"
                className={`sh-option ${selected === index ? 'is-picked' : ''}`}
                disabled={busy}
                onClick={() => answer(index, phase === 'reask')}
              >
                {option.emoji && <span className="sh-option-emoji" aria-hidden="true">{option.emoji}</span>}
                <span className="sh-option-label">{option.label}</span>
              </button>
            ))}
          </div>
        )}

        {(phase === 'ask' || phase === 'reask') && micOn && (
          <div className="sh-voice">
            <button type="button" className={`sh-mic ${micBusy ? 'is-live' : ''}`} onClick={listen} disabled={micBusy || busy}>
              <span aria-hidden="true">{micBusy ? '🎙️' : '🎤'}</span>
              {micBusy ? 'بسمعك… اتكلم' : 'جاوب بصوتك'}
            </button>
            {heard && <span className="sh-heard">سمعت: «{heard}»</span>}
            {voiceNote && <p className="sh-voice-note">{voiceNote}</p>}
            {!voiceNote && !heard && <span className="sh-voice-hint">قول رقم الخيار: واحد، اتنين، تلاتة…</span>}
          </div>
        )}

        {(phase === 'right' || phase === 'reask-right') && (
          <div className="sh-feedback is-right">
            <div className="sh-feedback-head">
              <span className="sh-badge">صح ✓</span>
              <span className="sh-star-pop"><Star size={22} /> +1</span>
            </div>
            <p>{phase === 'reask-right' ? 'برافو! دلوقتي فهمتها صح.' : 'برافو عليك، إجابة صح.'}</p>
            <button type="button" className="sh-btn sh-btn-main" onClick={next}>
              {step + 1 >= total ? 'خلّص الدرس 🎉' : 'السؤال اللي بعده'}
            </button>
          </div>
        )}

        {(phase === 'wrong' || phase === 'reask-wrong') && result && (
          <div className="sh-feedback is-wrong">
            <div className="sh-feedback-head">
              <span className="sh-badge is-soft">مش مشكلة</span>
            </div>
            <div className="sh-answer-compare">
              <span className="sh-ans is-bad">إجابتك: {options[selected ?? 0]?.label ?? '—'}</span>
              <span className="sh-ans is-good">الصح: {options[result.correctIndex]?.label ?? '—'}</span>
            </div>
            <div className="sh-explain">
              <div className="sh-explain-head">
                <ShatterMascot mood={explainLoading ? 'thinking' : 'oops'} size={40} />
                <span>{explainLoading ? 'شاطر بيفكر ويجهزلك الشرح…' : 'خلّيني أفهّمك ليه'}</span>
              </div>
              {explainLoading && <div className="sh-typing"><i /><i /><i /></div>}
              {!explainLoading && explain && <p className="sh-explain-text">{explain}</p>}
              {!explainLoading && !explain && <p className="sh-explain-text">{result.why}</p>}
              {!explainLoading && explainFrom === 'bank' && <p className="sh-hint">الشرح ده من بنك أسئلة المنصة.</p>}
            </div>
            {question?.reask && phase === 'wrong' ? (
              <button type="button" className="sh-btn sh-btn-main" onClick={startReask}>
                يلا نجرّب نفس الفكرة بطريقة تانية
              </button>
            ) : (
              <button type="button" className="sh-btn sh-btn-main" onClick={next}>
                {step + 1 >= total ? 'خلّص الدرس 🎉' : 'السؤال اللي بعده'}
              </button>
            )}
          </div>
        )}

        {error && <p className="sh-error">{error}</p>}
      </div>

      <p className="sh-foot">
        {lesson.lessonHref ? (
          <Link href={lesson.lessonHref}>افتح الدرس كامل بالفيديو</Link>
        ) : (
          <span>أسئلة من بنك أسئلة المنصة</span>
        )}
      </p>
    </div>
  );
}

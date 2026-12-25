"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import {
  SCENE_TYPES,
  SIZES,
  STYLE_HINT,
  STYLE_LABEL,
  TEMPLATES,
  TYPE_LABEL,
  drawFrame,
  locate,
  masdarPreset,
  newId,
  scenesFromText,
  totalDuration,
} from "./engine";
import type { Project, Ratio, Scene, SceneType, Storyboard, VideoStyle } from "./types";
import { synthesizeArabic, PIPER_ARABIC_MODEL_SIZE, PIPER_ARABIC_VOICE_LABEL } from "./piper-narration";

const STORAGE_KEY = "abass-motion-studio-v2";

const sanitize = (input: unknown): Storyboard | null => {
  const raw = input as Partial<Storyboard> | null;
  if (!raw || !Array.isArray(raw.scenes) || !raw.scenes.length) return null;
  const scenes = raw.scenes
    .filter((scene) => scene && typeof scene === "object")
    .map((scene) => ({
      id: typeof scene.id === "string" && scene.id ? scene.id : newId(),
      type: (SCENE_TYPES.includes(scene.type) ? scene.type : "capsule") as SceneType,
      title: String(scene.title ?? ""),
      text: String(scene.text ?? ""),
      subtitle: String(scene.subtitle ?? ""),
      icon: String(scene.icon ?? ""),
      duration: Number.isFinite(Number(scene.duration)) ? Math.min(30, Math.max(1, Number(scene.duration))) : 5,
      items: Array.isArray(scene.items) ? scene.items.map(String) : [],
      headers: Array.isArray(scene.headers) && scene.headers.length === 2 ? scene.headers.map(String) : ["الأصل", "الصيغة"],
    }));
  return {
    title: String(raw.title ?? "فيلم تعليمي"),
    style: (["cinematic", "blackboard", "story"] as VideoStyle[]).includes(raw.style as VideoStyle) ? (raw.style as VideoStyle) : "cinematic",
    ratio: raw.ratio === "9:16" ? "9:16" : "16:9",
    hook: String(raw.hook ?? ""),
    script: String(raw.script ?? ""),
    scenes,
  };
};

const emptyStoryboard = (): Storyboard => ({
  title: "فيلم تعليمي جديد",
  style: "cinematic",
  ratio: "16:9",
  hook: "",
  script: "",
  scenes: [
    {
      id: newId(),
      type: "capsule",
      title: "عنوان المشهد الأول",
      text: "اكتب هنا النص الذي سيظهر على الشاشة.",
      subtitle: "ABASS ACADEMY · اللغة العربية",
      icon: "✦",
      duration: 5,
      items: [],
      headers: ["الأصل", "الصيغة"],
    },
  ],
});

type CourseRow = { id: string; title: string; grade: string | null };
type LessonRow = { id: string; title: string; course_id: string; video_path: string | null; video_url: string | null; status?: string | null };

export default function MotionStudioPage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timeRef = useRef(0);
  const sbRef = useRef<Storyboard>(emptyStoryboard());

  const [storyboard, setStoryboard] = useState<Storyboard>(emptyStoryboard);
  const [activeId, setActiveId] = useState<string>("");
  const [playing, setPlaying] = useState(false);
  const [timeLabel, setTimeLabel] = useState(0);
  const [notice, setNotice] = useState("المعاينة محلية على جهازك؛ لا يتم نشر أي فيديو.");
  const [narration, setNarration] = useState(true);
  const [arabicVoices, setArabicVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState("");
  const [narrationEngine, setNarrationEngine] = useState<"device" | "piper">("device");
  const [piperBusy, setPiperBusy] = useState(false);
  const [piperStatus, setPiperStatus] = useState("لم يتم تحميل المحرك بعد.");
  const [piperAudioUrl, setPiperAudioUrl] = useState("");
  const piperAudioRef = useRef<HTMLAudioElement | null>(null);
  const piperNarrationRef = useRef<Map<string, string>>(new Map());
  const narrationEngineRef = useRef(narrationEngine);
  narrationEngineRef.current = narrationEngine;

  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportUrl, setExportUrl] = useState("");
  const [exportExt, setExportExt] = useState("webm");
  const [exportSize, setExportSize] = useState(0);
  const [audioWarning, setAudioWarning] = useState("");

  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [projectsAvailable, setProjectsAvailable] = useState<boolean | null>(null);
  const [savingProject, setSavingProject] = useState(false);

  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [lessonError, setLessonError] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedLessonId, setSelectedLessonId] = useState("");
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [uploading, setUploading] = useState(false);

  sbRef.current = storyboard;
  const selectedVoice = arabicVoices.find((voice) => voice.voiceURI === selectedVoiceURI) ?? arabicVoices[0] ?? null;
  const narrationRef = useRef(narration);
  narrationRef.current = narration;

  const filmDuration = useMemo(() => Math.max(0.1, totalDuration(storyboard.scenes)), [storyboard.scenes]);
  const activeScene = storyboard.scenes.find((s) => s.id === activeId) ?? storyboard.scenes[0] ?? null;
  const courseLessons = lessons.filter((l) => l.course_id === selectedCourseId);
  const selectedLesson = lessons.find((l) => l.id === selectedLessonId) ?? null;
  const lessonHasVideo = Boolean(selectedLesson && (selectedLesson.video_path || selectedLesson.video_url));

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    const loadVoices = () => {
      const all = synth.getVoices();
      const arabic = all.filter((voice) => /^ar([_-]|$)/i.test(voice.lang));
      setArabicVoices(arabic);
      setSelectedVoiceURI((current) => current && arabic.some((voice) => voice.voiceURI === current) ? current : (arabic[0]?.voiceURI ?? ""));
    };
    loadVoices();
    synth.addEventListener("voiceschanged", loadVoices);
    return () => synth.removeEventListener("voiceschanged", loadVoices);
  }, []);

  /* ------------------------------- الرسم ------------------------------- */
  const drawAt = useCallback((time: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const sb = sbRef.current;
    const { w, h } = SIZES[sb.ratio];
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (!sb.scenes.length) {
      ctx.clearRect(0, 0, w, h);
      return;
    }
    const pos = locate(sb.scenes, time);
    drawFrame(ctx, {
      previous: pos.index > 0 ? sb.scenes[pos.index - 1] : undefined,
      scene: sb.scenes[pos.index],
      style: sb.style,
      ratio: sb.ratio,
      local: pos.local,
      duration: pos.duration,
      index: pos.index,
      total: sb.scenes.length,
      filmTitle: sb.title,
      elapsed: time,
      filmDuration: Math.max(0.1, totalDuration(sb.scenes)),
    });
  }, []);

  useEffect(() => {
    if (!activeId && storyboard.scenes.length) setActiveId(storyboard.scenes[0].id);
  }, [activeId, storyboard.scenes]);

  useEffect(() => {
    if (!playing) drawAt(timeRef.current);
  }, [storyboard, playing, drawAt]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    let labelAt = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      const total = Math.max(0.1, totalDuration(sbRef.current.scenes));
      timeRef.current = Math.min(total, timeRef.current + dt);
      drawAt(timeRef.current);
      if (now - labelAt > 120) {
        labelAt = now;
        setTimeLabel(timeRef.current);
      }
      if (timeRef.current >= total - 0.001) {
        setPlaying(false);
        setTimeLabel(total);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, drawAt]);

  /* ------------------------------ التخزين ------------------------------ */
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const data = sanitize(JSON.parse(saved));
        if (data) {
          setStoryboard(data);
          setActiveId(data.scenes[0].id);
        }
      }
    } catch {
      /* تجاهل بيانات محلية غير صالحة */
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(storyboard));
    } catch {
      /* مساحة المتصفح ممتلئة */
    }
  }, [storyboard]);

  useEffect(() => {
    fetch("/api/admin/motion-projects")
      .then((r) => r.json())
      .then((d) => {
        setProjectsAvailable(Boolean(d.available));
        setProjects(Array.isArray(d.projects) ? d.projects : []);
      })
      .catch(() => setProjectsAvailable(false));
    fetch("/api/admin/lesson-video")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) {
          setLessonError(String(d.error));
          return;
        }
        setCourses(Array.isArray(d.courses) ? d.courses : []);
        setLessons(Array.isArray(d.lessons) ? d.lessons : []);
        setLessonError("");
      })
      .catch(() => setLessonError("تعذّر تحميل قائمة الكورسات والدروس."));
  }, []);

  /* --------------------------- تحرير الستوري بورد --------------------------- */
  const patchStoryboard = (patch: Partial<Storyboard>) => setStoryboard((sb) => ({ ...sb, ...patch }));

  const updateScene = (patch: Partial<Scene>) =>
    setStoryboard((sb) => ({ ...sb, scenes: sb.scenes.map((s) => (s.id === activeId ? { ...s, ...patch } : s)) }));

  const moveScene = (dir: -1 | 1) =>
    setStoryboard((sb) => {
      const i = sb.scenes.findIndex((s) => s.id === activeId);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= sb.scenes.length) return sb;
      const next = [...sb.scenes];
      [next[i], next[j]] = [next[j], next[i]];
      return { ...sb, scenes: next };
    });

  const duplicateScene = () =>
    setStoryboard((sb) => {
      const i = sb.scenes.findIndex((s) => s.id === activeId);
      if (i < 0) return sb;
      const copy = { ...sb.scenes[i], id: newId() };
      const next = [...sb.scenes];
      next.splice(i + 1, 0, copy);
      setActiveId(copy.id);
      return { ...sb, scenes: next };
    });

  const removeScene = () =>
    setStoryboard((sb) => {
      if (sb.scenes.length < 2) return sb;
      const next = sb.scenes.filter((s) => s.id !== activeId);
      setActiveId(next[0].id);
      return { ...sb, scenes: next };
    });

  const addScene = () =>
    setStoryboard((sb) => {
      const item: Scene = {
        id: newId(),
        type: "capsule",
        title: "مشهد جديد",
        text: "",
        subtitle: "ABASS ACADEMY · اللغة العربية",
        icon: "✦",
        duration: 5,
        items: [],
        headers: ["الأصل", "الصيغة"],
      };
      setActiveId(item.id);
      return { ...sb, scenes: [...sb.scenes, item] };
    });

  const generateScenes = () => {
    const next = scenesFromText(storyboard.script, storyboard.style, storyboard.hook);
    if (!next.length) {
      setNotice("اكتب نصاً فيه جمل واضحة الأول.");
      return;
    }
    setStoryboard((sb) => ({ ...sb, scenes: next }));
    setActiveId(next[0].id);
    timeRef.current = 0;
    setNotice(`تم تقسيم النص إلى ${next.length} مشاهد (${totalDuration(next).toFixed(1)} ثانية). راجعها قبل التصدير.`);
  };

  const applyStoryboard = (sb: Storyboard, message: string, keepProjectId = false) => {
    if (!keepProjectId) setProjectId(null);
    setStoryboard(sb);
    setActiveId(sb.scenes[0]?.id ?? "");
    timeRef.current = 0;
    setPlaying(false);
    setTimeLabel(0);
    setExportUrl("");
    setNotice(message);
  };

  /* ------------------------------ المشاريع ------------------------------ */
  const saveProjectToServer = async () => {
    setSavingProject(true);
    try {
      const response = await fetch("/api/admin/motion-projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: projectId ?? undefined, title: storyboard.title, style: storyboard.style, ratio: storyboard.ratio, data: storyboard }),
      });
      const result = await response.json();
      if (!response.ok || !result.available) {
        setProjectsAvailable(false);
        setNotice(result.error || "الجدول غير موجود على السيرفر؛ المشروع محفوظ على جهازك فقط.");
        return;
      }
      const saved = result.project as Project;
      setProjectId(saved.id);
      setProjects((list) => [saved, ...list.filter((p) => p.id !== saved.id)]);
      setNotice(projectId ? "تم تحديث المشروع المحفوظ على السيرفر." : "تم حفظ المشروع على السيرفر.");
    } catch {
      setNotice("تعذّر الحفظ على السيرفر؛ المشروع محفوظ على جهازك.");
    } finally {
      setSavingProject(false);
    }
  };

  const deleteProject = async (id: string) => {
    try {
      const response = await fetch(`/api/admin/motion-projects?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (response.ok) {
        setProjects((list) => list.filter((p) => p.id !== id));
        if (projectId === id) setProjectId(null);
      }
    } catch {
      setNotice("تعذّر حذف المشروع.");
    }
  };

  /* ------------------------------- التصدير ------------------------------- */
  const speakScene = (scene: Scene) => {
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      setNotice("المتصفح لا يدعم القراءة الصوتية. جرّب فتح الاستوديو في Chrome.");
      return;
    }
    const synth = window.speechSynthesis;
    synth.cancel();
    const availableArabic = synth.getVoices().filter((voice) => /^ar([_-]|$)/i.test(voice.lang));
    const voice = selectedVoice && /^ar([_-]|$)/i.test(selectedVoice.lang)
      ? selectedVoice
      : availableArabic[0] ?? null;
    const textToRead = [scene.title, scene.text].filter(Boolean).join(". ").trim();
    if (!textToRead) {
      setNotice("اكتب نصًا أولًا لاختبار القراءة الصوتية.");
      return;
    }
    const utterance = new SpeechSynthesisUtterance(textToRead);
    utterance.lang = voice?.lang || "ar-EG";
    if (voice) utterance.voice = voice;
    utterance.rate = 0.88;
    utterance.pitch = 1;
    utterance.onstart = () => setNotice("بدأ تشغيل الاختبار الصوتي.");
    utterance.onend = () => setNotice("انتهى اختبار الصوت.");
    utterance.onerror = (event) => setNotice(`تعذّر تشغيل الصوت: ${event.error || "خطأ من محرك النطق"}.`);
    synth.resume();
    window.setTimeout(() => {
      try {
        synth.speak(utterance);
      } catch {
        setNotice("تعذّر بدء القراءة. أعد تحميل الصفحة وتحقق من خدمة تحويل النص إلى كلام في الهاتف.");
      }
    }, 120);
  };

  const recordFilm = async (mime: string, withAudio: boolean, audioTracks: MediaStreamTrack[]) => {
    const canvas = canvasRef.current!;
    const sb = sbRef.current;
    const videoStream = canvas.captureStream(30);
    const combined = new MediaStream([...videoStream.getVideoTracks(), ...audioTracks]);
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(combined, { mimeType: mime, videoBitsPerSecond: 6_000_000, audioBitsPerSecond: 128_000 });
    } catch {
      recorder = new MediaRecorder(combined);
    }
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    const stopped = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || mime }));
    });

    const total = Math.max(0.1, totalDuration(sb.scenes));
    recorder.start(250);
    const startedAt = performance.now();
    let lastScene = -1;
    let lastProgress = 0;
    await new Promise<void>((resolve) => {
      const tick = () => {
        const t = (performance.now() - startedAt) / 1000;
        const pos = locate(sb.scenes, t);
        if (pos.index !== lastScene) {
          lastScene = pos.index;
          if (withAudio && narrationRef.current) {
            if (narrationEngineRef.current === "piper") {
              const audio = piperAudioRef.current;
              const url = piperNarrationRef.current.get(sb.scenes[pos.index].id);
              if (audio && url) {
                audio.pause(); audio.src = url; audio.currentTime = 0;
                void audio.play().catch(() => setAudioWarning("تعذّر تشغيل ملف التعليق الصوتي داخل تسجيل الفيلم."));
              }
            } else speakScene(sb.scenes[pos.index]);
          }
        }
        timeRef.current = Math.min(total, t);
        drawAt(timeRef.current);
        if (t - lastProgress > 0.25) {
          lastProgress = t;
          setExportProgress(Math.min(1, t / total));
        }
        if (t >= total) {
          resolve();
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    if (recorder.state !== "inactive") recorder.stop();
    const blob = await stopped;
    videoStream.getTracks().forEach((track) => track.stop());
    return { blob, mime: recorder.mimeType || mime, total };
  };

  const exportFilm = async (withAudio: boolean) => {
    const canvas = canvasRef.current;
    const sb = sbRef.current;
    if (!canvas || !sb.scenes.length) {
      setNotice("أضف مشهداً واحداً على الأقل قبل التصدير.");
      return;
    }
    if (!("MediaRecorder" in window) || !canvas.captureStream) {
      setNotice("المتصفح الحالي لا يدعم تسجيل الفيديو من الكانفس.");
      return;
    }
    setPlaying(false);
    setExporting(true);
    setExportUrl("");
    setExportSize(0);
    setAudioWarning("");
    setExportProgress(0);
    timeRef.current = 0;
    drawAt(0);

    let display: MediaStream | null = null;
    let audioTracks: MediaStreamTrack[] = [];
    if (withAudio && narrationEngine === "piper") {
      try {
        const prepared = new Map<string, string>();
        for (let index = 0; index < sb.scenes.length; index += 1) {
          const scene = sb.scenes[index];
          setNotice(`إنشاء التعليق الصوتي المستقل: المشهد ${index + 1} من ${sb.scenes.length}...`);
          const blob = await synthesizeArabic([scene.title, scene.text].filter(Boolean).join(". "), (progress) => {
            if (progress.total && progress.loaded) setPiperStatus(`تحميل مكونات المحرك ${Math.round((progress.loaded / progress.total) * 100)}٪`);
          });
          prepared.set(scene.id, URL.createObjectURL(blob));
        }
        piperNarrationRef.current.forEach((url) => URL.revokeObjectURL(url));
        piperNarrationRef.current = prepared;
        setPiperStatus("تم تجهيز التعليق الصوتي لكل المشاهد.");
      } catch (error) {
        setNotice(error instanceof Error ? `فشل إنشاء التعليق الصوتي: ${error.message}` : "فشل إنشاء التعليق الصوتي.");
        setExporting(false);
        return;
      }
    }
    if (withAudio) {
      try {
        const md = navigator.mediaDevices as MediaDevices & { getDisplayMedia?: (c?: unknown) => Promise<MediaStream> };
        if (!md?.getDisplayMedia) throw new Error("unsupported");
        display = await md.getDisplayMedia({
          video: true,
          audio: true,
          preferCurrentTab: true,
          selfBrowserSurface: "include",
          systemAudio: "include",
        } as unknown as DisplayMediaStreamOptions);
        audioTracks = display.getAudioTracks();
        if (!audioTracks.length) setAudioWarning("المتصفح لم يشارك صوت التاب، فالفيديو هيتسجل من غير صوت.");
      } catch {
        display = null;
        audioTracks = [];
        setAudioWarning("تعذّر التقاط صوت التاب على المتصفح ده، فالفيديو هيتسجل من غير صوت.");
      }
    }

    try {
      const preferred = ["video/mp4;codecs=avc1.42E01E", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"]
        .find((m) => MediaRecorder.isTypeSupported(m)) || "video/webm";
      let result = await recordFilm(preferred, withAudio, audioTracks);
      let ext = result.mime.includes("mp4") ? "mp4" : "webm";
      // لو المتصفح قال إنه بيدعم MP4 وفشل فعليًا (ملف فاضي)، نعيد التسجيل بـWebM بدل ما نسلم ملف تالف
      if (result.blob.size < 5000 && ext === "mp4") {
        setAudioWarning("المتصفح ادّعى دعم MP4 لكن الملف طلع فاضي، أعدنا التسجيل بصيغة WebM.");
        result = await recordFilm("video/webm;codecs=vp9", withAudio, audioTracks);
        ext = "webm";
      }

      setExportUrl(URL.createObjectURL(result.blob));
      setExportExt(ext);
      setExportSize(result.blob.size);
      setNotice(
        `تم تصدير الفيلم كامل: ${result.total.toFixed(1)} ثانية · ${ext.toUpperCase()} · ${(result.blob.size / 1024 / 1024).toFixed(1)} ميجا · ${withAudio && audioTracks.length ? "بالصوت" : "من غير صوت"}.`,
      );
    } catch (error) {
      setNotice(error instanceof Error ? `تعذّر التصدير: ${error.message}` : "تعذّر التصدير.");
    } finally {
      display?.getTracks().forEach((track) => track.stop());
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      piperAudioRef.current?.pause();
      setExporting(false);
      setExportProgress(1);
      setTimeLabel(0);
      timeRef.current = 0;
      drawAt(0);
    }
  };

  const fileName = () => {
    const base = (storyboard.title || "abass-motion").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 60);
    return `${base || "abass-motion"}-${storyboard.ratio.replace(":", "x")}.${exportExt}`;
  };

  /* --------------------------- الرفع للدرس --------------------------- */
  const uploadToLesson = async () => {
    if (!exportUrl) {
      setNotice("صدّر الفيلم الأول قبل الربط بالدرس.");
      return;
    }
    if (!selectedLessonId) {
      setNotice("اختر الدرس اللي عايز تربط الفيلم بيه.");
      return;
    }
    if (lessonHasVideo && !confirmReplace) {
      setNotice("الدرس ده عليه فيديو بالفعل — لازم تأكد الاستبدال الأول.");
      return;
    }
    setUploading(true);
    setNotice("جارٍ تجهيز الرفع إلى مكتبة الدروس...");
    try {
      const blob = await fetch(exportUrl).then((r) => r.blob());
      const extension = exportExt === "mp4" ? "mp4" : "webm";
      const contentType = extension === "mp4" ? "video/mp4" : "video/webm";
      const name = `abass-motion-${Date.now()}.${extension}`;
      const signResponse = await fetch("/api/admin/lesson-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sign", lessonId: selectedLessonId, fileName: name, contentType, size: blob.size }),
      });
      const signed = await signResponse.json();
      if (!signResponse.ok) throw new Error(signed.error || "تعذّر تجهيز الرفع.");
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!,
      );
      const { error: uploadError } = await supabase.storage
        .from("lesson-media")
        .uploadToSignedUrl(signed.path, signed.token, blob, { contentType, upsert: false });
      if (uploadError) throw uploadError;
      const finishResponse = await fetch("/api/admin/lesson-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "finish", lessonId: selectedLessonId, path: signed.path }),
      });
      const finished = await finishResponse.json();
      if (!finishResponse.ok) throw new Error(finished.error || "تم الرفع لكن تعذّر ربط الفيلم بالدرس.");
      setLessons((list) => list.map((l) => (l.id === selectedLessonId ? { ...l, video_path: signed.path, video_url: null } : l)));
      const previous = finished.previousPath || finished.previousUrl;
      setNotice(
        `تم رفع الفيلم وربطه بدرس «${selectedLesson?.title ?? ""}».${previous ? ` الفيديو السابق محفوظ في المخزن بمساره: ${previous}` : ""}`,
      );
      setConfirmReplace(false);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "فشل رفع الفيلم أو ربطه.");
    } finally {
      setUploading(false);
    }
  };

  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [unlinking, setUnlinking] = useState(false);

  const unlinkVideo = async () => {
    if (!selectedLessonId || !confirmUnlink) return;
    setUnlinking(true);
    try {
      const response = await fetch("/api/admin/lesson-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "unlink", lessonId: selectedLessonId }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "تعذّر فكّ ربط الفيديو.");
      setLessons((list) => list.map((l) => (l.id === selectedLessonId ? { ...l, video_path: null, video_url: null } : l)));
      setConfirmUnlink(false);
      setNotice(
        `تم فكّ ربط الفيديو عن درس «${selectedLesson?.title ?? ""}». الملف القديم لسه موجود في المخزن${result.previousPath ? " بمساره: " + result.previousPath : ""} ومحتويات الدرس ما اتغيرتش.`,
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "تعذّر فكّ ربط الفيديو.");
    } finally {
      setUnlinking(false);
    }
  };

  /* --------------------------------- الواجهة --------------------------------- */
  return (
    <div className="space-y-6" dir="rtl">
      <audio ref={piperAudioRef} className="hidden" preload="auto" />
      <section className="overflow-hidden rounded-3xl bg-[#1a0130] p-5 text-white shadow-xl sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-[.2em] text-[#f2aaf0]">ABASS ACADEMY</p>
            <h2 className="mt-2 text-2xl font-black sm:text-3xl">استوديو موشن جرافيك</h2>
            <p className="mt-2 max-w-2xl text-sm text-white/70">حوّل نصوص دروس اللغة العربية إلى فيلم تعليمي كامل بمشاهد متحركة وصوت.</p>
          </div>
          <span className="rounded-full border border-white/20 bg-white/10 px-3 py-2 text-xs">نسخة تطوير · تجريبية</span>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(330px,.85fr)]">
        <section className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-extrabold text-navy">معاينة الفيلم</h3>
            <span className="text-xs text-slate-500">
              {storyboard.ratio === "16:9" ? "16:9 · 1920×1080" : "9:16 · 1080×1920"}
            </span>
          </div>
          <div className="overflow-hidden rounded-2xl border border-purple-950/20 bg-[#12001f]">
            <canvas ref={canvasRef} width={1920} height={1080} className="block w-full" aria-label="معاينة الفيلم التعليمي" />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button className="btn-gold" onClick={() => setPlaying((v) => !v)}>{playing ? "إيقاف المعاينة" : "تشغيل المعاينة"}</button>
            <button
              className="btn-ghost"
              onClick={() => {
                setPlaying(false);
                timeRef.current = 0;
                setTimeLabel(0);
                drawAt(0);
              }}
            >
              من البداية
            </button>
            <span className="text-xs text-slate-600">
              {timeLabel.toFixed(1)} / {filmDuration.toFixed(1)} ثانية
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={Math.max(0.1, filmDuration)}
            step={0.05}
            value={Math.min(timeLabel, filmDuration)}
            onChange={(event) => {
              const next = Number(event.target.value);
              setPlaying(false);
              timeRef.current = next;
              setTimeLabel(next);
              drawAt(next);
            }}
            className="w-full accent-purple-600"
            aria-label="شريط زمن الفيلم"
          />

          <div className="grid gap-2 rounded-xl border border-purple-100 bg-purple-50/60 p-3 sm:grid-cols-2">
            <label className="block">
              <span className="label">مقاس الفيلم</span>
              <select className="input w-full" value={storyboard.ratio} onChange={(e) => patchStoryboard({ ratio: e.target.value as Ratio })}>
                <option value="16:9">أفقي 16:9 · يوتيوب</option>
                <option value="9:16">رأسي 9:16 · هاتف وشورتس</option>
              </select>
            </label>
            <label className="block">
              <span className="label">التعليق الصوتي</span>
              <select className="input w-full" value={narration ? "on" : "off"} onChange={(e) => setNarration(e.target.value === "on")}>
                <option value="on">تشغيل التعليق مع المعاينة والتصدير</option>
                <option value="off">بدون تعليق</option>
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="label">محرك التعليق الصوتي</span>
              <select className="input w-full" value={narrationEngine} onChange={(e) => setNarrationEngine(e.target.value as "device" | "piper")}>
                <option value="device">صوت الجهاز (إن كان مثبتًا)</option>
                <option value="piper">Piper مستقل · صوت رجالي عربي</option>
              </select>
              {narrationEngine === "piper" ? (
                <div className="mt-3 space-y-2 rounded-xl border border-sky-200 bg-sky-50 p-3">
                  <b className="block text-sm text-sky-950">{PIPER_ARABIC_VOICE_LABEL}</b>
                  <p className="text-xs leading-6 text-sky-900">يعمل داخل المتصفح دون إرسال نص الدرس إلى خادم توليد صوت. التنزيل الأول للموديل يقارب {PIPER_ARABIC_MODEL_SIZE} ويُخزّن محليًا للمرات التالية. الصوت أردني فصيح وليس مصريًا.</p>
                  <button type="button" className="btn-ghost" disabled={piperBusy} onClick={async () => {
                    setPiperBusy(true); setPiperStatus("جارٍ تحميل المحرك والصوت لأول مرة...");
                    try {
                      const blob = await synthesizeArabic("مرحبًا بكم في أكاديمية عباس. هذا اختبار للصوت العربي المستقل. نتعلم اللغة العربية بطريقة واضحة وممتعة.", (progress) => {
                        if (progress.total && progress.loaded) setPiperStatus(`تحميل مكونات الصوت ${Math.round((progress.loaded / progress.total) * 100)}٪`);
                      });
                      if (piperAudioUrl) URL.revokeObjectURL(piperAudioUrl);
                      setPiperAudioUrl(URL.createObjectURL(blob)); setPiperStatus("تم إنشاء عينة صوتية. اضغط تشغيل للاستماع.");
                    } catch (error) { setPiperStatus(error instanceof Error ? `تعذّر تشغيل المحرك: ${error.message}` : "تعذّر تشغيل محرك الصوت."); }
                    finally { setPiperBusy(false); }
                  }}>{piperBusy ? "جارٍ تجهيز الصوت..." : "تحميل المحرك وإنشاء عينة صوتية"}</button>
                  {piperAudioUrl && <div className="space-y-2"><audio controls className="w-full" src={piperAudioUrl} /><a className="btn-ghost inline-block" href={piperAudioUrl} download="abass-arabic-voice-test.wav">تنزيل عينة الصوت WAV</a></div>}
                  <p className="text-xs text-sky-900">{piperStatus}</p>
                </div>
              ) : (
                <>
              <span className="label mt-3 block">الصوت العربي المتاح على جهازك</span>
              <select className="input w-full" value={selectedVoiceURI} onChange={(e) => setSelectedVoiceURI(e.target.value)} disabled={!arabicVoices.length}>
                {!arabicVoices.length && <option value="">لا يوجد صوت عربي مثبت في المتصفح</option>}
                {arabicVoices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} · {voice.lang}{voice.default ? " · الافتراضي" : ""}</option>)}
              </select>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button type="button" className="btn-ghost" disabled={!("speechSynthesis" in window)} onClick={() => speakScene({ title: "مرحبًا بكم في أكاديمية عباس", text: "هذا اختبار للصوت العربي. نتعلم اللغة العربية بطريقة ممتعة وواضحة." } as Scene)}>اختبار الصوت العربي</button>
                <span className="text-xs text-slate-500">الأصوات المعروضة مثبتة على جهازك فقط؛ لا يتم إرسال النص إلى خدمة خارجية.</span>
              </div>
                </>
              )}
            </label>
          </div>
        </section>

        <section className="card space-y-4">
          <div>
            <h3 className="text-lg font-extrabold text-navy">إعدادات الفيلم</h3>
            <p className="mt-1 text-xs text-slate-500">النمط والقالب والنص، ثم توليد الستوري بورد.</p>
          </div>
          <label className="block">
            <span className="label">عنوان الفيلم</span>
            <input className="input w-full" value={storyboard.title} onChange={(e) => patchStoryboard({ title: e.target.value })} />
          </label>
          <div className="space-y-2">
            <span className="label">نمط الفيلم</span>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(STYLE_LABEL) as VideoStyle[]).map((id) => (
                <button
                  type="button"
                  key={id}
                  onClick={() => patchStoryboard({ style: id })}
                  className={`rounded-xl border p-3 text-center ${storyboard.style === id ? "border-purple-500 bg-purple-50 ring-2 ring-purple-100" : "border-slate-200 bg-white"}`}
                >
                  <b className="block text-sm text-navy">{STYLE_LABEL[id]}</b>
                  <span className="mt-1 block text-[10px] text-slate-500">{STYLE_HINT[id]}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <span className="label">قالب تعليمي</span>
            <div className="grid grid-cols-2 gap-2">
              {TEMPLATES.map((template) => (
                <button
                  type="button"
                  key={template.id}
                  onClick={() => applyStoryboard(template.build(), `تم تحميل قالب «${template.label}». املأ النصوص بين الأقواس.`)}
                  className="rounded-xl border border-slate-200 bg-white p-2 text-right hover:border-purple-300"
                >
                  <b className="block text-sm text-navy">{template.label}</b>
                  <span className="mt-1 block text-[10px] text-slate-500">{template.desc}</span>
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            className="btn-ghost w-full"
            onClick={() => applyStoryboard(masdarPreset(), "تم تحميل ستوري بورد «اسم المفعول» (٣٠ ثانية). راجعه قبل التصدير.")}
          >
            تحميل ستوري بورد «اسم المفعول» التجريبي
          </button>
          <label className="block">
            <span className="label">الهوك الافتتاحي</span>
            <input className="input w-full" value={storyboard.hook} onChange={(e) => patchStoryboard({ hook: e.target.value })} placeholder="سؤال أو لغز يجذب الطالب..." />
          </label>
          <label className="block">
            <span className="label">نص الدرس</span>
            <textarea className="input min-h-32 w-full" value={storyboard.script} onChange={(e) => patchStoryboard({ script: e.target.value })} placeholder="اكتب نص الدرس هنا…" />
          </label>
          <div className="flex flex-wrap gap-2">
            <button className="btn-gold" onClick={generateScenes}>تحويل النص إلى مشاهد</button>
            <button className="btn-ghost" onClick={saveProjectToServer} disabled={savingProject || projectsAvailable === false}>
              {savingProject ? "جارٍ الحفظ..." : projectId ? "تحديث المشروع على السيرفر" : "حفظ المشروع على السيرفر"}
            </button>
          </div>
          {projectsAvailable === false && (
            <p className="text-xs leading-6 text-amber-700">حفظ المشاريع على السيرفر غير متاح دلوقتي (الجدول لسه مش متطبق)، والمشروع بيتحفظ على جهازك تلقائيًا.</p>
          )}
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-sm">
            <div>
              <span className="text-slate-500">عدد المشاهد</span>
              <b className="block text-xl text-navy">{storyboard.scenes.length}</b>
            </div>
            <div>
              <span className="text-slate-500">المدة الكلية</span>
              <b className="block text-xl text-navy">{filmDuration.toFixed(1)} ث</b>
            </div>
          </div>
        </section>
      </div>

      <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-extrabold text-navy">لوحة الستوري بورد</h3>
          <button className="btn-ghost" onClick={addScene}>إضافة مشهد</button>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {storyboard.scenes.map((scene, index) => (
            <button
              key={scene.id}
              onClick={() => setActiveId(scene.id)}
              className={`rounded-2xl border p-4 text-right transition ${scene.id === activeId ? "border-purple-500 bg-purple-50 ring-2 ring-purple-100" : "border-slate-200 bg-white hover:border-purple-300"}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-purple-700">المشهد {index + 1}</span>
                <span className="text-xs text-slate-500">{scene.duration} ث</span>
              </div>
              <b className="mt-2 block text-navy">{scene.title || "بدون عنوان"}</b>
              <span className="mt-1 block line-clamp-2 text-xs leading-6 text-slate-600">{scene.text}</span>
              <span className="mt-2 inline-block rounded-full bg-slate-100 px-2 py-1 text-[11px] text-slate-600">{TYPE_LABEL[scene.type]}</span>
            </button>
          ))}
        </div>

        {activeScene && (
          <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <label>
              <span className="label">عنوان المشهد</span>
              <input className="input w-full" value={activeScene.title} onChange={(e) => updateScene({ title: e.target.value })} />
            </label>
            <label>
              <span className="label">نوع المشهد</span>
              <select className="input w-full" value={activeScene.type} onChange={(e) => updateScene({ type: e.target.value as SceneType })}>
                {SCENE_TYPES.map((type) => (
                  <option key={type} value={type}>{TYPE_LABEL[type]}</option>
                ))}
              </select>
            </label>
            <label className="sm:col-span-2">
              <span className="label">النص الظاهر على الشاشة</span>
              <textarea className="input min-h-20 w-full" value={activeScene.text} onChange={(e) => updateScene({ text: e.target.value })} />
            </label>
            <label>
              <span className="label">العنوان الفرعي</span>
              <input className="input w-full" value={activeScene.subtitle} onChange={(e) => updateScene({ subtitle: e.target.value })} />
            </label>
            <label>
              <span className="label">المدة بالثواني</span>
              <input
                className="input w-full"
                type="number"
                min={1}
                max={30}
                step={0.5}
                value={activeScene.duration}
                onChange={(e) => updateScene({ duration: Number(e.target.value) })}
              />
            </label>
            {(activeScene.type === "cards" || activeScene.type === "compare" || activeScene.type === "device") && (
              <label className="sm:col-span-2">
                <span className="label">
                  {activeScene.type === "device" ? "الاختيارات (حط ✓ جنب الإجابة الصحيحة)" : "البنود (كل بند في سطر، والزوج «أ ← ب» أو «أ | ب»)"}
                </span>
                <textarea
                  className="input min-h-24 w-full"
                  value={activeScene.items.join("\n")}
                  onChange={(e) => updateScene({ items: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean) })}
                />
              </label>
            )}
            {activeScene.type === "compare" && (
              <label className="sm:col-span-2">
                <span className="label">عنوانا العمودين (بفاصلة)</span>
                <input
                  className="input w-full"
                  value={activeScene.headers.join(" | ")}
                  onChange={(e) => updateScene({ headers: e.target.value.split("|").map((x) => x.trim()) })}
                />
              </label>
            )}
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <button className="btn-ghost" onClick={() => moveScene(-1)}>تقديم</button>
              <button className="btn-ghost" onClick={() => moveScene(1)}>تأخير</button>
              <button className="btn-ghost" onClick={duplicateScene}>نسخ المشهد</button>
              <button className="btn-ghost border-red-200 text-red-700" disabled={storyboard.scenes.length < 2} onClick={removeScene}>حذف المشهد</button>
            </div>
          </div>
        )}
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="card space-y-3">
          <h3 className="text-lg font-extrabold text-navy">تصدير الفيلم</h3>
          <p className="text-xs leading-6 text-slate-600">
            التصدير بيسجل الفيلم كامل بمشاهده كلها بالمدة الكلية {filmDuration.toFixed(1)} ثانية، فخلي التاب مفتوح قدامك لحد ما يخلص.
            الصوت بيتم التقاطه من صوت التاب لو المتصفح سمح (لازم تختار «مشاركة صوت التاب»)؛ ولو مش متاح، الفيلم بيتسجل من غير صوت وهنقولك صريح.
            وللأمانة: صوت القراءة الآلية في المتصفح مش مضمون إنه يتلقط في كل الأجهزة.
          </p>
          <div className="flex flex-wrap gap-2">
            <button className="btn-gold" onClick={() => exportFilm(true)} disabled={exporting}>
              {exporting ? `جارٍ التصدير… ${Math.round(exportProgress * 100)}%` : "تصدير الفيلم بالصوت"}
            </button>
            <button className="btn-ghost" onClick={() => exportFilm(false)} disabled={exporting}>تصدير بدون صوت</button>
            {exportUrl && (
              <a className="btn-gold" href={exportUrl} download={fileName()}>
                تنزيل الفيلم ({exportExt.toUpperCase()} · {(exportSize / 1024 / 1024).toFixed(1)} ميجا)
              </a>
            )}
          </div>
          {exporting && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full bg-purple-600 transition-all" style={{ width: `${Math.round(exportProgress * 100)}%` }} />
            </div>
          )}
          {audioWarning && <p className="text-xs font-bold text-amber-700">{audioWarning}</p>}
          <p className="text-xs leading-6 text-slate-500">{notice}</p>
        </section>

        <section className="card space-y-3">
          <h3 className="text-lg font-extrabold text-navy">ربط الفيلم بدرس</h3>
          <label className="block">
            <span className="label">اختر الكورس</span>
            <select className="input w-full" value={selectedCourseId} onChange={(e) => { setSelectedCourseId(e.target.value); setSelectedLessonId(""); setConfirmReplace(false); }}>
              <option value="">اختر كورساً</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>{course.title}{course.grade ? " · " + course.grade : ""}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">اختر الدرس</span>
            <select
              className="input w-full"
              value={selectedLessonId}
              onChange={(e) => { setSelectedLessonId(e.target.value); setConfirmReplace(false); }}
              disabled={!courseLessons.length}
            >
              <option value="">{courseLessons.length ? "اختر درساً" : "اختر كورساً أولاً"}</option>
              {courseLessons.map((lesson) => (
                <option key={lesson.id} value={lesson.id}>
                  {lesson.title} · {lesson.status === "published" ? "منشور" : "مسودة"}
                  {lesson.video_path || lesson.video_url ? " · له فيديو حالي" : " · بدون فيديو"}
                </option>
              ))}
            </select>
          </label>
          {lessonError && <p className="text-xs font-bold text-red-700">{lessonError}</p>}
          {lessonHasVideo && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-6 text-amber-900">
              <b className="block">الدرس ده عليه فيديو بالفعل.</b>
              الفيديو الحالي: {selectedLesson?.video_path || selectedLesson?.video_url}
              <label className="mt-2 flex items-center gap-2">
                <input type="checkbox" checked={confirmReplace} onChange={(e) => setConfirmReplace(e.target.checked)} />
                أوافق على استبدال الفيديو الحالي (الملف القديم هيفضل محفوظ في المخزن)
              </label>
            </div>
          )}
          <button
            className="btn-gold w-full"
            onClick={uploadToLesson}
            disabled={uploading || !exportUrl || !selectedLessonId || (lessonHasVideo && !confirmReplace)}
          >
            {uploading ? "جارٍ الرفع والربط..." : "رفع الفيلم وربطه بالدرس المختار"}
          </button>
          <p className="text-xs leading-6 text-slate-500">محتوى الدرس نفسه مش بيتغير، ومفيش أي حذف لأي فيديو قديم.</p>

          {lessonHasVideo && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-6 text-red-900">
              <b className="block">فكّ ربط الفيديو عن الدرس المختار</b>
              بيفكّ الربط بس (الفيديو مش هيظهر في الدرس)، والملف القديم بيفضل محفوظ في المخزن.
              <label className="mt-2 flex items-center gap-2">
                <input type="checkbox" checked={confirmUnlink} onChange={(e) => setConfirmUnlink(e.target.checked)} />
                أوافق على فكّ ربط الفيديو عن الدرس
              </label>
              <button className="btn-ghost mt-2 border-red-300 text-red-800" onClick={unlinkVideo} disabled={!confirmUnlink || unlinking}>
                {unlinking ? "جارٍ فكّ الربط..." : "إزالة ربط الفيديو"}
              </button>
            </div>
          )}
        </section>
      </div>

      {projects.length > 0 && (
        <section className="card space-y-3">
          <h3 className="text-lg font-extrabold text-navy">مشاريعي المحفوظة على السيرفر</h3>
          <ul className="space-y-2">
            {projects.map((project) => (
              <li key={project.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3">
                <div>
                  <b className="block text-navy">{project.title}</b>
                  <span className="text-xs text-slate-500">{STYLE_LABEL[project.style]} · {project.ratio} · {project.updated_at?.slice(0, 16).replace("T", " ")}</span>
                </div>
                <div className="flex gap-2">
                  <button
                    className="btn-ghost"
                    onClick={() => {
                      const clean = sanitize(project.data);
                      if (!clean) {
                        setNotice("المشروع المحفوظ ده مفيهوش مشاهد صالحة.");
                        return;
                      }
                      setProjectId(project.id);
                      applyStoryboard(clean, `تم فتح المشروع «${project.title}».`, true);
                    }}
                  >
                    فتح
                  </button>
                  <button className="btn-ghost border-red-200 text-red-700" onClick={() => deleteProject(project.id)}>حذف</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

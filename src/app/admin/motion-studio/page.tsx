"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type Scene = { id: number; title: string; text: string; subtitle: string; type: string; duration: number; icon: string };
const initialScenes: Scene[] = [
  { id: 1, title: "اسم المفعول", text: "اسم مشتق يدل على من وقع عليه الفعل.", subtitle: "قاعدة نحوية بطريقة بصرية", type: "capsule", duration: 4, icon: "✦" },
  { id: 2, title: "من الفعل الثلاثي", text: "نصوغ اسم المفعول من الفعل الثلاثي على وزن مفعول.", subtitle: "لاحظ وزن الكلمة", type: "kinetic", duration: 5, icon: "📘" },
  { id: 3, title: "مثال تطبيقي", text: "كتب ← مكتوب   |   حفظ ← محفوظ", subtitle: "تأمل التحول في المثالين", type: "cards", duration: 4, icon: "✍️" },
];
const sceneTypes = ["capsule", "kinetic", "cards", "compare", "device"];
const typeLabels: Record<string, string> = { capsule: "بطاقة زجاجية", kinetic: "عنوان حركي", cards: "أمثلة", compare: "مقارنة", device: "واجهة تفاعلية" };

function makeScenes(script: string): Scene[] {
  const sentences = script.split(/[.!؟?؛؛\n]+/).map(s => s.trim()).filter(Boolean);
  return sentences.map((text, i) => {
    const words = text.split(/\s+/).filter(Boolean).length;
    const duration = Math.min(7, Math.max(2.5, words / 2.3 + 0.8));
    const title = text.split(/\s+/).slice(0, 4).join(" ");
    return { id: Date.now() + i, title: title.length > 34 ? title.slice(0, 34) + "…" : title, text, subtitle: "ABASS ACADEMY · اللغة العربية", type: sceneTypes[i % sceneTypes.length], duration: Number(duration.toFixed(1)), icon: ["✦", "📘", "✍️", "✓", "◈"][i % 5] };
  });
}

export default function MotionStudioPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const [scenes, setScenes] = useState<Scene[]>(initialScenes);
  const [activeId, setActiveId] = useState(1);
  const [playing, setPlaying] = useState(true);
  const [script, setScript] = useState("اسم المفعول اسم مشتق يدل على من وقع عليه الفعل. يصاغ من الفعل الثلاثي على وزن مفعول. كتب: مكتوب، وحفظ: محفوظ. استخرج اسم المفعول من الجملة: الدرس مفهوم.");
  const [recording, setRecording] = useState(false);\n  const [speaking, setSpeaking] = useState(false);
  const [exportUrl, setExportUrl] = useState("");
  const [notice, setNotice] = useState("المعاينة محلية على جهازك؛ لم يتم نشر أي فيديو.");
  const activeScene = scenes.find(s => s.id === activeId) ?? scenes[0];

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let frame = 0;
    let raf = 0;
    const draw = () => {
      const t = frame / 30;
      const w = canvas.width, h = canvas.height;
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#1a0130"); bg.addColorStop(.55, "#321052"); bg.addColorStop(1, "#160027");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      const halo = ctx.createRadialGradient(w * .5, h * .38, 5, w * .5, h * .38, h * .72);
      halo.addColorStop(0, "rgba(165,80,220,.35)"); halo.addColorStop(1, "rgba(165,80,220,0)");
      ctx.fillStyle = halo; ctx.fillRect(0, 0, w, h);
      [0, 1].forEach((n) => {
        ctx.beginPath(); ctx.arc(w * .5, h * .52, h * (.28 + n * .055) + Math.sin(t * 1.5 + n) * 7, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(220,175,255," + (.12 - n * .035) + ")"; ctx.lineWidth = 2; ctx.stroke();
      });
      ctx.textAlign = "center"; ctx.direction = "rtl";
      ctx.fillStyle = "#f2aaf0"; ctx.font = "bold 22px Arial"; ctx.fillText("ABASS ACADEMY", w / 2, 92);
      ctx.fillStyle = "#e9d7ff"; ctx.font = "20px Arial"; ctx.fillText("الأستاذ أسامة عباس · معلم لغة عربية", w / 2, 130);
      const pulse = 1 + Math.sin(t * 2.1) * .012;
      const boxW = w * .72 * pulse, boxH = 238;
      const x = (w - boxW) / 2, y = h * .34;
      ctx.save();
      ctx.shadowColor = "rgba(210,150,255,.3)"; ctx.shadowBlur = 38;
      const glass = ctx.createLinearGradient(x, y, x + boxW, y + boxH);
      glass.addColorStop(0, "rgba(242,170,240,.26)"); glass.addColorStop(.5, "rgba(154,63,208,.24)"); glass.addColorStop(1, "rgba(34,6,63,.72)");
      ctx.fillStyle = glass; ctx.strokeStyle = "rgba(238,214,255,.65)"; ctx.lineWidth = 2;
      const r = 34; ctx.beginPath(); ctx.roundRect(x, y, boxW, boxH, r); ctx.fill(); ctx.stroke(); ctx.restore();
      ctx.fillStyle = "#c995ff"; ctx.font = "32px Arial"; ctx.fillText(activeScene?.icon ?? "✦", w / 2, y + 54);
      ctx.fillStyle = "#ffffff"; ctx.font = "bold 54px Arial"; ctx.fillText(activeScene?.title ?? "اسم المفعول", w / 2, y + 122, boxW - 60);
      ctx.fillStyle = "#f1e7fb"; ctx.font = "28px Arial";
      const words = (activeScene?.text ?? "").split(" "); let line = "", lines: string[] = [];
      words.forEach(word => { const test = line ? line + " " + word : word; if (ctx.measureText(test).width > boxW - 90 && line) { lines.push(line); line = word; } else line = test; });
      if (line) lines.push(line);
      lines.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, w / 2, y + 174 + i * 38, boxW - 80));
      ctx.fillStyle = "#d9b8f4"; ctx.font = "22px Arial"; ctx.fillText(activeScene?.subtitle ?? "", w / 2, h * .79);
      ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.font = "17px Arial"; ctx.fillText("مشهد " + (Math.max(0, scenes.findIndex(s => s.id === activeId)) + 1) + " من " + scenes.length, w / 2, h - 38);
      frame++;
      if (playing || recording) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [activeScene, activeId, scenes, playing, recording]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("abass-motion-studio-v1");
      if (saved) {
        const data = JSON.parse(saved);
        if (Array.isArray(data.scenes) && data.scenes.length) { setScenes(data.scenes); setActiveId(data.scenes[0].id); }
        if (typeof data.script === "string") setScript(data.script);
      }
    } catch { /* تجاهل بيانات محلية غير صالحة */ }
  }, []);

  const totalDuration = useMemo(() => scenes.reduce((sum, scene) => sum + scene.duration, 0), [scenes]);

  function updateScene(key: keyof Scene, value: string | number) {
    setScenes(current => current.map(scene => scene.id === activeId ? { ...scene, [key]: value } : scene));
  }
  function generate() {
    const next = makeScenes(script);
    if (!next.length) { setNotice("اكتب نصاً يحتوي على جمل واضحة أولاً."); return; }
    setScenes(next); setActiveId(next[0].id); setNotice("تم تقسيم النص إلى " + next.length + " مشاهد. راجعها قبل التصدير.");
  }
  function saveProject() {
    try { localStorage.setItem("abass-motion-studio-v1", JSON.stringify({ scenes, script, savedAt: new Date().toISOString() })); setNotice("تم حفظ المشروع على هذا الجهاز والمتصفح."); }
    catch { setNotice("تعذر الحفظ المحلي؛ تحقق من مساحة المتصفح."); }
  }
  function speakArabic() {\n    if (!("speechSynthesis" in window)) { setNotice("المتصفح لا يدعم القراءة الصوتية."); return; }\n    window.speechSynthesis.cancel();\n    const utterance = new SpeechSynthesisUtterance(scenes.map(s => s.title + ". " + s.text).join(". "));\n    utterance.lang = "ar-EG"; utterance.rate = 0.88; utterance.pitch = 1;\n    utterance.onstart = () => setSpeaking(true); utterance.onend = () => setSpeaking(false); utterance.onerror = () => setSpeaking(false);\n    window.speechSynthesis.speak(utterance);\n  }\n  function stopSpeaking() { window.speechSynthesis?.cancel(); setSpeaking(false); }\n\n  function exportVideo() {
    const canvas = canvasRef.current;
    if (!canvas || !("MediaRecorder" in window) || !canvas.captureStream) { setNotice("المتصفح الحالي لا يدعم تسجيل المعاينة."); return; }
    const stream = canvas.captureStream(30);
    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm";
    const recorder = new MediaRecorder(stream, { mimeType: mime });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      setExportUrl(url); setRecording(false); setNotice("اكتمل التصدير بصيغة WebM. يمكنك تنزيل الملف ومراجعته.");
      stream.getTracks().forEach(track => track.stop());
    };
    recorderRef.current = recorder;
    setExportUrl(""); setRecording(true); setPlaying(true); setNotice("جارٍ تسجيل المشهد الحالي لمدة 8 ثوانٍ…");
    recorder.start();
    window.setTimeout(() => { if (recorder.state === "recording") recorder.stop(); }, 8000);
  }

  return <div className="space-y-6" dir="rtl">
    <section className="overflow-hidden rounded-3xl bg-[#1a0130] p-5 text-white shadow-xl sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-xs font-bold tracking-[.2em] text-[#f2aaf0]">ABASS ACADEMY</p><h2 className="mt-2 text-2xl font-black sm:text-3xl">استوديو موشن جرافيك</h2><p className="mt-2 max-w-2xl text-sm text-white/70">حوّل نصوص دروس اللغة العربية إلى مشاهد تعليمية زجاجية متحركة.</p></div>
        <span className="rounded-full border border-white/20 bg-white/10 px-3 py-2 text-xs">نسخة تجريبية · مجانية</span>
      </div>
    </section>

    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,.8fr)]">
      <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg font-extrabold text-navy">معاينة الفيديو</h3><span className="text-xs text-slate-500">16:9 · 1280 × 720</span></div>
        <div className="overflow-hidden rounded-2xl border border-purple-950/20 bg-[#1a0130]">
          <canvas ref={canvasRef} width={1280} height={720} className="block aspect-video w-full" aria-label="معاينة مشهد موشن جرافيك تعليمي" />
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-gold" onClick={() => setPlaying(v => !v)}>{playing ? "إيقاف الحركة" : "تشغيل الحركة"}</button>
          <button className="btn-ghost" onClick={exportVideo} disabled={recording}>{recording ? "جارٍ التصدير…" : "تصدير الفيديو WebM"}</button>\n          <button className="btn-ghost" onClick={speaking ? stopSpeaking : speakArabic}>{speaking ? "إيقاف التعليق الصوتي" : "استمع للتعليق العربي"}</button>
          {exportUrl && <a className="btn-gold" href={exportUrl} download="abass-motion-preview.webm">تنزيل الفيديو</a>}
        </div>
        <p className="text-xs leading-6 text-slate-500">{notice}</p>
      </section>

      <section className="card space-y-4">
        <div><h3 className="text-lg font-extrabold text-navy">مصنع المشاهد</h3><p className="mt-1 text-xs text-slate-500">اكتب نص الدرس ثم أنشئ Storyboard مبدئياً.</p></div>
        <label className="block"><span className="label">نص الدرس أو التعليق الصوتي</span><textarea className="input min-h-36 w-full" value={script} onChange={e => setScript(e.target.value)} placeholder="اكتب نص الدرس هنا…" /></label>
        <div className="flex flex-wrap gap-2"><button className="btn-gold" onClick={generate}>تحويل النص إلى مشاهد</button><button className="btn-ghost" onClick={saveProject}>حفظ المشروع على جهازي</button></div>
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-sm"><div><span className="text-slate-500">عدد المشاهد</span><b className="block text-xl text-navy">{scenes.length}</b></div><div><span className="text-slate-500">المدة التقديرية</span><b className="block text-xl text-navy">{totalDuration.toFixed(1)} ثانية</b></div></div>
      </section>
    </div>

    <section className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg font-extrabold text-navy">لوحة Storyboard</h3><span className="text-xs text-slate-500">اختر مشهداً لتعديله ومعاينته</span></div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {scenes.map((scene, index) => <button key={scene.id} onClick={() => setActiveId(scene.id)} className={"rounded-2xl border p-4 text-right transition " + (scene.id === activeId ? "border-purple-500 bg-purple-50 ring-2 ring-purple-100" : "border-slate-200 bg-white hover:border-purple-300")}>
          <div className="flex items-center justify-between gap-2"><span className="text-xs font-bold text-purple-700">المشهد {index + 1}</span><span className="text-xs text-slate-500">{scene.duration} ث</span></div>
          <b className="mt-2 block text-navy">{scene.title}</b><span className="mt-1 block line-clamp-2 text-xs leading-6 text-slate-600">{scene.text}</span><span className="mt-2 inline-block rounded-full bg-slate-100 px-2 py-1 text-[11px] text-slate-600">{typeLabels[scene.type] ?? scene.type}</span>
        </button>)}
      </div>
      {activeScene && <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
        <label><span className="label">عنوان المشهد</span><input className="input w-full" value={activeScene.title} onChange={e => updateScene("title", e.target.value)} /></label>
        <label><span className="label">العنوان الفرعي</span><input className="input w-full" value={activeScene.subtitle} onChange={e => updateScene("subtitle", e.target.value)} /></label>
        <label className="sm:col-span-2"><span className="label">النص الظاهر على الشاشة</span><textarea className="input min-h-20 w-full" value={activeScene.text} onChange={e => updateScene("text", e.target.value)} /></label>
        <label><span className="label">نوع المشهد</span><select className="input w-full" value={activeScene.type} onChange={e => updateScene("type", e.target.value)}>{Object.entries(typeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label><span className="label">المدة بالثواني</span><input className="input w-full" type="number" min="2.5" max="7" step=".5" value={activeScene.duration} onChange={e => updateScene("duration", Number(e.target.value))} /></label>
        <div className="flex flex-wrap gap-2 sm:col-span-2"><button className="btn-ghost" onClick={() => { const id = Date.now(); const copy = { ...activeScene, id, title: activeScene.title + " – نسخة" }; setScenes(list => [...list, copy]); setActiveId(id); }}>نسخ المشهد</button><button className="btn-ghost border-red-200 text-red-700" disabled={scenes.length < 2} onClick={() => { const next = scenes.filter(s => s.id !== activeId); setScenes(next); setActiveId(next[0].id); }}>حذف المشهد</button></div>
      </div>}
    </section>
    <p className="text-xs leading-6 text-slate-500">ملاحظة تقنية: هذه المرحلة تصدّر معاينة فيديو WebM من المتصفح فقط. لا تحفظ الفيديو في قاعدة بيانات الأكاديمية ولا تربطه بالدرس بعد، ولا تنتج MP4 أو تدمج التعليق الصوتي. سنضيف ربط الدروس والتخزين والصوت بعد اعتماد المعاينة واختبارها.</p>
  </div>;
}

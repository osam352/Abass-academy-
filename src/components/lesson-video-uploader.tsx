"use client";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

type Props = {
  lessonId: string;
  currentPath: string | null;
  savePath: (lessonId: string, path: string) => Promise<{ error?: string }>;
};

export default function LessonVideoUploader({ lessonId, currentPath, savePath }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [path, setPath] = useState(currentPath);

  async function upload() {
    if (!file || busy) return;
    if (!["video/mp4", "video/webm", "video/quicktime"].includes(file.type)) {
      setMessage("اختر فيديو بصيغة MP4 أو WebM أو MOV.");
      return;
    }
    if (file.size > 250 * 1024 * 1024) {
      setMessage("حجم الفيديو أكبر من 250 ميجابايت. قلّل حجمه ثم أعد المحاولة.");
      return;
    }
    setBusy(true);
    setMessage("جارٍ رفع الفيديو...");
    let newPath = "";
    try {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !key) throw new Error("إعدادات التخزين غير مكتملة.");
      const supabase = createBrowserClient(url, key);
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("انتهت الجلسة. سجّل الدخول مرة أخرى.");
      const ext = file.name.split(".").pop()?.toLowerCase() || "mp4";
      newPath = `${lessonId}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from("lesson-media").upload(newPath, file, {
        contentType: file.type,
        upsert: false,
        cacheControl: "3600",
      });
      if (uploadError) throw uploadError;
      const saved = await savePath(lessonId, newPath);
      if (saved.error) {
        await supabase.storage.from("lesson-media").remove([newPath]);
        throw new Error(saved.error);
      }
      if (path && path !== newPath) await supabase.storage.from("lesson-media").remove([path]);
      setPath(newPath);
      setFile(null);
      setMessage("تم رفع الفيديو وربطه بالدرس بنجاح.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "تعذّر رفع الفيديو. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 w-full space-y-2 rounded-xl border border-gold/40 p-3">
      <div className="text-sm font-bold">فيديو الدرس</div>
      <div className="text-xs text-navy/70">{path ? "يوجد فيديو محفوظ لهذا الدرس." : "لا يوجد فيديو مرفوع لهذا الدرس."}</div>
      <input
        type="file"
        accept="video/mp4,video/webm,video/quicktime"
        capture={false}
        disabled={busy}
        onChange={(e) => { setFile(e.target.files?.[0] ?? null); setMessage(""); }}
        className="block w-full text-sm"
      />
      {file && <div className="text-xs text-navy/70">{file.name} · {(file.size / (1024 * 1024)).toFixed(1)} MB</div>}
      <button type="button" onClick={upload} disabled={!file || busy} className="btn disabled:opacity-50">
        {busy ? "جارٍ الرفع..." : path ? "استبدال الفيديو" : "رفع الفيديو"}
      </button>
      {message && <p role="status" className="text-sm">{message}</p>}
    </div>
  );
}

"use client";

type PiperProgress = { loaded?: number; total?: number; url?: string };
type PiperSession = { predict: (text: string) => Promise<Blob | ArrayBuffer | Uint8Array> };
type PiperModule = {
  TtsSession: new (options: {
    voiceId: string;
    allowLocalModels?: boolean;
    fallbackStrategy?: "cdn" | "local" | "auto";
    progress?: (progress: PiperProgress) => void;
  }) => PiperSession;
};

const VOICE_ID = "ar_JO-kareem-medium";
const MODULE_URL = "https://esm.sh/@realtimex/piper-tts-web@1.1.0";

let sessionPromise: Promise<PiperSession> | null = null;

async function getSession(onProgress?: (progress: PiperProgress) => void) {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const moduleUrl: string = MODULE_URL;
      const piper = (await import(/* webpackIgnore: true */ moduleUrl)) as PiperModule;
      return new piper.TtsSession({
        voiceId: VOICE_ID,
        allowLocalModels: true,
        fallbackStrategy: "cdn",
        progress: onProgress,
      });
    })().catch((error) => {
      sessionPromise = null;
      throw error;
    });
  }
  return sessionPromise;
}

export async function synthesizeArabic(
  text: string,
  onProgress?: (progress: PiperProgress) => void,
): Promise<Blob> {
  const cleanText = text.replace(/\b(?:https?:\/\/|www\.)\S+/gi, " رابط ").replace(/\b[A-Za-z0-9_./:-]{3,}\b/g, " ").replace(/\s+/g, " ").trim();
  if (!cleanText) throw new Error("لا يوجد نص عربي صالح للتحويل إلى صوت.");
  const session = await getSession(onProgress);
  const result = await session.predict(cleanText);
  if (result instanceof Blob) return result;
  if (result instanceof ArrayBuffer) return new Blob([result], { type: "audio/wav" });
  return new Blob([new Uint8Array(result)], { type: "audio/wav" });
}

export const PIPER_ARABIC_VOICE_LABEL = "كريم · العربية (الأردن) · صوت رجالي";
export const PIPER_ARABIC_MODEL_SIZE = "حوالي 63 ميجابايت";

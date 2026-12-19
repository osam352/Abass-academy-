/**
 * مساعدات استدعاء Gemini في أدوات المعلم — منطق نقي بلا شبكة حتى يُختبر بسهولة.
 * المفتاح يقرأ من متغيرات البيئة على السيرفر فقط، ولا يُرسل إلى المتصفح أبدًا.
 */

/** النموذج الافتراضي: النسخة الحالية المتاحة للحسابات الجديدة على الطبقة المجانية. */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

/**
 * بدائل تُجرَّب فقط عند رد 404 (النموذج غير متاح للحساب).
 * gemini-2.5-flash كان يعمل سابقًا ويرد الآن 404 للحسابات الجديدة.
 */
export const GEMINI_FALLBACK_MODELS = ['gemini-3.1-flash-lite', 'gemini-flash-lite-latest'];

/** يقبل "google/gemini-3.5-flash-lite" أو "models/gemini-3.5-flash-lite" أو الاسم المجرد. */
export function normalizeGeminiModel(raw?: string | null): string {
  const value = String(raw ?? '').trim();
  if (!value) return DEFAULT_GEMINI_MODEL;
  const withoutProvider = value.replace(/^google\//i, '');
  const name = (withoutProvider.includes('/') ? withoutProvider.split('/').pop()! : withoutProvider).trim();
  return name || DEFAULT_GEMINI_MODEL;
}

/** النموذج المطلوب أولًا ثم البدائل، بلا تكرار. */
export function geminiModelCandidates(raw?: string | null): string[] {
  const first = normalizeGeminiModel(raw);
  return [first, ...GEMINI_FALLBACK_MODELS.filter((model) => model !== first)];
}

/** نص الإجابة من رد generateContent، أو '' إذا لم يوجد نص. */
export function geminiText(payload: any): string {
  const parts = payload?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .map((part: any) => (typeof part?.text === 'string' ? part.text : ''))
    .join('')
    .trim();
}

/** سبب توقف التوليد: STOP أو MAX_TOKENS أو SAFETY أو غير ذلك. */
export function geminiFinishReason(payload: any): string {
  return String(payload?.candidates?.[0]?.finishReason ?? '').trim();
}

/** هل رفض النموذج المحتوى قبل التوليد؟ */
export function geminiBlockReason(payload: any): string {
  return String(payload?.promptFeedback?.blockReason ?? '').trim();
}

/**
 * استدعاء بوابة الذكاء الاصطناعي (Vercel AI Gateway) — نفس المسار والمفتاح المستخدمين في مساعد الأكاديمية.
 * المفتاح يبقى على السيرفر فقط ولا يظهر في كود الواجهة.
 */

export const AI_GATEWAY_URL = process.env.WORKSHEET_AI_URL || 'https://ai-gateway.vercel.sh/v1/chat/completions';

/**
 * بوابة توليد بالذكاء الاصطناعي: مقفولة افتراضيًا.
 * لا تُفتح إلا بتعيين WORKSHEET_AI_ENABLED=1 صراحةً في بيئة النشر،
 * بعد التأكد من وضع الفوترة في حساب Vercel AI Gateway.
 */
export function aiEnabled(): boolean {
  return process.env.WORKSHEET_AI_ENABLED === '1';
}

export function aiConfigured(): boolean {
  return aiEnabled() && Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);
}

export function aiModel(): string {
  const configured = process.env.GEMINI_MODEL || 'google/gemini-3-flash';
  return configured.includes('/') ? configured : `google/${configured}`;
}

export class AiError extends Error {
  status: number;
  code: 'not_configured' | 'upstream' | 'timeout' | 'empty';
  constructor(code: AiError['code'], message: string, status = 500) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export type ImagePart = { mime: string; dataUrl: string };

type CallArgs = {
  system: string;
  userText: string;
  images?: ImagePart[];
  maxTokens?: number;
  temperature?: number;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function callWorksheetModel({ system, userText, images = [], maxTokens = 6000, temperature = 0.45 }: CallArgs): Promise<{ text: string; model: string }> {
  const token = process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
  if (!token) throw new AiError('not_configured', 'خدمة الذكاء الاصطناعي غير مضبوطة على السيرفر (المفتاح غير موجود).', 503);
  const model = aiModel();
  const userContent: any[] = [{ type: 'text', text: userText }];
  for (const image of images.slice(0, 6)) {
    if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(image.dataUrl)) continue;
    if (image.dataUrl.length > 2_400_000) continue;
    userContent.push({ type: 'image_url', image_url: { url: image.dataUrl } });
  }

  const requestBody = (jsonMode: boolean) => JSON.stringify({
    model,
    temperature,
    max_tokens: maxTokens,
    ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: userContent },
    ],
  });

  let lastError: AiError | null = null;
  for (const jsonMode of [true, false]) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await fetch(AI_GATEWAY_URL, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: requestBody(jsonMode),
          signal: AbortSignal.timeout(110000),
          cache: 'no-store',
        });
        if (response.status === 400 && jsonMode) {
          lastError = new AiError('upstream', 'البوابة رفضت وضع JSON، إعادة المحاولة بدونه.', 400);
          break; // جرّب بدون response_format
        }
        if (response.status === 429 || response.status >= 500) {
          const detail = await response.text().catch(() => '');
          lastError = new AiError('upstream', `البوابة مشغولة (${response.status}). ${detail.slice(0, 200)}`, 503);
          if (attempt === 0) { await sleep(1200); continue; }
          break;
        }
        if (!response.ok) {
          const detail = await response.text().catch(() => '');
          throw new AiError('upstream', `فشل استدعاء النموذج (${response.status}): ${detail.slice(0, 300)}`, 502);
        }
        const payload = await response.json().catch(() => null);
        const text = String(payload?.choices?.[0]?.message?.content ?? '').trim();
        if (!text) throw new AiError('empty', 'النموذج رجع إجابة فارغة.', 502);
        return { text, model };
      } catch (error) {
        if (error instanceof AiError) {
          if (error.code === 'empty') { lastError = error; break; }
          if (error.status !== 503) throw error;
          lastError = error;
          continue;
        }
        if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
          lastError = new AiError('timeout', 'انتهت مهلة انتظار النموذج. حاول مرة أخرى.', 504);
          continue;
        }
        lastError = new AiError('upstream', `تعذر الوصول لخدمة الذكاء الاصطناعي: ${error instanceof Error ? error.message : 'خطأ غير معروف'}`, 502);
      }
    }
  }
  throw lastError ?? new AiError('upstream', 'تعذر توليد الورقة. حاول مرة أخرى.', 502);
}

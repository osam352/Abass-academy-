/**
 * استدعاء مزوّد الذكاء الاصطناعي للتوليد — كله على السيرفر، ولا مفتاح في كود الواجهة.
 *
 * المزوّدون المدعومون:
 *  - google : Google AI Studio (Gemini API) — الطبقة المجانية، مفتاح GEMINI_API_KEY.
 *  - gateway: Vercel AI Gateway (نفس بوابة مساعد الأكاديمية) — مفتاح AI_GATEWAY_API_KEY.
 *
 * التوليد نفسه مقفول افتراضيًا: لا يعمل إلا عند WORKSHEET_AI_ENABLED=1.
 */

export const AI_GATEWAY_URL = process.env.WORKSHEET_AI_URL || 'https://ai-gateway.vercel.sh/v1/chat/completions';
export const GOOGLE_API_BASE = process.env.WORKSHEET_GOOGLE_BASE || 'https://generativelanguage.googleapis.com/v1beta';

export type AiProvider = 'google' | 'gateway' | 'none';

/**
 * حالة التوليد:
 *  - WORKSHEET_AI_ENABLED=0 → مقفول دائمًا (مفتاح إيقاف صريح).
 *  - WORKSHEET_AI_ENABLED=1 → مفتوح.
 *  - غير متعين → يعمل تلقائيًا عند وجود مفتاح Google AI Studio على السيرفر،
 *    ومقفول عند غيابه (يعني مفيش توليد مدفوع بالغلط عبر بوابة Vercel).
 */
export function aiEnabled(): boolean {
  const flag = process.env.WORKSHEET_AI_ENABLED;
  if (flag === '0') return false;
  if (flag === '1') return true;
  return Boolean(googleKey());
}

function googleKey(): string {
  return (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_AI_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    ''
  ).trim();
}

export function aiProvider(): AiProvider {
  if (googleKey()) return 'google';
  if (process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN) return 'gateway';
  return 'none';
}

export function aiConfigured(): boolean {
  return aiEnabled() && aiProvider() !== 'none';
}

export function aiModel(): string {
  if (aiProvider() === 'google') return process.env.WORKSHEET_AI_MODEL || 'gemini-3.5-flash-lite';
  const configured = process.env.GEMINI_MODEL || 'google/gemini-3-flash';
  return configured.includes('/') ? configured : `google/${configured}`;
}

export class AiError extends Error {
  status: number;
  code: 'not_configured' | 'upstream' | 'timeout' | 'empty' | 'rate_limited' | 'blocked';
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

const DATA_URL = /^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/i;
const MAX_INLINE_CHARS = 3_200_000;

async function callGoogle({ system, userText, images = [], maxTokens = 6000, temperature = 0.45 }: CallArgs): Promise<{ text: string; model: string }> {
  const key = googleKey();
  if (!key) throw new AiError('not_configured', 'مفتاح Google AI Studio غير موجود على السيرفر.', 503);
  const model = aiModel();
  const url = `${GOOGLE_API_BASE}/models/${encodeURIComponent(model)}:generateContent`;

  const parts: any[] = [{ text: userText }];
  for (const image of images.slice(0, 6)) {
    const match = DATA_URL.exec(image.dataUrl);
    if (!match) continue;
    if (match[2].length > MAX_INLINE_CHARS) continue;
    parts.push({ inline_data: { mime_type: match[1].toLowerCase().replace('image/jpg', 'image/jpeg'), data: match[2] } });
  }

  const body = JSON.stringify({
    systemInstruction: { role: 'system', parts: [{ text: system }] },
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature,
      maxOutputTokens: maxTokens,
      responseMimeType: 'application/json',
    },
    safetySettings: [],
  });

  let lastError: AiError | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body,
        signal: AbortSignal.timeout(110000),
        cache: 'no-store',
      });

      if (response.status === 429) {
        const detail = await response.text().catch(() => '');
        lastError = new AiError('rate_limited', `الطبقة المجانية وصلت حد الطلبات مؤقتًا (429). ${detail.slice(0, 160)}`, 429);
        if (attempt === 0) { await sleep(2500); continue; }
        break;
      }
      if (response.status >= 500) {
        const detail = await response.text().catch(() => '');
        lastError = new AiError('upstream', `خدمة Gemini مشغولة (${response.status}). ${detail.slice(0, 160)}`, 503);
        if (attempt === 0) { await sleep(1500); continue; }
        break;
      }
      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        const hint = response.status === 403 || response.status === 401
          ? 'المفتاح غير صالح أو غير مفعّل.'
          : response.status === 400
            ? 'الطلب مرفوض من خدمة Gemini.'
            : 'فشل استدعاء النموذج.';
        throw new AiError('upstream', `${hint} (${response.status}) ${detail.slice(0, 240)}`, 502);
      }

      const payload = await response.json().catch(() => null);
      const blocked = payload?.promptFeedback?.blockReason;
      if (blocked) throw new AiError('blocked', `النموذج رفض المحتوى (${blocked}).`, 422);
      const text = (payload?.candidates?.[0]?.content?.parts ?? [])
        .map((part: any) => (typeof part?.text === 'string' ? part.text : ''))
        .join('')
        .trim();
      if (!text) {
        const finish = payload?.candidates?.[0]?.finishReason;
        throw new AiError('empty', finish === 'MAX_TOKENS' ? 'الإخراج اتقطع قبل الاكتمال. قلّل عدد الأسئلة.' : 'النموذج رجع إجابة فارغة.', 502);
      }
      return { text, model };
    } catch (error) {
      if (error instanceof AiError) {
        if (error.code === 'empty' || error.code === 'blocked') throw error;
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
  throw lastError ?? new AiError('upstream', 'تعذر توليد الورقة. حاول مرة أخرى.', 502);
}

async function callGateway({ system, userText, images = [], maxTokens = 6000, temperature = 0.45 }: CallArgs): Promise<{ text: string; model: string }> {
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
          break;
        }
        if (response.status === 429 || response.status >= 500) {
          const detail = await response.text().catch(() => '');
          lastError = new AiError(response.status === 429 ? 'rate_limited' : 'upstream', `البوابة مشغولة (${response.status}). ${detail.slice(0, 200)}`, 503);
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
          if (error.code === 'empty') throw error;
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

export async function callWorksheetModel(args: CallArgs): Promise<{ text: string; model: string }> {
  const provider = aiProvider();
  if (provider === 'google') return callGoogle(args);
  if (provider === 'gateway') return callGateway(args);
  throw new AiError('not_configured', 'خدمة الذكاء الاصطناعي غير مضبوطة على السيرفر (لا يوجد مفتاح).', 503);
}

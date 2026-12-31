import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { isActive, isStaffProfile } from '@/lib/roles';
import {
  geminiBlockReason,
  geminiFinishReason,
  geminiModelCandidates,
  geminiText
} from '@/lib/assistant/gemini';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// مفتاح الذكاء الاصطناعي يقرأ من متغيرات البيئة على السيرفر فقط، ولا يوصل للواجهة أبدًا.
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const MIN_SENTENCE = 3;
const MAX_SENTENCE = 200;

const SYSTEM_PROMPT = [
  'أنت مدرّس لغة عربية مصري بسيط وودود في منصة ABASS ACADEMY، بتشرح للطلاب من الصف الرابع الابتدائي لحد الثالث الإعدادي.',
  'مهمتك: تعرب جملة الطالب كلمة كلمة، بأسلوب سهل جدًا زي ما بتشرح على السبورة.',
  'لكل كلمة اكتب: الكلمة نفسها كما وردت، نوعها (اسم / فعل / حرف)، وظيفتها في الجملة (مبتدأ، خبر، فاعل، مفعول به، جار ومجرور، ضمير متصل... إلخ)، إعرابها بكلمات بسيطة، وعلامة الإعراب.',
  'استخدم المصطلحات النحوية الصحيحة لكن اشرحها بكلمة قصيرة بين قوسين لو الطالب ممكن ميعرفهاش.',
  'التزم بالجملة اللي كتبها الطالب زي ما هي، ومتغيّرش ترتيب الكلمات ولا تحذف كلمة.',
  'لو الكلمة فيها خطأ إملائي واضح، اقترح التصحيح في خانة note بلطف، وكمّل الإعراب على الصورة الصحيحة.',
  'لو الجملة ناقصة أو مش مفهومة، اكتب في note إنك محتاج جملة أوضح، وارجّع words فاضية.',
  'متخترعش إعرابًا غير صحيح ومتخمنش لو مش متأكد: قول في irab إن الكلمة محتاجة توضيح.',
  'ردودك قصيرة ومباشرة، بدون مقدمات ولا خاتمة طويلة.',
  'خانة note للتصحيحات أو التنبيهات المهمة فقط (زي خطأ إملائي أو جملة ناقصة). لو مفيش حاجة تستاهل، سيبها نص فاضي.',
  'ممنوع الترحيب أو الكلام الودي أو عبارات التشجيع داخل note أو داخل أي خانة.'
].join('\n');

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    words: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          word: { type: 'STRING' },
          kind: { type: 'STRING' },
          role: { type: 'STRING' },
          irab: { type: 'STRING' },
          sign: { type: 'STRING' }
        },
        required: ['word', 'kind', 'role', 'irab', 'sign']
      }
    },
    note: { type: 'STRING' }
  },
  required: ['words']
} as const;

type Word = { word: string; kind: string; role: string; irab: string; sign: string };

const clean = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function apiKey(): string {
  return (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_AI_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    ''
  ).trim();
}

type CallResult = { ok: true; payload: any } | { ok: false; status: number; detail: string; kind: 'upstream' | 'blocked' | 'empty' | 'timeout' };

async function callGemini(model: string, key: string, sentence: string): Promise<CallResult> {
  const url = GEMINI_BASE + '/models/' + encodeURIComponent(model) + ':generateContent';
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [{ role: 'user', parts: [{ text: 'أعرب الجملة دي: ' + sentence }] }],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 2048,
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA
    }
  });

  let last: CallResult = { ok: false, status: 502, detail: 'لم تُنفَّذ المحاولة', kind: 'upstream' };
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body,
        signal: AbortSignal.timeout(45000),
        cache: 'no-store'
      });
      if (response.ok) {
        const payload = await response.json().catch(() => null);
        if (!payload) return { ok: false, status: 502, detail: 'رد غير قابل للقراءة من Gemini', kind: 'upstream' };
        const blocked = geminiBlockReason(payload);
        if (blocked) return { ok: false, status: 422, detail: blocked, kind: 'blocked' };
        return { ok: true, payload };
      }
      const detail = (await response.text().catch(() => '')).slice(0, 500);
      console.error('[irab] gemini failed', response.status, detail.slice(0, 300));
      last = { ok: false, status: response.status, detail, kind: 'upstream' };
      if ((response.status === 429 || response.status >= 500) && attempt === 0) {
        await sleep(1200);
        continue;
      }
      return last;
    } catch (error) {
      const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
      last = {
        ok: false,
        status: timedOut ? 504 : 502,
        detail: error instanceof Error ? error.message : 'خطأ غير معروف',
        kind: timedOut ? 'timeout' : 'upstream'
      };
      console.error('[irab] gemini exception', last.detail);
      if (timedOut && attempt === 0) {
        await sleep(500);
        continue;
      }
      return last;
    }
  }
  return last;
}

export async function POST(request: Request) {
  const { user, profile } = await session();
  if (!user || !profile || !isActive(profile)) {
    return NextResponse.json({ error: 'سجّل الدخول الأول عشان تعرب جملتك.' }, { status: 401 });
  }
  const staff = isStaffProfile(profile);

  const body = await request.json().catch(() => null);
  const sentence = clean(body?.sentence, MAX_SENTENCE + 50).replace(/\s+/g, ' ');
  if (sentence.length < MIN_SENTENCE) {
    return NextResponse.json({ error: 'اكتب جملة كاملة الأول (٣ حروف على الأقل).' }, { status: 400 });
  }
  if (sentence.length > MAX_SENTENCE) {
    return NextResponse.json({ error: `الجملة طويلة — خليها أقل من ${MAX_SENTENCE} حرف.` }, { status: 400 });
  }

  const key = apiKey();
  if (!key) {
    console.error('[irab] GEMINI_API_KEY غير موجود على السيرفر');
    return NextResponse.json({ error: 'خدمة الإعراب مش متاحة دلوقتي. جرّب تاني بعد شوية أو اسأل المساعد.' }, { status: 503 });
  }

  const configured = process.env.GEMINI_MODEL || process.env.WORKSHEET_AI_MODEL || '';
  let lastFailure: CallResult | null = null;
  for (const model of geminiModelCandidates(configured)) {
    const result = await callGemini(model, key, sentence);
    if (result.ok) {
      const text = geminiText(result.payload);
      const finish = geminiFinishReason(result.payload);
      let parsed: any = null;
      try { parsed = JSON.parse(text); } catch { /* هنبلّغ تحت */ }
      if (!parsed || !Array.isArray(parsed.words)) {
        lastFailure = { ok: false, status: 502, detail: `رد غير متوقع (${finish || 'بدون سبب'}): ${text.slice(0, 200)}`, kind: 'empty' };
        console.error('[irab] unparsable reply', lastFailure.detail);
        continue;
      }
      const words: Word[] = parsed.words.slice(0, 40).map((w: any) => ({
        word: clean(w?.word, 60),
        kind: clean(w?.kind, 40),
        role: clean(w?.role, 80),
        irab: clean(w?.irab, 240),
        sign: clean(w?.sign, 80)
      })).filter((w: Word) => w.word.length > 0);
      return NextResponse.json({
        sentence,
        words,
        note: clean(parsed.note, 400),
        model
      });
    }
    lastFailure = result;
    // 404 = النموذج نفسه مش متاح للحساب، فبنجرب البديل. غير كده مفيش فايدة من التجربة.
    if (result.status !== 404) break;
  }

  const failure = lastFailure;
  if (!failure || failure.ok) {
    return NextResponse.json({ error: 'مش قادر أعرب الجملة دلوقتي. جرّب تاني.' }, { status: 502 });
  }
  const friendly =
    failure.kind === 'timeout' ? 'الخدمة خدت وقت طويل. جرّب جملة أقصر أو حاول تاني.'
      : failure.kind === 'blocked' ? 'مش قادر أعالج الجملة دي. جرّب تكتبها بطريقة تانية.'
        : failure.status === 429 ? 'الخدمة مزحومة دلوقتي. استنى لحظة وجرّب تاني.'
          : 'حصل خطأ وأنا بعرب الجملة. جرّب تاني بعد شوية.';
  return NextResponse.json(
    { error: friendly, ...(staff ? { detail: failure.detail, status: failure.status } : {}) },
    { status: failure.status >= 400 && failure.status < 600 ? failure.status : 502 }
  );
}

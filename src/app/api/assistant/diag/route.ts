import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { isStaffProfile } from '@/lib/roles';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// تشخيص مسار الذكاء الاصطناعي: بيعرض المتغيرات الموجودة (أسماء وأطوال بس) ونتيجة نداء حقيقي.
// للمدير فقط، ومش بيرجّع أي مفتاح.
export async function GET() {
  const { profile } = await requireUser();
  if (!isStaffProfile(profile)) return NextResponse.json({ error: 'غير مسموح' }, { status: 403 });

  const env = {
    GEMINI_API_KEY: (process.env.GEMINI_API_KEY || '').length,
    GOOGLE_AI_API_KEY: (process.env.GOOGLE_AI_API_KEY || '').length,
    AI_GATEWAY_API_KEY: (process.env.AI_GATEWAY_API_KEY || '').length,
    VERCEL_OIDC_TOKEN: (process.env.VERCEL_OIDC_TOKEN || '').length,
    GEMINI_MODEL: process.env.GEMINI_MODEL || null,
    WORKSHEET_AI_MODEL: process.env.WORKSHEET_AI_MODEL || null,
    WORKSHEET_AI_ENABLED: process.env.WORKSHEET_AI_ENABLED || null,
    WORKSHEET_AI_URL: process.env.WORKSHEET_AI_URL || null
  };

  const key = (process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY || '').trim();
  const out: any = { env, google: null, gateway: null };

  if (key) {
    try {
      const list = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=50', {
        headers: { 'x-goog-api-key': key },
        cache: 'no-store'
      });
      const listText = await list.text();
      let models: string[] = [];
      try {
        const parsed = JSON.parse(listText);
        models = (parsed?.models ?? [])
          .filter((m: any) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
          .map((m: any) => String(m.name ?? '').replace('models/', ''))
          .slice(0, 25);
      } catch { /* ignore */ }
      out.google = { listStatus: list.status, models, listError: list.ok ? null : listText.slice(0, 400) };

      const wanted = String(process.env.GEMINI_MODEL || '').replace('google/', '').trim();
      const candidates = [...new Set([wanted, 'gemini-2.0-flash', 'gemini-1.5-flash', ...models.slice(0, 3)].filter(Boolean))];
      out.google.calls = [];
      for (const model of candidates.slice(0, 4)) {
        const started = Date.now();
        try {
          const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: 'اكتب جملة واحدة: أنا مساعد عباس أكاديمي.' }] }],
              generationConfig: { temperature: 0.2, maxOutputTokens: 64 }
            }),
            signal: AbortSignal.timeout(30000),
            cache: 'no-store'
          });
          const text = await res.text();
          let reply = '';
          try { reply = (JSON.parse(text)?.candidates?.[0]?.content?.parts ?? []).map((p: any) => p.text ?? '').join(''); } catch { /* ignore */ }
          out.google.calls.push({ model, status: res.status, ms: Date.now() - started, reply: reply.slice(0, 120), error: res.ok ? null : text.slice(0, 400) });
          if (res.ok && reply) break;
        } catch (error) {
          out.google.calls.push({ model, error: error instanceof Error ? `${error.name}: ${error.message}` : 'unknown' });
        }
      }
    } catch (error) {
      out.google = { fatal: error instanceof Error ? `${error.name}: ${error.message}` : 'unknown' };
    }
  }

  const gatewayKey = (process.env.AI_GATEWAY_API_KEY || '').trim();
  if (gatewayKey) {
    const configured = process.env.GEMINI_MODEL || 'google/gemini-3-flash';
    const model = configured.includes('/') ? configured : `google/${configured}`;
    try {
      const res = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${gatewayKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, max_tokens: 64, messages: [{ role: 'user', content: 'اكتب جملة واحدة: أنا مساعد عباس أكاديمي.' }] }),
        signal: AbortSignal.timeout(30000),
        cache: 'no-store'
      });
      const text = await res.text();
      out.gateway = { model, status: res.status, error: res.ok ? null : text.slice(0, 500), reply: res.ok ? text.slice(0, 160) : null };
    } catch (error) {
      out.gateway = { model, fatal: error instanceof Error ? `${error.name}: ${error.message}` : 'unknown' };
    }
  }

  return NextResponse.json(out);
}

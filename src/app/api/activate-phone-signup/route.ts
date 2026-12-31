import { NextResponse } from 'next/server';
import { applySignupActivation, serviceClient } from '@/lib/phone-activation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

/** حد بسيط لمعدل الطلبات: ٥ محاولات كل ١٠ دقايق لكل IP ولكل توكن. */
const RATE_MAX = 5;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const hits = new Map<string, number[]>();

function rateLimited(key: string): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < RATE_WINDOW_MS)) hits.delete(k);
  }
  return list.length > RATE_MAX;
}

/**
 * POST /api/activate-phone-signup
 * بيظبّط تفعيل حساب الطالب اللي سجّل برقم الفون حسب إعداد المنصة:
 * دخول مباشر = يتفعّل على طول، وبانتظار موافقة = يفضل موقوف.
 * لازم توكن المستخدم نفسه (Authorization: Bearer) — مفيش أي باراميتر بيحدد الحساب،
 * فمفيش طريقة لتفعيل حساب حد تاني. الشروط التفصيلية في lib/phone-activation.
 */
export async function POST(request: Request) {
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  if (rateLimited('ip:' + ip)) return json({ error: 'محاولات كتير. استنى شوية وجرّب تاني.' }, 429);

  const header = (request.headers.get('authorization') || '').trim();
  const match = /^Bearer\s+(.+)$/i.exec(header);
  const token = match ? match[1].trim() : '';
  if (!token) return json({ error: 'غير مصرح: لازم تسجيل دخول.' }, 401);
  if (rateLimited('token:' + token.slice(-24))) return json({ error: 'محاولات كتير. استنى شوية وجرّب تاني.' }, 429);

  const s = serviceClient();
  if (!s) return json({ error: 'السيرفر غير مضبوط: مفتاح الخدمة غير موجود.' }, 503);

  const { data, error } = await s.auth.getUser(token);
  if (error || !data?.user) return json({ error: 'غير مصرح: توكن غير صالح.' }, 401);

  const result = await applySignupActivation(s, data.user);
  if (result.pending) return json({ activated: false, pending: true, message: 'حسابك مستني موافقة الإدارة.' }, 200);
  if (!result.ok) return json({ error: result.reason ?? 'تعذر التفعيل.' }, result.status ?? 400);
  return json({ activated: true, already: Boolean(result.already) });
}

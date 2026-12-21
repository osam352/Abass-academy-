import { NextResponse } from 'next/server';
import { ipAllowed, isEmailish, noteIpAttempt, normalizeEmail, requestPasswordReset } from '@/lib/password-reset';

// نفس منطق فورم الاستعادة، لكن كـ JSON — بيسهّل الاختبار الآلي والاستخدام من تطبيقات أخرى.
// الرد دايمًا واحد سواء البريد مسجل أو لأ.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const GENERIC_OK = 'لو البريد مسجل عندنا، هيوصلك خلال دقائق رابط لتعيين كلمة مرور جديدة. بص في مجلد الرسائل غير المرغوبة كمان.';
const RATE_MESSAGE = 'وصلتنا محاولات كثيرة من نفس البريد أو نفس الجهاز في وقت قصير. استنى شوية وجرّب تاني.';
const CONFIG_MESSAGE = 'خدمة إرسال البريد غير مهيأة على السيرفر حاليًا. تواصل مع الإدارة.';

function clientIp(req: Request) {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return req.headers.get('x-real-ip') ?? null;
}

export async function POST(req: Request) {
  let payload: unknown = null;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: 'صيغة الطلب غير صحيحة.' }, { status: 400 });
  }

  const email = normalizeEmail((payload as { email?: unknown } | null)?.email);
  if (!isEmailish(email)) {
    return NextResponse.json({ ok: false, message: 'اكتب بريدًا إلكترونيًا صحيحًا.' }, { status: 400 });
  }

  const ip = clientIp(req);
  if (!ipAllowed(ip)) {
    return NextResponse.json({ ok: false, message: RATE_MESSAGE }, { status: 429 });
  }
  noteIpAttempt(ip);

  const result = await requestPasswordReset(email, { origin: new URL(req.url).origin, ip });

  if (result.outcome === 'rate_limited') {
    return NextResponse.json({ ok: false, message: RATE_MESSAGE }, { status: 429 });
  }
  if (result.outcome === 'not_configured') {
    return NextResponse.json({ ok: false, message: CONFIG_MESSAGE }, { status: 503 });
  }
  return NextResponse.json({ ok: true, message: GENERIC_OK });
}

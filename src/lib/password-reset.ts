// منطق استعادة كلمة المرور على السيرفر.
//
// التقسيم المتعمد:
//   • Supabase Auth هو المسؤول عن إنشاء الرمز (generateLink) والتحقق منه (verifyOtp)
//     وتغيير كلمة المرور (updateUser) — زي ما كان.
//   • إرسال البريد بقى من سيرفر Next.js عبر Gmail SMTP، مش من Supabase.
//
// ملاحظات أمنية:
//   • الرد واحد دايمًا سواء البريد مسجل أو لأ (منع كشف الحسابات).
//   • Rate limiting على مستوى البريد (من قاعدة البيانات، بيشتغل عبر كل النسخ)
//     وعلى مستوى IP (في الذاكرة، طبقة تانية لكل نسخة).
//   • مفيش كلمة مرور بتتبعت في البريد: البريد فيه رابط بس.

import { adminClient } from './supabase-admin';
import { gmailConfigured, passwordResetEmail, sendMail } from './mailer';

export type ResetOutcome = 'sent' | 'no_account' | 'send_failed' | 'rate_limited' | 'not_configured';

export type ResetResult = { outcome: ResetOutcome; retryAfterSeconds?: number };

/** حدود المحاولات لكل بريد. أول حد بيمنع التكرار السريع، والتانيين بيمنعوا الإساءة. */
export const RESET_LIMITS = [
  { windowMs: 60_000, max: 1 },
  { windowMs: 60 * 60_000, max: 5 },
  { windowMs: 24 * 60 * 60_000, max: 10 },
] as const;

export function normalizeEmail(raw: unknown) {
  return String(raw ?? '').trim().toLowerCase();
}

export function isEmailish(email: string) {
  return email.length > 3 && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/** قرار نقي قابل للاختبار: هل نمنع الطلب؟ وإمتى يحق له يجرّب تاني؟ */
export function isRateLimited(attemptsMs: number[], now: number): { limited: boolean; retryAfterSeconds: number } {
  let retryAfterSeconds = 0;
  for (const { windowMs, max } of RESET_LIMITS) {
    const inWindow = attemptsMs.filter((t) => Number.isFinite(t) && now - t < windowMs && now - t >= 0);
    if (inWindow.length >= max) {
      const oldest = Math.min(...inWindow);
      const wait = Math.ceil((windowMs - (now - oldest)) / 1000);
      retryAfterSeconds = Math.max(retryAfterSeconds, wait);
    }
  }
  return { limited: retryAfterSeconds > 0, retryAfterSeconds };
}

// ── حد IP في الذاكرة (طبقة إضافية لكل نسخة؛ الحد الحقيقي هو حد البريد في قاعدة البيانات) ──
const IP_WINDOW_MS = 60 * 60_000;
const IP_MAX = 12;
const ipHits = new Map<string, number[]>();

export function ipAllowed(ip: string | null | undefined, now = Date.now()) {
  if (!ip) return true;
  const hits = (ipHits.get(ip) ?? []).filter((t) => now - t < IP_WINDOW_MS);
  if (hits.length === 0) ipHits.delete(ip);
  else ipHits.set(ip, hits);
  return hits.length < IP_MAX;
}

export function noteIpAttempt(ip: string | null | undefined, now = Date.now()) {
  if (!ip) return;
  if (ipHits.size > 5000) ipHits.clear(); // حماية من تضخم الذاكرة
  const hits = (ipHits.get(ip) ?? []).filter((t) => now - t < IP_WINDOW_MS);
  hits.push(now);
  ipHits.set(ip, hits);
}

/** رابط الاستعادة بيتبني على نفس النطاق اللي الطلب جاي منه (إنتاج أو معاينة أو محلي). */
export function buildRecoveryUrl(origin: string, hashedToken: string) {
  const base = origin.replace(/\/+$/, '');
  return `${base}/auth/recovery?token_hash=${encodeURIComponent(hashedToken)}&type=recovery`;
}

async function logAttempt(email: string, status: string) {
  const admin = adminClient();
  if (!admin) return;
  // نفس سلوك الكود القديم: بنسجّل الطلب للإدارة كخطة بديلة لو البريد ما وصلش.
  // بننتظر الكتابة لأن سجل المحاولات هو نفسه أساس الـ rate limiting.
  const { error } = await admin.from('password_reset_requests').insert({ email, status });
  if (error) console.error('[password-reset] request log failed:', error.message);
}

async function recentAttempts(email: string): Promise<number[]> {
  const admin = adminClient();
  if (!admin) return [];
  const since = new Date(Date.now() - RESET_LIMITS[RESET_LIMITS.length - 1].windowMs).toISOString();
  const { data, error } = await admin
    .from('password_reset_requests')
    .select('created_at')
    .eq('email', email)
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) {
    // لو القراءة فشلت، بنكمل بحد الـ IP بدل ما نعطّل الخدمة كلها.
    console.error('[password-reset] attempts read failed:', error.message);
    return [];
  }
  return (data ?? []).map((row: { created_at: string }) => new Date(row.created_at).getTime()).filter(Number.isFinite);
}

/** نضمن إن الرد مايكونش أسرع بكتير للبريد غير المسجل (تقليل إشارة كشف الحساب). */
async function floorDelay(startedAt: number, ms = 700) {
  const elapsed = Date.now() - startedAt;
  if (elapsed < ms) await new Promise((resolve) => setTimeout(resolve, ms - elapsed));
}

export async function requestPasswordReset(rawEmail: unknown, opts: { origin: string; ip?: string | null }): Promise<ResetResult> {
  const startedAt = Date.now();
  const email = normalizeEmail(rawEmail);
  if (!isEmailish(email)) return { outcome: 'no_account' };

  if (!adminClient() || !gmailConfigured()) {
    console.error('[password-reset] not configured (missing SUPABASE_SERVICE_ROLE_KEY or GMAIL_* env vars)');
    return { outcome: 'not_configured' };
  }

  const now = Date.now();
  const limit = isRateLimited(await recentAttempts(email), now);
  if (limit.limited) {
    await floorDelay(startedAt);
    return { outcome: 'rate_limited', retryAfterSeconds: limit.retryAfterSeconds };
  }

  // الرمز من Supabase Auth نفسه — بس من غير ما Supabase تبعت البريد.
  const admin = adminClient();
  const { data, error } = await admin!.auth.admin.generateLink({ type: 'recovery', email });
  const hashed = data?.properties?.hashed_token;
  if (error || !hashed) {
    if (error) console.warn('[password-reset] generateLink:', error.message);
    await logAttempt(email, 'pending');
    await floorDelay(startedAt);
    return { outcome: 'no_account' };
  }

  const link = buildRecoveryUrl(opts.origin, hashed);
  const mail = passwordResetEmail(link);
  const sent = await sendMail({ to: email, subject: mail.subject, text: mail.text, html: mail.html });
  await logAttempt(email, 'pending');
  await floorDelay(startedAt);
  return { outcome: sent.ok ? 'sent' : 'send_failed' };
}

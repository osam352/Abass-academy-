import { describe, expect, it } from 'vitest';
import { buildRecoveryUrl, isEmailish, isRateLimited, normalizeEmail, RESET_LIMITS } from '@/lib/password-reset';
import { passwordResetEmail } from '@/lib/mailer';

describe('تنظيف البريد والتحقق منه', () => {
  it('بيشيل المسافات ويصغّر الحروف', () => {
    expect(normalizeEmail('  Parent@Example.COM ')).toBe('parent@example.com');
    expect(normalizeEmail(null)).toBe('');
  });

  it('بيرفض المدخلات غير الصحيحة', () => {
    expect(isEmailish('parent@example.com')).toBe(true);
    expect(isEmailish('parent@example')).toBe(false);
    expect(isEmailish('parent example.com')).toBe(false);
    expect(isEmailish('')).toBe(false);
    expect(isEmailish('a@b.c')).toBe(true);
    expect(isEmailish('x'.repeat(250) + '@example.com')).toBe(false);
  });
});

describe('Rate limiting لطلبات الاستعادة', () => {
  const now = Date.UTC(2026, 11, 21, 8, 0, 0);
  const min = 60_000;

  it('أول طلب بيعدي', () => {
    expect(isRateLimited([], now)).toEqual({ limited: false, retryAfterSeconds: 0 });
  });

  it('طلب تاني في نفس الدقيقة بيتمنع ويقول مدة الانتظار', () => {
    const result = isRateLimited([now - 30_000], now);
    expect(result.limited).toBe(true);
    expect(result.retryAfterSeconds).toBe(30);
  });

  it('طلب بعد ما الدقيقة تخلص بيعدي تاني', () => {
    expect(isRateLimited([now - 61_000], now).limited).toBe(false);
  });

  it('خمس محاولات في الساعة بتمنع السادسة', () => {
    const attempts = [now - 5 * min, now - 4 * min, now - 3 * min, now - 2 * min, now - 1 * min];
    expect(isRateLimited(attempts, now).limited).toBe(true);
  });

  it('عشر محاولات في اليوم بتمنع الحادية عشرة', () => {
    const attempts = Array.from({ length: 10 }, (_, i) => now - (i + 1) * 60 * min);
    expect(isRateLimited(attempts, now).limited).toBe(true);
  });

  it('تسع محاولات قديمة في اليوم مازالت تحت الحد', () => {
    const attempts = Array.from({ length: 9 }, (_, i) => now - (i + 1) * 60 * min);
    expect(isRateLimited(attempts, now).limited).toBe(false);
  });

  it('الحدود معرّفة زي المطلوب', () => {
    expect(RESET_LIMITS[0]).toEqual({ windowMs: 60_000, max: 1 });
    expect(RESET_LIMITS[1]).toEqual({ windowMs: 3_600_000, max: 5 });
    expect(RESET_LIMITS[2]).toEqual({ windowMs: 86_400_000, max: 10 });
  });
});

describe('رابط الاستعادة', () => {
  it('بيتبني على نفس النطاق اللي الطلب جاي منه', () => {
    const url = buildRecoveryUrl('https://abass-academy-iw8q.vercel.app/', 'abc123');
    expect(url).toBe('https://abass-academy-iw8q.vercel.app/auth/recovery?token_hash=abc123&type=recovery');
  });

  it('بيشفّر الرمز', () => {
    expect(buildRecoveryUrl('http://localhost:3000', 'a+b/c=')).toContain('token_hash=a%2Bb%2Fc%3D');
  });
});

describe('قالب رسالة الاستعادة', () => {
  const mail = passwordResetEmail('https://example.com/auth/recovery?token_hash=t0k&type=recovery');

  it('فيه الرابط في النص والـ HTML', () => {
    expect(mail.text).toContain('https://example.com/auth/recovery?token_hash=t0k&type=recovery');
    expect(mail.html).toContain('https://example.com/auth/recovery?token_hash=t0k&amp;type=recovery');
  });

  it('مفيش أي كلمة مرور أو طلب لإرسالها', () => {
    expect(mail.text.toLowerCase()).not.toContain('password:');
    expect(mail.text).toContain('أنت من يختارها');
  });

  it('العنوان عربي وواضح', () => {
    expect(mail.subject).toContain('إعادة تعيين كلمة المرور');
  });

  it('بيوضّح مدة صلاحية الرابط والخطوة لو مش هو اللي طلب', () => {
    expect(mail.text).toContain('ساعة واحدة');
    expect(mail.text).toContain('تجاهل الرسالة');
  });
});

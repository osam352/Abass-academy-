import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { isValidPhone, normalizePhone, PHONE_EMAIL_DOMAIN } from '@/lib/phone-auth';

/**
 * حالة تفعيل حساب الطالب اللي سجّل بنفسه — من السيرفر بمفتاح الخدمة.
 *
 * الوضع بيجي من إعداد المنصة app_settings.auto_activate_signups (اللي بيتحكم فيه من لوحة الإدارة):
 *  - 'true'  = دخول مباشر: الحساب بيتفعّل على طول بعد التسجيل.
 *  - 'false' = بانتظار موافقة: الحساب بيفضل موقوف لحد ما الأدمن يدوس «موافقة».
 *
 * الشروط الأمنية: الحساب لازم يكون تسجيل فون (phone_signup) ورقمه مصري صح، والتسجيل حصل
 * خلال آخر ٥ دقايق، ومفيش أي باراميتر بيحدد الحساب — الحساب هو صاحب التوكن بس.
 */

export const SIGNUP_WINDOW_MS = 5 * 60 * 1000;

export type ActivationResult = {
  ok: boolean;
  already?: boolean;
  pending?: boolean;
  reason?: string;
  status?: number;
};

/** عميل بمفتاح الخدمة (سيرفر فقط). بيرجّع null لو المفتاح مش مضبوط على السيرفر. */
export function serviceClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** وضع التفعيل من إعدادات المنصة: true = دخول مباشر، false = بانتظار موافقة. */
export async function autoActivateEnabled(s: SupabaseClient): Promise<boolean> {
  const { data } = await s.from('app_settings').select('value').eq('key', 'auto_activate_signups').maybeSingle();
  return String((data as any)?.value ?? 'true').trim().toLowerCase() !== 'false';
}

export async function applySignupActivation(s: SupabaseClient, user: User | null | undefined): Promise<ActivationResult> {
  if (!user?.id) return { ok: false, reason: 'الحساب غير معروف.', status: 401 };

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const phone = normalizePhone(meta.phone);
  const isPhoneSignup = String(meta.phone_signup ?? '').toLowerCase() === 'true';
  const email = String(user.email ?? '').toLowerCase();

  if (!isPhoneSignup || !isValidPhone(phone) || !email.endsWith('@' + PHONE_EMAIL_DOMAIN)) {
    return { ok: false, reason: 'الحساب ده مش تسجيل طالب برقم فون.', status: 403 };
  }

  const createdAt = Date.parse(String(user.created_at ?? ''));
  if (!Number.isFinite(createdAt) || Date.now() - createdAt > SIGNUP_WINDOW_MS) {
    return { ok: false, reason: 'تظبيط التفعيل متاح في أول ٥ دقايق من التسجيل بس. كلّم الإدارة.', status: 403 };
  }

  const { data: profile, error: readError } = await s
    .from('profiles')
    .select('id, phone, is_active')
    .eq('id', user.id)
    .maybeSingle();

  if (readError) return { ok: false, reason: 'تعذر قراءة بيانات الحساب.', status: 500 };
  if (!profile) return { ok: false, reason: 'ملف الطالب مش موجود.', status: 404 };

  const profilePhone = normalizePhone((profile as any).phone);
  if (!isValidPhone(profilePhone) || profilePhone !== phone) {
    return { ok: false, reason: 'رقم الفون في الحساب مش مطابق.', status: 403 };
  }

  const auto = await autoActivateEnabled(s);
  const active = (profile as any).is_active === true;

  if (!auto) {
    // وضع الموافقة اليدوية: الحساب لازم يفضل موقوف مهما كان، والأدمن هو اللي يفعّله.
    if (active) {
      const { error } = await s.from('profiles').update({ is_active: false }).eq('id', user.id);
      if (error) return { ok: false, reason: 'تعذر ضبط حالة الحساب.', status: 500 };
    }
    return { ok: false, pending: true, reason: 'حسابك مستني موافقة الإدارة.' };
  }

  if (active) return { ok: true, already: true };

  const { error: updateError } = await s
    .from('profiles')
    .update({ is_active: true })
    .eq('id', user.id)
    .eq('is_active', false);

  if (updateError) return { ok: false, reason: 'تعذر تفعيل الحساب.', status: 500 };
  return { ok: true };
}

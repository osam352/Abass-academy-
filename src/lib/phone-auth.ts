/**
 * حسابات الطلاب بترقم الفون: بنحوّل الرقم لبريد داخلي ثابت لأن Supabase بيعتمد على بريد في المصادقة.
 * الرقم هو اللي الطالب بيكتبه، والبريد الداخلي مش بيظهر له ولا بيتبعت عليه أي رسالة.
 */

export const PHONE_EMAIL_DOMAIN = 'students.abass-academy.app';

/** بيشيل المسافات والشرطات ويحوّل +20 / 0020 لصيغة 01 المحلية. */
export function normalizePhone(raw: unknown): string {
  let value = String(raw ?? '').replace(/[^\d+]/g, '');
  if (value.startsWith('+20')) value = '0' + value.slice(3);
  else if (value.startsWith('0020')) value = '0' + value.slice(4);
  else if (value.startsWith('20') && value.length === 12) value = '0' + value.slice(2);
  return value.replace(/\D/g, '');
}

/** رقم مصري: ١١ رقم ويبدأ بـ 01. */
export function isValidPhone(value: string): boolean {
  return /^01\d{9}$/.test(value);
}

/** هل المدخل شكله رقم فون (مش بريد)؟ */
export function looksLikePhone(value: string): boolean {
  const normalized = normalizePhone(value);
  return normalized.length > 0 && !String(value).includes('@');
}

export function phoneToEmail(phone: string): string {
  return `${phone}@${PHONE_EMAIL_DOMAIN}`;
}

/** المدخل في خانة الدخول: رقم فون → البريد الداخلي، غير كده بنستخدمه بريد زي ما هو. */
export function loginEmailFromInput(input: string): { email: string; kind: 'phone' | 'email'; phone: string } {
  const raw = String(input ?? '').trim();
  if (raw.includes('@')) return { email: raw.toLowerCase(), kind: 'email', phone: '' };
  const phone = normalizePhone(raw);
  return { email: phoneToEmail(phone), kind: 'phone', phone };
}

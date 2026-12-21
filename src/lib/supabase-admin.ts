// عميل Supabase بمفتاح service_role — للسيرفر فقط.
// بيُستخدم لحاجتين اتنين بس: إنشاء رابط استعادة بدون إرسال بريد (generateLink)،
// وقراءة سجل محاولات الاستعادة لتطبيق الـ rate limiting.
// المفتاح ده ماينفعش يوصل للمتصفح ولا للريبو: مفيش عليه NEXT_PUBLIC، وبيتقرأ هنا فقط.

import { createClient } from '@supabase/supabase-js';

export function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  } catch {
    return null;
  }
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { headers: { 'x-client-info': 'abass-academy/password-reset' } },
  });
}

export function serviceRoleConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

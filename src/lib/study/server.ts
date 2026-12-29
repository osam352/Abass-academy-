import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * عميل بمفتاح الخدمة للسيرفر فقط: أسئلة البنك مقفولة على الطالب بـRLS،
 * فمسار المذاكرة بيقرأها هنا ويبعت للطالب السؤال والخيارات بدون الإجابة.
 */
export function serverClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

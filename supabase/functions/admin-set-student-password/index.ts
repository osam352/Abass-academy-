import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reply(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "الطريقة غير مسموحة" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  let anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  let serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  try {
    const publishableKeys = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
    const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
    if (publishableKeys) anonKey = JSON.parse(publishableKeys).default ?? anonKey;
    if (secretKeys) serviceKey = JSON.parse(secretKeys).default ?? serviceKey;
  } catch {
    return reply({ error: "تعذر قراءة إعدادات مفاتيح الخدمة" }, 500);
  }
  if (!url || !anonKey || !serviceKey) return reply({ error: "إعدادات الخادم غير مكتملة" }, 500);

  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) return reply({ error: "يجب تسجيل الدخول بحساب الإدارة" }, 401);

  const caller = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authHeader } },
  });
  const { data: authData, error: authError } = await caller.auth.getUser(token);
  if (authError || !authData.user) return reply({ error: "جلسة الدخول غير صالحة" }, 401);

  const { data: callerProfile, error: callerProfileError } = await caller
    .from("profiles").select("role,is_active").eq("id", authData.user.id).maybeSingle();
  if (callerProfileError || callerProfile?.role !== "admin" || callerProfile.is_active !== true) {
    return reply({ error: "هذه العملية متاحة لمدير المنصة فقط" }, 403);
  }

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: "بيانات الطلب غير صحيحة" }, 400); }
  const userId = String(body.user_id ?? "");
  const password = String(body.password ?? "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
    return reply({ error: "حساب الطالب غير صحيح" }, 400);
  }
  if (password.length < 10 || password.length > 128) {
    return reply({ error: "كلمة المرور المؤقتة يجب ألا تقل عن 10 أحرف" }, 400);
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: target, error: targetError } = await admin
    .from("profiles").select("id,role,is_active,must_change_password").eq("id", userId).maybeSingle();
  if (targetError || !target || target.role !== "student" || target.is_active !== true || userId === authData.user.id) {
    return reply({ error: "الحساب المطلوب غير موجود أو غير نشط أو ليس حساب طالب" }, 404);
  }

  const { error: flagError } = await admin.from("profiles")
    .update({ must_change_password: true, updated_at: new Date().toISOString() }).eq("id", userId);
  if (flagError) return reply({ error: "تعذر تفعيل شرط تغيير كلمة المرور" }, 500);

  const { error: passwordError } = await admin.auth.admin.updateUserById(userId, { password });
  if (passwordError) {
    await admin.from("profiles").update({ must_change_password: target.must_change_password }).eq("id", userId);
    console.error("Admin temporary password update failed:", passwordError.message);
    return reply({ error: "تعذر تعيين كلمة المرور. لم يكتمل التغيير." }, 400);
  }

  return reply({ ok: true, message: "تم تعيين كلمة المرور المؤقتة، وسيُطلب من الطالب تغييرها عند الدخول." });
});

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const grades = new Set([
  "الصف الأول الابتدائي", "الصف الثاني الابتدائي", "الصف الثالث الابتدائي",
  "الصف الرابع الابتدائي", "الصف الخامس الابتدائي", "الصف السادس الابتدائي",
  "الصف الأول الإعدادي", "الصف الثاني الإعدادي", "الصف الثالث الإعدادي",
]);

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

  const { data: profile, error: profileError } = await caller
    .from("profiles").select("role,is_active").eq("id", authData.user.id).maybeSingle();
  if (profileError || profile?.role !== "admin" || profile.is_active !== true) {
    return reply({ error: "هذه العملية متاحة لمدير المنصة فقط" }, 403);
  }

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: "بيانات الطلب غير صحيحة" }, 400); }
  const fullName = String(body.full_name ?? "").trim().slice(0, 120);
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const grade = String(body.grade ?? "");
  const phone = String(body.phone ?? "").replace(/[^0-9]/g, "");

  if (fullName.length < 2) return reply({ error: "اكتب اسم الطالب بصورة صحيحة" }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return reply({ error: "البريد الإلكتروني غير صحيح" }, 400);
  if (password.length < 10 || password.length > 128) return reply({ error: "كلمة المرور يجب ألا تقل عن 10 أحرف" }, 400);
  if (!grades.has(grade)) return reply({ error: "اختر الصف الدراسي من القائمة" }, 400);
  if (!/^[0-9]{8,15}$/.test(phone)) return reply({ error: "رقم هاتف الطالب غير صحيح" }, 400);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, grade, phone },
  });
  if (error) {
    const message = /already|registered|exists/i.test(error.message)
      ? "هذا البريد مسجل بالفعل"
      : "تعذر إنشاء الحساب. راجع البيانات وحاول مرة أخرى";
    return reply({ error: message }, 400);
  }

  // The auth trigger creates new profiles inactive by default; staff-created accounts
  // are activated here because this endpoint has already verified the admin session.
  const { error: activationError } = await admin.from("profiles")
    .update({ is_active: true, must_change_password: true }).eq("id", data.user.id);
  if (activationError) {
    await admin.auth.admin.deleteUser(data.user.id);
    console.error("Could not activate admin-created student:", activationError.message);
    return reply({ error: "تعذر إكمال تفعيل الحساب. لم يتم الاحتفاظ بالحساب الجزئي." }, 500);
  }

  return reply({ ok: true, user_id: data.user.id, message: "تم إنشاء حساب الطالب وتفعيله بنجاح" });
});

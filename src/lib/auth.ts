import { cache } from 'react';
import { redirect } from 'next/navigation';
import { db, hasEnv } from './supabase';
import { isAdminProfile, isStaffProfile, isActive } from './roles';

// cache: نفس الطلب بيستخدم نتيجة واحدة بدل ما يعيد auth.getUser + قراءة البروفايل في الـlayout والصفحة مع بعض.
export const session = cache(async () => {
  if (!hasEnv()) return { user: null as any, profile: null as any };
  const s = db();
  const { data: { user } } = await s.auth.getUser();
  if (!user) return { user: null as any, profile: null as any };
  const { data: profile } = await s.from('profiles').select('id, role, is_active, full_name, grade').eq('id', user.id).single();
  return { user, profile: profile as any };
});
export async function requireUser() {
  const x = await session();
  if (!x.user || !x.profile) redirect('/login');
  if (!isActive(x.profile)) {
    // حساب لسه بانتظار تفعيل الإدارة: نوضّح السبب ونقفل الجلسة بدل ما نلفّه في صفحة الدخول.
    try { await db().auth.signOut(); } catch { /* تجاهل */ }
    redirect('/login?error=' + encodeURIComponent('حسابك لسه بانتظار تفعيل الإدارة. هنبلغ ولي الأمر على البريد أول ما يتم التفعيل، وبعدها تقدر تدخل بكلمة المرور اللي اخترتها.'));
  }
  return x;
}
export async function requireStaff() {
  const x = await requireUser();
  if (!isStaffProfile(x.profile)) redirect('/dashboard');
  return x;
}
export async function requireAdmin() {
  const x = await requireUser();
  if (!isAdminProfile(x.profile)) redirect('/dashboard');
  return x;
}

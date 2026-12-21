import { redirect } from 'next/navigation';
import { db, hasEnv } from './supabase';
import { isAdminProfile, isStaffProfile, isActive } from './roles';

export async function session() {
  if (!hasEnv()) return { user: null as any, profile: null as any };
  const s = db();
  const { data: { user } } = await s.auth.getUser();
  if (!user) return { user: null as any, profile: null as any };
  const { data: profile } = await s.from('profiles').select('*').eq('id', user.id).single();
  return { user, profile: profile as any };
}
export async function requireUser(options: { allowPasswordChange?: boolean } = {}) {
  const x = await session();
  if (!x.user || !x.profile) redirect('/login');
  if (!isActive(x.profile)) {
    // حساب لسه بانتظار تفعيل الإدارة: نوضّح السبب ونقفل الجلسة بدل ما نلفّه في صفحة الدخول.
    try { await db().auth.signOut(); } catch { /* تجاهل */ }
    redirect('/login?error=' + encodeURIComponent('حسابك لسه بانتظار تفعيل الإدارة. هنبلغ ولي الأمر على البريد أول ما يتم التفعيل، وبعدها تقدر تدخل بكلمة المرور اللي اخترتها.'));
  }
  if (x.profile.must_change_password && !options.allowPasswordChange) redirect('/change-password?required=1');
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

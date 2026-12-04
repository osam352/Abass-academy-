export type Profile = { role?: string | null; is_active?: boolean | null } | null | undefined;
const norm = (r: unknown) => String(r ?? '').trim().toLowerCase();
/** Active account whose role is read from the profiles row (never guessed while the profile is missing). */
export const isActive = (p: Profile) => !!p && p.is_active !== false;
export const isAdminProfile = (p: Profile) => isActive(p) && norm(p!.role) === 'admin';
export const isStaffProfile = (p: Profile) => isActive(p) && ['admin', 'teacher'].includes(norm(p!.role));
/** Which header links to show. A missing profile means signed out: no dashboard and no admin link, never "student by default". */
export function navFor(p: Profile): { dashboard: boolean; admin: boolean; adminLabel: string } {
  if (!isActive(p)) return { dashboard: false, admin: false, adminLabel: '' };
  return { dashboard: true, admin: isStaffProfile(p), adminLabel: isAdminProfile(p) ? 'لوحة الإدارة' : 'لوحة المعلم' };
}

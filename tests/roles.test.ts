import { describe, it, expect } from 'vitest';
import { navFor, isAdminProfile, isStaffProfile } from '../src/lib/roles';

describe('header links by profile', () => {
  it('active admin sees dashboard and the admin link', () => { expect(navFor({ role: 'admin', is_active: true })).toEqual({ dashboard: true, admin: true, adminLabel: 'لوحة الإدارة' }); });
  it('active teacher sees the teacher link', () => { expect(navFor({ role: 'teacher', is_active: true })).toMatchObject({ admin: true, adminLabel: 'لوحة المعلم' }); });
  it('student sees no admin link', () => { expect(navFor({ role: 'student', is_active: true })).toMatchObject({ dashboard: true, admin: false }); });
  it('a missing profile (signed out or not loaded) is never treated as student or admin', () => { expect(navFor(null)).toEqual({ dashboard: false, admin: false, adminLabel: '' }); expect(navFor(undefined).admin).toBe(false); });
  it('inactive admin gets nothing', () => { expect(navFor({ role: 'admin', is_active: false }).admin).toBe(false); expect(isAdminProfile({ role: 'admin', is_active: false })).toBe(false); });
  it('role comparison tolerates case and spaces', () => { expect(isAdminProfile({ role: ' Admin ', is_active: true })).toBe(true); expect(isStaffProfile({ role: 'TEACHER', is_active: true })).toBe(true); });
  it('unknown roles are not staff', () => { expect(isStaffProfile({ role: 'parent', is_active: true })).toBe(false); });
});

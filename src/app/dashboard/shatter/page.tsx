import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { isStaffProfile } from '@/lib/roles';
import { SHATTER_LESSONS, toPublicLesson } from '@/lib/shatter/packs';
import Picker from './picker';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'شاطر — مدرّسك الخصوصي | عباس أكاديمي' };

export default async function ShatterHome() {
  const { profile } = await requireUser();
  const staff = isStaffProfile(profile);
  const grade = String(profile?.grade ?? '').trim();
  // الطالب بيشوف دروس صفه بس. المعلم/المدير بيشوف كل الصفوف للمعاينة.
  const visible = staff ? SHATTER_LESSONS : SHATTER_LESSONS.filter((lesson) => lesson.grade === grade);
  const lessons = visible.map(toPublicLesson);
  const grades = Array.from(new Set(visible.map((lesson) => lesson.grade)));
  if (!staff && !grade) redirect('/dashboard');
  return (
    <Picker lessons={lessons} grades={grades} lockedGrade={staff ? null : grade} />
  );
}

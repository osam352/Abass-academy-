import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { isStaffProfile } from '@/lib/roles';
import { GRADES } from '@/lib/ar';
import { SHATTER_LESSONS, toPublicLesson } from '@/lib/shatter/packs';
import Picker from './picker';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'شاطر — مدرّسك الخصوصي | عباس أكاديمي' };

/**
 * اختيار الصف بيتم على السيرفر عن طريق ?grade=، مش بحالة في المتصفح.
 * كده أي ضغطة على صف بتحمّل صفحة فيها إما دروس الصف أو سطر واضح إن مفيش دروس لسه —
 * ومفيش حالة «ضغطت ومفيش حاجة ظهرت» حتى لو الـ JavaScript اتأخر أو ما اشتغلش.
 */
export default async function ShatterHome({ searchParams }: { searchParams: { grade?: string } }) {
  const { profile } = await requireUser();
  const staff = isStaffProfile(profile);
  const ownGrade = String(profile?.grade ?? '').trim();
  if (!staff && !ownGrade) redirect('/dashboard');

  const visible = staff ? SHATTER_LESSONS : SHATTER_LESSONS.filter((lesson) => lesson.grade === ownGrade);
  const availableGrades = Array.from(new Set(visible.map((lesson) => lesson.grade)));

  const requested = String(searchParams?.grade ?? '').trim();
  // الطالب: صفه هو الصف، مش بيختار. المعلم: بيختار من كل الصفوف.
  const grade = staff
    ? (GRADES.includes(requested as any) ? requested : availableGrades[0] ?? GRADES[GRADES.length - 1])
    : ownGrade;

  const lessons = visible.filter((lesson) => lesson.grade === grade).map(toPublicLesson);

  return (
    <Picker
      lessons={lessons}
      grade={grade}
      grades={staff ? [...GRADES] : [ownGrade]}
      staff={staff}
      availableGrades={availableGrades}
      totalLessons={visible.length}
    />
  );
}

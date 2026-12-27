import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { isStaffProfile } from '@/lib/roles';
import { getLesson, toPublicLesson } from '@/lib/shatter/packs';
import Tutor from './tutor';

export const dynamic = 'force-dynamic';

/** الصفوف الصغيرة بتشتغل بالصوت والصور من غير ما نستنى ضغطة. */
const AUTO_READ_GRADES = ['الصف الأول الابتدائي', 'الصف الثاني الابتدائي', 'الصف الثالث الابتدائي'];

export default async function ShatterLessonPage({ params }: { params: { id: string } }) {
  const { profile } = await requireUser();
  const lesson = getLesson(params.id);
  if (!lesson) notFound();
  const staff = isStaffProfile(profile);
  // حد الصلاحيات: الطالب ما يفتحش درس صف أعلى من صفه.
  if (!staff && lesson.grade !== String(profile?.grade ?? '').trim()) notFound();
  return (
    <Tutor
      lesson={toPublicLesson(lesson)}
      autoRead={AUTO_READ_GRADES.includes(lesson.grade)}
      platformLessonId={lesson.platformLessonId}
    />
  );
}

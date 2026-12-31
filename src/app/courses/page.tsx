import Link from 'next/link';
import { db, hasEnv } from '@/lib/supabase';
import { Setup, Empty } from '@/components';
import { GRADE_GROUPS, ARABIC_BRANCHES } from '@/lib/ar';
import { session } from '@/lib/auth';
import { isStaffProfile } from '@/lib/roles';
export const dynamic = 'force-dynamic';
type Course = { id: string; grade: string; subject: string | null; branch?: string | null; title: string };
type Lesson = { id: string; title: string; course_id: string; position: number };
export default async function Courses({ searchParams }: { searchParams: { grade?: string } }) {
  const { user, profile } = await session();
  const staff = Boolean(user && isStaffProfile(profile));
  const isStudent = Boolean(user && !staff);
  const validGrades = GRADE_GROUPS.flatMap((group) => [...group.grades]);
  // طالب لسه ما حددش صفه (حساب جديد برقم فون) بيشوف شبكة الصفوف ويختار، بدل صفحة فاضية.
  const studentGrade = isStudent && validGrades.includes(profile?.grade as any) ? String(profile?.grade) : '';
  const selectedGrade = studentGrade || (validGrades.includes(searchParams.grade as any) ? String(searchParams.grade) : undefined);
  const allCourses: Course[] = hasEnv() ? ((await db().from('courses').select('id,grade,subject,branch,title').eq('status', 'published').order('created_at')).data ?? []) as Course[] : [];
  const gradeCourses = selectedGrade ? allCourses.filter((course) => course.grade === selectedGrade) : [];
  const arabicCourses = gradeCourses.filter((course) => (course.subject || 'اللغة العربية') === 'اللغة العربية');
  const courseIds = arabicCourses.map((course) => course.id);
  // أخفِ فروع اللغة العربية التي لا يوجد لها كورس منشور في هذا الصف (بدل رسالة «ستظهر الدروس هنا عند نشرها»)
  const visibleBranches = ARABIC_BRANCHES.filter((branch) => arabicCourses.some((course) => course.branch === branch));
  const lessonRows: Lesson[] = user && courseIds.length ? (((await db().from('lessons').select('id,title,course_id,position').in('course_id', courseIds).eq('status', 'published').order('position')).data ?? []) as Lesson[]) : [];
  const visibleGroups = studentGrade ? GRADE_GROUPS.map((group) => ({ ...group, grades: group.grades.filter((grade) => grade === studentGrade) })).filter((group) => group.grades.length) : GRADE_GROUPS;
  return <div className="space-y-7" dir="rtl"><Setup /><header><p className="text-sm font-bold text-gold-700">ABASS ACADEMY · اللغة العربية</p><h1 className="mt-1 text-3xl font-extrabold text-navy">{selectedGrade ? `دروس ${selectedGrade}` : 'الصفوف الدراسية'}</h1><p className="mt-2 text-sm leading-7 text-navy/65">{isStudent ? 'تظهر لك دروس صفك المسجل فقط.' : 'اختر الصف لعرض فروع اللغة العربية وأسماء الدروس.'}</p></header>
    {!selectedGrade && visibleGroups.map((group) => <section key={group.label} aria-label={group.label} className="space-y-3"><div className="flex items-center gap-3"><h2 className="text-lg font-black text-navy">{group.label}</h2><span className="h-px flex-1 bg-gold/40" /></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{group.grades.map((grade,index) => <Link key={grade} href={`/courses?grade=${encodeURIComponent(grade)}`} className="card flex min-h-24 flex-col justify-between gap-3 border border-navy/10 font-extrabold hover:border-gold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-gold/15 text-sm text-navy">{index+1}</span><span className="text-sm leading-6 text-navy">{grade}</span></Link>)}</div></section>)}
    {selectedGrade && <><div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/40 bg-[#fffaf0] p-4"><div><p className="text-xs font-bold text-gold-700">الصف المختار</p><h2 className="text-xl font-black text-navy">{selectedGrade}</h2></div>{!isStudent && <Link href="/courses" className="text-sm font-bold underline decoration-gold underline-offset-4">تغيير الصف</Link>}</div>
      <div className="space-y-5">{visibleBranches.length === 0 && <div className="card text-sm text-navy/60">لا توجد دروس منشورة لهذا الصف حتى الآن.</div>}{visibleBranches.map((branch) => {const branchCourses=arabicCourses.filter((course)=>course.branch===branch);const branchIds=new Set(branchCourses.map((course)=>course.id));const lessons=lessonRows.filter((lesson)=>branchIds.has(lesson.course_id));return <section key={branch} className="card space-y-3"><div className="flex items-center gap-3"><h2 className="text-xl font-black text-navy">{branch}</h2><span className="h-px flex-1 bg-gold/40" /></div>{user ? lessons.length ? <ol className="space-y-2">{lessons.map((lesson)=><li key={lesson.id}><Link href={`/dashboard/lessons/${lesson.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-navy/10 bg-white p-3 font-bold text-navy transition hover:border-gold hover:bg-gold/5"><span>📖 {lesson.title}</span><span className="text-xs text-gold-700">فتح الدرس ←</span></Link></li>)}</ol> : <Empty>لا توجد دروس منشورة في هذا الفرع حتى الآن.</Empty> : branchCourses.length ? <p className="text-sm leading-7 text-navy/65">سجّل الدخول لعرض أسماء الدروس وفتح محتواها.</p> : null}</section>;})}</div>
      <section className="card flex flex-wrap items-center justify-between gap-3 border-gold/40 bg-[#fffaf0]"><div><p className="text-xs font-bold text-gold-700">قسم مستقل</p><h2 className="text-xl font-black text-navy">الامتحانات</h2><p className="mt-1 text-sm text-navy/65">امتحانات الفروع والامتحانات الشاملة والاسترشادية.</p></div><Link href={user ? '/dashboard/quizzes' : '/login'} className="btn-gold">دخول قسم الامتحانات</Link></section>
    </>}
    {isStudent && !selectedGrade && <div className="card">لم يتم تحديد الصف الدراسي لحسابك. يرجى التواصل مع الإدارة.</div>}
  </div>;
}

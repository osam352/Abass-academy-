import Link from 'next/link';
import { db, hasEnv } from '@/lib/supabase';
import { Setup, Empty, CourseCard } from '@/components';
import { GRADE_GROUPS, ARABIC_BRANCHES } from '@/lib/ar';

export const dynamic = 'force-dynamic';

type Course = { id: string; grade: string; subject: string | null; branch?: string | null; [key: string]: any };

export default async function Courses({ searchParams }: { searchParams: { grade?: string; subject?: string; branch?: string } }) {
  const validGrades = GRADE_GROUPS.flatMap((group) => [...group.grades]);
  const selectedGrade = validGrades.includes(searchParams.grade as any) ? searchParams.grade : undefined;
  const allCourses: Course[] = hasEnv()
    ? (((await db().from('courses').select('*').eq('status', 'published').order('created_at'))).data ?? [])
    : [];
  const availableCourses = selectedGrade
    ? allCourses.filter((course) => course.grade === selectedGrade)
    : allCourses;
  const subjects = Array.from(new Set(availableCourses.map((course) => course.subject || 'اللغة العربية'))).sort();
  const selectedSubject = subjects.includes(searchParams.subject || '') ? searchParams.subject : undefined;
  const subjectCourses = selectedSubject
    ? availableCourses.filter((course) => (course.subject || 'اللغة العربية') === selectedSubject)
    : availableCourses;
  const selectedBranch = selectedSubject === 'اللغة العربية' && ARABIC_BRANCHES.includes(searchParams.branch as any) ? searchParams.branch : undefined;
  const courses = selectedBranch ? subjectCourses.filter((course) => course.branch === selectedBranch) : subjectCourses;
  const availableBranches = ARABIC_BRANCHES.filter((branch) => subjectCourses.some((course) => course.branch === branch));

  return (
    <div className="space-y-7">
      <Setup />
      <header>
        <p className="text-sm font-bold text-gold-700">التصفح حسب المرحلة والصف</p>
        <h1 className="mt-1 text-3xl font-extrabold text-navy">الصفوف الدراسية والكورسات</h1>
        <p className="mt-2 text-sm leading-7 text-navy/65">اختر المرحلة، ثم الصف، وستظهر المواد والكورسات المتاحة لهذا الصف فقط.</p>
      </header>

      <div className="space-y-6">
        {GRADE_GROUPS.map((group) => (
          <section key={group.label} aria-label={group.label} className="space-y-3">
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-black text-navy">{group.label}</h2>
              <span className="h-px flex-1 bg-gold/40" />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {group.grades.map((grade, index) => (
                <Link key={grade} href={`/courses?grade=${encodeURIComponent(grade)}`} aria-current={selectedGrade === grade ? 'page' : undefined}
                  className={`card group flex min-h-24 flex-col justify-between gap-3 border transition hover:-translate-y-1 hover:border-gold hover:shadow-md ${selectedGrade === grade ? 'border-gold bg-gold/10 ring-1 ring-gold/40' : 'border-navy/10'}`}>
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-gold/15 text-sm font-black text-navy group-hover:bg-gold/30">{index + 1}</span>
                  <span className="text-sm font-extrabold leading-6 text-navy">{grade}</span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>

      {selectedGrade && (
        <section className="space-y-3 rounded-2xl border border-gold/40 bg-[#fffaf0] p-4">
          <div>
            <p className="text-xs font-bold text-gold-700">الصف المختار</p>
            <h2 className="text-xl font-black text-navy">{selectedGrade}</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/courses?grade=${encodeURIComponent(selectedGrade)}`}
              className={`rounded-xl border px-4 py-2 text-sm font-bold ${!selectedSubject ? 'border-gold bg-gold/20' : 'border-navy/10 bg-white'}`}>كل المواد</Link>
            {subjects.map((subject) => (
              <Link key={subject} href={`/courses?grade=${encodeURIComponent(selectedGrade)}&subject=${encodeURIComponent(subject)}`}
                className={`rounded-xl border px-4 py-2 text-sm font-bold ${selectedSubject === subject ? 'border-gold bg-gold/20' : 'border-navy/10 bg-white'}`}>{subject}</Link>
            ))}
          </div>
          {!subjects.length && <p className="text-sm text-navy/65">لا توجد مواد منشورة لهذا الصف حتى الآن.</p>}
        </section>
      )}

      {selectedGrade && selectedSubject === 'اللغة العربية' && availableBranches.length > 0 && (
        <section className="space-y-3 rounded-2xl border border-navy/10 bg-white p-4">
          <h2 className="font-extrabold text-navy">فروع اللغة العربية</h2>
          <div className="flex flex-wrap gap-2">
            <Link href={`/courses?grade=${encodeURIComponent(selectedGrade)}&subject=${encodeURIComponent(selectedSubject)}`} className={`rounded-xl border px-4 py-2 text-sm font-bold ${!selectedBranch ? 'border-gold bg-gold/20' : 'border-navy/10'}`}>كل الفروع</Link>
            {availableBranches.map((branch) => (
              <Link key={branch} href={`/courses?grade=${encodeURIComponent(selectedGrade)}&subject=${encodeURIComponent(selectedSubject)}&branch=${encodeURIComponent(branch)}`} className={`rounded-xl border px-4 py-2 text-sm font-bold ${selectedBranch === branch ? 'border-gold bg-gold/20' : 'border-navy/10'}`}>{branch}</Link>
            ))}
          </div>
          <p className="text-xs text-navy/60">تظهر الفروع التي تحتوي على كورسات منشورة لهذا الصف فقط.</p>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-gold-700">المحتوى المتاح</p>
            <h2 className="text-xl font-extrabold text-navy">{selectedGrade ? [selectedSubject, selectedBranch, selectedGrade].filter(Boolean).join(' · ') : 'الكورسات المنشورة'}</h2>
          </div>
          {(selectedGrade || selectedSubject || selectedBranch) && <Link href={selectedGrade ? `/courses?grade=${encodeURIComponent(selectedGrade)}${selectedSubject ? `&subject=${encodeURIComponent(selectedSubject)}` : ''}` : '/courses'} className="text-sm font-bold text-navy underline decoration-gold decoration-2 underline-offset-4">إلغاء تصفية الفرع</Link>}
        </div>
        {courses.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{courses.map((course) => <CourseCard key={course.id} c={course} />)}</div>
          : <Empty>{selectedGrade ? 'لا توجد كورسات منشورة لهذا الصف والاختيار حاليًا.' : 'لا توجد كورسات منشورة حاليًا.'} ستظهر الكورسات هنا بمجرد نشرها من لوحة الإدارة.</Empty>}
      </section>
    </div>
  );
}

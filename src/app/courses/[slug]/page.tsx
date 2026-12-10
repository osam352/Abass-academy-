import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db, hasEnv } from '@/lib/supabase';
import { session } from '@/lib/auth';
import { isActive, isStaffProfile } from '@/lib/roles';

export const dynamic = 'force-dynamic';

export default async function Course({ params }: { params: { slug: string } }) {
  if (!hasEnv()) notFound();
  const s = db();
  const { data: c } = await s.from('courses').select('*').eq('slug', params.slug).maybeSingle();
  if (!c) notFound();

  const { user, profile } = await session();
  const accountActive = Boolean(user && isActive(profile));
  let hasAccess = accountActive && (isStaffProfile(profile) || c.is_free === true);
  if (accountActive && user && !hasAccess) {
    const { data: enrollment } = await s.from('course_enrollments')
      .select('course_id').eq('course_id', c.id).eq('user_id', user.id).maybeSingle();
    hasAccess = Boolean(enrollment);
  }

  const { data: units } = accountActive
    ? await s.from('units').select('id,title,position').eq('course_id', c.id).eq('status', 'published').order('position')
    : { data: [] as any[] };
  const { data: lessons } = hasAccess
    ? await s.from('lessons').select('id,unit_id,title,position').eq('course_id', c.id).eq('status', 'published').order('position')
    : { data: [] as any[] };

  return (<div dir="rtl" className="space-y-5">
    <div className="text-sm font-bold text-gold-600">{c.grade} · {c.level}</div>
    <h1 className="text-3xl font-extrabold">{c.title}</h1>
    <p className="leading-8 text-navy/80">{c.description}</p>
    <div className="font-bold">{c.is_free ? 'مجاني' : `${c.price_egp} جنيه`}</div>
    {accountActive
      ? <Link href={`/dashboard/courses/${c.slug}`} className="btn-gold">ادخل إلى الكورس</Link>
      : <Link href={user ? '/login' : '/register'} className="btn-gold">{user ? 'حسابك بانتظار التفعيل' : 'إنشاء حساب للبدء'}</Link>}

    <h2 className="pt-2 text-xl font-extrabold">محتوى الكورس</h2>
    {!user ? <div className="card text-slate-700">سجّل الدخول للاطلاع على الدروس وفتح محتوى الكورس.</div>
      : !accountActive ? <div className="card text-slate-700">حسابك قيد مراجعة الإدارة. ستتمكن من فتح الدروس بعد تفعيل الحساب.</div>
      : !hasAccess ? <div className="card space-y-2"><p>هذا الكورس يحتاج إلى تفعيل الاشتراك من الإدارة.</p><Link href="/contact" className="btn">تواصل مع الإدارة</Link></div>
      : (units ?? []).length ? <div className="space-y-3">
        {(units ?? []).map((unit: any) => {
          const unitLessons = (lessons ?? []).filter((lesson: any) => lesson.unit_id === unit.id);
          return <section key={unit.id} className="card space-y-3">
            <h3 className="font-extrabold">{unit.title}</h3>
            {unitLessons.length
              ? <ul className="space-y-2">{unitLessons.map((lesson: any) => <li key={lesson.id}>
                <Link href={`/dashboard/lessons/${lesson.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-navy/10 p-3 font-bold hover:border-gold hover:bg-gold/5">
                  <span>📖 {lesson.title}</span><span className="text-sm text-gold-700">فتح الدرس ←</span>
                </Link>
              </li>)}</ul>
              : <p className="text-sm text-slate-500">لا توجد دروس منشورة في هذه الوحدة بعد.</p>}
          </section>;
        })}
      </div> : <div className="card">لم تتم إضافة وحدات منشورة لهذا الكورس بعد.</div>}
  </div>);
}

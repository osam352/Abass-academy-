import Link from 'next/link';
import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { Empty, fmt } from '@/components';
import { navFor, isStaffProfile } from '@/lib/roles';
export const dynamic = 'force-dynamic';
export default async function Dash() {
  const { user, profile } = await requireUser();
  const s = db();
  const [an, ann, unread] = await Promise.all([s.rpc('student_analytics', { uid: user.id }),s.from('announcements').select('id,title,body,published_at').eq('status', 'published').order('published_at', { ascending: false }).limit(3),s.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null)]);
  const a: any = an.data ?? { courses: [], attempts: [], weak_topics: [] };
  const staff = isStaffProfile(profile);
  const gradeHref = profile.grade ? `/courses?grade=${encodeURIComponent(profile.grade)}` : '/courses';
  return <div className="space-y-6"><h1 className="text-2xl font-extrabold">أهلًا {profile.full_name || 'يا طالب'}</h1><Link href="/change-password" className="inline-flex rounded-xl border border-navy/15 px-4 py-2 text-sm font-bold text-navy hover:bg-navy hover:text-white">تغيير كلمة المرور</Link>{navFor(profile).admin && <Link href="/admin" className="btn-gold">{navFor(profile).adminLabel}</Link>}
    <div className="grid gap-3 md:grid-cols-3"><div className="card"><div className="text-sm">متوسط الاختبارات</div><div className="text-3xl font-extrabold">{a.average_pct ?? '—'}{a.average_pct != null && '%'}</div></div><div className="card"><div className="text-sm">اختبارات تم تسليمها</div><div className="text-3xl font-extrabold">{a.attempts.length}</div></div><Link href="/dashboard/notifications" className="card"><div className="text-sm">إشعارات غير مقروءة</div><div className="text-3xl font-extrabold">{unread.count ?? 0}</div></Link></div>
    {!staff && <div className="card border-gold/40 bg-[#fffaf0]"><p className="text-xs font-bold text-gold-700">صفك الدراسي</p><h2 className="mt-1 text-xl font-black text-navy">{profile.grade || 'لم يتم تحديد الصف'}</h2></div>}
    {a.weak_topics.length > 0 && <div className="card border-gold bg-gold-50"><b>موضوعات تحتاج مراجعة:</b> {a.weak_topics.join('، ')}</div>}
    <section className="grid gap-4 sm:grid-cols-2"><Link href={gradeHref} className="card flex items-center justify-between gap-3 hover:border-gold"><div><p className="text-xs font-bold text-gold-700">التعلم</p><h2 className="text-xl font-extrabold">دروس {staff ? 'الصفوف الدراسية' : 'صفك'}</h2><p className="mt-1 text-sm text-navy/65">القراءة والنصوص والنحو والتعبير والإملاء.</p></div><span className="text-3xl">📚</span></Link><Link href="/dashboard/quizzes" className="card flex items-center justify-between gap-3 hover:border-gold"><div><p className="text-xs font-bold text-gold-700">قسم مستقل</p><h2 className="text-xl font-extrabold">الامتحانات</h2><p className="mt-1 text-sm text-navy/65">اختبارات الفروع والامتحانات الشاملة.</p></div><span className="text-3xl">📝</span></Link></section>
    <h2 className="text-xl font-extrabold">آخر الإعلانات</h2>{(ann.data ?? []).length ? ann.data!.map((x:any)=><div key={x.id} className="card"><b>{x.title}</b><div className="text-xs text-navy/60">{fmt(x.published_at)}</div><p className="mt-1">{x.body}</p></div>) : <Empty>لا توجد إعلانات.</Empty>}
  </div>;
}

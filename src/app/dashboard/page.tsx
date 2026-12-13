import Link from 'next/link';
import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { Empty, fmt } from '@/components';
import { pct } from '@/lib/ar';
import { navFor } from '@/lib/roles';

export const dynamic = 'force-dynamic';
export default async function Dash() {
  const { user, profile } = await requireUser();
  const s = db();
  const [an, pub, ann, unread] = await Promise.all([
    s.rpc('student_analytics', { uid: user.id }),
    s.from('courses').select('id,slug,title,grade,description').eq('status', 'published').order('created_at'),
    s.from('announcements').select('id,title,body,published_at').eq('status', 'published').order('published_at', { ascending: false }).limit(3),
    s.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null),
  ]);
  const a: any = an.data ?? { courses: [], attempts: [], weak_topics: [] };
  return (<div className="space-y-6">
    <h1 className="text-2xl font-extrabold">أهلًا {profile.full_name || 'يا طالب'}</h1>
    <div className="grid gap-3 md:grid-cols-2">
      <Link href="/dashboard/mistakes" className="card flex items-center justify-between gap-3 border-gold hover:bg-gold-50"><span><b>📦 صندوق الأخطاء</b><span className="mt-1 block text-sm text-navy/70">راجع إجاباتك وتعلّم من أخطائك</span></span><span className="text-xl">←</span></Link>
      <Link href="/change-password" className="card text-sm font-bold text-navy hover:bg-navy hover:text-white">تغيير كلمة المرور</Link>
    </div>
    {navFor(profile).admin && <Link href="/admin" className="btn-gold">{navFor(profile).adminLabel}</Link>}
    <div className="grid gap-3 md:grid-cols-3">
      <div className="card"><div className="text-sm">متوسط الاختبارات</div><div className="text-3xl font-extrabold">{a.average_pct ?? '—'}{a.average_pct != null && '%'}</div></div>
      <div className="card"><div className="text-sm">اختبارات تم تسليمها</div><div className="text-3xl font-extrabold">{a.attempts.length}</div></div>
      <Link href="/dashboard/notifications" className="card"><div className="text-sm">إشعارات غير مقروءة</div><div className="text-3xl font-extrabold">{unread.count ?? 0}</div></Link>
    </div>
    {a.weak_topics.length > 0 && <div className="card border-gold bg-gold-50"><b>موضوعات تحتاج مراجعة:</b> {a.weak_topics.join('، ')}</div>}
    <h2 className="text-xl font-extrabold">الكورسات</h2>
    {(pub.data ?? []).length ? <div className="grid gap-4 md:grid-cols-2">{pub.data!.map((c: any) => {
      const p = a.courses.find((x: any) => x.course_id === c.id);
      return (<Link key={c.id} href={`/dashboard/courses/${c.slug}`} className="card hover:border-gold"><b>{c.title}</b><div className="text-sm text-navy/70">{c.grade}</div>
        {p ? <><div className="mt-3 h-2 rounded bg-navy/10"><div className="h-2 rounded bg-gold" style={{ width: pct(p.lessons_done, p.lessons_total) + '%' }} /></div><div className="mt-1 text-xs">{p.lessons_done} من {p.lessons_total} دروس</div></> : <div className="mt-3 text-sm text-gold-600">لم تبدأ بعد</div>}</Link>);
    })}</div> : <Empty>لا توجد كورسات منشورة.</Empty>}
    <h2 className="text-xl font-extrabold">آخر الإعلانات</h2>
    {(ann.data ?? []).length ? ann.data!.map((x: any) => <div key={x.id} className="card"><b>{x.title}</b><div className="text-xs text-navy/60">{fmt(x.published_at)}</div><p className="mt-1">{x.body}</p></div>) : <Empty>لا توجد إعلانات.</Empty>}
  </div>);
}

import { db } from '@/lib/supabase';
import { requireStaff } from '@/lib/auth';
import { Err, Field, fmt } from '@/components';
import { done, str } from '@/lib/admin';

async function add(fd: FormData) {
  'use server';
  const { user } = await requireStaff();
  const pub = str(fd, 'status') === 'published';
  await done(db().from('announcements').insert({ title: str(fd, 'title'), body: str(fd, 'body'), course_id: str(fd, 'course') || null, status: pub ? 'published' : 'draft', published_at: pub ? new Date().toISOString() : null, author_id: user.id }), '/admin/announcements', pub ? 'تم النشر وإشعار الطلاب' : 'تم الحفظ كمسودة');
}
async function del(fd: FormData) { 'use server'; await requireStaff(); await done(db().from('announcements').delete().eq('id', str(fd, 'id')), '/admin/announcements', 'تم الحذف'); }
export const dynamic = 'force-dynamic';
export default async function P({ searchParams }: { searchParams: { error?: string; ok?: string } }) {
  await requireStaff();
  const s = db();
  const [a, c] = await Promise.all([s.from('announcements').select('*').order('created_at', { ascending: false }), s.from('courses').select('id,title')]);
  return (<div className="space-y-4"><h1 className="text-2xl font-extrabold">الإعلانات</h1><Err sp={searchParams} />
    {(a.data ?? []).map((x: any) => <div key={x.id} className="card flex justify-between"><span><b>{x.title}</b> · {x.status === 'published' ? 'منشور ' + fmt(x.published_at) : 'مسودة'}</span><form action={del}><input type="hidden" name="id" value={x.id} /><button className="btn-ghost text-red-700">حذف</button></form></div>)}
    <form action={add} className="card space-y-3"><h2 className="font-extrabold">إعلان جديد</h2><Field label="العنوان"><input name="title" required className="input" /></Field><Field label="النص"><textarea name="body" rows={3} className="input" /></Field>
      <Field label="الكورس (فارغ = كل الطلاب)"><select name="course" className="input"><option value="">كل الطلاب</option>{(c.data ?? []).map((x: any) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></Field>
      <Field label="الحالة"><select name="status" className="input"><option value="published">نشر الآن</option><option value="draft">مسودة</option></select></Field><button className="btn">حفظ</button></form></div>);
}

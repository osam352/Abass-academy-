import { db } from '@/lib/supabase';
import { requireAdmin } from '@/lib/auth';
import { Err, fmt } from '@/components';
import { done, str } from '@/lib/admin';
import { GRADES } from '@/lib/ar';

async function upd(fd: FormData) {
  'use server';
  const { user } = await requireAdmin();
  const id = str(fd, 'id');
  if (id === user.id) await done(Promise.resolve({ error: { message: 'لا يمكنك تعديل حسابك' } }), '/admin/students');
  await done(db().from('profiles').update({ role: str(fd, 'role'), grade: str(fd, 'grade') || null, is_active: fd.get('active') === 'on' }).eq('id', id), '/admin/students');
}
export const dynamic = 'force-dynamic';
export default async function S({ searchParams }: { searchParams: { error?: string; ok?: string } }) {
  await requireAdmin();
  const { data } = await db().from('profiles').select('*').order('created_at', { ascending: false });
  return (<div className="space-y-3"><h1 className="text-2xl font-extrabold">المستخدمون ({(data ?? []).length})</h1><Err sp={searchParams} />
    {(data ?? []).map((p: any) => <form key={p.id} action={upd} className="card flex flex-wrap items-center gap-3"><input type="hidden" name="id" value={p.id} />
      <span className="min-w-40 font-bold">{p.full_name || '(بدون اسم)'}</span><span className="text-sm">{fmt(p.created_at)}</span><label className="flex items-center gap-2">الصف<select name="grade" defaultValue={p.grade ?? ''} className="input w-44"><option value="">غير محدد</option>{GRADES.map((g) => <option key={g} value={g}>{g}</option>)}</select></label><span className="flex-1" />
      <select name="role" defaultValue={p.role} className="input w-32"><option value="student">طالب</option><option value="teacher">معلم</option><option value="admin">مدير</option></select>
      <label className="flex gap-1"><input type="checkbox" name="active" defaultChecked={p.is_active} /> نشط</label><button className="btn-ghost">حفظ</button></form>)}</div>);
}

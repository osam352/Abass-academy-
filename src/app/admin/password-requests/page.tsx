import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/supabase';
import { requireAdmin } from '@/lib/auth';
import { Err, fmt } from '@/components';

async function review(fd: FormData) {
  'use server';
  const { user } = await requireAdmin();
  const id = String(fd.get('id') ?? '');
  const status = String(fd.get('status') ?? '');
  if (!id || !['approved', 'rejected'].includes(status)) redirect('/admin/password-requests?error=' + encodeURIComponent('طلب غير صحيح.'));
  const s = db();
  const { data: req } = await s.from('password_reset_requests').select('id,status').eq('id', id).single();
  if (!req || req.status !== 'pending') redirect('/admin/password-requests?error=' + encodeURIComponent('تمت مراجعة هذا الطلب بالفعل.'));
  const { error } = await s.from('password_reset_requests').update({
    status, reviewed_at: new Date().toISOString(), reviewed_by: user.id
  }).eq('id', id).eq('status', 'pending');
  if (error) redirect('/admin/password-requests?error=' + encodeURIComponent('تعذر حفظ المراجعة.'));
  revalidatePath('/admin/password-requests');
  redirect('/admin/password-requests?ok=' + encodeURIComponent(status === 'approved' ? 'تم إغلاق الطلب.' : 'تم رفض الطلب.'));
}

export const dynamic = 'force-dynamic';
export default async function PasswordRequests({ searchParams }: { searchParams: { error?: string; ok?: string } }) {
  await requireAdmin();
  const s = db();
  const [{ data: requests }, { data: students }] = await Promise.all([
    s.from('password_reset_requests').select('*').order('created_at', { ascending: false }).limit(100),
    s.from('profiles').select('id,full_name,phone').eq('role', 'student').order('full_name')
  ]);
  const pending = (requests ?? []).filter((r: any) => r.status === 'pending');
  return <div className="space-y-4" dir="rtl">
    <div><h2 className="text-2xl font-extrabold">طلبات استعادة كلمات المرور</h2><p className="mt-1 text-sm text-slate-600">الطالب بيطلب الاستعادة ببريد ولي الأمر، وبيوصله رابط تلقائي لتعيين كلمة مرور جديدة صالح لمدة ساعة ولمرة واحدة. الطلبات هنا للمتابعة فقط: لو الطالب قدر يغيّر كلمة المرور بنفسه، اقفل الطلب.</p></div>
    <Err sp={searchParams} />
    <div className="card space-y-2 border-amber-200 bg-amber-50 text-sm leading-7">
      <b>لو الطالب قال إن البريد ما وصلش:</b>
      <ol className="list-decimal space-y-1 pr-5">
        <li>اتأكد إن البريد اللي كتبه هو نفس بريد حساب الطالب في Supabase (Authentication ثم Users).</li>
        <li>اطلب منه يبص في مجلد الرسائل غير المرغوبة (Spam).</li>
        <li>لو لسه، عيّن كلمة مرور مؤقتة من لوحة Supabase، وسلّمها له بطريقة خاصة، واطلب منه تغييرها بعد الدخول.</li>
      </ol>
      <p>لا تكتب كلمة المرور المؤقتة داخل الطلب أو في ملاحظات عامة.</p>
    </div>
    {pending.length === 0 && <div className="card text-center text-slate-600">لا توجد طلبات معلقة حاليًا.</div>}
    {pending.map((r: any) => {
      const match = r.phone
        ? (students ?? []).find((p: any) => p.phone?.replace(/[\s-]/g, '') === String(r.phone).replace(/[\s-]/g, '')
            && String(p.full_name ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase() === String(r.full_name ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase())
        : null;
      return <article key={r.id} className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-lg" dir="ltr">{r.email || r.full_name || 'طلب بدون بيانات'}</b><span className="text-xs text-slate-500">{fmt(r.created_at)}</span></div>
        {r.full_name && <div className="text-sm">الاسم: <b>{r.full_name}</b></div>}
        {r.phone && <div className="text-sm">الهاتف: <b dir="ltr">{r.phone}</b></div>}
        {!r.email && <p className="text-sm text-amber-800">طلب قديم بدون بريد — راجعه بالاسم والهاتف.</p>}
        {match ? <p className="text-sm text-green-700">تم العثور على حساب مطابق: {match.full_name}</p> : r.email ? <p className="text-sm text-slate-600">ابحث عن الحساب بالبريد في Supabase ← Authentication ← Users لو احتجت تدخل يدوي.</p> : null}
        <div className="flex flex-wrap gap-2">
          <form action={review}><input type="hidden" name="id" value={r.id}/><input type="hidden" name="status" value="approved"/><button className="btn">تمت المعالجة وإغلاق الطلب</button></form>
          <form action={review}><input type="hidden" name="id" value={r.id}/><input type="hidden" name="status" value="rejected"/><button className="btn-ghost">رفض الطلب</button></form>
        </div>
      </article>;
    })}
    <h3 className="pt-3 text-lg font-extrabold">آخر الطلبات المغلقة</h3>
    {(requests ?? []).filter((r: any) => r.status !== 'pending').slice(0, 10).map((r: any) => <div key={r.id} className="card flex flex-wrap justify-between gap-2 text-sm"><span dir="ltr">{r.email || r.full_name} {r.phone ? '· ' + r.phone : ''}</span><span>{r.status === 'approved' ? 'تمت المعالجة' : 'مرفوض'} · {fmt(r.reviewed_at)}</span></div>)}
  </div>;
}

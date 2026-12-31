import Link from 'next/link';
import { unstable_cache, revalidateTag } from 'next/cache';
import { createClient } from '@supabase/supabase-js';
import { db } from '@/lib/supabase';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth';
import { Err, fmt } from '@/components';
import { done, str } from '@/lib/admin';
import { GRADES } from '@/lib/ar';
import { sendEmail, siteUrl } from '@/lib/email';

async function createStudent(fd: FormData) {
  'use server';
  await requireAdmin();
  const fullName = str(fd, 'full_name');
  const email = str(fd, 'email').toLowerCase();
  const password = String(fd.get('password') ?? '');
  const grade = str(fd, 'grade');
  const phone = str(fd, 'phone');
  if (!/^[0-9]{8,15}$/.test(phone)) redirect('/admin/students?error=' + encodeURIComponent('اكتب رقم هاتف صحيحًا للطالب.'));
  if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 10 || password.length > 128 || !GRADES.includes(grade as typeof GRADES[number])) {
    redirect('/admin/students?error=' + encodeURIComponent('راجع الاسم والبريد وكلمة المرور والصف الدراسي'));
  }
  const s = db();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) redirect('/admin/students?error=' + encodeURIComponent('إعدادات الاتصال غير مكتملة'));
  const anon = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: created, error: signError } = await anon.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName, grade } },
  });
  if (signError || !created?.user) {
    const raw = String(signError?.message ?? '').toLowerCase();
    const message = /already|registered|exists/.test(raw)
      ? 'هذا البريد مسجل بالفعل'
      : 'تعذر إنشاء الحساب. راجع البيانات وحاول مرة أخرى';
    redirect('/admin/students?error=' + encodeURIComponent(message));
  }
  const { error: profileError } = await s.from('profiles').update({ full_name: fullName, grade, phone, is_active: true }).eq('id', created.user.id);
  if (profileError) redirect('/admin/students?error=' + encodeURIComponent('تم إنشاء الحساب لكن تعذر ضبط بياناته: ' + profileError.message));
  revalidatePath('/admin/students');
  revalidateTag('admin-students');
  redirect('/admin/students?ok=' + encodeURIComponent('تم إنشاء حساب الطالب بنجاح'));
}

async function upd(fd: FormData) {
  'use server';
  const { user } = await requireAdmin();
  const id = str(fd, 'id');
  const role = str(fd, 'role');
  const grade = str(fd, 'grade');
  const phone = str(fd, 'phone');
  const intent = str(fd, 'intent');
  const active = intent === 'approve' ? true : intent === 'suspend' ? false : fd.get('active') === 'on';
  if (phone && !/^[0-9]{8,15}$/.test(phone)) redirect('/admin/students?error=' + encodeURIComponent('رقم الهاتف يجب أن يتكون من 8 إلى 15 رقمًا.'));
  if (!['student', 'teacher', 'admin'].includes(role) || (grade && !GRADES.includes(grade as typeof GRADES[number]))) redirect('/admin/students?error=' + encodeURIComponent('الدور أو الصف الدراسي غير صحيح'));
  if (id === user.id) await done(Promise.resolve({ error: { message: 'لا يمكنك تعديل حسابك' } }), '/admin/students');
  const s = db();
  const { data: before } = await s.from('profiles').select('*').eq('id', id).maybeSingle();
  const { error } = await s.from('profiles').update({ role, grade: grade || null, phone: phone || null, is_active: active }).eq('id', id);
  revalidatePath('/admin/students');
  revalidateTag('admin-students');
  if (error) redirect('/admin/students?error=' + encodeURIComponent('تعذر التنفيذ: ' + error.message));
  const newlyActive = !before?.is_active && active;
  const mail = String((before as any)?.email ?? '').trim();
  // حسابات الفون بريدها داخلي (مش بريد حقيقي) — مفيش داعي نبعت عليه تفعيل.
  const mailIsReal = Boolean(mail) && !mail.toLowerCase().endsWith('@students.abass-academy.app');
  let activationMailSent = false;
  if (newlyActive && mailIsReal) {
    const link = siteUrl() + '/login';
    activationMailSent = await sendEmail({
      to: mail,
      subject: 'تم تفعيل حساب الطالب في ABASS ACADEMY',
      text: 'أهلاً ' + (before?.full_name || '') + '،\n\nحساب الطالب في ABASS ACADEMY اتفعّل خلاص، ويقدر يدخل من هنا: ' + link + '\n\n'
        + 'الدخول ببريد ولي الأمر المسجل وكلمة المرور اللي اخترتها وقت التسجيل. لو نسيتها، استخدم «نسيت كلمة المرور» في صفحة الدخول.\n',
      html: '<div dir="rtl" style="font-family:system-ui,Segoe UI,Tahoma,sans-serif;line-height:1.9">'
        + '<h2 style="color:#0d2856;margin:0 0 12px">تم تفعيل الحساب</h2>'
        + '<p>أهلاً ' + (before?.full_name || '') + '، حساب الطالب في ABASS ACADEMY اتفعّل خلاص.</p>'
        + '<p><a href="' + link + '" style="background:#0d2856;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none">الدخول إلى الأكاديمية</a></p>'
        + '<p style="color:#475569;font-size:14px">الدخول ببريد ولي الأمر المسجل وكلمة المرور اللي اخترتها وقت التسجيل. لو نسيتها، استخدم «نسيت كلمة المرور».</p></div>',
    });
  }
  const okMessage = newlyActive
    ? (activationMailSent ? 'تم تفعيل الحساب وإرسال بريد التفعيل لولي الأمر' : 'تم تفعيل الحساب (بريد التفعيل لم يُرسل: مزوّد البريد غير مضبوط)')
    : 'تم الحفظ';
  redirect('/admin/students?ok=' + encodeURIComponent(okMessage));
}
async function setActivationMode(fd: FormData) {
  'use server';
  await requireAdmin();
  const mode = String(fd.get('mode') ?? 'auto') === 'manual' ? 'false' : 'true';
  const { error } = await db().from('app_settings').upsert({ key: 'auto_activate_signups', value: mode, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  revalidatePath('/admin/students');
  revalidateTag('admin-students');
  if (error) redirect('/admin/students?error=' + encodeURIComponent('تعذر حفظ الإعداد: ' + error.message));
  redirect('/admin/students?ok=' + encodeURIComponent(mode === 'true' ? 'الحسابات الجديدة هتتفعّل تلقائيًا' : 'الحسابات الجديدة هتستنى موافقتك'));
}

export const dynamic = 'force-dynamic';
// قائمة المستخدمين بتتخزن ١٥ ثانية، وأي إضافة/تعديل/حذف بيلغي الكاش فورًا (revalidateTag).
const loadStudents = unstable_cache(async (accessToken: string, filter: string) => {
  const s = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!,
    { global: { headers: { Authorization: 'Bearer ' + accessToken } }, auth: { persistSession: false, autoRefreshToken: false } }
  );
  let listQuery = s.from('profiles').select('id,full_name,email,phone,grade,role,is_active,created_at').order('created_at', { ascending: false });
  if (filter === 'pending') listQuery = listQuery.eq('is_active', false);
  if (filter === 'active') listQuery = listQuery.eq('is_active', true);
  const [list, pendingCount, activeCount, modeRes, delRes] = await Promise.all([
    listQuery,
    s.from('profiles').select('id', { count: 'exact', head: true }).eq('is_active', false),
    s.from('profiles').select('id', { count: 'exact', head: true }).eq('is_active', true),
    s.from('app_settings').select('value').eq('key', 'auto_activate_signups').maybeSingle(),
    s.from('account_deletions').select('full_name,email,grade,deleted_at,deleted_by_email').order('deleted_at', { ascending: false }).limit(5),
  ]);
  return {
    data: list.data,
    pending: pendingCount.count ?? 0,
    activeTotal: activeCount.count ?? 0,
    modeRow: modeRes.data,
    deletions: delRes.data,
  };
}, ['admin-students-list'], { revalidate: 15, tags: ['admin-students'] });

export default async function S({ searchParams }: { searchParams: { error?: string; ok?: string; status?: string } }) {
  await requireAdmin();
  const filter = searchParams.status === 'pending' ? 'pending' : searchParams.status === 'active' ? 'active' : '';
  const { data: sess } = await db().auth.getSession();
  const { data, pending, activeTotal, modeRow, deletions } = await loadStudents(sess?.session?.access_token ?? '', filter);
  const autoMode = String((modeRow as any)?.value ?? 'true') !== 'false';
  const tab = (label: string, href: string, on: boolean, badge?: number) => <Link href={href} className={`rounded-full px-4 py-1.5 text-sm font-bold ${on ? 'bg-navy text-white' : 'bg-slate-100 text-navy hover:bg-slate-200'}`}>{label}{badge ? ` (${badge})` : ''}</Link>;
  return (<div className="space-y-3"><h1 className="text-2xl font-extrabold">المستخدمون ({(data ?? []).length})</h1><Err sp={searchParams} />
    {(deletions ?? []).length > 0 && <details className="card text-sm"><summary className="cursor-pointer font-bold">سجل آخر عمليات الحذف ({(deletions ?? []).length})</summary>
      <ul className="mt-2 space-y-1 text-slate-700">{(deletions ?? []).map((d: any, i: number) => <li key={i}>{d.full_name || 'بدون اسم'} · {d.email || '—'} · {d.grade || 'صف غير محدد'} · {fmt(d.deleted_at)} · بواسطة {d.deleted_by_email || '—'}</li>)}</ul></details>}
    <section className="card flex flex-wrap items-center justify-between gap-3 border-slate-200">
      <div>
        <b>تفعيل الحسابات الجديدة:</b> {autoMode ? 'تلقائي — الطالب بيدخل فورًا بعد التسجيل' : 'موافقة يدوية — الحساب بيستنى تفعيلك'}
        <p className="mt-1 text-xs text-slate-500">ده تحكم في كل التسجيلات الجديدة من غير أي تعديل كود.</p>
      </div>
      <form action={setActivationMode} className="flex items-center gap-2">
        <select name="mode" defaultValue={autoMode ? 'auto' : 'manual'} className="input w-52">
          <option value="auto">تفعيل تلقائي</option>
          <option value="manual">موافقة يدوية</option>
        </select>
        <button className="btn-ghost">حفظ</button>
      </form>
    </section>
    <div className="flex flex-wrap items-center gap-2">
      {tab('الكل', '/admin/students', filter === '')}
      {tab('بانتظار التفعيل', '/admin/students?status=pending', filter === 'pending', pending)}
      {tab('المفعّلون', '/admin/students?status=active', filter === 'active', activeTotal)}
      {pending > 0 && <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">{pending} حساب بانتظار التفعيل</span>}
    </div>
    <section className="card space-y-3">
      <h2 className="text-lg font-extrabold">إضافة حساب طالب جديد</h2>
      <p className="text-sm text-slate-600">يُنشأ الحساب مباشرة، ويُسند إليه دور طالب فقط. استخدم كلمة مرور مؤقتة قوية وسلّمها للطالب بطريقة خاصة.</p>
      <form action={createStudent} className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold">اسم الطالب<input name="full_name" required minLength={2} maxLength={120} className="input" placeholder="الاسم بالكامل" /></label>
        <label className="grid gap-1 text-sm font-semibold">رقم الهاتف<input name="phone" type="tel" required inputMode="tel" maxLength={16} className="input" placeholder="01xxxxxxxxx" dir="ltr" /></label>
        <label className="grid gap-1 text-sm font-semibold">البريد الإلكتروني<input name="email" type="email" required maxLength={254} className="input" placeholder="student@example.com" dir="ltr" /></label>
        <label className="grid gap-1 text-sm font-semibold">كلمة مرور مؤقتة<input name="password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" className="input" placeholder="10 أحرف على الأقل" /></label>
        <label className="grid gap-1 text-sm font-semibold">الصف الدراسي<select name="grade" required defaultValue="" className="input"><option value="" disabled>اختر الصف</option>{GRADES.map((g) => <option key={g} value={g}>{g}</option>)}</select></label>
        <button className="btn sm:col-span-2">إنشاء حساب الطالب</button>
      </form>
    </section>
    {(data ?? []).map((p: any) => <form key={p.id} action={upd} className="card flex flex-wrap items-center gap-3"><input type="hidden" name="id" value={p.id} />
      <span className="min-w-40 font-bold">{p.full_name || '(بدون اسم)'}</span>{p.email ? <span className="text-xs text-slate-500" dir="ltr">{p.email}</span> : null}{!p.is_active && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">بانتظار التفعيل</span>}<span className="text-sm">{fmt(p.created_at)}</span><label className="flex items-center gap-2">الهاتف<input name="phone" defaultValue={p.phone ?? ''} type="tel" inputMode="tel" className="input w-36" placeholder="رقم الطالب" dir="ltr" /></label><label className="flex items-center gap-2">الصف<select name="grade" defaultValue={p.grade ?? ''} className="input w-44"><option value="">غير محدد</option>{GRADES.map((g) => <option key={g} value={g}>{g}</option>)}</select></label><span className="flex-1" />
      <select name="role" defaultValue={p.role} className="input w-32"><option value="student">طالب</option><option value="teacher">معلم</option><option value="admin">مدير</option></select>
      <label className="flex gap-1"><input type="checkbox" name="active" defaultChecked={p.is_active} /> نشط</label><button className="btn-ghost">حفظ</button>{!p.is_active && <button name="intent" value="approve" className="btn">موافقة</button>}{p.is_active && <button name="intent" value="suspend" className="btn-ghost">إيقاف</button>}<Link href={'/admin/students/' + p.id} className="text-sm font-bold text-blue-700 underline">متابعة الطالب</Link></form>)}</div>);
}

import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/supabase';

export default async function AdminExamResultsPage() {
  await requireAdmin();
  const supabase = db();
  const { data: attempts, error } = await supabase.from('exam_attempts')
    .select('id, user_id, exam_title, grade, score, max_score, pct, submitted_at')
    .order('submitted_at', { ascending: false }).limit(200);
  const ids = [...new Set((attempts || []).map(a => a.user_id))];
  const { data: profiles } = ids.length ? await supabase.from('profiles').select('id, full_name, phone').in('id', ids) : { data: [] as any[] };
  const byId = new Map((profiles || []).map(p => [p.id, p]));

  return <div className="mx-auto max-w-6xl space-y-5" dir="rtl">
    <div className="rounded-3xl bg-gradient-to-l from-[#0d2856] to-[#27618d] p-6 text-white">
      <h1 className="text-2xl font-black">نتائج الاختبارات</h1>
      <p className="mt-2 text-white/80">متابعة نتائج الطلاب المسجلة في الأكاديمية.</p>
    </div>
    {error ? <div className="card text-rose-700">تعذر تحميل النتائج.</div> :
      !attempts?.length ? <div className="card text-center">لا توجد نتائج مسجلة حتى الآن.</div> :
      <div className="overflow-x-auto rounded-2xl border bg-white"><table className="w-full min-w-[680px] text-right text-sm">
        <thead className="bg-slate-50"><tr><th className="p-3">الطالب</th><th className="p-3">الاختبار</th><th className="p-3">الصف</th><th className="p-3">الدرجة</th><th className="p-3">النسبة</th><th className="p-3">التاريخ</th></tr></thead>
        <tbody>{attempts.map(a => <tr key={a.id} className="border-t"><td className="p-3 font-bold">{byId.get(a.user_id)?.full_name || 'طالب'}</td><td className="p-3">{a.exam_title}</td><td className="p-3">{a.grade}</td><td className="p-3 font-bold">{a.score}/{a.max_score}</td><td className="p-3">{Number(a.pct).toFixed(0)}٪</td><td className="p-3">{new Date(a.submitted_at).toLocaleString('ar-EG')}</td></tr>)}</tbody>
      </table></div>}
    <Link href="/admin" className="font-bold text-navy underline">العودة إلى لوحة الإدارة</Link>
  </div>;
}

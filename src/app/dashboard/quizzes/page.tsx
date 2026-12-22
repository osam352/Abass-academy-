import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/supabase';
import { isStaffProfile } from '@/lib/roles';
import { Empty } from '@/components';

export const dynamic = 'force-dynamic';

export default async function StudentQuizzes() {
 const {user,profile}=await requireUser();
 const supabase=db();
 const staff=isStaffProfile(profile);
 const [{data:quizzes},{data:enrollments}]=await Promise.all([
  supabase.from('quizzes').select('id,title,description,time_limit_minutes,course_id,courses!inner(id,title,grade,is_free,status)').eq('status','published').eq('courses.status','published').order('created_at',{ascending:false}),
  supabase.from('course_enrollments').select('course_id').eq('user_id',user.id)
 ]);
 const enrolled=new Set((enrollments??[]).map((row:any)=>row.course_id));
 const available=(quizzes??[]).filter((quiz:any)=>{const course=Array.isArray(quiz.courses)?quiz.courses[0]:quiz.courses;return !!course&&(staff||course.is_free===true||enrolled.has(course.id));});
 return <div className="space-y-5">
  <header className="rounded-3xl bg-gradient-to-l from-slate-950 via-blue-950 to-blue-800 p-6 text-white"><p className="text-xs font-bold tracking-widest text-amber-300">ABASS ACADEMY</p><h1 className="mt-2 text-3xl font-black">الاختبارات الذكية</h1><p className="mt-2 leading-7 text-blue-100">اختبارات تفاعلية في دروسك، مع تصحيح ونتيجة ومراجعة للإجابات حسب إعداد كل اختبار.</p></header>
  {available.length?<div className="grid gap-4 sm:grid-cols-2">{available.map((quiz:any)=>{const course=Array.isArray(quiz.courses)?quiz.courses[0]:quiz.courses;return <article key={quiz.id} className="card space-y-3"><div><p className="text-xs font-bold text-blue-700">{course.grade} · {course.title}</p><h2 className="mt-1 text-xl font-extrabold">{quiz.title}</h2></div>{quiz.description&&<p className="text-sm leading-6 text-slate-600">{quiz.description}</p>}<p className="text-xs text-slate-500">{quiz.time_limit_minutes?quiz.time_limit_minutes+' دقيقة':'بدون وقت محدد'}</p><Link href={'/dashboard/quizzes/'+quiz.id} className="btn-gold inline-flex">ابدأ الاختبار</Link></article>;})}</div>:<Empty>لا توجد اختبارات منشورة ومتاحة لحسابك حاليًا. ستظهر الاختبارات هنا بعد نشرها وإتاحة الكورس لك.</Empty>}
 </div>;
}

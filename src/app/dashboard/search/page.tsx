import Link from 'next/link';
import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { Empty } from '@/components';
import { isStaffProfile } from '@/lib/roles';
const K: Record<string,string> = { course:'فرع', lesson:'درس', resource:'ملف', announcement:'إعلان', quiz:'اختبار' };
const href=(r:any)=>r.kind==='lesson'? `/dashboard/lessons/${r.id}`:r.kind==='quiz'? `/dashboard/quizzes/${r.id}`:r.kind==='resource'?'/dashboard/library':r.kind==='announcement'?'/dashboard':'/courses';
export const dynamic='force-dynamic';
export default async function S({searchParams}:{searchParams:{q?:string}}){
 const {profile}=await requireUser(); const term=(searchParams.q??'').trim();
 const {data}=term?await db().rpc('search_content',{term}):{data:[]}; let visible=(data??[]) as any[];
 if(!isStaffProfile(profile)){
  const s=db(); const [{data:gradeCourses},{data:resources}]=await Promise.all([
   s.from('courses').select('id').eq('grade',profile.grade).eq('status','published'),
   s.from('resources').select('id,grade').is('course_id',null).eq('status','published')
  ]);
  const ids=new Set((gradeCourses??[]).map((x:any)=>x.id));
  const resourceIds=new Set((resources??[]).filter((x:any)=>!x.grade||x.grade===profile.grade).map((x:any)=>x.id));
  visible=visible.filter((r:any)=>r.course_id?ids.has(r.course_id):r.kind==='resource'&&resourceIds.has(r.id));
 }
 return <div className="space-y-3"><h1 className="text-2xl font-extrabold">بحث</h1><form className="flex gap-2"><input name="q" defaultValue={term} placeholder="ابحث عن درس أو ملف أو اختبار" className="input"/><button className="btn">بحث</button></form>
 {term&&(visible.length?visible.map((r:any)=><Link key={r.kind+r.id} href={href(r)} className="card block"><span className="text-xs text-gold-600">{K[r.kind]??r.kind}</span><div className="font-bold">{r.title}</div><div className="text-sm text-navy/70">{r.snippet}</div></Link>):<Empty>لا نتائج في صفك الدراسي.</Empty>)}</div>;
}

import Link from 'next/link';
import NewBattleForm from './new-battle-form';
import { lessonsReadyForBattle, recentBattleRooms } from '@/lib/battle/store';
import { PHASE_LABEL } from '@/lib/battle/types';
import { Setup } from '@/components';
import { hasEnv } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const phaseStyle: Record<string, string> = {
  lobby: 'bg-navy/10 text-navy',
  question: 'bg-green-100 text-green-800',
  reveal: 'bg-amber-100 text-amber-800',
  ended: 'bg-navy/10 text-navy/60',
};

export default async function BattleHome() {
  const lessons = hasEnv() ? await lessonsReadyForBattle() : [];
  const rooms = hasEnv() ? await recentBattleRooms() : [];
  const ready = lessons.reduce((sum, lesson) => sum + lesson.ready, 0);

  return (
    <div className="space-y-5">
      <section className="rounded-2xl bg-gradient-to-l from-navy via-navy-700 to-[#1c3f7d] p-6 text-white shadow-sm">
        <p className="text-xs font-bold tracking-wide text-gold">مسابقة حية في الفصل</p>
        <h1 className="mt-1 text-3xl font-extrabold">⚔️ معركة الإعراب</h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-white/85">
          اعرض كود على السبورة، الطلبة يدخلوا من موبايلاتهم من غير تسجيل دخول، والنتيجة بتظهر لحظيًا على شاشة الفصل.
          الأسئلة بتتسحب من بنك الأسئلة المركزي — اختيار من متعدد وصح وخطأ، والإجابة الصحيحة بتتصحح على السيرفر.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <span className="rounded-full bg-white/10 px-3 py-1">أسئلة جاهزة في البنك: {ready}</span>
          <span className="rounded-full bg-white/10 px-3 py-1">دروس فيها أسئلة: {lessons.filter((lesson) => lesson.ready > 0).length}</span>
          <Link href="/battle" className="rounded-full bg-gold px-3 py-1 font-bold text-navy">شاشة الطالب ↗</Link>
        </div>
      </section>

      <Setup />
      {!hasEnv() && <p className="card text-sm text-amber-900">قاعدة البيانات مش مربوطة، فمش هينفع نفتح غرفة من هنا.</p>}

      {hasEnv() && <NewBattleForm lessons={lessons} />}

      <section className="card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-extrabold">آخر الغرف</h2>
          <span className="text-xs text-navy/50">اضغط على الكود تفتح لوحة التحكم</span>
        </div>
        {rooms.length === 0 && <p className="text-sm text-navy/60">مفيش غرف لسه. افتح أول مسابقة من فوق.</p>}
        <div className="divide-y divide-navy/5">
          {rooms.map((room) => (
            <Link key={room.code} href={`/admin/battle/${room.code}`} className="flex flex-wrap items-center gap-3 py-2.5 hover:bg-navy-50/60">
              <span className="rounded-lg bg-navy px-2.5 py-1 font-mono text-sm font-bold tracking-widest text-gold">{room.code}</span>
              <span className="font-bold">{room.title}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${phaseStyle[room.phase] ?? ''}`}>{PHASE_LABEL[room.phase] ?? room.phase}</span>
              <span className="text-xs text-navy/60">{room.rounds_total} سؤال · {room.players} لاعب</span>
              <span className="flex-1" />
              <span className="text-xs text-navy/40">{new Date(room.created_at).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="card text-sm leading-7 text-navy/80">
        <h2 className="mb-1 text-lg font-extrabold text-navy">إزاي بتشتغل الحصة؟</h2>
        <ol className="list-decimal space-y-1 pr-5">
          <li>افتح غرفة، واعرض الكود على السبورة (أو افتح «شاشة الفصل» على البروجيكتور).</li>
          <li>الطلبة يدخلوا على <span dir="ltr" className="font-mono">/battle</span>، يكتبوا الكود واسمهم ويختاروا فريقهم.</li>
          <li>اضغط «ابدأ السؤال»، والعدّاد بيمشي — كل طالب بيختار إجابة واحدة، والأسرع في الصح بياخد نقاط أكتر.</li>
          <li>«اكشف الإجابة» بتوري الاختيار الصح وتوزيع إجابات الفصل، وبعدها «السؤال التالي».</li>
          <li>في الآخر النتيجة النهائية بالفريقين وأول ثلاثة طلبة.</li>
        </ol>
      </section>
    </div>
  );
}

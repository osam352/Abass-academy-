import Link from 'next/link';
import GameMakerForm from './game-maker-form';
import { lessonsReadyForBattle } from '@/lib/battle/store';
import { hasEnv } from '@/lib/supabase';
import { GAME_KINDS } from '@/lib/games/types';

export const dynamic = 'force-dynamic';

export default async function GameMakerHome() {
  const lessons = hasEnv() ? await lessonsReadyForBattle() : [];
  const ready = lessons.reduce((sum, lesson) => sum + lesson.ready, 0);

  return (
    <div className="space-y-5">
      <section className="rounded-2xl bg-gradient-to-l from-navy via-navy-700 to-[#1c3f7d] p-6 text-white shadow-sm">
        <p className="text-xs font-bold tracking-wide text-gold">تعلّم باللعب</p>
        <h1 className="mt-1 text-3xl font-extrabold">🎮 صانع الألعاب التفاعلية</h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-white/85">
          اختار نوع اللعبة، حدد الأسئلة من بنك الأسئلة أو الصقها، وهتطلعلك لعبة جاهزة بكود على السبورة.
          كل لعبة فيها طبقة تعليمية: قاعدة وسبب لكل إجابة، تلميح، تدرّج صعوبة، والسؤال اللي الطالب غلط فيه بيرجعله تاني.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <span className="rounded-full bg-white/10 px-3 py-1">أسئلة جاهزة في البنك: {ready}</span>
          {(['team', 'solo', 'wheel'] as const).map((kind) => (
            <span key={kind} className="rounded-full bg-white/10 px-3 py-1">{GAME_KINDS[kind].icon} {GAME_KINDS[kind].short}</span>
          ))}
          <Link href="/games" className="rounded-full bg-gold px-3 py-1 font-bold text-navy">شاشة الطالب ↗</Link>
        </div>
      </section>

      {!hasEnv() && <p className="card text-sm text-amber-900">قاعدة البيانات مش مربوطة، فمش هينفع نعمل لعبة من هنا.</p>}
      {hasEnv() && <GameMakerForm lessons={lessons} />}

      <section className="card text-sm leading-7 text-navy/80">
        <h2 className="mb-1 text-lg font-extrabold text-navy">إزاي بتشتغل الحصة؟</h2>
        <ol className="list-decimal space-y-1 pr-5">
          <li>اعمل اللعبة، واعرض الكود على السبورة (أو افتح شاشة الفصل على البروجيكتور).</li>
          <li>الطلبة يدخلوا على <span dir="ltr" className="font-mono">/games</span> ويكتبوا الكود واسمهم.</li>
          <li>مسابقة الفرق: كل سؤال بيتفتح بعدّاد، وبعد الكشف بتظهر القاعدة والسبب على الشاشة.</li>
          <li>التحدي الفردي: كل طالب بيمشي في طريقه، وبياخد تلميح لو احتاج، والسؤال اللي غلط فيه بيرجعله.</li>
          <li>العجلة: اضغط «لف العجلة» واطلع سؤال عشوائي، وبعدين «اكشف القاعدة».</li>
        </ol>
      </section>
    </div>
  );
}

import Link from 'next/link';

export default function Register() {
  return (
    <div dir="rtl" className="mx-auto max-w-md space-y-4">
      <section className="card space-y-3">
        <div className="text-3xl" aria-hidden="true">🔐</div>
        <h1 className="text-2xl font-extrabold">إنشاء حساب طالب</h1>
        <p className="leading-8 text-slate-700">
          إنشاء حسابات الطلاب يتم حاليًا من خلال إدارة عباس أكاديمي لضمان تسجيل بيانات الصف وتفعيل الحساب بصورة صحيحة.
        </p>
        <p className="text-sm text-slate-600">إذا كنت طالبًا، تواصل مع الإدارة للحصول على بيانات الدخول.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/contact" className="btn-gold">تواصل مع الإدارة</Link>
          <Link href="/login" className="btn">تسجيل الدخول</Link>
        </div>
      </section>
    </div>
  );
}

# نشر ABASS ACADEMY على Vercel

## قبل النشر
- هذا المشروع تطبيق Next.js، وليس موقعًا ثابتًا؛ اترك إعداد Framework Preset على Next.js.
- لا ترفع ملف `.env.production` ولا تضع أي `service_role` أو `secret key` داخل ملفات الموقع.

## متغيرات البيئة في Vercel
من Project Settings > Environment Variables أضف:

- `NEXT_PUBLIC_SUPABASE_URL` = رابط مشروع Supabase.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = المفتاح العام Publishable من Supabase.

يمكن استخدام `NEXT_PUBLIC_SUPABASE_ANON_KEY` بدلًا منه إذا كان مشروع Supabase يعرض مفتاح anon القديم.

أضف المتغيرين لبيئات Production وPreview وDevelopment عند الحاجة، ثم أعد النشر بعد حفظهما.

## قاعدة البيانات
1. افتح Supabase > SQL Editor.
2. شغّل `supabase/setup_all.sql` مرة واحدة على قاعدة البيانات المقصودة.
3. أنشئ حساب المدير من صفحة التسجيل، ثم نفّذ ترقية الدور كما هو موضح في `SETUP_GUIDE_AR.md`.
4. لا تشغّل `supabase/seed.sql` إلا بعد إنشاء المدير، وبعد مراجعة المحتوى التجريبي.

## إعداد روابط الدخول
بعد ظهور رابط Vercel، افتح Supabase > Authentication > URL Configuration:
- Site URL: رابط الموقع المنشور.
- Redirect URLs: أضف `https://YOUR-VERCEL-DOMAIN.vercel.app/**`.

استبدل النطاق بالقيمة الفعلية التي يعطيها Vercel.

## التحقق بعد النشر
جرّب الصفحة الرئيسية، التسجيل، تسجيل الدخول والخروج، ثم لوحة المدير وإضافة كورس تجريبي. لا تعلن الموقع للطلاب قبل نجاح هذه الاختبارات.

> لم يتم تنفيذ النشر من هذا الملف؛ يلزم ربط المستودع بحساب Vercel الخاص بمالك المشروع وإضافة متغيرات البيئة من لوحة التحكم.

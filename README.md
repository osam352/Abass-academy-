# عباس أكاديمي (ABASS ACADEMY)
التعلم الذي يصنع التفوق. منصة تعليمية للغة العربية للمرحلة الإعدادية (الأولى: الصف الثالث الإعدادي).
Next.js 14 (App Router) + TypeScript + Tailwind + Supabase (Postgres, Auth, Storage). عربي RTL.

## الأدوار
student (طالب) · teacher (معلم، يدير كورساته فقط) · admin (مدير، كل شيء). الصلاحيات مفروضة داخل قاعدة البيانات (RLS)، وليس في الواجهة فقط.

## التشغيل المحلي
1. `npm install`
2. انسخ `.env.example` إلى `.env.local` واملأه (بعد إنشاء مشروع Supabase، انظر أدناه).
3. `npm run dev` ثم افتح http://localhost:3000
بدون ملف env يعمل الموقع العام ويعرض تنبيهًا أن قاعدة البيانات غير مربوطة، ولا يوجد تسجيل دخول.

## إعداد Supabase (مرة واحدة)
1. أنشئ مشروعًا في supabase.com.
2. SQL Editor: الصق محتوى `supabase/setup_all.sql` (يجمع الملفات الأربعة بالترتيب) وشغّله مرة واحدة. بديل: شغّل ملفات `supabase/migrations/` واحدًا واحدًا بالترتيب. دليل مبسط بالعربي: SETUP_GUIDE_AR.md
3. Authentication > Providers: فعّل Email. (اختياري: أوقف تأكيد البريد أثناء التجربة.)
4. سجّل حساب مدير من صفحة التسجيل، ثم في SQL Editor:
   `update profiles set role = 'admin' where id = (select id from auth.users where email = 'EMAIL');`
   (الحسابات الجديدة دائمًا طلاب. لا يمكن لأي مستخدم ترقية نفسه.)
5. اختياري، محتوى تجريبي: شغّل `supabase/seed.sql` (يتطلب وجود مدير). ينشئ كورسي «أغلى من الذهب» و«اسم الفاعل» بدروس واختبارات. هذا محتوى عينة من إعداد المعلم ويحتاج مراجعته.
6. ضع `NEXT_PUBLIC_SUPABASE_URL` و`NEXT_PUBLIC_SUPABASE_ANON_KEY` في `.env.local`.
7. الفيديوهات: ارفعها كرابط https في نموذج الدرس (أو في bucket `lesson-media`).

## النشر على Vercel
1. ادفع المجلد إلى GitHub. 2. Vercel > New Project > اختر المستودع. 3. أضف متغيري البيئة. 4. Deploy.
5. Supabase > Authentication > URL Configuration: ضع رابط الموقع.

## الاختبارات
`npm test` (يشغّل المايجريشن على Postgres داخل الذاكرة ويختبر RLS والتصحيح)، `npm run lint` (فحص الأنواع)، `npm run build`.
انظر `TEST_REPORT.md` و`PROJECT_STATUS.md`.

## تطبيق الهاتف (PWA)
الموقع جاهز كتطبيق ويب (PWA): manifest وأيقونات وservice worker بسيط (يخزن الملفات الثابتة فقط وصفحة "لا يوجد اتصال"، ولا يخزن صفحات الطالب).
بعد النشر على رابط https خاص بك: افتح الموقع في Chrome على أندرويد > القائمة > "تثبيت التطبيق" / "إضافة إلى الشاشة الرئيسية". لا يعمل التثبيت إلا من رابط النشر الخاص بك، وليس من رابط ملف الاستضافة التجريبي. نشر على Google Play غير مشمول.

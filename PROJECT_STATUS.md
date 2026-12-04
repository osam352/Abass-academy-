# PROJECT_STATUS: عباس أكاديمي / ABASS ACADEMY
Status date: 2026-12-01. **Not deployed. Not connected to any Supabase project. No domain. No payments.**

## Implemented in code (builds; database layer tested locally)
- Roles student / teacher / admin enforced by Postgres RLS + security-definer functions.
- Public: home, courses list (grade filter), course page, about, FAQ, contact form (saved to DB), privacy and terms (placeholder text), login, register.
- Student: dashboard (average, weak topics, announcements, unread count), course page with enroll, lesson page (video, text, rule, mark complete), quiz start / take / submit / result with topic breakdown and answer review, library (signed download links), notifications, search, progress.
- Admin/teacher: overview with analytics, courses (create, edit, publish, free/paid), units, lessons, quizzes and questions (6 types), library upload, announcements (publish notifies students), users and roles (admin only), contact messages (admin only).
- Quiz grading is done in the database, never in the browser. Answer keys are not readable by students.
- Seed: 2 real courses (third prep): «أغلى من الذهب» and «اسم الفاعل», 13 questions. Sample content, to be reviewed by the teacher.

## Needs external setup (the owner must do or approve)
1. Supabase project and running the migrations (README steps).
2. First admin account (SQL step in README).
3. Vercel account and deployment; domain (optional).
4. Email settings in Supabase Auth (confirmation emails, SMTP for production).
5. Upload the lesson videos (two videos exist as files; not uploaded to storage here).
6. Payments: NOT implemented. Paid courses can be marked with a price but there is no checkout; students cannot enroll in paid courses (enroll_in_course accepts only free courses).
7. Review of privacy/terms text.

## PWA
Manifest, icons, service worker and offline page are in the source (PWA installability not testable until deployed on https).

## Not implemented / known gaps
- No payments, no PDF certificates, no live sessions, no parent portal, no email/SMS notifications (in-app only).
- No in-browser tests of the Next.js UI yet; only build, type check and curl smoke tests.
- Lesson media upload UI: videos are added by https link; storage bucket exists but has no upload form for videos.
- Students list shows profile data, not per-student drill-down (analytics RPC exists: student_analytics).
- Quiz timer is enforced at submission (late flag), not by a live countdown.
- Next.js 14 reports npm audit warnings; update dependencies before production.

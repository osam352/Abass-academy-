# Test report (run on 2026-12-01, local sandbox)
| Check | Command | Result |
|---|---|---|
| Database: migrations, RLS, grading, analytics, search | `npm test` (tests/db.test.ts, PGlite = Postgres in memory, stubbed auth/storage) | 26 / 26 passed |
| Arabic normalizer parity TS vs SQL `norm_ar` | `npm test` (tests/ar.test.ts) | 3 / 3 passed |
| Type check | `npx tsc --noEmit` | clean |
| Production build | `npm run build` | success, 24 routes |
| Public pages smoke test | `next start`, curl | 200 for /, /courses, /about, /faq, /contact, /login, /register, /privacy, /terms; /courses/x gives 404; /dashboard and /admin redirect to /login |

What the DB tests prove: new users are always students (role in metadata ignored); students cannot read answer keys or others' data, cannot escalate role, cannot insert attempts/enrollments directly; server-side grading for mcq / true_false / fill_blank / extract / short_answer; submit twice and other users' attempts are refused; review only after submit and only if allowed; attempt limits; teachers manage only their own courses, admin manages all; anonymous visitors see only published courses; announcement and result notifications; Arabic search ignoring tashkeel; analytics are staff/own only.

NOT tested: anything against a real Supabase project (Auth emails, real Storage uploads, real JWT/PostgREST behavior), browser UI flows of the Next.js app (login, quiz taking, admin forms), Vercel. The stubs for `auth` and `storage` may differ slightly from real Supabase.

## Security audit additions (2026-12-01)
- Fixed: `questions.explanation` was readable by students before submission (could hint the answer). Moved to staff-only `question_keys.explanation`; returned only by `get_attempt_review` after submission. Test added (29 tests total now).
- Browser-bundle check: built with dummy values for the Supabase URL, anon key and a dummy service-role key; searched `.next/static` (everything sent to browsers): none of them appear. The app has no client-side Supabase code; all data access is server-side (@supabase/ssr createServerClient with cookies getAll/setAll, plus middleware session refresh).
- The service-role key is not referenced anywhere in the source or env example. The anon key is public by design; protection is RLS.

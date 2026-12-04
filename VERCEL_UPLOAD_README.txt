# ABASS ACADEMY — Vercel upload

This archive is prepared with `package.json` at the archive root (not inside a nested folder).
In Vercel, import this project as a Next.js app and keep Root Directory set to `./`.

Before production use, add these Environment Variables in Vercel:
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

Use the current Supabase project's public/publishable key only. Never add a service_role or secret key to the frontend.

Then redeploy. In Supabase Authentication > URL Configuration, set the Site URL to the deployed domain and add `https://YOUR-DOMAIN.vercel.app/**` to Redirect URLs.

The existing Supabase database is not modified by this archive. Do not run SQL migrations again unless you have confirmed they are not already applied.

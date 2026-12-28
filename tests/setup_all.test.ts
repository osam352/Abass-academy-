import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..');
describe('setup_all.sql (single paste for the Supabase SQL Editor)', () => {
  it('equals the four migrations concatenated, runs in one go, and the seed runs after promoting an admin', async () => {
    const parts = [1, 2, 3, 4].map((i) => readFileSync(join(root, 'supabase/migrations', ['0001_schema', '0002_functions', '0003_rls', '0004_storage'][i - 1] + '.sql'), 'utf8')).join('');
    const all = readFileSync(join(root, 'supabase/setup_all.sql'), 'utf8');
    expect(all).toBe(parts);
    const db = new PGlite();
    await db.exec(`create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb not null default '{}');
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
      create schema storage; create table storage.buckets (id text primary key, name text, public boolean default false, allowed_mime_types text[], file_size_limit bigint default 52428800);
      create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text); alter table storage.objects enable row level security;
      grant usage on schema storage to authenticated, anon; grant usage on schema auth to authenticated, anon; grant execute on function auth.uid() to authenticated, anon;`);
    await db.exec(all);
    await db.exec(`insert into auth.users (raw_user_meta_data) values ('{"full_name":"المدير"}')`);
    await db.exec(`update profiles set role = 'admin' where id = (select id from auth.users order by id limit 1)`);
    await db.exec(readFileSync(join(root, 'supabase/seed.sql'), 'utf8'));
    expect((await db.query<{ n: number }>('select count(*)::int n from courses')).rows[0].n).toBe(2);
    expect((await db.query<{ n: number }>("select count(*)::int n from courses c join profiles p on p.id = c.teacher_id where p.role = 'admin' and c.grade = 'الصف الثالث الإعدادي'")).rows[0].n).toBe(2);
    // running the seed a second time must not duplicate courses
    await db.exec(readFileSync(join(root, 'supabase/seed.sql'), 'utf8'));
    expect((await db.query<{ n: number }>('select count(*)::int n from courses')).rows[0].n).toBe(2);
    expect((await db.query<{ n: number }>('select count(*)::int n from lessons')).rows[0].n).toBe(2);
    expect((await db.query<{ n: number }>('select count(*)::int n from question_keys')).rows[0].n).toBe(13);
  });
});

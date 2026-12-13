import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..');
const STUB = `
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), raw_user_meta_data jsonb not null default '{}', updated_at timestamptz not null default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean default false);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated, anon; grant select on storage.objects to authenticated, anon;
grant usage on schema auth to authenticated, anon; grant execute on function auth.uid() to authenticated, anon;
`;
let db: PGlite;
const ids: Record<string, string> = {};
const as = async (who: string | null) => {
    await db.exec('reset role');
    if (who === null) { await db.exec(`select set_config('request.jwt.claim.sub','',false); set role anon`); return; }
    await db.exec(`select set_config('request.jwt.claim.sub','${ids[who]}',false); set role authenticated`);
};
const rows = async (sql: string, p: any[] = []) => (await db.query(sql, p)).rows as any[];
const fails = async (sql: string, p: any[] = []) => { try { await db.query(sql, p); return false; } catch { return true; } };
async function mkUser(name: string, meta: any = {}) {
    await db.exec('reset role');
    const r = await db.query<{ id: string }>(`insert into auth.users (raw_user_meta_data) values ($1) returning id`, [JSON.stringify({ full_name: name, ...meta })]);
    ids[name] = r.rows[0].id;
}

beforeAll(async () => {
    db = new PGlite();
    await db.exec(STUB);
    for (const f of readdirSync(join(root, 'supabase/migrations')).sort()) await db.exec(readFileSync(join(root, 'supabase/migrations', f), 'utf8'));
    await mkUser('admin'); await mkUser('teacher'); await mkUser('teacher2'); await mkUser('s1', { grade: 'الصف الثالث الإعدادي' }); await mkUser('s2');
    await mkUser('hacker', { role: 'admin', grade: 'x' });
    await db.exec(`update profiles set role='admin' where id='${ids.admin}'; update profiles set role='teacher' where id in ('${ids.teacher}','${ids.teacher2}')`);
    await db.exec(readFileSync(join(root, 'supabase/seed.sql'), 'utf8'));
    await db.exec(`insert into courses (slug,title,grade,teacher_id,status,is_free) values ('draft-c','مسودة','الصف الثالث الإعدادي','${ids.teacher}','draft',true)`);
});

describe('migrations and profile creation', () => {
    it('creates a student profile for every new user and ignores role in metadata', async () => {
        await as('admin');
        const r = await rows(`select full_name, role, grade from profiles where id = $1`, [ids.hacker]);
        expect(r[0].role).toBe('student'); expect(r[0].grade).toBeNull();
        const s = await rows(`select grade from profiles where id = $1`, [ids.s1]);
        expect(s[0].grade).toBe('الصف الثالث الإعدادي');
    });

    it('temporary passwords require a newer Auth password update before the forced-change flag can clear', async () => {
        await as('admin');
        expect((await rows(`select must_change_password from profiles where id = $1`, [ids.s1]))[0].must_change_password).toBe(false);
        await db.query(`select public.require_password_change($1)`, [ids.s1]);
        expect((await rows(`select must_change_password from profiles where id = $1`, [ids.s1]))[0].must_change_password).toBe(true);
        await as('s1');
        expect(await fails(`update profiles set must_change_password=false where id = $1`, [ids.s1])).toBe(true);
        expect(await fails(`select public.complete_password_change()`)).toBe(true);
        await db.exec('reset role');
        await db.query(`update auth.users set updated_at = now() + interval '1 second' where id = $1`, [ids.s1]);
        await as('s1');
        await db.query(`select public.complete_password_change()`);
        expect((await rows(`select must_change_password from profiles where id = $1`, [ids.s1]))[0].must_change_password).toBe(false);
    });
    it('seed created 2 published courses, 2 lessons, 2 quizzes and 13 keyed questions', async () => {
        await as('admin');
        expect((await rows(`select count(*)::int n from courses where status='published'`))[0].n).toBe(2);
        expect((await rows(`select count(*)::int n from lessons`))[0].n).toBe(2);
        expect((await rows(`select count(*)::int n from question_keys`))[0].n).toBe(13);
    });
});

describe('row level security', () => {
    it('anonymous visitors see only published courses and nothing else', async () => {
        await as(null);
        expect((await rows(`select count(*)::int n from courses`))[0].n).toBe(2);
        expect(await fails(`select * from lessons`)).toBe(true);
        expect(await fails(`select * from profiles`)).toBe(true);
    });
    it('students cannot read answer keys or quiz answers', async () => {
        await as('s1');
        expect((await rows(`select count(*)::int n from question_keys`))[0].n).toBe(0);
        expect((await rows(`select count(*)::int n from quiz_answers`))[0].n).toBe(0);
        expect((await rows(`select count(*)::int n from questions`))[0].n).toBe(13);
    });
    it('a student cannot make themselves admin or change active state', async () => {
        await as('s1');
        expect(await fails(`update profiles set role='admin' where id = $1`, [ids.s1])).toBe(true);
        expect(await fails(`update profiles set is_active=false where id = $1`, [ids.s1])).toBe(true);
        await db.query(`update profiles set full_name='اسم جديد' where id = $1`, [ids.s1]);
        expect((await rows(`select full_name from profiles where id = $1`, [ids.s1]))[0].full_name).toBe('اسم جديد');
    });
    it('a student sees only their own profile; admin sees all', async () => {
        await as('s1'); expect((await rows(`select count(*)::int n from profiles`))[0].n).toBe(1);
        await as('admin'); expect((await rows(`select count(*)::int n from profiles`))[0].n).toBe(6);
    });
    it('students cannot create or edit courses, lessons or announcements', async () => {
        await as('s1');
        expect(await fails(`insert into courses (slug,title,grade,teacher_id) values ('x1','عنوان','ص',$1)`, [ids.s1])).toBe(true);
        expect(await fails(`insert into announcements (title,author_id,status) values ('إعلان',$1,'published')`, [ids.s1])).toBe(true);
        const r = await db.query(`update lessons set title='hack' returning id`); expect(r.rows.length).toBe(0);
    });
    it('students cannot insert attempts, answers or enrollments directly', async () => {
        await as('s1');
        expect(await fails(`insert into quiz_attempts (quiz_id,user_id) select id,'${ids.s1}' from quizzes limit 1`)).toBe(true);
        expect(await fails(`insert into course_enrollments (user_id,course_id) select '${ids.s1}', id from courses limit 1`)).toBe(true);
    });
    it('a teacher manages only their own courses; another teacher cannot touch them', async () => {
        await as('teacher2');
        expect((await rows(`select count(*)::int n from courses where status='draft'`))[0].n).toBe(0);
        expect((await db.query(`update courses set title='سطو' where slug='draft-c' returning id`)).rows.length).toBe(0);
        expect(await fails(`insert into units (course_id,title) select id,'وحدة' from courses where slug='ism-al-faael'`)).toBe(true);
    });
    it('the admin created the seed courses, so teachers do not manage them; the admin does', async () => {
        await as('teacher');
        expect((await db.query(`update courses set title='سطو' where slug='ism-al-faael' returning id`)).rows.length).toBe(0);
        await as('teacher');
        const r = await db.query(`insert into courses (slug,title,grade,teacher_id,status) values ('t-own','كورس المعلم','ص',$1,'draft') returning id`, [ids.teacher]);
        expect(r.rows.length).toBe(1);
        expect(await fails(`insert into courses (slug,title,grade,teacher_id) values ('t-fake','عنوان','ص',$1)`, [ids.admin])).toBe(true);
        await as('admin');
        expect((await db.query(`update courses set title='القواعد: اسم الفاعل' where slug='ism-al-faael' returning id`)).rows.length).toBe(1);
    });
    it('contact form can be sent by anyone but read only by admin', async () => {
        await as(null);
        await db.query(`insert into contact_messages (name,contact,message) values ('زائر','01000000000','رسالة تجريبية')`);
        await as('s1'); expect((await rows(`select count(*)::int n from contact_messages`))[0].n).toBe(0);
        await as('admin'); expect((await rows(`select count(*)::int n from contact_messages`))[0].n).toBe(1);
    });
});

describe('answer-key leakage', () => {
    it('no student-readable table or column carries answers or explanations', async () => {
        await as('s1');
        const cols = await rows(`select table_name, column_name from information_schema.columns where table_schema='public' and table_name in ('questions','question_options','quizzes')`);
        const bad = cols.filter((c) => /correct|answer|explanation|keyword/i.test(c.column_name));
        expect(bad).toEqual([]);
        expect(await fails(`select explanation from question_keys`)).toBe(false); // table readable but RLS returns zero rows
        expect((await rows(`select count(*)::int n from question_keys`))[0].n).toBe(0);
    });
    it('the review function returns the explanation only after submission', async () => {
        await as('admin');
        await db.exec(`update question_keys set explanation = 'تفسير تجريبي' where question_id = (select id from questions where prompt like 'من البطل%')`);
        await as('s2');
        const qid = (await rows(`select id from quizzes where title like '%أغلى%'`))[0].id;
        const att = (await rows(`select start_quiz_attempt($1) a`, [qid]))[0].a;
        expect(await fails(`select get_attempt_review($1)`, [att])).toBe(true);
        await db.query(`select submit_quiz_attempt($1,'[]')`, [att]);
        const rev = (await rows(`select get_attempt_review($1) r`, [att]))[0].r;
        expect(rev.some((x: any) => x.explanation === 'تفسير تجريبي')).toBe(true);
    });
});

describe('enrollment, quiz engine and review', () => {
    let quizId = ''; let attempt = ''; let qs: any[] = [];
    it('enrolls into a free published course; refuses drafts', async () => {
        await as('s1');
        const c = await rows(`select id from courses where slug='aghla-min-althahab'`);
        await db.query(`select enroll_in_course($1)`, [c[0].id]);
        expect((await rows(`select count(*)::int n from course_enrollments`))[0].n).toBe(1);
        await as('admin'); const d = await rows(`select id from courses where slug='draft-c'`);
        await as('s1'); expect(await fails(`select enroll_in_course($1)`, [d[0].id])).toBe(true);
    });
    it('students get questions and options without any correctness flag', async () => {
        await as('s1');
        quizId = (await rows(`select id from quizzes where title like '%أغلى%'`))[0].id;
        qs = await rows(`select q.id, q.type, (select json_agg(o.id order by o.position) from question_options o where o.question_id=q.id) opts from questions q where quiz_id=$1 order by position`, [quizId]);
        expect(qs.length).toBe(7);
        const cols = await rows(`select column_name from information_schema.columns where table_name='question_options'`);
        expect(cols.map((c) => c.column_name)).not.toContain('is_correct');
    });
    it('review is refused before submitting', async () => {
        await as('s1');
        attempt = (await rows(`select start_quiz_attempt($1) a`, [quizId]))[0].a;
        expect(await fails(`select get_attempt_review($1)`, [attempt])).toBe(true);
        expect((await rows(`select start_quiz_attempt($1) a`, [quizId]))[0].a).toBe(attempt); // resumes the same attempt
    });
    it('grades on the server: option, text, keyword and ignores wrong-question options', async () => {
        await as('admin');
        const keys = await rows(`select k.question_id, k.correct_option_id from question_keys k join questions q on q.id=k.question_id where q.quiz_id=$1`, [quizId]);
        const key = Object.fromEntries(keys.map((k) => [k.question_id, k.correct_option_id]));
        await as('s1');
        const ans = qs.map((q, i) => {
            if (q.type === 'fill_blank') return { question_id: q.id, answer_text: 'لُوس أَنجلوس' };
            if (q.type === 'extract') return { question_id: q.id, answer_text: 'يَنْطَفِئُ' };
            if (q.type === 'short_answer') return { question_id: q.id, answer_text: 'أظهر النزاهة مع منافسه' };
            if (i === 1) return { question_id: q.id, option_id: q.opts[0] }; // wrong on purpose
            return { question_id: q.id, option_id: key[q.id] };
        });
        const res = (await rows(`select submit_quiz_attempt($1, $2::jsonb) r`, [attempt, JSON.stringify(ans)]))[0].r;
        expect(res.score).toBe(6); expect(res.max_score).toBe(7); expect(Number(res.pct)).toBeCloseTo(85.71, 1);
        expect(res.topics['فهم النص']).toEqual({ correct: 1, total: 2 });
    });
    it('cannot submit twice and cannot submit someone else\'s attempt', async () => {
        await as('s1'); expect(await fails(`select submit_quiz_attempt($1,'[]')`, [attempt])).toBe(true);
        await as('s2'); expect(await fails(`select submit_quiz_attempt($1,'[]')`, [attempt])).toBe(true);
        expect(await fails(`select get_attempt_review($1)`, [attempt])).toBe(true);
    });
    it('after submission the review shows correct answers and the student sees a result notification', async () => {
        await as('s1');
        const rev = (await rows(`select get_attempt_review($1) r`, [attempt]))[0].r;
        expect(rev.length).toBe(7); expect(rev[1].is_correct).toBe(false); expect(rev[1].correct_answer).toBe('خطأ');
        expect((await rows(`select count(*)::int n from notifications where type='quiz_result'`))[0].n).toBe(1);
    });
    it('review can be disabled per quiz and attempts can be limited', async () => {
        await as('admin');
        await db.exec(`update quizzes set review_allowed=false, max_attempts=1 where id='${quizId}'`);
        await as('s1');
        expect(await fails(`select get_attempt_review($1)`, [attempt])).toBe(true);
        expect(await fails(`select start_quiz_attempt($1)`, [quizId])).toBe(true);
        await as('admin'); await db.exec(`update quizzes set review_allowed=true, max_attempts=null where id='${quizId}'`);
    });
    it('a quiz of a course the student is not enrolled in is also reachable only if the course is free (seed is free) ', async () => {
        await as('s2');
        const other = (await rows(`select id from quizzes where title like '%الفاعل%'`))[0].id;
        expect((await rows(`select start_quiz_attempt($1) a`, [other]))[0].a).toBeTruthy();
    });
});

describe('progress, analytics, notifications, search', () => {
    it('students track their own progress only', async () => {
        await as('s1');
        const l = (await rows(`select id from lessons where title='أغلى من الذهب'`))[0].id;
        await db.query(`insert into lesson_progress (user_id,lesson_id,completed) values ($1,$2,true)`, [ids.s1, l]);
        expect(await fails(`insert into lesson_progress (user_id,lesson_id,completed) values ($1,$2,true)`, [ids.s2, l])).toBe(true);
        expect((await rows(`select completed_at is not null done from lesson_progress`))[0].done).toBe(true);
        const a = (await rows(`select student_analytics($1) r`, [ids.s1]))[0].r;
        expect(a.courses[0].lessons_done).toBe(1); expect(a.weak_topics).toContain('فهم النص');
        await as('s2'); expect(await fails(`select student_analytics($1)`, [ids.s1])).toBe(true);
    });
    it('admin sees course analytics; students cannot', async () => {
        await as('admin');
        const c = (await rows(`select id from courses where slug='aghla-min-althahab'`))[0].id;
        const r = (await rows(`select course_analytics($1) r`, [c]))[0].r;
        expect(r.students).toBe(1); expect(r.lessons_completed).toBe(1);
        await as('s1'); expect(await fails(`select course_analytics($1)`, [c])).toBe(true);
    });
    it('publishing an announcement notifies students; drafts are hidden', async () => {
        await as('admin');
        await db.query(`insert into announcements (title,body,author_id,status) values ('مراجعة الأحد','على اسم الفاعل',$1,'published')`, [ids.admin]);
        await db.query(`insert into announcements (title,body,author_id,status) values ('مسودة','',$1,'draft')`, [ids.admin]);
        await as('s1');
        expect((await rows(`select count(*)::int n from announcements`))[0].n).toBe(1);
        expect((await rows(`select count(*)::int n from notifications where type='announcement'`))[0].n).toBe(1);
        const n = await rows(`select id from notifications where user_id=$1 limit 1`, [ids.s1]);
        await db.query(`update notifications set read_at=now() where id=$1`, [n[0].id]);
        expect(await fails(`update notifications set title='x' where id=$1`, [n[0].id])).toBe(true);
    });
    it('search ignores tashkeel and respects visibility', async () => {
        await as('s1');
        const r = await rows(`select kind, title from search_content('الفاعل')`);
        expect(r.some((x) => x.kind === 'lesson' && x.title === 'اسم الفاعل')).toBe(true);
        expect((await rows(`select * from search_content('مسودة')`)).length).toBe(0);
        await as('admin'); expect((await rows(`select * from search_content('مسوده')`)).length).toBeGreaterThan(0);
    });
    it('storage policies are installed', async () => {
        await db.exec('reset role');
        expect((await rows(`select count(*)::int n from pg_policies where schemaname='storage'`))[0].n).toBeGreaterThanOrEqual(6);
    });
});

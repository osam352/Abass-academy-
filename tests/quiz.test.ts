import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..');
const STUB = `
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb not null default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean default false, allowed_mime_types text[], file_size_limit bigint default 52428800);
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
const one = async (sql: string, p: any[] = []) => (await rows(sql, p))[0];
const asRoot = async () => { await db.exec('reset role'); };
const fails = async (sql: string, p: any[] = []) => { try { await db.query(sql, p); return false; } catch { return true; } };
const mkUser = async (name: string, meta: any = {}) => {
    await db.exec('reset role');
    const r = await db.query<{ id: string }>(`insert into auth.users (raw_user_meta_data) values ($1) returning id`, [JSON.stringify({ full_name: name, ...meta })]);
    ids[name] = r.rows[0].id;
};

let courseId: string;
let quizId: string;
const q: Record<string, string> = {};

beforeAll(async () => {
    db = new PGlite();
    await db.exec(STUB);
    for (const f of readdirSync(join(root, 'supabase/migrations')).sort()) await db.exec(readFileSync(join(root, 'supabase/migrations', f), 'utf8'));
    await mkUser('teacher'); await mkUser('student'); await mkUser('student2');
    await db.exec(`update profiles set role='teacher', is_active=true where id='${ids.teacher}'`);
    await db.exec('reset role');
    const c = await one(`insert into courses (slug,title,grade,teacher_id,status,is_free) values ('quiz-course','كورس اختبار','الصف الثالث الإعدادي',$1,'published',true) returning id`, [ids.teacher]);
    courseId = c.id;
    const z = await one(`insert into quizzes (course_id,title,status,time_limit_minutes,max_attempts,questions_per_attempt) values ($1,'اختبار تجريبي','published',30,3,2) returning id`, [courseId]);
    quizId = z.id;

    // 1) اختيار من متعدد بإجابة صحيحة
    const mcq = await one(`insert into questions (quiz_id,type,prompt,topic,points,position) values ($1,'mcq','ما اسم الفاعل من كتب؟','نحو',1,1) returning id`, [quizId]);
    const opt1 = await one(`insert into question_options (question_id,label,position) values ($1,'كاتب',1) returning id`, [mcq.id]);
    await db.query(`insert into question_options (question_id,label,position) values ($1,'مكتوب',2)`, [mcq.id]);
    await db.query(`insert into question_keys (question_id,correct_option_id,explanation) values ($1,$2,'اسم الفاعل من كتب: كاتب')`, [mcq.id, opt1.id]);
    q.mcq = mcq.id; q.mcqCorrect = opt1.id;

    // 2) مقالي بكلمة مفتاحية واحدة فقط (كما هو موجود حاليًا في القاعدة) => مراجعة المعلم
    const legacy = await one(`insert into questions (quiz_id,type,prompt,topic,points,position) values ($1,'short_answer','اذكر مثالًا لكلمة تنتهي بألف لينة مقصورة.','إملاء',1,2) returning id`, [quizId]);
    await db.query(`insert into question_keys (question_id,keywords) values ($1,array['هدى'])`, [legacy.id]);
    q.legacy = legacy.id;

    // 3) مقالي بعناصر إلزامية => درجة جزئية
    const multi = await one(`insert into questions (quiz_id,type,prompt,topic,points,position) values ($1,'short_answer','اذكر فائدتين لإتقان العمل.','قراءة',2,3) returning id`, [quizId]);
    await db.query(`insert into question_keys (question_id,grading_mode,required_elements) values ($1,'auto_elements',array['زيادة الدخل','الثقة بالنفس'])`, [multi.id]);
    q.multi = multi.id;

    // 4) استخراج بإجابات مقبولة => مطابقة نصية
    const ext = await one(`insert into questions (quiz_id,type,prompt,topic,points,position) values ($1,'extract','استخرج اسم مفعول.','نحو',1,4) returning id`, [quizId]);
    await db.query(`insert into question_keys (question_id,grading_mode,accepted_answers) values ($1,'auto_exact',array['مكتوب','مكتوبة'])`, [ext.id]);
    q.extract = ext.id;
});

const startAttempt = async (who: string) => {
    await as(who);
    return (await one(`select public.start_quiz_attempt($1) as id`, [quizId])).id as string;
};
const submit = async (who: string, aid: string, answers: any[]) => {
    await as(who);
    return one(`select public.submit_quiz_attempt($1,$2::jsonb) as r`, [aid, JSON.stringify(answers)]);
};

describe('عدد أسئلة المحاولة', () => {
    it('يحفظ أسئلة المحاولة المختارة ويُعيد نفس المحاولة بنفس الأسئلة', async () => {
        const a1 = await startAttempt('student');
        const picked = await rows(`select question_id from quiz_attempt_questions where attempt_id=$1`, [a1]);
        expect(picked.length).toBe(2);
        const a2 = await startAttempt('student');
        expect(a2).toBe(a1);
        const again = await rows(`select question_id from quiz_attempt_questions where attempt_id=$1`, [a1]);
        expect(again.map((x) => x.question_id).sort()).toEqual(picked.map((x) => x.question_id).sort());
    });

    it('التصحيح يشمل كل أسئلة المحاولة المحفوظة فقط', async () => {
        const a = await startAttempt('student2');
        const picked = (await rows(`select question_id from quiz_attempt_questions where attempt_id=$1`, [a])).map((x) => x.question_id);
        const res = await submit('student2', a, picked.map((id) => ({ question_id: id, option_id: q.mcqCorrect })));
        await asRoot();
        const graded = await rows(`select question_id from quiz_answers where attempt_id=$1`, [a]);
        expect(graded.map((x) => x.question_id).sort()).toEqual(picked.sort());
        const expectMax = await one(`select sum(points)::numeric s from questions where id = any($1::uuid[])`, [picked]);
        expect(Number(res.r.max_score)).toBe(Number(expectMax.s));
    });
});

describe('تصحيح المقالي', () => {
    let aid: string;
    let picked: string[];
    beforeAll(async () => {
        await db.exec('reset role');
        await db.query(`delete from quiz_attempts where user_id in ($1,$2)`, [ids.student, ids.student2]);
        const z = await one(`update quizzes set questions_per_attempt=4 where id=$1 returning id`, [quizId]);
        expect(z.id).toBe(quizId);
        aid = await startAttempt('student');
        picked = (await rows(`select question_id from quiz_attempt_questions where attempt_id=$1`, [aid])).map((x) => x.question_id);
        expect(picked.length).toBe(4);
    });

    it('لا يمنح درجة كاملة لمجرد وجود كلمة مفتاحية واحدة، ويحوّل السؤال لمراجعة المعلم', async () => {
        const res = await submit('student', aid, [
            { question_id: q.mcq, option_id: q.mcqCorrect },
            { question_id: q.legacy, answer_text: 'هدى' },
            { question_id: q.multi, answer_text: 'زيادة الدخل فقط' },
            { question_id: q.extract, answer_text: 'مكتوبة' },
        ]);
        await asRoot();
        const answers = await rows(`select question_id, is_correct, points_awarded from quiz_answers where attempt_id=$1`, [aid]);
        const legacy = answers.find((x) => x.question_id === q.legacy);
        expect(legacy.is_correct).toBeNull();
        expect(Number(legacy.points_awarded)).toBe(0);

        const multi = answers.find((x) => x.question_id === q.multi);
        expect(Number(multi.points_awarded)).toBe(1); // عنصر واحد من عنصرين
        expect(multi.is_correct).toBe(false);

        const ext = answers.find((x) => x.question_id === q.extract);
        expect(ext.is_correct).toBe(true);

        const mcqRow = answers.find((x) => x.question_id === q.mcq);
        expect(mcqRow.is_correct).toBe(true);

        expect(Number(res.r.pending)).toBe(1);
        await asRoot();
        const att = await one(`select score, max_score, pending_count, pct from quiz_attempts where id=$1`, [aid]);
        expect(Number(att.score)).toBe(3);      // 1 + 1 + 1 والمراجعة لم تُحسب
        expect(Number(att.max_score)).toBe(5);  // 1 + 1 + 2 + 1
        expect(Number(att.pending_count)).toBe(1);
    });

    it('يمنع تسليم المحاولة مرتين', async () => {
        const blocked = await fails(`select public.submit_quiz_attempt($1,'[]'::jsonb)`, [aid]);
        expect(blocked).toBe(true);
    });

    it('الطالب لا يرى مفاتيح الإجابة', async () => {
        await as('student');
        expect((await rows(`select * from question_keys`)).length).toBe(0);
        expect((await rows(`select * from quiz_attempt_questions where attempt_id=$1`, [aid])).length).toBe(4);
    });

    it('المعلم يراجع السؤال المعلّق فتُحدَّث النتيجة ويصل إشعار', async () => {
        await as('student');
        expect(await fails(`select public.grade_attempt_answer($1,$2,1)`, [aid, q.legacy])).toBe(true);
        await as('teacher');
        const r = await one(`select public.grade_attempt_answer($1,$2,1) as r`, [aid, q.legacy]);
        expect(Number(r.r.pending)).toBe(0);
        expect(Number(r.r.score)).toBe(4);
        await asRoot();
        const att = await one(`select score, pending_count, pct from quiz_attempts where id=$1`, [aid]);
        expect(Number(att.pending_count)).toBe(0);
        expect(Number(att.score)).toBe(4);
        expect(Number(att.pct)).toBe(80);
        await asRoot();
        const notif = await rows(`select title, link from notifications where user_id=$1 and type='quiz_result'`, [ids.student]);
        expect(notif.length).toBeGreaterThanOrEqual(2);
        expect(notif.every((n) => n.link.startsWith('/dashboard/attempts/'))).toBe(true);
    });

    it('مراجعة الإجابات تُظهر حالة الانتظار ولا تعمل قبل التسليم', async () => {
        await as('student');
        const rev = await one(`select public.get_attempt_review($1) as r`, [aid]);
        const arr = rev.r as any[];
        expect(arr.length).toBe(4);
        const legacy = arr.find((x) => x.question_id === q.legacy);
        expect(legacy.pending).toBe(false);
        expect(legacy.correct_answer).toBe('هدى');
    });
});

describe('الوقت', () => {
    it('المحاولة المتأخرة تُسجَّل متأخرة ودرجتها صفر مع إغلاق المحاولة', async () => {
        await asRoot();
        await db.query(`update quizzes set questions_per_attempt=1, time_limit_minutes=1 where id=$1`, [quizId]);
        const aid = await startAttempt('student2');
        await asRoot();
        await db.query(`update quiz_attempts set started_at = now() - interval '30 minutes' where id=$1`, [aid]);
        const picked = (await rows(`select question_id from quiz_attempt_questions where attempt_id=$1`, [aid])).map((x) => x.question_id);
        const res = await submit('student2', aid, picked.map((id) => ({ question_id: id, option_id: q.mcqCorrect })));
        expect(res.r.late).toBe(true);
        await asRoot();
        const att = await one(`select status, score from quiz_attempts where id=$1`, [aid]);
        expect(att.status).toBe('submitted');
        expect(Number(att.score)).toBe(0);
    });
});

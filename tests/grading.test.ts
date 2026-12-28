import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// يختبر دقة التصحيح: التطبيع والمطابقة، والوضع القديم auto_keywords، والمحاولة كاملة.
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
const mkUser = async (name: string) => {
    await db.exec('reset role');
    const r = await db.query<{ id: string }>(`insert into auth.users (raw_user_meta_data) values ($1) returning id`, [JSON.stringify({ full_name: name })]);
    ids[name] = r.rows[0].id;
};

let quizId: string;
const q: Record<string, string> = {};

beforeAll(async () => {
    db = new PGlite();
    await db.exec(STUB);
    for (const f of readdirSync(join(root, 'supabase/migrations')).sort()) {
        await db.exec(readFileSync(join(root, 'supabase/migrations', f), 'utf8'));
    }
    await mkUser('teacher'); await mkUser('student');
    await db.exec(`update profiles set role='teacher', is_active=true where id='${ids.teacher}'`);
    await db.exec('reset role');
    const c = await one(`insert into courses (slug,title,grade,teacher_id,status,is_free) values ('g-course','كورس','الصف الثالث الإعدادي',$1,'published',true) returning id`, [ids.teacher]);
    quizId = (await one(`insert into quizzes (course_id,title,status) values ($1,'اختبار التصحيح','published') returning id`, [c.id])).id;

    const addQ = async (type: string, prompt: string, position: number, points = 1) =>
        (await one(`insert into questions (quiz_id,type,prompt,topic,points,position) values ($1,$2,$3,'عام',$4,$5) returning id`, [quizId, type, prompt, points, position])).id;

    q.mcq = await addQ('mcq', 'اسم الفاعل من كتب', 1);
    const opt = await one(`insert into question_options (question_id,label,position) values ($1,'كاتب',1) returning id`, [q.mcq]);
    await db.query(`insert into question_options (question_id,label,position) values ($1,'مكتوب',2)`, [q.mcq]);
    await db.query(`insert into question_keys (question_id,correct_option_id) values ($1,$2)`, [q.mcq, opt.id]);
    q.mcqCorrect = opt.id;

    q.extract = await addQ('extract', 'استخرج اسم المفعول', 2);
    await db.query(`insert into question_keys (question_id,accepted_answers) values ($1,array['مكتوبة','مكتوب'])`, [q.extract]);

    q.fill = await addQ('fill_blank', 'أكمل: الطالب ....... في الامتحان', 3);
    await db.query(`insert into question_keys (question_id,accepted_answers) values ($1,array['ناجح'])`, [q.fill]);

    q.short = await addQ('short_answer', 'علل: التفكير السليم', 4);
    await db.query(`insert into question_keys (question_id,keywords,grading_mode) values ($1,array['الهوى','التفكير السليم'],'auto_keywords')`, [q.short]);
});

describe('تطبيع النص العربي', () => {
    it('يتجاهل التشكيل والتطويل وعلامات الترقيم والمسافات الزائدة', async () => {
        const r = await one(`select public.norm_ar('  مُحَمَّـــدٌ ،  ') as a, public.norm_ar('محمد') as b`);
        expect(r.a).toBe(r.b);
    });
    it('يوحّد الهمزات والتاء المربوطة والألف المقصورة', async () => {
        const pairs = [
            ['إجابة', 'اجابه'], ['أحمد', 'احمد'], ['آمن', 'امن'], ['هدى', 'هدي'], ['مدرسة', 'مدرسه'],
            ['مسؤول', 'مسوول'], ['رئيس', 'رييس'],
        ];
        for (const [a, b] of pairs) {
            const r = await one(`select public.norm_ar($1) as a, public.norm_ar($2) as b`, [a, b]);
            expect(r.a).toBe(r.b);
        }
    });
    it('يوحّد الأرقام العربية والإنجليزية', async () => {
        const r = await one(`select public.norm_ar('٣ عناصر') as a, public.norm_ar('3 عناصر') as b`);
        expect(r.a).toBe(r.b);
    });
});

describe('مطابقة الإجابات المقبولة', () => {
    it('يقبل الإجابة النموذجية بالحركات', async () => {
        expect((await one(`select public.answer_matches(array['مكتوبة'],'مَكْتُوبَةٌ') as m`)).m).toBe(true);
    });
    it('يقبل الإجابة الصحيحة المنتهية بعلامة ترقيم', async () => {
        expect((await one(`select public.answer_matches(array['مكتوبة'],'مكتوبة.') as m`)).m).toBe(true);
    });
    it('يقبل الكلمة الصحيحة داخل جملة كتبها الطالب', async () => {
        expect((await one(`select public.answer_matches(array['مكتوبة'],'الإجابة هي: مكتوبة في الفقرة') as m`)).m).toBe(true);
    });
    it('يرفض إجابة خاطئة أو ناقصة', async () => {
        expect((await one(`select public.answer_matches(array['ناجح'],'راسب') as m`)).m).toBe(false);
        expect((await one(`select public.answer_matches(array['مكتوبة'],'') as m`)).m).toBe(false);
        expect((await one(`select public.answer_matches(array['ناجح'],'غير ناجح') as m`)).m).toBe(false);
    });
});

describe('تصحيح المحاولة', () => {
    it('يصحح كل أسئلة الاختبار ويقبل الصياغات الصحيحة ويرفض الخطأ', async () => {
        await as('student');
        const aid = (await one(`select public.start_quiz_attempt($1) as id`, [quizId])).id;
        const res = await one(`select public.submit_quiz_attempt($1,$2::jsonb) as r`, [aid, JSON.stringify([
            { question_id: q.mcq, option_id: q.mcqCorrect },
            { question_id: q.extract, answer_text: 'مكتوبة.' },
            { question_id: q.fill, answer_text: 'راسب' },
            { question_id: q.short, answer_text: 'لأنه يبتعد عن الهوى' },
        ])]);
        await db.exec('reset role');
        const answers = await rows(`select question_id, is_correct, points_awarded from quiz_answers where attempt_id=$1`, [aid]);
        expect(answers.length).toBe(4);
        expect(answers.find((x) => x.question_id === q.mcq).is_correct).toBe(true);
        expect(answers.find((x) => x.question_id === q.extract).is_correct).toBe(true);
        expect(answers.find((x) => x.question_id === q.fill).is_correct).toBe(false);
        expect(answers.find((x) => x.question_id === q.short).is_correct).toBe(true);
        expect(Number(res.r.max_score)).toBe(4);
        expect(Number(res.r.score)).toBe(3);
    });
});

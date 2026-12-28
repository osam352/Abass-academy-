import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  bankSnapshotContent,
  emptyQuestion,
  isSamePrompt,
  nextStatuses,
  statusAfterEdit,
  validateBankQuestion,
  wordOverlap,
} from '@/lib/question-bank/rules';
import { QUIZ_TYPE_TO_BANK } from '@/lib/question-bank/types';

const root = join(__dirname, '..');
const STUB = `
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb not null default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated, anon; grant select on storage.objects to authenticated, anon;
grant usage on schema auth to authenticated, anon; grant execute on function auth.uid() to authenticated, anon;
`;

let db: PGlite;
const ids: Record<string, string> = {};
const as = async (who: string | null) => {
  await db.exec('reset role');
  if (who === null) {
    await db.exec(`select set_config('request.jwt.claim.sub','',false); set role anon`);
    return;
  }
  await db.exec(`select set_config('request.jwt.claim.sub','${ids[who]}',false); set role authenticated`);
};
const rows = async (sql: string, p: any[] = []) => (await db.query(sql, p)).rows as any[];
const fails = async (sql: string, p: any[] = []) => {
  try {
    await db.query(sql, p);
    return false;
  } catch {
    return true;
  }
};
async function mkUser(name: string, meta: any = {}) {
  await db.exec('reset role');
  const r = await db.query<{ id: string }>(`insert into auth.users (raw_user_meta_data) values ($1) returning id`, [JSON.stringify({ full_name: name, ...meta })]);
  ids[name] = r.rows[0].id;
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUB);
  for (const f of readdirSync(join(root, 'supabase/migrations')).sort()) await db.exec(readFileSync(join(root, 'supabase/migrations', f), 'utf8'));
  await mkUser('admin');
  await mkUser('teacher');
  await mkUser('student', { grade: 'الصف الثالث الإعدادي' });
  await db.exec(`update profiles set role='admin', is_active=true where id='${ids.admin}'; update profiles set role='teacher', is_active=true where id='${ids.teacher}'; update profiles set is_active=true where id='${ids.student}'`);
  await db.exec(`insert into courses (slug,title,grade,teacher_id,status,is_free) values ('bank-course','كورس البنك','الصف الثالث الإعدادي','${ids.teacher}','published',true)`);
});

const insertBank = async (prompt: string) => {
  await as('teacher');
  const r = await rows(
    `insert into question_bank (grade, type, prompt, branch, lesson_title)
     values ($1,'mcq',$2,'النصوص','نص أدبي') returning id, fingerprint, status, reviewed_at`,
    ['الصف الثالث الإعدادي', prompt],
  );
  return r[0];
};

describe('قواعد البنك (دوال خالصة)', () => {
  it('يقيس التشابه بنسبة الكلمات المشتركة بعد التطبيع', () => {
    expect(wordOverlap('ما إعراب الفاعل في الجملة', 'ما إعراب الفاعل في الجملة')).toBe(1);
    expect(wordOverlap('ما إعراب الفاعل', 'اشرح أنواع الخبر')).toBe(0);
    expect(wordOverlap('صديقك من صدقك', 'صديقك من صدقك لا من صدقك')).toBeCloseTo(0.75, 2);
  });

  it('يعرف تكرار النص نفسه بعد التطبيع', () => {
    expect(isSamePrompt('إعراب: جاء الطالبُ', 'اعراب: جاء الطالب')).toBe(true);
    expect(isSamePrompt('إعراب: جاء الطالب', 'إعراب: ذهب الطالب')).toBe(false);
  });

  it('يرفض السؤال الناقص ويقبل السؤال المكتمل', () => {
    const empty = validateBankQuestion({ ...emptyQuestion(), prompt: '' });
    expect(empty.length).toBeGreaterThan(0);

    const mcqMissingAnswer = validateBankQuestion({ ...emptyQuestion(), prompt: 'ما نوع الجملة؟', options: ['اسمية', 'فعلية'], correct_option_position: null });
    expect(mcqMissingAnswer.some((error) => error.includes('الإجابة الصحيحة'))).toBe(true);

    const valid = validateBankQuestion({
      ...emptyQuestion(),
      prompt: 'ما نوع الجملة: «جاء الطالب»؟',
      options: ['اسمية', 'فعلية'],
      correct_option_position: 2,
    });
    expect(valid).toEqual([]);

    const shortWithoutAnswer = validateBankQuestion({ ...emptyQuestion(), type: 'explain', prompt: 'علل: حذف المبتدأ' });
    expect(shortWithoutAnswer.some((error) => error.includes('إجابة مقبولة'))).toBe(true);
  });

  it('يرجع السؤال المعتمد للمراجعة عند التعديل', () => {
    expect(statusAfterEdit('approved')).toBe('in_review');
    expect(statusAfterEdit('rejected')).toBe('draft');
    expect(statusAfterEdit('draft')).toBe('draft');
    expect(nextStatuses('approved')).toContain('in_review');
  });

  it('يبني نسخة ثابتة كاملة من السؤال وقت النشر', () => {
    const snapshot = bankSnapshotContent({ ...emptyQuestion(), id: 'q1', prompt: 'سؤال', options: ['أ', 'ب'], correct_option_position: 1 });
    expect(snapshot.bank_question_id).toBe('q1');
    expect(snapshot.options).toEqual(['أ', 'ب']);
    expect(snapshot.captured_at).toBeTruthy();
  });

  it('يحوّل أنواع أسئلة الاختبارات الحالية لأنواع البنك', () => {
    expect(QUIZ_TYPE_TO_BANK.parse).toBe('grammar');
    expect(QUIZ_TYPE_TO_BANK.true_false).toBe('true_false');
  });
});

describe('بنك الأسئلة في قاعدة البيانات', () => {
  it('يحسب البصمة ويضبط وقت التحديث تلقائيًا', async () => {
    const row = await insertBank('ما إعراب الفاعل في «جاء الطالب»؟');
    expect(row.fingerprint).toMatch(/^[0-9a-f]{32}$/);
    expect(row.status).toBe('draft');
    expect(row.reviewed_at).toBeNull();
  });

  it('الطالب لا يرى البنك ولا يكتب فيه، والمعلم يرى', async () => {
    await as('student');
    expect((await rows(`select count(*)::int n from question_bank`))[0].n).toBe(0);
    expect(await fails(`insert into question_bank (grade, type, prompt) values ('الصف الثالث الإعدادي','mcq','سؤال طالب')`)).toBe(true);
    await as('teacher');
    expect((await rows(`select count(*)::int n from question_bank`))[0].n).toBeGreaterThan(0);
  });

  it('الاعتماد يسجل وقت ومراجع، والرجوع عن الاعتماد يمسحهما', async () => {
    const row = await insertBank('اختر الجمع الصحيح لكلمة «مدرسة».');
    await as('teacher');
    await db.query(`update question_bank set status='approved' where id=$1`, [row.id]);
    const approved = (await rows(`select status, reviewed_at, reviewed_by from question_bank where id=$1`, [row.id]))[0];
    expect(approved.status).toBe('approved');
    expect(approved.reviewed_at).not.toBeNull();
    expect(approved.reviewed_by).toBe(ids.teacher);

    await db.query(`update question_bank set status='in_review' where id=$1`, [row.id]);
    const back = (await rows(`select reviewed_at, reviewed_by from question_bank where id=$1`, [row.id]))[0];
    expect(back.reviewed_at).toBeNull();
    expect(back.reviewed_by).toBeNull();
  });

  it('يمنع استيراد السؤال نفسه مرتين من نفس المصدر', async () => {
    await as('teacher');
    await db.query(`insert into question_bank (grade, type, prompt, origin, origin_ref) values ('الصف الثالث الإعدادي','mcq','سؤال مستورد','import','quiz-question:111')`);
    expect(await fails(`insert into question_bank (grade, type, prompt, origin, origin_ref) values ('الصف الثالث الإعدادي','mcq','سؤال مستورد تاني','import','quiz-question:111')`)).toBe(true);
  });

  it('يجد الأسئلة المتشابهة عبر دالة البنك', async () => {
    await insertBank('اشرح الفرق بين الحال والتمييز في الجملة.');
    await as('teacher');
    const found = await rows(`select prompt, score from bank_find_similar('اشرح الفرق بين الحال والتمييز', 5)`);
    expect(found.length).toBeGreaterThan(0);
    expect(Number(found[0].score)).toBeGreaterThan(0.6);
  });

  it('يحفظ الاختيارات والنسخة الثابتة للامتحان', async () => {
    const row = await insertBank('أي الجمل الآتية اسمية؟');
    await as('teacher');
    await db.query(`insert into question_bank_options (question_id, position, label) values ($1,1,'الجو صحو'), ($1,2,'يذاكر الطالب')`, [row.id]);
    const options = await rows(`select label from question_bank_options where question_id=$1 order by position`, [row.id]);
    expect(options.map((option) => option.label)).toEqual(['الجو صحو', 'يذاكر الطالب']);

    await db.query(`insert into quizzes (course_id, title) select id, 'امتحان تجريبي' from courses limit 1`);
    const quiz = (await rows(`select id from quizzes where title='امتحان تجريبي' limit 1`))[0];
    await db.query(`insert into quiz_question_snapshots (quiz_id, bank_question_id, content) values ($1,$2,$3)`, [quiz.id, row.id, JSON.stringify({ prompt: 'أي الجمل الآتية اسمية؟' })]);
    const snapshot = (await rows(`select content from quiz_question_snapshots where bank_question_id=$1`, [row.id]))[0];
    expect(snapshot.content.prompt).toBe('أي الجمل الآتية اسمية؟');

    await as('student');
    expect((await rows(`select count(*)::int n from quiz_question_snapshots`))[0].n).toBe(0);
  });
});

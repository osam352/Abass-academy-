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
let lessonId = '';

const as = async (who: string | null) => {
  await db.exec('reset role');
  if (who === null) {
    await db.exec(`select set_config('request.jwt.claim.sub','',false); set role anon`);
    return;
  }
  await db.exec(`select set_config('request.jwt.claim.sub','${ids[who]}',false); set role authenticated`);
};
const rows = async (sql: string, p: any[] = []) => (await db.query(sql, p)).rows as any[];
const one = async (sql: string, p: any[] = []) => (await rows(sql, p))[0];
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

/** أسئلة إعراب حقيقية تُدخل في البنك بحالة معتمد لاختبار السحب منها. */
const QUESTIONS: [string, string, string[]][] = [
  ['أعرب «الطالبُ» في: الطالبُ مجتهدٌ.', 'الطالبُ: مبتدأ مرفوع وعلامة رفعه الضمة.', ['مبتدأ مرفوع', 'فاعل مرفوع', 'خبر مرفوع', 'مفعول به منصوب']],
  ['أعرب «كتابًا» في: قرأتُ كتابًا مفيدًا.', 'كتابًا: مفعول به منصوب وعلامة نصبه الفتحة.', ['مفعول به منصوب', 'فاعل مرفوع', 'مبتدأ مرفوع', 'حال منصوب']],
  ['أعرب «المعلمون» في: حضر المعلمون.', 'المعلمون: فاعل مرفوع وعلامة رفعه الواو.', ['فاعل مرفوع بالواو', 'مبتدأ مرفوع بالضمة', 'خبر مرفوع', 'نائب فاعل']],
  ['ما علامة إعراب «الفتياتِ» في: رأيتُ الفتياتِ؟', 'جمع مؤنث سالم منصوب بالكسرة نيابة عن الفتحة.', ['الكسرة', 'الفتحة', 'الياء', 'الضمة']],
  ['أعرب «في» في: الكتابُ في الحقيبةِ.', 'حرف جر مبني على السكون.', ['حرف جر', 'ظرف مكان', 'اسم مجرور', 'حرف عطف']],
  ['«لن» حرف ناسخ يختص بـ…', 'لن تنصب الفعل المضارع.', ['نصب الفعل المضارع', 'رفع الفعل المضارع', 'جزم الفعل المضارع', 'جر الاسم']],
];

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUB);
  for (const f of readdirSync(join(root, 'supabase/migrations')).sort()) await db.exec(readFileSync(join(root, 'supabase/migrations', f), 'utf8'));
  await mkUser('admin');
  await mkUser('teacher');
  await mkUser('student');
  await db.exec(`update profiles set role='admin' where id='${ids.admin}'; update profiles set role='teacher' where id='${ids.teacher}'`);
  await db.exec(readFileSync(join(root, 'supabase/seed.sql'), 'utf8'));
  lessonId = (await one(`select id from lessons where title = 'اسم الفاعل'`)).id;

  for (const [prompt, explanation, options] of QUESTIONS) {
    const q = await one(
      `insert into question_bank (grade, lesson_id, lesson_title, branch, type, prompt, points, difficulty, status, explanation, grading_mode, correct_option_position, source_book, source_page, source_quote, source_verified, origin, created_by)
       values ('الصف الثالث الإعدادي', $1, 'اسم الفاعل', 'القواعد النحوية', 'mcq', $2, 1, 'medium', 'approved', $3, 'auto_option', 1, 'كتاب الوزارة', '١٢', 'اسم الفاعل اسم يدل على من قام بالفعل.', true, 'manual', $4)
       returning id`,
      [lessonId, prompt, explanation, ids.teacher],
    );
    for (let i = 0; i < options.length; i++) {
      await db.query(`insert into question_bank_options (question_id, position, label) values ($1, $2, $3)`, [q.id, i + 1, options[i]]);
    }
  }
});

describe('معركة الإعراب — إنشاء الغرفة', () => {
  it('المعلم ينشئ غرفة والأسئلة تتسحب من بنك الأسئلة المركزي', async () => {
    await as('teacher');
    const r = await one(`select public.battle_create(array[$1]::uuid[], 4, 20, 'معركة القواعد', false, '') as j`, [lessonId]);
    expect(r.j.code).toMatch(/^[0-9A-Z]{6}$/);
    expect(r.j.rounds_total).toBe(4);
    const room = await one(`select questions from battle_rooms where code = $1`, [r.j.code]);
    expect(room.questions.length).toBe(4);
    expect(String(room.questions[0].prompt).length).toBeGreaterThan(5);
    expect(room.questions[0].correct).toBe(1);
    expect(room.questions[0].options.length).toBe(4);
  });

  it('الطالب والزائر مايقدروش ينشئوا غرفة', async () => {
    await as('student');
    expect(await fails(`select public.battle_create('{}'::uuid[], 3, 20, 'x', false, '')`)).toBe(true);
    await as(null);
    expect(await fails(`select public.battle_create('{}'::uuid[], 3, 20, 'x', false, '')`)).toBe(true);
  });

  it('مفيش أسئلة معتمدة → رسالة واضحة بدل غرفة فاضية', async () => {
    await as('teacher');
    const empty = await one(`select id from lessons where title = 'أغلى من الذهب'`);
    expect(await fails(`select public.battle_create(array['${empty.id}']::uuid[], 3, 20, 'x', false, '')`)).toBe(true);
  });
});

describe('معركة الإعراب — دخول الطلبة بالكود', () => {
  let code = '';
  let saraToken = '';
  beforeAll(async () => {
    await as('teacher');
    code = (await one(`select public.battle_create(array[$1]::uuid[], 3, 30, 'معركة', false, '') as j`, [lessonId])).j.code;
  });

  it('الكود الغلط مرفوض، والكود الصح بيرجّع توكن', async () => {
    await as(null);
    expect(await fails(`select public.battle_join('ZZZZZZ', 'سارة', 'a')`)).toBe(true);
    const p = await one(`select public.battle_join($1, 'سارة', 'a') as j`, [code]);
    saraToken = p.j.token;
    expect(p.j.token).toHaveLength(64);
    expect(p.j.team).toBe('a');
    ids['sara'] = p.j.player_id;
  });

  it('الاسم المكرر في نفس الغرفة مرفوض، والفريق بيتحدد', async () => {
    await as(null);
    expect(await fails(`select public.battle_join($1, 'سارة', 'b')`, [code])).toBe(true);
    const p = await one(`select public.battle_join($1, 'محمد', 'b') as j`, [code]);
    expect(p.j.team).toBe('b');
    ids['mohamed'] = p.j.player_id;
  });

  it('الزائر مايشوفش جداول الغرفة مباشرة', async () => {
    await as(null);
    expect(await fails(`select * from battle_rooms`)).toBe(true);
    expect(await fails(`select * from battle_players`)).toBe(true);
    expect(await fails(`select * from battle_answers`)).toBe(true);
  });

  it('شاشة الفصل بتشوف الحالة من غير توكن', async () => {
    await as(null);
    const b = await one(`select public.battle_board($1) as j`, [code]);
    expect(b.j.phase).toBe('lobby');
    expect(b.j.player_count).toBe(2);
    expect(b.j.teams.a.players).toBe(1);
    expect(b.j.teams.b.players).toBe(1);
    expect(b.j.question).toBeNull();
  });

  it('الطالب مايقدرش يبدأ المسابقة', async () => {
    await as(null);
    expect(await fails(`select public.battle_advance($1, 'start')`, [code])).toBe(true);
  });

  it('بعد البداية السؤال ظاهر بدون الإجابة الصحيحة', async () => {
    await as('teacher');
    await db.query(`select public.battle_advance($1, 'start')`, [code]);
    await as(null);
    const s = await one(`select public.battle_state($1, $2) as j`, [code, saraToken]);
    expect(s.j.phase).toBe('question');
    expect(s.j.round_index).toBe(0);
    expect(s.j.question.prompt).toBeTruthy();
    expect(s.j.question.options.length).toBe(4);
    expect(s.j.question.correct).toBeUndefined();
    expect(s.j.question.distribution).toBeUndefined();
    expect(s.j.seconds_left).toBeGreaterThan(0);
    expect(s.j.seconds_left).toBeLessThanOrEqual(30);
  });
});

describe('معركة الإعراب — الإجابة والنقاط', () => {
  let code = '';
  let sara = '';
  let mohamed = '';
  beforeAll(async () => {
    await as('teacher');
    code = (await one(`select public.battle_create(array[$1]::uuid[], 2, 40, 'نقاط', false, '') as j`, [lessonId])).j.code;
    await as(null);
    sara = (await one(`select public.battle_join($1, 'سارة', 'a') as j`, [code])).j.token;
    mohamed = (await one(`select public.battle_join($1, 'محمد', 'b') as j`, [code])).j.token;
    await as('teacher');
    await db.query(`select public.battle_advance($1, 'start')`, [code]);
  });

  it('الإجابة الصحيحة بتدي ١٠٠ + مكافأة سرعة، والغلط صفر', async () => {
    await as(null);
    const right = await one(`select public.battle_answer($1, $2, 1) as j`, [code, sara]);
    expect(right.j.is_correct).toBe(true);
    expect(right.j.points).toBeGreaterThanOrEqual(100);
    expect(right.j.points).toBeLessThanOrEqual(150);
    const wrong = await one(`select public.battle_answer($1, $2, 3) as j`, [code, mohamed]);
    expect(wrong.j.is_correct).toBe(false);
    expect(wrong.j.points).toBe(0);
  });

  it('مفيش إجابة تانية في نفس الدور، ومفيش إجابة قبل ما يبدأ أو بعد ما يقفل', async () => {
    await as(null);
    expect(await fails(`select public.battle_answer($1, $2, 2)`, [code, sara])).toBe(true);
    // بعد الكشف الدور مقفول
    await as('teacher');
    await db.query(`select public.battle_advance($1, 'reveal')`, [code]);
    await as(null);
    expect(await fails(`select public.battle_answer($1, $2, 1)`, [code, mohamed])).toBe(true);
  });

  it('الكشف بيوري الإجابة الصحيحة وتوزيع الاختيارات', async () => {
    await as(null);
    const s = await one(`select public.battle_state($1, $2) as j`, [code, sara]);
    expect(s.j.phase).toBe('reveal');
    expect(s.j.question.correct).toBe(1);
    expect(s.j.question.distribution).toEqual([1, 0, 1, 0]);
    expect(s.j.question.explanation).toBeTruthy();
    expect(s.j.me.is_correct).toBe(true);
    expect(s.j.answered_count).toBe(2);
    expect(s.j.teams.a.score).toBeGreaterThan(0);
    expect(s.j.teams.b.score).toBe(0);
  });

  it('الوقت لما يخلص السيرفر بيرفض الإجابة', async () => {
    await as('teacher');
    await db.query(`select public.battle_advance($1, 'next')`, [code]);
    await db.exec(`reset role; update battle_rooms set round_started_at = now() - interval '5 minutes' where code = '${code}'`);
    await as(null);
    expect(await fails(`select public.battle_answer($1, $2, 1)`, [code, mohamed])).toBe(true);
    const s = await one(`select public.battle_board($1) as j`, [code]);
    expect(s.j.expired).toBe(true);
    expect(s.j.seconds_left).toBe(0);
  });

  it('آخر دور بيقفل المسابقة والنتيجة النهائية بتتحفظ', async () => {
    await as('teacher');
    const end = await one(`select public.battle_advance($1, 'next') as j`, [code]);
    expect(end.j.phase).toBe('ended');
    await as(null);
    const s = await one(`select public.battle_board($1) as j`, [code]);
    expect(s.j.phase).toBe('ended');
    expect(s.j.question.correct).toBe(1); // بعد النهاية الإجابات بتظهر للمراجعة
    expect(await fails(`select public.battle_join($1, 'علي', 'a')`, [code])).toBe(true);
  });
});

describe('معركة الإعراب — حدود الأمان', () => {
  it('توكن لاعب مايشتغلش على غرفة تانية', async () => {
    await as('teacher');
    const a = (await one(`select public.battle_create(array[$1]::uuid[], 2, 20, 'أ', false, '') as j`, [lessonId])).j.code;
    const b = (await one(`select public.battle_create(array[$1]::uuid[], 2, 20, 'ب', false, '') as j`, [lessonId])).j.code;
    await as(null);
    const token = (await one(`select public.battle_join($1, 'سالم', 'a') as j`, [a])).j.token;
    expect(await fails(`select public.battle_state($1, $2)`, [b, token])).toBe(true);
    expect(await fails(`select public.battle_state($1, $2)`, [a, 'x'.repeat(64)])).toBe(true);
  });

  it('الكود بيتقبل بحروف صغيرة والمسافات', async () => {
    await as('teacher');
    const code = (await one(`select public.battle_create(array[$1]::uuid[], 2, 20, 'ج', false, '') as j`, [lessonId])).j.code;
    await as(null);
    const p = await one(`select public.battle_join($1, 'نور', 'b') as j`, [' ' + code.toLowerCase() + ' ']);
    expect(p.j.code).toBe(code);
  });
});

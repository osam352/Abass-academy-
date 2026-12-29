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

const QUESTIONS = [
  { prompt: 'أعرب «الطالبُ» في: الطالبُ مجتهدٌ.', options: ['مبتدأ مرفوع', 'فاعل مرفوع', 'خبر مرفوع', 'مفعول به'], correct: 1, explanation: 'المبتدأ مرفوع وعلامة رفعه الضمة.', hint: 'اسأل: مين اللي اتبدأ بيه الكلام؟', difficulty: 'easy' },
  { prompt: 'أعرب «كتابًا» في: قرأتُ كتابًا مفيدًا.', options: ['مفعول به منصوب', 'فاعل مرفوع', 'مبتدأ مرفوع', 'حال منصوب'], correct: 1, explanation: 'المفعول به منصوب وعلامة نصبه الفتحة.', hint: 'إيه اللي وقع عليه الفعل؟', difficulty: 'easy' },
  { prompt: 'ما علامة نصب «الفتياتِ» في: رأيتُ الفتياتِ؟', options: ['الكسرة', 'الفتحة', 'الياء', 'الضمة'], correct: 1, explanation: 'جمع المؤنث السالم ينصب بالكسرة.', hint: 'جمع المؤنث السالم له علامة خاصة.', difficulty: 'medium' },
  { prompt: 'أعرب «مبكرين» في: حضر المعلمون مبكرين.', options: ['حال منصوب بالياء', 'خبر منصوب', 'مفعول به', 'تمييز'], correct: 1, explanation: 'الحال منصوب، وجمع المذكر السالم ينصب بالياء.', hint: 'بيان هيئة وقت الحدث.', difficulty: 'hard' },
];

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUB);
  for (const f of readdirSync(join(root, 'supabase/migrations')).sort()) await db.exec(readFileSync(join(root, 'supabase/migrations', f), 'utf8'));
  const t = await db.query<{ id: string }>(`insert into auth.users (raw_user_meta_data) values ('{"full_name":"teacher"}') returning id`);
  ids.teacher = t.rows[0].id;
  await db.exec(`update profiles set role='admin' where id='${ids.teacher}'`);
});

describe('صانع الألعاب — إنشاء لعبة من أسئلة مخصّصة', () => {
  it('المعلم ينشئ لعبة فرق بكود وأسئلة ملصوقة', async () => {
    await as('teacher');
    const r = await one(`select public.game_create('team', $1::jsonb, 25, 'مراجعة النحو', 'الصف الثالث الإعدادي', '{}'::jsonb) as j`, [JSON.stringify(QUESTIONS)]);
    expect(r.j.code).toMatch(/^[0-9A-Z]{6}$/);
    expect(r.j.kind).toBe('team');
    expect(r.j.rounds_total).toBe(4);
  });

  it('الأسئلة الناقصة بتترفض بوضوح', async () => {
    await as('teacher');
    expect(await fails(`select public.game_create('team', '[{"prompt":"سؤال بدون اختيارات"}]'::jsonb, 20, '', '', '{}'::jsonb)`)).toBe(true);
    expect(await fails(`select public.game_create('team', '[{"prompt":"س","options":["أ","ب"],"correct":5}]'::jsonb, 20, '', '', '{}'::jsonb)`)).toBe(true);
  });

  it('الطالب مايقدرش ينشئ لعبة', async () => {
    await as(null);
    expect(await fails(`select public.game_create('team', $1::jsonb, 20, '', '', '{}'::jsonb)`, [JSON.stringify(QUESTIONS)])).toBe(true);
  });
});

describe('صانع الألعاب — تحدي الوقت الفردي', () => {
  let code = '';
  let token = '';
  it('الطالب يدخل والطابور بيبدأ بالأسهل', async () => {
    await as('teacher');
    code = (await one(`select public.game_create('solo', $1::jsonb, 30, 'تحدي', '', '{}'::jsonb) as j`, [JSON.stringify(QUESTIONS)])).j.code;
    await as(null);
    const j = await one(`select public.game_solo_join($1, 'سارة') as j`, [code]);
    token = j.j.token;
    expect(j.j.kind).toBe('solo');
    expect(j.j.total).toBe(4);
    const st = await one(`select public.game_solo_state($1, $2) as j`, [code, token]);
    expect(st.j.phase).toBe('question');
    expect(st.j.score).toBe(0);
    expect(st.j.question.prompt).toBe(QUESTIONS[0].prompt);
    expect(st.j.question.correct).toBeUndefined();
    expect(st.j.question.explanation).toBeUndefined();
    expect(st.j.seconds_left).toBeGreaterThan(0);
  });

  it('طالب تاني بيدخل نفس التحدي بعد ما اللعبة بدأت', async () => {
    await as(null);
    const second = await one(`select public.game_solo_join($1, 'محمد') as j`, [code]);
    expect(second.j.token).toHaveLength(64);
    const st = await one(`select public.game_solo_state($1, $2) as j`, [code, second.j.token]);
    expect(st.j.step).toBe(0);
    expect(st.j.score).toBe(0);
    expect(st.j.question).toBeTruthy();
  });

  it('التلميح بييجي من السؤال', async () => {
    await as(null);
    const h = await one(`select public.game_solo_hint($1, $2) as j`, [code, token]);
    expect(h.j.hint).toContain('مين اللي اتبدأ');
  });

  it('الإجابة الصح بتدي نقاط وبتنقل للسؤال اللي بعده', async () => {
    await as(null);
    const a = await one(`select public.game_solo_answer($1, $2, 1, true) as j`, [code, token]);
    expect(a.j.is_correct).toBe(true);
    expect(a.j.points).toBeGreaterThanOrEqual(100);
    expect(a.j.rule).toContain('المبتدأ مرفوع');
    const st = await one(`select public.game_solo_state($1, $2) as j`, [code, token]);
    expect(st.j.step).toBe(1);
    expect(st.j.question.prompt).toBe(QUESTIONS[1].prompt);
  });

  it('الإجابة الغلط بترجّع القاعدة وبتعيد السؤال بعد كام سؤال', async () => {
    await as(null);
    const wrong = await one(`select public.game_solo_answer($1, $2, 3, false) as j`, [code, token]);
    expect(wrong.j.is_correct).toBe(false);
    expect(wrong.j.points).toBe(0);
    expect(wrong.j.requeued).toBe(true);
    expect(wrong.j.correct_option).toBe(1);
    expect(wrong.j.rule).toContain('المفعول به منصوب');
    await as('teacher');
    const player = await one(`select queue, pos from battle_players where token = $1`, [token]);
    expect(player.queue.length).toBe(4); // السؤال رجع للطابور
    expect(player.queue.includes(1)).toBe(true);
  });

  it('اللاعب مايخلصش غير لما يجاوب كل الأسئلة صح', async () => {
    await as(null);
    // نجاوب كل اللي جاي صح لحد ما نخلص
    for (let i = 0; i < 12; i++) {
      const st = await one(`select public.game_solo_state($1, $2) as j`, [code, token]);
      if (st.j.finished) break;
      await one(`select public.game_solo_answer($1, $2, 1, false) as j`, [code, token]);
    }
    const fin = await one(`select public.game_solo_state($1, $2) as j`, [code, token]);
    expect(fin.j.finished).toBe(true);
    expect(fin.j.question).toBeNull();
    expect(fin.j.score).toBeGreaterThan(0);
  });

  it('وقت السؤال لما يخلص السيرفر بيرفض الإجابة وبيعيد السؤال', async () => {
    await as('teacher');
    const c = (await one(`select public.game_create('solo', $1::jsonb, 20, 'وقت', '', '{}'::jsonb) as j`, [JSON.stringify(QUESTIONS)])).j.code;
    await as(null);
    const t = (await one(`select public.game_solo_join($1, 'محمد') as j`, [c])).j.token;
    await db.exec(`reset role; update battle_players set question_started_at = now() - interval '5 minutes' where token = '${t}'`);
    await as(null);
    const a = await one(`select public.game_solo_answer($1, $2, 1, false) as j`, [c, t]);
    expect(a.j.is_correct).toBe(false);
    expect(a.j.points).toBe(0);
  });
});

describe('صانع الألعاب — عجلة الأسئلة', () => {
  let code = '';
  it('المعلم يلف العجلة وتطلع سؤال من غير إجابة', async () => {
    await as('teacher');
    code = (await one(`select public.game_create('wheel', $1::jsonb, 25, 'عجلة', '', '{}'::jsonb) as j`, [JSON.stringify(QUESTIONS)])).j.code;
    const spin = await one(`select public.game_wheel_spin($1) as j`, [code]);
    expect(spin.j.index).toBeGreaterThanOrEqual(0);
    expect(spin.j.index).toBeLessThan(4);
    await as(null);
    const st = await one(`select public.game_wheel_state($1) as j`, [code]);
    expect(st.j.phase).toBe('question');
    expect(st.j.question.correct).toBeUndefined();
    expect(st.j.question.prompt).toBeTruthy();
  });

  it('الزائر مايلفش العجلة، والكشف بيوري القاعدة', async () => {
    await as(null);
    expect(await fails(`select public.game_wheel_spin($1)`, [code])).toBe(true);
    await as('teacher');
    await one(`select public.game_wheel_reveal($1) as j`, [code]);
    await as(null);
    const st = await one(`select public.game_wheel_state($1) as j`, [code]);
    expect(st.j.phase).toBe('reveal');
    expect(st.j.question.correct).toBe(1);
    expect(st.j.question.rule).toBeTruthy();
  });

  it('العجلة بتلف على كل الأسئلة قبل ما تعيد', async () => {
    await as('teacher');
    // فاضل ٣ أسئلة من الأربعة (واحد اتسحب قبل كده)
    const seen = new Set<number>();
    for (let i = 0; i < 3; i++) {
      const spin = await one(`select public.game_wheel_spin($1) as j`, [code]);
      seen.add(spin.j.index);
    }
    expect(seen.size).toBe(3);
    // اللفة الجديدة بتبدأ من الأول وبرضه بترجّع سؤال صالح
    const again = await one(`select public.game_wheel_spin($1) as j`, [code]);
    expect(again.j.index).toBeGreaterThanOrEqual(0);
    expect(again.j.index).toBeLessThan(4);
  });
});

describe('صانع الألعاب — مسابقة الفرق + المراجعة', () => {
  it('الكشف بيوري القاعدة، والمراجعة بترجّع الأسئلة اللي اتغلط فيها', async () => {
    await as('teacher');
    const code = (await one(`select public.game_create('team', $1::jsonb, 40, 'فرق', '', '{}'::jsonb) as j`, [JSON.stringify(QUESTIONS)])).j.code;
    await as(null);
    const t1 = (await one(`select public.battle_join($1, 'سارة', 'a') as j`, [code])).j.token;
    await as('teacher');
    await db.query(`select public.battle_advance($1, 'start')`, [code]);
    await as(null);
    await one(`select public.battle_answer($1, $2, 3) as j`, [code, t1]); // غلط
    await as('teacher');
    await db.query(`select public.battle_advance($1, 'reveal')`, [code]);
    await as(null);
    const st = await one(`select public.battle_state($1, $2) as j`, [code, t1]);
    expect(st.j.question.correct).toBe(1);
    expect(st.j.question.rule).toContain('المبتدأ مرفوع');
    await as('teacher');
    const rev = await one(`select public.game_team_review($1) as j`, [code]);
    expect(rev.j.review.length).toBe(1);
    expect(rev.j.review[0].wrong).toBe(1);
    expect(rev.j.review[0].correct_text).toBe('مبتدأ مرفوع');
  });
});

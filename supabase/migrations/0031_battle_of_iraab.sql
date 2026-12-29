-- ABASS ACADEMY — «معركة الإعراب»: مسابقة حية في الفصل (0031)
-- غرفة بكود على السبورة، الطالب يدخل من موبايله من غير تسجيل دخول، والنتيجة بتتحسب على السيرفر.
-- الأسئلة بتتسحب من بنك الأسئلة المركزي (0028) وبتتحفظ نسخة ثابتة جوّه الغرفة.
-- آمن للتشغيل أكثر من مرة.

-- ١) الغرف
create table if not exists public.battle_rooms (
    id uuid primary key default gen_random_uuid(),
    code text not null unique check (code ~ '^[0-9A-Z]{4,8}$'),
    title text not null default '',
    grade text not null default '',
    lesson_ids uuid[] not null default '{}',
    phase text not null default 'lobby' check (phase in ('lobby', 'question', 'reveal', 'ended')),
    round_index int not null default 0 check (round_index >= 0),
    question_seconds int not null default 25 check (question_seconds between 5 and 180),
    questions jsonb not null default '[]'::jsonb,
    round_started_at timestamptz,
    created_by uuid references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    ended_at timestamptz
);
create index if not exists battle_rooms_created_idx on public.battle_rooms (created_at desc);

-- ٢) اللاعبون: توكن عشوائي بدل تسجيل الدخول، وفريقين
create table if not exists public.battle_players (
    id uuid primary key default gen_random_uuid(),
    room_id uuid not null references public.battle_rooms (id) on delete cascade,
    token text not null unique check (char_length(token) between 24 and 80),
    name text not null check (char_length(name) between 2 and 24),
    team text not null default 'a' check (team in ('a', 'b')),
    joined_at timestamptz not null default now(),
    last_seen_at timestamptz not null default now()
);
create index if not exists battle_players_room_idx on public.battle_players (room_id);
create unique index if not exists battle_players_room_name_uniq on public.battle_players (room_id, lower(btrim(name)));

-- ٣) الإجابات: إجابة واحدة لكل لاعب في كل دور
create table if not exists public.battle_answers (
    room_id uuid not null references public.battle_rooms (id) on delete cascade,
    player_id uuid not null references public.battle_players (id) on delete cascade,
    round_index int not null check (round_index >= 0),
    choice int not null check (choice between 1 and 8),
    is_correct boolean not null default false,
    points int not null default 0 check (points >= 0),
    ms int not null default 0,
    answered_at timestamptz not null default now(),
    primary key (player_id, round_index)
);
create index if not exists battle_answers_round_idx on public.battle_answers (room_id, round_index);

-- ٤) كود الغرفة: ٦ حروف من غير الحروف اللي بتتلخبط (0/O، 1/I)
create or replace function private.battle_new_code() returns text
language plpgsql volatile set search_path = pg_catalog, public, private as $$
declare
    alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    out text := '';
    i int;
begin
    for i in 1..6 loop
        out := out || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    return out;
end $$;

-- ٥) بناء الأسئلة من البنك: أنواع بتتصحح آليًا بس (اختيار من متعدد / صح وخطأ)
create or replace function private.battle_draw_questions(
    p_lesson_ids uuid[],
    p_count int,
    p_include_drafts boolean,
    p_grade text
) returns jsonb
language sql stable set search_path = pg_catalog, public, private as $$
    with pool as (
        select b.id, b.prompt, b.explanation, b.lesson_title, b.correct_option_position,
               b.difficulty, b.branch,
               (select array_agg(o.label order by o.position)
                  from public.question_bank_options o
                 where o.question_id = b.id) as options
          from public.question_bank b
         where b.type in ('mcq', 'true_false')
           and b.correct_option_position is not null
           and (b.status = 'approved' or (p_include_drafts and b.status in ('draft', 'in_review')))
           and (coalesce(array_length(p_lesson_ids, 1), 0) = 0 or b.lesson_id = any (p_lesson_ids))
           and (coalesce(p_grade, '') = '' or b.grade = p_grade)
    ), picked as (
        select * from pool
         where options is not null
           and array_length(options, 1) between 2 and 8
           and correct_option_position <= array_length(options, 1)
         order by random()
         limit greatest(1, least(coalesce(p_count, 10), 40))
    )
    select coalesce(jsonb_agg(jsonb_build_object(
        'bank_id', id,
        'prompt', prompt,
        'options', to_jsonb(options),
        'correct', correct_option_position,
        'explanation', explanation,
        'lesson_title', lesson_title
    )), '[]'::jsonb) from picked
$$;

-- ٦) إنشاء الغرفة (المعلم/الإدارة فقط)
create or replace function public.battle_create(
    p_lesson_ids uuid[] default '{}',
    p_count int default 10,
    p_seconds int default 25,
    p_title text default '',
    p_include_drafts boolean default false,
    p_grade text default ''
) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private, auth as $$
declare
    qs jsonb;
    new_code text;
    room public.battle_rooms;
    tries int := 0;
begin
    if not private.is_staff() then
        raise exception 'إنشاء المسابقة للمعلمين والإدارة فقط.' using errcode = '42501';
    end if;

    qs := private.battle_draw_questions(p_lesson_ids, p_count, coalesce(p_include_drafts, false), coalesce(p_grade, ''));
    if jsonb_array_length(qs) = 0 then
        raise exception 'مفيش أسئلة صالحة في البنك للاختيار ده. الأسئلة لازم تكون من نوع اختيار من متعدد أو صح وخطأ، وفيها إجابة صحيحة محددة، ومعتمدة (أو فعّل «مع الأسئلة تحت المراجعة»).' using errcode = '22023';
    end if;

    loop
        tries := tries + 1;
        new_code := private.battle_new_code();
        exit when not exists (select 1 from public.battle_rooms where code = new_code);
        if tries > 20 then
            raise exception 'تعذر توليد كود فريد، جرّب تاني.';
        end if;
    end loop;

    insert into public.battle_rooms (code, title, grade, lesson_ids, questions, question_seconds, created_by)
    values (
        new_code,
        coalesce(nullif(btrim(p_title), ''), 'معركة الإعراب'),
        coalesce(p_grade, ''),
        coalesce(p_lesson_ids, '{}'),
        qs,
        greatest(5, least(coalesce(p_seconds, 25), 180)),
        auth.uid()
    )
    returning * into room;

    return jsonb_build_object(
        'code', room.code,
        'rounds_total', jsonb_array_length(room.questions),
        'question_seconds', room.question_seconds
    );
end $$;

-- ٧) إدارة الجولات (المعلم/الإدارة فقط): بداية، كشف، التالي، إنهاء
create or replace function public.battle_advance(p_code text, p_action text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private, auth as $$
declare
    room public.battle_rooms;
    total int;
    next_index int;
begin
    if not private.is_staff() then
        raise exception 'إدارة المسابقة للمعلمين والإدارة فقط.' using errcode = '42501';
    end if;

    select * into room from public.battle_rooms where code = upper(btrim(p_code)) for update;
    if not found then
        raise exception 'الكود غير صحيح.' using errcode = '22023';
    end if;

    total := jsonb_array_length(room.questions);

    if p_action = 'start' then
        if room.phase <> 'lobby' then
            raise exception 'المسابقة بدأت بالفعل.' using errcode = '22023';
        end if;
        if total = 0 then
            raise exception 'مفيش أسئلة في الغرفة.' using errcode = '22023';
        end if;
        update public.battle_rooms
           set phase = 'question', round_index = 0, round_started_at = now()
         where id = room.id
        returning * into room;
    elsif p_action = 'reveal' then
        if room.phase <> 'question' then
            raise exception 'مفيش سؤال مفتوح لكشف إجابته.' using errcode = '22023';
        end if;
        update public.battle_rooms set phase = 'reveal' where id = room.id returning * into room;
    elsif p_action = 'next' then
        if room.phase not in ('question', 'reveal') then
            raise exception 'ابدأ المسابقة الأول.' using errcode = '22023';
        end if;
        next_index := room.round_index + 1;
        if next_index >= total then
            update public.battle_rooms
               set phase = 'ended', ended_at = now()
             where id = room.id
            returning * into room;
        else
            update public.battle_rooms
               set phase = 'question', round_index = next_index, round_started_at = now()
             where id = room.id
            returning * into room;
        end if;
    elsif p_action = 'end' then
        update public.battle_rooms
           set phase = 'ended', ended_at = coalesce(ended_at, now())
         where id = room.id
        returning * into room;
    else
        raise exception 'أمر غير معروف.' using errcode = '22023';
    end if;

    return jsonb_build_object('phase', room.phase, 'round_index', room.round_index, 'rounds_total', total);
end $$;

-- ٨) الحالة المشتركة: نفس الشكل للطالب وشاشة الفصل، وبدون الإجابة الصحيحة قبل الكشف
create or replace function private.battle_state_json(p_room public.battle_rooms, p_player_id uuid)
returns jsonb
language sql stable set search_path = pg_catalog, public, private, auth as $$
    with r as (select p_room.*),
    reveal as (select (p_room.phase in ('reveal', 'ended')) as is_revealed),
    q as (select case when jsonb_array_length(p_room.questions) > p_room.round_index
                      then p_room.questions -> p_room.round_index else null end as raw),
    deadline as (
        select case when p_room.round_started_at is null then null
                    else p_room.round_started_at + make_interval(secs => p_room.question_seconds) end as at_ts
    ),
    scores as (
        select a.player_id, coalesce(sum(a.points), 0)::int as score,
               coalesce(bool_or(a.round_index = p_room.round_index), false) as answered_this_round,
               max(a.choice) filter (where a.round_index = p_room.round_index) as choice_this_round,
               bool_or(a.is_correct) filter (where a.round_index = p_room.round_index) as correct_this_round,
               max(a.points) filter (where a.round_index = p_room.round_index) as points_this_round
          from public.battle_answers a
         where a.room_id = p_room.id
         group by a.player_id
    ),
    players as (
        select jsonb_agg(jsonb_build_object(
                   'name', pl.name,
                   'team', pl.team,
                   'score', coalesce(s.score, 0),
                   'answered', coalesce(s.answered_this_round, false)
               ) order by coalesce(s.score, 0) desc, pl.joined_at) as list,
               count(*)::int as total,
               coalesce(sum(case when pl.team = 'a' then coalesce(s.score, 0) else 0 end), 0)::int as team_a,
               coalesce(sum(case when pl.team = 'b' then coalesce(s.score, 0) else 0 end), 0)::int as team_b,
               count(*) filter (where pl.team = 'a')::int as team_a_players,
               count(*) filter (where pl.team = 'b')::int as team_b_players,
               count(*) filter (where coalesce(s.answered_this_round, false))::int as answered
          from public.battle_players pl
          left join scores s on s.player_id = pl.id
         where pl.room_id = p_room.id
    ),
    me as (
        select jsonb_build_object(
                   'name', pl.name,
                   'team', pl.team,
                   'score', coalesce(s.score, 0),
                   'answered', coalesce(s.answered_this_round, false),
                   'choice', s.choice_this_round,
                   'is_correct', s.correct_this_round,
                   'points', coalesce(s.points_this_round, 0)
               ) as json
          from public.battle_players pl
          left join scores s on s.player_id = pl.id
         where pl.id = p_player_id
    ),
    dist as (
        select coalesce(jsonb_agg(cnt order by pos), '[]'::jsonb) as json
          from (
              select o.pos, count(a.player_id)::int as cnt
                from q
                cross join generate_series(1, coalesce(jsonb_array_length(q.raw -> 'options'), 0)) as o(pos)
                left join public.battle_answers a
                       on a.room_id = p_room.id
                      and a.round_index = p_room.round_index
                      and a.choice = o.pos
               group by o.pos
          ) t
    )
    select jsonb_build_object(
        'code', p_room.code,
        'title', p_room.title,
        'phase', p_room.phase,
        'round_index', p_room.round_index,
        'rounds_total', jsonb_array_length(p_room.questions),
        'question_seconds', p_room.question_seconds,
        'seconds_left', case
            when p_room.phase = 'question' and (select at_ts from deadline) is not null
                then greatest(0, ceil(extract(epoch from ((select at_ts from deadline) - now()))))::int
            else 0 end,
        'expired', case
            when p_room.phase = 'question' and (select at_ts from deadline) is not null
                then now() >= (select at_ts from deadline)
            else false end,
        'question', case when p_room.phase = 'lobby' then null else (select case when q.raw is null then null else jsonb_strip_nulls(jsonb_build_object(
            'index', p_room.round_index,
            'prompt', q.raw -> 'prompt',
            'options', q.raw -> 'options',
            'lesson_title', q.raw -> 'lesson_title',
            'correct', case when (select is_revealed from reveal) then q.raw -> 'correct' else null end,
            'explanation', case when (select is_revealed from reveal) then q.raw -> 'explanation' else null end,
            'distribution', case when (select is_revealed from reveal) then (select json from dist) else null end
        )) end from q) end,
        'me', (select json from me),
        'players', coalesce((select list from players), '[]'::jsonb),
        'player_count', coalesce((select total from players), 0),
        'answered_count', coalesce((select answered from players), 0),
        'teams', jsonb_build_object(
            'a', jsonb_build_object('score', coalesce((select team_a from players), 0), 'players', coalesce((select team_a_players from players), 0)),
            'b', jsonb_build_object('score', coalesce((select team_b from players), 0), 'players', coalesce((select team_b_players from players), 0))
        )
    )
$$;

-- ٩) دخول الطالب بالكود: مفيش تسجيل دخول، توكن عشوائي محفوظ على الموبايل
create or replace function public.battle_join(p_code text, p_name text, p_team text default 'a')
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private, auth as $$
declare
    room public.battle_rooms;
    clean_name text := btrim(coalesce(p_name, ''));
    clean_team text := case when lower(coalesce(p_team, 'a')) = 'b' then 'b' else 'a' end;
    token text;
    player public.battle_players;
begin
    select * into room from public.battle_rooms where code = upper(btrim(coalesce(p_code, '')));
    if not found then
        raise exception 'الكود غير صحيح. اتأكد من الكود اللي على السبورة.' using errcode = '22023';
    end if;
    if room.phase = 'ended' then
        raise exception 'المسابقة دي خلصت.' using errcode = '22023';
    end if;
    if char_length(clean_name) < 2 then
        raise exception 'اكتب اسمك (حرفين على الأقل).' using errcode = '22023';
    end if;
    if char_length(clean_name) > 24 then
        raise exception 'الاسم طويل، اكتبه في ٢٤ حرف.' using errcode = '22023';
    end if;
    if (select count(*) from public.battle_players where room_id = room.id) >= 80 then
        raise exception 'الغرفة اتملت (٨٠ لاعب).' using errcode = '22023';
    end if;
    if exists (select 1 from public.battle_players where room_id = room.id and lower(btrim(name)) = lower(clean_name)) then
        raise exception 'الاسم ده مستخدم في الغرفة، اكتب اسم تاني (مثلاً معاه حرف من اسمك).' using errcode = '23505';
    end if;

    token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
    insert into public.battle_players (room_id, token, name, team)
    values (room.id, token, clean_name, clean_team)
    returning * into player;

    return jsonb_build_object(
        'token', player.token,
        'player_id', player.id,
        'name', player.name,
        'team', player.team,
        'code', room.code,
        'phase', room.phase
    );
end $$;

-- ١٠) الحالة للطالب (بالتوكن)
create or replace function public.battle_state(p_code text, p_token text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private, auth as $$
declare
    room public.battle_rooms;
    player public.battle_players;
begin
    select * into room from public.battle_rooms where code = upper(btrim(coalesce(p_code, '')));
    if not found then
        raise exception 'الغرفة مش موجودة.' using errcode = '22023';
    end if;
    select * into player from public.battle_players
     where token = p_token and room_id = room.id;
    if not found then
        raise exception 'مش قادر أتعرف على اللاعب، ادخل بالكود تاني.' using errcode = '28000';
    end if;
    update public.battle_players set last_seen_at = now() where id = player.id;
    return private.battle_state_json(room, player.id);
end $$;

-- ١١) لوحة الفصل (شاشة العرض): نفس الحالة بدون بيانات لاعب معيّن
create or replace function public.battle_board(p_code text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private, auth as $$
declare
    room public.battle_rooms;
begin
    select * into room from public.battle_rooms where code = upper(btrim(coalesce(p_code, '')));
    if not found then
        raise exception 'الغرفة مش موجودة.' using errcode = '22023';
    end if;
    return private.battle_state_json(room, null);
end $$;

-- ١٢) الإجابة: التصحيح على السيرفر، ونقاط أعلى للإجابة الأسرع
create or replace function public.battle_answer(p_code text, p_token text, p_choice int)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private, auth as $$
declare
    room public.battle_rooms;
    player public.battle_players;
    raw jsonb;
    correct_pos int;
    deadline timestamptz;
    left_ms int;
    earned int := 0;
    is_right boolean := false;
    total int;
begin
    select * into room from public.battle_rooms where code = upper(btrim(coalesce(p_code, ''))) for update;
    if not found then
        raise exception 'الغرفة مش موجودة.' using errcode = '22023';
    end if;
    select * into player from public.battle_players where token = p_token and room_id = room.id;
    if not found then
        raise exception 'مش قادر أتعرف على اللاعب، ادخل بالكود تاني.' using errcode = '28000';
    end if;
    if room.phase <> 'question' then
        raise exception 'السؤال مش مفتوح دلوقتي.' using errcode = '22023';
    end if;
    raw := room.questions -> room.round_index;
    if raw is null then
        raise exception 'مفيش سؤال حالي.' using errcode = '22023';
    end if;
    if room.round_started_at is null then
        raise exception 'السؤال لسه ما بدأش.' using errcode = '22023';
    end if;
    deadline := room.round_started_at + make_interval(secs => room.question_seconds);
    if now() >= deadline then
        raise exception 'الوقت خلص.' using errcode = '22023';
    end if;
    if exists (select 1 from public.battle_answers where player_id = player.id and round_index = room.round_index) then
        raise exception 'جاوبت السؤال ده بالفعل.' using errcode = '23505';
    end if;
    if p_choice is null or p_choice < 1 or p_choice > jsonb_array_length(raw -> 'options') then
        raise exception 'اختيار غير صحيح.' using errcode = '22023';
    end if;

    correct_pos := (raw ->> 'correct')::int;
    is_right := p_choice = correct_pos;
    left_ms := greatest(0, floor(extract(epoch from (deadline - now())) * 1000)::int);
    if is_right then
        -- ١٠٠ نقطة للإجابة الصحيحة + حتى ٥٠ نقطة سرعة
        earned := 100 + floor(50.0 * left_ms / (room.question_seconds * 1000))::int;
    end if;

    insert into public.battle_answers (room_id, player_id, round_index, choice, is_correct, points, ms)
    values (room.id, player.id, room.round_index, p_choice, is_right, earned,
            (room.question_seconds * 1000) - left_ms);
    update public.battle_players set last_seen_at = now() where id = player.id;

    select coalesce(sum(points), 0)::int into total from public.battle_answers where player_id = player.id;

    return jsonb_build_object(
        'ok', true,
        'choice', p_choice,
        'is_correct', is_right,
        'points', earned,
        'score', total
    );
end $$;

-- ١٣) الصلاحيات: الجداول مقفولة على الجميع (الوصول كله عن طريق الدوال)، والدوال العامة للزائر
alter table public.battle_rooms enable row level security;
alter table public.battle_players enable row level security;
alter table public.battle_answers enable row level security;

drop policy if exists battle_rooms_staff on public.battle_rooms;
create policy battle_rooms_staff on public.battle_rooms for all to authenticated
    using (private.is_staff()) with check (private.is_staff());

drop policy if exists battle_players_staff on public.battle_players;
create policy battle_players_staff on public.battle_players for all to authenticated
    using (private.is_staff()) with check (private.is_staff());

drop policy if exists battle_answers_staff on public.battle_answers;
create policy battle_answers_staff on public.battle_answers for all to authenticated
    using (private.is_staff()) with check (private.is_staff());

revoke all on public.battle_rooms from anon, authenticated;
revoke all on public.battle_players from anon, authenticated;
revoke all on public.battle_answers from anon, authenticated;

-- المعلمون يقرأون الغرف من الواجهة (القائمة)، والكتابة عن طريق الدوال
grant select on public.battle_rooms to authenticated;
grant select on public.battle_players to authenticated;
grant select on public.battle_answers to authenticated;

revoke all on function private.battle_new_code() from public, anon, authenticated;
revoke all on function private.battle_draw_questions(uuid[], int, boolean, text) from public, anon, authenticated;
revoke all on function private.battle_state_json(public.battle_rooms, uuid) from public, anon, authenticated;

revoke all on function public.battle_create(uuid[], int, int, text, boolean, text) from public, anon;
revoke all on function public.battle_advance(text, text) from public, anon;
revoke all on function public.battle_join(text, text, text) from public;
revoke all on function public.battle_state(text, text) from public;
revoke all on function public.battle_board(text) from public;
revoke all on function public.battle_answer(text, text, int) from public;

grant execute on function public.battle_create(uuid[], int, int, text, boolean, text) to authenticated;
grant execute on function public.battle_advance(text, text) to authenticated;
grant execute on function public.battle_join(text, text, text) to anon, authenticated;
grant execute on function public.battle_state(text, text) to anon, authenticated;
grant execute on function public.battle_board(text) to anon, authenticated;
grant execute on function public.battle_answer(text, text, int) to anon, authenticated;

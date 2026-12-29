set check_function_bodies = off;

-- لو 0031 مش متطبق، اوقف برسالة واضحة بدل أخطاء متتالية
do $$
begin
    if to_regclass('public.battle_rooms') is null then
        raise exception 'شغّل 0031_battle_of_iraab.sql الأول، وبعدها الملف ده.';
    end if;
end $$;

-- ABASS ACADEMY — صانع الألعاب التفاعلية (0032)
-- يبني على طبقة الغرف اللحظية في 0031: نفس الكود، نفس التوكن، نفس الأمان.
-- بيضيف: أنواع الألعاب (فرق / فردي بوقت / عجلة)، أسئلة مخصّصة، وطبقة تعليمية
-- (قاعدة وسبب لكل إجابة، تلميح، تدرّج صعوبة، وإرجاع السؤال اللي اتغلط فيه).
-- آمن للتشغيل أكثر من مرة.

-- ١) نوع اللعبة وإعداداتها
alter table public.battle_rooms
    add column if not exists kind text not null default 'team';
alter table public.battle_rooms
    add column if not exists settings jsonb not null default '{}'::jsonb;

alter table public.battle_rooms drop constraint if exists battle_rooms_kind_check;
alter table public.battle_rooms
    add constraint battle_rooms_kind_check check (kind in ('team', 'solo', 'wheel'));

-- المراحل المستخدمة: lobby → question → reveal → ended (نفس 0031، بدون تغيير القيد)

-- ٢) حالة اللاعب الفردي: طابور أسئلته، موضعه، ووقت بداية سؤاله
alter table public.battle_players add column if not exists queue jsonb not null default '[]'::jsonb;
alter table public.battle_players add column if not exists pos int not null default 0;
alter table public.battle_players add column if not exists question_started_at timestamptz;
alter table public.battle_answers add column if not exists used_hint boolean not null default false;

-- ٣) تطبيع الأسئلة المخصّصة (اللي المعلم بيلصقها أو بيختارها من البنك)
create or replace function private.game_norm_questions(p_questions jsonb)
returns jsonb
language plpgsql immutable set search_path = pg_catalog, public, private as $$
declare
    item jsonb;
    out jsonb := '[]'::jsonb;
    options jsonb;
    prompt text;
    correct int;
    idx int := 0;
begin
    if p_questions is null or jsonb_typeof(p_questions) <> 'array' then
        return '[]'::jsonb;
    end if;

    for item in select * from jsonb_array_elements(p_questions) loop
        prompt := btrim(coalesce(item ->> 'prompt', ''));
        options := coalesce(item -> 'options', '[]'::jsonb);
        if char_length(prompt) < 2 or jsonb_typeof(options) <> 'array' then
            continue;
        end if;
        if jsonb_array_length(options) < 2 or jsonb_array_length(options) > 8 then
            continue;
        end if;
        correct := coalesce(nullif(item ->> 'correct', '')::int, 0);
        if correct < 1 or correct > jsonb_array_length(options) then
            continue;
        end if;
        idx := idx + 1;
        out := out || jsonb_build_array(jsonb_build_object(
            'bank_id', item -> 'bank_id',
            'prompt', prompt,
            'options', options,
            'correct', correct,
            'explanation', coalesce(item ->> 'explanation', ''),
            'rule', coalesce(nullif(item ->> 'rule', ''), coalesce(item ->> 'explanation', '')),
            'hint', coalesce(item ->> 'hint', ''),
            'difficulty', coalesce(nullif(item ->> 'difficulty', ''), 'medium'),
            'lesson_title', coalesce(item ->> 'lesson_title', ''),
            'position', idx
        ));
    end loop;

    return out;
end $$;

-- ٤) إنشاء لعبة من أسئلة مخصّصة (المعلم/الإدارة فقط)
create or replace function public.game_create(
    p_kind text default 'team',
    p_questions jsonb default '[]'::jsonb,
    p_seconds int default 25,
    p_title text default '',
    p_grade text default '',
    p_settings jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private, auth as $$
declare
    qs jsonb;
    new_code text;
    room public.battle_rooms;
    tries int := 0;
    kind text := case when coalesce(p_kind, 'team') in ('team', 'solo', 'wheel') then coalesce(p_kind, 'team') else 'team' end;
begin
    if not private.is_staff() then
        raise exception 'إنشاء الألعاب للمعلمين والإدارة فقط.' using errcode = '42501';
    end if;

    qs := private.game_norm_questions(p_questions);
    if jsonb_array_length(qs) = 0 then
        raise exception 'مفيش أسئلة صالحة. كل سؤال لازم نص، واختيارين على الأقل، وتحديد الإجابة الصحيحة.' using errcode = '22023';
    end if;

    -- تدرّج الصعوبة: الأسئلة بتتخزن من الأسهل للأصعب
    select coalesce(jsonb_agg(x order by case coalesce(x ->> 'difficulty', 'medium')
                                            when 'easy' then 1 when 'hard' then 3 else 2 end, ord), '[]'::jsonb)
      into qs
      from jsonb_array_elements(qs) with ordinality as t(x, ord);

    loop
        tries := tries + 1;
        new_code := private.battle_new_code();
        exit when not exists (select 1 from public.battle_rooms where code = new_code);
        if tries > 20 then
            raise exception 'تعذر توليد كود فريد، جرّب تاني.';
        end if;
    end loop;

    insert into public.battle_rooms (code, title, grade, kind, questions, question_seconds, settings, phase, created_by)
    values (
        new_code,
        coalesce(nullif(btrim(p_title), ''), case kind when 'solo' then 'تحدي الوقت' when 'wheel' then 'عجلة الأسئلة' else 'مسابقة فرق' end),
        coalesce(p_grade, ''),
        kind,
        qs,
        greatest(5, least(coalesce(p_seconds, 25), 180)),
        coalesce(p_settings, '{}'::jsonb),
        case when kind = 'wheel' then 'lobby' else 'lobby' end,
        auth.uid()
    )
    returning * into room;

    return jsonb_build_object('code', room.code, 'kind', room.kind, 'rounds_total', jsonb_array_length(room.questions), 'question_seconds', room.question_seconds);
end $$;

-- ٥) سحب الأسئلة من البنك مع القاعدة والتلميح (الطبقة التعليمية)
create or replace function private.battle_draw_questions(
    p_lesson_ids uuid[],
    p_count int,
    p_include_drafts boolean,
    p_grade text
) returns jsonb
language sql stable set search_path = pg_catalog, public, private as $$
    with pool as (
        select b.id, b.prompt, b.explanation, b.lesson_title, b.correct_option_position,
               b.difficulty, b.branch, b.skill,
               (select array_agg(o.label order by o.position) from public.question_bank_options o where o.question_id = b.id) as options,
               (select count(*)::int from public.question_bank_options o where o.question_id = b.id) as option_count,
               (select min(o.position) from public.question_bank_options o where o.question_id = b.id) as min_position,
               (select max(o.position) from public.question_bank_options o where o.question_id = b.id) as max_position
          from public.question_bank b
         where b.type in ('mcq', 'true_false')
           and b.correct_option_position is not null
           and (b.status = 'approved' or (p_include_drafts and b.status in ('draft', 'in_review')))
           and (coalesce(array_length(p_lesson_ids, 1), 0) = 0 or b.lesson_id = any (p_lesson_ids))
           and (coalesce(p_grade, '') = '' or b.grade = p_grade)
    ), picked as (
        select * from pool
         where options is not null and option_count between 2 and 8
           and min_position = 1 and max_position = option_count
           and correct_option_position between 1 and option_count
         order by random()
         limit greatest(1, least(coalesce(p_count, 10), 40))
    )
    select coalesce(jsonb_agg(jsonb_build_object(
        'bank_id', id,
        'prompt', prompt,
        'options', to_jsonb(options),
        'correct', correct_option_position,
        'explanation', explanation,
        'rule', explanation,
        'hint', case when coalesce(skill, '') <> '' then 'فكّر في: ' || skill
                     when coalesce(lesson_title, '') <> '' then 'راجع درس: ' || lesson_title
                     else '' end,
        'difficulty', difficulty,
        'lesson_title', lesson_title
    )), '[]'::jsonb) from picked
$$;

create or replace function public.game_draw_from_bank(
    p_kind text default 'team',
    p_lesson_ids uuid[] default '{}',
    p_count int default 10,
    p_seconds int default 25,
    p_title text default '',
    p_include_drafts boolean default false,
    p_grade text default '',
    p_settings jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private, auth as $$
declare
    qs jsonb;
    new_code text;
    room public.battle_rooms;
    tries int := 0;
    kind text := case when coalesce(p_kind, 'team') in ('team', 'solo', 'wheel') then coalesce(p_kind, 'team') else 'team' end;
begin
    if not private.is_staff() then
        raise exception 'إنشاء الألعاب للمعلمين والإدارة فقط.' using errcode = '42501';
    end if;

    qs := private.battle_draw_questions(p_lesson_ids, p_count, coalesce(p_include_drafts, false), coalesce(p_grade, ''));
    if jsonb_array_length(qs) = 0 then
        raise exception 'مفيش أسئلة صالحة في البنك للاختيار ده. جرّب درس تاني أو فعّل «مع الأسئلة تحت المراجعة».' using errcode = '22023';
    end if;

    -- تدرّج الصعوبة: الأسئلة بتتخزن من الأسهل للأصعب
    select coalesce(jsonb_agg(x order by case coalesce(x ->> 'difficulty', 'medium')
                                            when 'easy' then 1 when 'hard' then 3 else 2 end, ord), '[]'::jsonb)
      into qs
      from jsonb_array_elements(qs) with ordinality as t(x, ord);

    loop
        tries := tries + 1;
        new_code := private.battle_new_code();
        exit when not exists (select 1 from public.battle_rooms where code = new_code);
        if tries > 20 then
            raise exception 'تعذر توليد كود فريد، جرّب تاني.';
        end if;
    end loop;

    insert into public.battle_rooms (code, title, grade, kind, questions, question_seconds, settings, created_by)
    values (
        new_code,
        coalesce(nullif(btrim(p_title), ''), case kind when 'solo' then 'تحدي الوقت' when 'wheel' then 'عجلة الأسئلة' else 'مسابقة فرق' end),
        coalesce(p_grade, ''),
        kind,
        qs,
        greatest(5, least(coalesce(p_seconds, 25), 180)),
        coalesce(p_settings, '{}'::jsonb),
        auth.uid()
    )
    returning * into room;

    return jsonb_build_object('code', room.code, 'kind', room.kind, 'rounds_total', jsonb_array_length(room.questions), 'question_seconds', room.question_seconds);
end $$;

-- ٦) سؤال واحد للعرض مع الطبقة التعليمية
create or replace function private.game_question_view(p_raw jsonb, p_reveal boolean)
returns jsonb
language sql immutable set search_path = pg_catalog, public, private as $$
    select case when p_raw is null then null else jsonb_strip_nulls(jsonb_build_object(
        'prompt', p_raw -> 'prompt',
        'options', p_raw -> 'options',
        'lesson_title', p_raw -> 'lesson_title',
        'difficulty', p_raw -> 'difficulty',
        'hint', case when p_reveal then null else nullif(p_raw ->> 'hint', '') end,
        'correct', case when p_reveal then p_raw -> 'correct' else null end,
        'explanation', case when p_reveal then nullif(p_raw ->> 'explanation', '') else null end,
        'rule', case when p_reveal then nullif(p_raw ->> 'rule', '') else null end
    )) end
$$;

-- ٧) الفردي: دخول يبني طابور الأسئلة (سهل → متقدم) ويبدأ أول سؤال
create or replace function public.game_solo_join(p_code text, p_name text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private, auth as $$
declare
    room public.battle_rooms;
    player public.battle_players;
    clean_name text := btrim(coalesce(p_name, ''));
    token text;
    order_list jsonb;
begin
    select * into room from public.battle_rooms where code = upper(btrim(coalesce(p_code, '')));
    if not found then
        raise exception 'الكود غير صحيح.' using errcode = '22023';
    end if;
    if room.kind <> 'solo' then
        raise exception 'اللعبة دي مش تحدي فردي.' using errcode = '22023';
    end if;
    if room.phase = 'ended' then
        raise exception 'اللعبة دي خلصت.' using errcode = '22023';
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
        raise exception 'الاسم ده مستخدم، اكتب اسم تاني.' using errcode = '23505';
    end if;

    select coalesce(jsonb_agg(idx order by rank_order, idx), '[]'::jsonb) into order_list
      from (
          select (ordinality - 1) as idx,
                 case coalesce(q ->> 'difficulty', 'medium') when 'easy' then 1 when 'hard' then 3 else 2 end as rank_order
            from jsonb_array_elements(room.questions) with ordinality as t(q, ordinality)
      ) s;

    token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
    insert into public.battle_players (room_id, token, name, team, queue, pos, question_started_at)
    values (room.id, token, clean_name, 'a', order_list, 0, now())
    returning * into player;

    update public.battle_rooms
       set phase = 'question', settings = coalesce(settings, '{}'::jsonb) || jsonb_build_object('started_at', now())
     where id = room.id and phase = 'lobby';

    return jsonb_build_object(
        'token', player.token,
        'player_id', player.id,
        'name', player.name,
        'team', player.team,
        'code', room.code,
        'phase', room.phase,
        'kind', room.kind,
        'total', jsonb_array_length(order_list)
    );
end $$;

-- ٨) حالة اللاعب الفردي
create or replace function public.game_solo_state(p_code text, p_token text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private, auth as $$
declare
    room public.battle_rooms;
    player public.battle_players;
    total int;
    score int;
    answered int;
    current_index int;
    raw jsonb;
    started timestamptz;
    deadline timestamptz;
begin
    select * into room from public.battle_rooms where code = upper(btrim(coalesce(p_code, '')));
    if not found then
        raise exception 'اللعبة مش موجودة.' using errcode = '22023';
    end if;
    select * into player from public.battle_players where token = p_token and room_id = room.id;
    if not found then
        raise exception 'مش قادر أتعرف على اللاعب، ادخل بالكود تاني.' using errcode = '28000';
    end if;

    total := jsonb_array_length(player.queue);
    select coalesce(sum(points), 0)::int, count(*)::int into score, answered
      from public.battle_answers where player_id = player.id;
    current_index := (player.queue ->> player.pos)::int;
    raw := case when current_index is null then null else room.questions -> current_index end;
    started := player.question_started_at;
    deadline := case when started is null then null else started + make_interval(secs => room.question_seconds) end;

    update public.battle_players set last_seen_at = now() where id = player.id;

    return jsonb_build_object(
        'kind', 'solo',
        'code', room.code,
        'title', room.title,
        'phase', room.phase,
        'score', score,
        'answered', answered,
        'step', player.pos,
        'total', total,
        'question_seconds', room.question_seconds,
        'seconds_left', case when deadline is null then 0 else greatest(0, ceil(extract(epoch from (deadline - now()))))::int end,
        'finished', player.pos >= total,
        'me', jsonb_build_object('name', player.name, 'score', score),
        'question', case when player.pos >= total then null else private.game_question_view(raw, false) end
    );
end $$;

-- ٩) التلميح: بيقلّل مكافأة السرعة للنص، ومش بياخد من النقاط الأساسية
create or replace function public.game_solo_hint(p_code text, p_token text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private, auth as $$
declare
    room public.battle_rooms;
    player public.battle_players;
    current_index int;
    raw jsonb;
begin
    select * into room from public.battle_rooms where code = upper(btrim(coalesce(p_code, '')));
    select * into player from public.battle_players where token = p_token and room_id = room.id;
    if not found then
        raise exception 'مش قادر أتعرف على اللاعب.' using errcode = '28000';
    end if;
    current_index := (player.queue ->> player.pos)::int;
    if current_index is null then
        raise exception 'خلصت كل الأسئلة.' using errcode = '22023';
    end if;
    raw := room.questions -> current_index;
    return jsonb_build_object(
        'hint', coalesce(nullif(raw ->> 'hint', ''), nullif(raw ->> 'rule', ''), 'شيل اختيارين غلط، وفكّر في القاعدة.'),
        'rule', nullif(raw ->> 'rule', '')
    );
end $$;

-- ١٠) الإجابة الفردية: تصحيح + قاعدة وسبب + إرجاع السؤال اللي اتغلط فيه
create or replace function public.game_solo_answer(p_code text, p_token text, p_choice int, p_used_hint boolean default false)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private, auth as $$
declare
    room public.battle_rooms;
    player public.battle_players;
    v_index int;
    v_raw jsonb;
    v_correct int;
    v_right boolean;
    v_deadline timestamptz;
    v_left_ms int;
    v_earned int := 0;
    v_score int;
    v_queue jsonb;
    v_pos int;
    v_requeue int;
begin
    select * into room from public.battle_rooms where code = upper(btrim(coalesce(p_code, ''))) for update;
    if not found then
        raise exception 'اللعبة مش موجودة.' using errcode = '22023';
    end if;
    select * into player from public.battle_players where token = p_token and room_id = room.id;
    if not found then
        raise exception 'مش قادر أتعرف على اللاعب.' using errcode = '28000';
    end if;
    if room.phase = 'ended' then
        raise exception 'اللعبة خلصت.' using errcode = '22023';
    end if;

    v_queue := player.queue;
    v_pos := player.pos;
    if v_pos >= jsonb_array_length(v_queue) then
        raise exception 'خلصت كل الأسئلة.' using errcode = '22023';
    end if;
    v_index := (v_queue ->> v_pos)::int;
    v_raw := room.questions -> v_index;

    v_deadline := player.question_started_at + make_interval(secs => room.question_seconds);
    v_left_ms := greatest(0, floor(extract(epoch from (v_deadline - now())) * 1000)::int);

    if now() > v_deadline then
        v_right := false;
        v_earned := 0;
    else
        v_correct := (v_raw ->> 'correct')::int;
        v_right := coalesce(p_choice, 0) = v_correct;
        if v_right then
            v_earned := 100 + floor((case when coalesce(p_used_hint, false) then 25.0 else 50.0 end) * v_left_ms / (room.question_seconds * 1000))::int;
        end if;
    end if;

    insert into public.battle_answers (room_id, player_id, round_index, choice, is_correct, points, ms, used_hint)
    values (room.id, player.id, v_pos, coalesce(p_choice, 1), v_right, v_earned,
            greatest(0, room.question_seconds * 1000 - v_left_ms), coalesce(p_used_hint, false));

    if v_right then
        update public.battle_players
           set pos = v_pos + 1, question_started_at = now(), last_seen_at = now()
         where id = player.id;
    else
        -- السؤال اللي اتغلط فيه بيرجع بعد ٣ أسئلة
        v_queue := (v_queue - v_pos) || jsonb_build_array(v_index);
        v_requeue := least(v_pos + 4, jsonb_array_length(v_queue) - 1);
        v_queue := v_queue - v_requeue;
        v_queue := jsonb_insert(v_queue, array[v_requeue::text], to_jsonb(v_index), true);
        update public.battle_players
           set queue = v_queue, pos = v_pos + 1, question_started_at = now(), last_seen_at = now()
         where id = player.id;
    end if;

    select coalesce(sum(points), 0)::int into v_score from public.battle_answers where player_id = player.id;

    return jsonb_build_object(
        'is_correct', v_right,
        'points', v_earned,
        'score', v_score,
        'correct_option', (v_raw ->> 'correct')::int,
        'rule', coalesce(nullif(v_raw ->> 'rule', ''), nullif(v_raw ->> 'explanation', ''), ''),
        'explanation', coalesce(v_raw ->> 'explanation', ''),
        'requeued', not v_right,
        'finished', (v_pos + 1) >= jsonb_array_length(v_queue)
    );
end $$;

-- ١١) العجلة: حالة العرض للفصل
create or replace function public.game_wheel_state(p_code text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private, auth as $$
declare
    room public.battle_rooms;
    total int;
    picked jsonb;
    raw jsonb;
begin
    select * into room from public.battle_rooms where code = upper(btrim(coalesce(p_code, '')));
    if not found then
        raise exception 'اللعبة مش موجودة.' using errcode = '22023';
    end if;
    if room.kind <> 'wheel' then
        raise exception 'اللعبة دي مش عجلة.' using errcode = '22023';
    end if;
    total := jsonb_array_length(room.questions);
    picked := coalesce(room.settings -> 'picked', '[]'::jsonb);
    raw := case when room.phase in ('question', 'reveal') then room.questions -> room.round_index else null end;

    return jsonb_build_object(
        'kind', 'wheel',
        'code', room.code,
        'title', room.title,
        'phase', room.phase,
        'picked_count', jsonb_array_length(picked),
        'total', total,
        'question', case when raw is null then null else private.game_question_view(raw, room.phase = 'reveal') end
    );
end $$;

-- ١٢) لف العجلة (المعلم): سؤال عشوائي لسه ما اتسحبش
create or replace function public.game_wheel_spin(p_code text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private, auth as $$
declare
    room public.battle_rooms;
    total int;
    picked jsonb;
    remaining int[];
    pick int;
begin
    if not private.is_staff() then
        raise exception 'إدارة اللعبة للمعلمين والإدارة فقط.' using errcode = '42501';
    end if;
    select * into room from public.battle_rooms where code = upper(btrim(coalesce(p_code, ''))) for update;
    if not found then
        raise exception 'اللعبة مش موجودة.' using errcode = '22023';
    end if;
    if room.kind <> 'wheel' then
        raise exception 'اللعبة دي مش عجلة.' using errcode = '22023';
    end if;

    total := jsonb_array_length(room.questions);
    picked := coalesce(room.settings -> 'picked', '[]'::jsonb);
    select array_agg(i) into remaining
      from generate_series(0, total - 1) as i
     where not picked @> to_jsonb(i);

    if remaining is null or array_length(remaining, 1) = 0 then
        -- لفينا كل الأسئلة: نبدأ دورة جديدة
        picked := '[]'::jsonb;
        select array_agg(i) into remaining from generate_series(0, total - 1) as i;
    end if;

    pick := remaining[1 + floor(random() * array_length(remaining, 1))::int];

    update public.battle_rooms
       set phase = 'question',
           round_index = pick,
           settings = coalesce(settings, '{}'::jsonb) || jsonb_build_object('picked', picked || to_jsonb(pick))
     where id = room.id;

    return jsonb_build_object('index', pick, 'remaining', total - jsonb_array_length(picked) - 1);
end $$;

create or replace function public.game_wheel_reveal(p_code text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private, auth as $$
declare
    room public.battle_rooms;
begin
    if not private.is_staff() then
        raise exception 'إدارة اللعبة للمعلمين والإدارة فقط.' using errcode = '42501';
    end if;
    update public.battle_rooms
       set phase = 'reveal'
     where code = upper(btrim(coalesce(p_code, '')))
       and kind = 'wheel'
       and phase = 'question'
    returning * into room;
    if not found then
        raise exception 'مفيش سؤال مفتوح.' using errcode = '22023';
    end if;
    return jsonb_build_object('phase', room.phase, 'round_index', room.round_index);
end $$;

-- ١٣) لوحة الفرق: نضيف ملخّص المراجعة (الأسئلة اللي الفصل غلط فيها)
create or replace function public.game_team_review(p_code text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private, auth as $$
declare
    room public.battle_rooms;
    out jsonb;
begin
    if not private.is_staff() then
        raise exception 'المراجعة للمعلمين والإدارة فقط.' using errcode = '42501';
    end if;
    select * into room from public.battle_rooms where code = upper(btrim(coalesce(p_code, '')));
    if not found then
        raise exception 'اللعبة مش موجودة.' using errcode = '22023';
    end if;

    select coalesce(jsonb_agg(jsonb_build_object(
               'prompt', q ->> 'prompt',
               'correct', (q ->> 'correct')::int,
               'correct_text', (q -> 'options') ->> ((q ->> 'correct')::int - 1),
               'rule', coalesce(nullif(q ->> 'rule', ''), q ->> 'explanation', ''),
               'wrong', coalesce(w.wrong, 0)
           ) order by coalesce(w.wrong, 0) desc), '[]'::jsonb) into out
      from jsonb_array_elements(room.questions) with ordinality as t(q, ordinality)
      left join (
          select round_index, count(*) filter (where not is_correct) as wrong
            from public.battle_answers
           where room_id = room.id
           group by round_index
      ) w on w.round_index = (t.ordinality - 1)
     where coalesce(w.wrong, 0) > 0;

    return jsonb_build_object('review', out);
end $$;

-- ١٤) الصلاحيات
revoke all on function private.game_norm_questions(jsonb) from public, anon, authenticated;
revoke all on function private.game_question_view(jsonb, boolean) from public, anon, authenticated;
revoke all on function public.game_create(text, jsonb, int, text, text, jsonb) from public, anon;
revoke all on function public.game_draw_from_bank(text, uuid[], int, int, text, boolean, text, jsonb) from public, anon;
revoke all on function public.game_solo_join(text, text) from public;
revoke all on function public.game_solo_state(text, text) from public;
revoke all on function public.game_solo_hint(text, text) from public;
revoke all on function public.game_solo_answer(text, text, int, boolean) from public;
revoke all on function public.game_wheel_state(text) from public;
revoke all on function public.game_wheel_spin(text) from public;
revoke all on function public.game_wheel_reveal(text) from public;
revoke all on function public.game_team_review(text) from public, anon;

grant execute on function public.game_create(text, jsonb, int, text, text, jsonb) to authenticated;
grant execute on function public.game_draw_from_bank(text, uuid[], int, int, text, boolean, text, jsonb) to authenticated;
grant execute on function public.game_solo_join(text, text) to anon, authenticated;
grant execute on function public.game_solo_state(text, text) to anon, authenticated;
grant execute on function public.game_solo_hint(text, text) to anon, authenticated;
grant execute on function public.game_solo_answer(text, text, int, boolean) to anon, authenticated;
grant execute on function public.game_wheel_state(text) to anon, authenticated;
grant execute on function public.game_wheel_spin(text) to authenticated;
grant execute on function public.game_wheel_reveal(text) to authenticated;
grant execute on function public.game_team_review(text) to authenticated;


-- ١٥) الحالة المشتركة مع الطبقة التعليمية (قاعدة وتلميح) للمسابقات والفرق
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
            'rule', case when (select is_revealed from reveal) then coalesce(q.raw -> 'rule', q.raw -> 'explanation') else null end,
            'hint', case when (select is_revealed from reveal) then null else nullif(q.raw ->> 'hint', '') end,
            'difficulty', q.raw -> 'difficulty',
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

-- ١٦) بحث سريع بالكود: نوع اللعبة وحالتها (للزائر قبل الدخول)
create or replace function public.game_lookup(p_code text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private, auth as $$
declare
    room public.battle_rooms;
begin
    select * into room from public.battle_rooms where code = upper(btrim(coalesce(p_code, '')));
    if not found then
        raise exception 'الكود غير صحيح. اتأكد من الكود اللي على السبورة.' using errcode = '22023';
    end if;
    return jsonb_build_object(
        'code', room.code,
        'kind', room.kind,
        'title', room.title,
        'phase', room.phase,
        'rounds_total', jsonb_array_length(room.questions),
        'question_seconds', room.question_seconds
    );
end $$;

revoke all on function public.game_lookup(text) from public;
grant execute on function public.game_lookup(text) to anon, authenticated;

-- ١٧) لوحة متابعة التحدي الفردي (المعلم): مين وصل فين وكام نقطة
create or replace function public.game_solo_board(p_code text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private, auth as $$
declare
    room public.battle_rooms;
    out jsonb;
begin
    if not private.is_staff() then
        raise exception 'المتابعة للمعلمين والإدارة فقط.' using errcode = '42501';
    end if;
    select * into room from public.battle_rooms where code = upper(btrim(coalesce(p_code, '')));
    if not found then
        raise exception 'اللعبة مش موجودة.' using errcode = '22023';
    end if;

    select coalesce(jsonb_agg(jsonb_build_object(
               'name', p.name,
               'score', coalesce(s.score, 0),
               'answered', coalesce(s.answered, 0),
               'step', p.pos,
               'total', jsonb_array_length(p.queue),
               'finished', p.pos >= jsonb_array_length(p.queue)
           ) order by coalesce(s.score, 0) desc, p.joined_at), '[]'::jsonb) into out
      from public.battle_players p
      left join (
          select player_id, sum(points)::int as score, count(*)::int as answered
            from public.battle_answers
           where room_id = room.id
           group by player_id
      ) s on s.player_id = p.id
     where p.room_id = room.id;

    return jsonb_build_object(
        'code', room.code,
        'title', room.title,
        'kind', room.kind,
        'phase', room.phase,
        'total', jsonb_array_length(room.questions),
        'players', out
    );
end $$;

revoke all on function public.game_solo_board(text) from public, anon;
grant execute on function public.game_solo_board(text) to authenticated;

reset check_function_bodies;

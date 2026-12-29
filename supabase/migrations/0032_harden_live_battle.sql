-- ABASS ACADEMY 0032: harden live battle privacy, polling load, and option ordering.

create or replace function private.battle_draw_questions(
    p_lesson_ids uuid[], p_count int, p_include_drafts boolean, p_grade text
) returns jsonb
language sql stable
set search_path = pg_catalog, public, private
as $$
    with pool as (
        select b.id, b.prompt, b.explanation, b.lesson_title, b.correct_option_position,
               b.difficulty, b.branch,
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
        'bank_id', id, 'prompt', prompt, 'options', to_jsonb(options),
        'correct', correct_option_position, 'explanation', explanation, 'lesson_title', lesson_title
    )), '[]'::jsonb) from picked
$$;

create or replace function public.battle_join(p_code text, p_name text, p_team text default 'a')
returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
    room public.battle_rooms;
    clean_name text := btrim(coalesce(p_name, ''));
    clean_team text := case when lower(coalesce(p_team, 'a')) = 'b' then 'b' else 'a' end;
    token text;
    player public.battle_players;
begin
    select * into room from public.battle_rooms
     where code = upper(btrim(coalesce(p_code, ''))) for update;
    if not found then raise exception 'الكود غير صحيح. اتأكد من الكود اللي على السبورة.' using errcode = '22023'; end if;
    if room.phase <> 'lobby' then raise exception 'المسابقة بدأت بالفعل، تم إغلاق دخول لاعبين جدد.' using errcode = '22023'; end if;
    if char_length(clean_name) < 2 then raise exception 'اكتب اسمك (حرفين على الأقل).' using errcode = '22023'; end if;
    if char_length(clean_name) > 24 then raise exception 'الاسم طويل، اكتبه في ٢٤ حرف.' using errcode = '22023'; end if;
    if (select count(*) from public.battle_players where room_id = room.id) >= 80 then
        raise exception 'الغرفة اتملت (٨٠ لاعب).' using errcode = '22023';
    end if;
    if exists (select 1 from public.battle_players where room_id = room.id and lower(btrim(name)) = lower(clean_name)) then
        raise exception 'الاسم ده مستخدم في الغرفة، اكتب اسم تاني.' using errcode = '23505';
    end if;
    token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
    insert into public.battle_players (room_id, token, name, team)
    values (room.id, token, clean_name, clean_team) returning * into player;
    return jsonb_build_object('token', player.token, 'player_id', player.id, 'name', player.name,
                              'team', player.team, 'code', room.code, 'phase', room.phase);
end
$$;

create or replace function public.battle_state(p_code text, p_token text)
returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
    room public.battle_rooms;
    player public.battle_players;
    result jsonb;
begin
    select * into room from public.battle_rooms where code = upper(btrim(coalesce(p_code, '')));
    if not found then raise exception 'الغرفة مش موجودة.' using errcode = '22023'; end if;
    select * into player from public.battle_players where token = p_token and room_id = room.id;
    if not found then raise exception 'مش قادر أتعرف على اللاعب، ادخل بالكود تاني.' using errcode = '28000'; end if;
    update public.battle_players set last_seen_at = now()
     where id = player.id and last_seen_at < now() - interval '30 seconds';
    result := private.battle_state_json(room, player.id) - 'players';
    return result;
end
$$;

create or replace function public.battle_board(p_code text)
returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
    room public.battle_rooms;
    result jsonb;
begin
    select * into room from public.battle_rooms where code = upper(btrim(coalesce(p_code, '')));
    if not found then raise exception 'الغرفة مش موجودة.' using errcode = '22023'; end if;
    result := private.battle_state_json(room, null);
    if not private.is_staff() then result := result - 'players'; end if;
    return result;
end
$$;

revoke all on function public.battle_join(text, text, text) from public;
revoke all on function public.battle_state(text, text) from public;
revoke all on function public.battle_board(text) from public;
grant execute on function public.battle_join(text, text, text) to anon, authenticated;
grant execute on function public.battle_state(text, text) to anon, authenticated;
grant execute on function public.battle_board(text) to anon, authenticated;

-- Two bounded owner reads. Forward-only (QG-10): no applied migration is edited. Authorization is unchanged (ADR-009,
-- QG-13): both are invoker reads, so the row-level security of the reads they replace decides.

-- C-ST-53 (F-096): the heaviest counted set of each of the p_count most recently trained exercises that have one, for the
-- personal-records widget, which before read every session of each exercise. Counted sets and ties follow C-ST-28
-- (exerciseRecords): not excluded from comparison, load above 0, compared in kilograms (1 lb = 0.45359237 kg), a tie
-- keeps the earlier set. Most recently trained first: newest session (date, then confirmation time, D-350), then set
-- order in it. Own rows only (BR-025, D-500).
create function public.strength_recent_records(p_count integer)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select case when p_count < 0 then
    jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'invalid', 'field', 'count', 'code', 'negative'))
  else (
    with mine as (
      select t.id as set_id, t.exercise_id, t.position, t.load_value, t.load_unit, t.excluded_from_comparison,
        s.id as session_id, s.session_date, s.confirmed_at
      from public.strength_sessions s
      join public.strength_sets t on t.session_id = s.id and t.client_id = s.client_id
      where s.client_id = (select auth.uid()) and s.deleted_at is null
    ), heaviest as (
      select distinct on (exercise_id) exercise_id, set_id, session_id, session_date, load_value, load_unit
      from mine
      where not excluded_from_comparison and load_value > 0
      order by exercise_id, case load_unit when 'lb' then load_value * 0.45359237 else load_value end desc,
        session_date, confirmed_at, position
    ), latest as (
      select distinct on (exercise_id) exercise_id, session_date, confirmed_at, session_id, position
      from mine
      order by exercise_id, session_date desc, confirmed_at desc, session_id, position
    )
    select coalesce(jsonb_agg(x.j order by x.session_date desc, x.confirmed_at desc, x.session_id, x.position),
      '[]'::jsonb)
    from (
      select l.session_date, l.confirmed_at, l.session_id, l.position,
        jsonb_build_object('exerciseId', h.exercise_id, 'sessionId', h.session_id, 'sessionDate', h.session_date,
          'setId', h.set_id, 'loadValue', h.load_value::text, 'loadUnit', h.load_unit) as j
      from latest l join heaviest h on h.exercise_id = l.exercise_id
      order by l.session_date desc, l.confirmed_at desc, l.session_id, l.position
      limit case when p_count >= 0 then p_count end
    ) x) end;
$$;

-- C-CH-24: how many trainer notes the caller can read on each of the sessions, never their text. The same view as
-- C-CH-03 listSessionNotes, so the same rows are counted; a session with none has no entry.
create function public.coaching_session_note_counts(p_session_ids uuid[])
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('sessionId', c.session_id, 'noteCount', c.n)), '[]'::jsonb)
  from (
    select v.session_id, count(*)::integer as n
    from public.coaching_session_notes_view v
    where v.session_id = any(p_session_ids)
    group by v.session_id
  ) c;
$$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.strength_recent_records(integer) to authenticated;
grant execute on function public.coaching_session_note_counts(uuid[]) to authenticated;

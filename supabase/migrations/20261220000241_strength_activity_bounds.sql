-- Bounds on activity entries (Task 84; PF-034 Exercise, steps and activity logging). Source: owner decision D-514
-- (2026-12-15, "Limits + one value required"): `kind` stays the client's free, non-blank text and is at most 200
-- characters; `note` is at most 2,000 characters; an entry has at least one of duration, distance or steps. Counted as
-- characters (code points, char_length) of the stored, trimmed text, as D-510 and 20261220000110_coaching_text_bounds.
-- PA-021 option (a) (question 68): a constraint over existing rows is additive and cites ADR-012 when no existing row
-- breaks it, checked first; PA-005 (question 53): no ADR of its own. Forward-only (QG-10): the applied
-- 20261220000220 is not edited. The shared validator of strength_log_activity and strength_revise_activity is replaced
-- with the same signature, so both commands answer the new typed errors with no change of their own; ownership, the
-- receipt, the base revision and the read policy are unchanged.
--
-- New answers, refused and never clamped (ADR-012): Invalid { field: 'kind', code: 'too_long' },
-- Invalid { field: 'note', code: 'too_long' }, Invalid { field: 'measures', code: 'required' } when duration, distance
-- and steps are all absent or null. Existing rows are unchanged: the guard below stops the migration when a stored
-- row (live or soft-deleted) breaks a new check, which needs an ADR (stop condition 7.2 items 1 and 2).

do $$
begin
  if exists (select 1 from public.strength_activity_entries where char_length(kind) > 200) then
    raise exception 'strength_activity_entries has a kind over 200 characters: an ADR is needed (PA-021, D-514)';
  end if;
  if exists (select 1 from public.strength_activity_entries where char_length(note) > 2000) then
    raise exception 'strength_activity_entries has a note over 2000 characters: an ADR is needed (PA-021, D-514)';
  end if;
  if exists (select 1 from public.strength_activity_entries
              where num_nonnulls(duration_seconds, distance_m, steps) = 0) then
    raise exception 'strength_activity_entries has a row with no duration, distance or steps (PA-021, D-514)';
  end if;
end $$;

alter table public.strength_activity_entries
  add constraint strength_activity_entries_kind_max check (char_length(kind) <= 200),                     -- D-514
  add constraint strength_activity_entries_note_max check (note is null or char_length(note) <= 2000),     -- D-514
  add constraint strength_activity_entries_one_measure
    check (num_nonnulls(duration_seconds, distance_m, steps) >= 1);                                         -- D-514

-- The checks shared by log and revise: as 20261220000220, plus the three bounds of D-514. The lengths are those of the
-- text the commands store (NFC-normalized, trimmed).
create or replace function private.strength_activity_invalid(p_entry jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare v_err jsonb; v_field text;
begin
  if jsonb_typeof(p_entry) is distinct from 'object' then
    return jsonb_build_object('field', 'activityDate', 'code', 'required');
  end if;
  if private.strength_civil_date(p_entry->>'activityDate') is null then
    return jsonb_build_object('field', 'activityDate', 'code', 'not_a_date');
  end if;
  if jsonb_typeof(p_entry->'kind') is distinct from 'string'
     or btrim(normalize(p_entry->>'kind', NFC)) = '' then
    return jsonb_build_object('field', 'kind', 'code', 'required');
  end if;
  if char_length(btrim(normalize(p_entry->>'kind', NFC))) > 200 then                    -- D-514
    return jsonb_build_object('field', 'kind', 'code', 'too_long');
  end if;
  foreach v_field in array array['durationSeconds', 'steps'] loop
    v_err := private.strength_activity_count_error(p_entry, v_field);
    if v_err is not null then return v_err; end if;
  end loop;
  if p_entry ? 'distanceM' and jsonb_typeof(p_entry->'distanceM') <> 'null' then
    if jsonb_typeof(p_entry->'distanceM') <> 'string' then
      return jsonb_build_object('field', 'distanceM', 'code', 'invalid');
    end if;
    if p_entry->>'distanceM' ~ '^-' then return jsonb_build_object('field', 'distanceM', 'code', 'negative'); end if;
    if p_entry->>'distanceM' !~ '^(0|[1-9][0-9]*)(\.[0-9]*[1-9])?$' then
      return jsonb_build_object('field', 'distanceM', 'code', 'invalid');
    end if;
  end if;
  if coalesce(jsonb_typeof(p_entry->'durationSeconds'), 'null') = 'null'
     and coalesce(jsonb_typeof(p_entry->'distanceM'), 'null') = 'null'
     and coalesce(jsonb_typeof(p_entry->'steps'), 'null') = 'null' then                 -- D-514
    return jsonb_build_object('field', 'measures', 'code', 'required');
  end if;
  if p_entry ? 'note' and jsonb_typeof(p_entry->'note') not in ('string', 'null') then
    return jsonb_build_object('field', 'note', 'code', 'invalid');
  end if;
  if char_length(btrim(normalize(coalesce(p_entry->>'note', ''), NFC))) > 2000 then    -- D-514
    return jsonb_build_object('field', 'note', 'code', 'too_long');
  end if;
  return null;
end $$;

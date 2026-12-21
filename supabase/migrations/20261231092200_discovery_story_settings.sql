-- discovery_story_settings (Task 471; F-137 Share a day or meal as an image; PF-077, PT-1009). Source:
-- docs/research/reps-implementation-plan.md PT-1009. One small per-person table that keeps the fields the person
-- chose to leave out of a shared story image, and the command that saves it. No image is stored on the server; the
-- image is drawn on the device. No trainer read, no screen (Out of PT-1009).
--
-- The table is named `discovery_*` as the task record says. F-137 is proposed in the composition domain and no ADR
-- fixes the placement of Epic 170 (features.json F-137), so the prefix is the record's, not a decision; see the
-- owner question on the task. Forward-only and additive (QG-10): one helper, one table and one command.
--
-- Authorization is decided here (F-003, ADR-009): the owner reads their own row, nobody writes directly (no insert,
-- update or delete policy or grant), and the actor is the session account, never a parameter.
--
-- excluded_fields are typed values: a lower-case token of 1 to 64 characters, no duplicates, no nulls, at most 50
-- items (the tag-array bound of 20261231091800_typed_bounds.sql). The set of field names is not recorded in the
-- repository, so the server checks the form, not membership; a fixed set is an open owner question. Nothing is cut
-- or repaired (QG-15): an invalid value answers `invalid { field, code }` before any write.
--
-- Not journal data: absent from private.can_read, and `discovery_save_story_settings` is outside the health-consent
-- gate (`private.health_consent_subject` covers only `food_*`, `strength_*` and the import command).

-- null when the array is valid, else the first broken rule as a code.
create function private.story_fields_check(p text[]) returns text
language plpgsql immutable set search_path = '' as $$
declare
  f text; v_seen text[] := '{}';
begin
  if p is null then return 'required'; end if;
  if cardinality(p) > 50 then return 'too_many'; end if;
  foreach f in array p loop
    if f is null or f !~ '^[a-z][a-z0-9_]{0,63}$' then return 'invalid_field'; end if;
    if f = any(v_seen) then return 'duplicate'; end if;
    v_seen := v_seen || f;
  end loop;
  return null;
end $$;

create table public.discovery_story_settings (
  client_id        uuid primary key references public.identity_profiles (id) on delete cascade,
  excluded_fields  text[] not null default '{}' check (private.story_fields_check(excluded_fields) is null),
  revision         integer not null default 1 check (revision >= 1),
  updated_at       timestamptz not null default now()
);

alter table public.discovery_story_settings enable row level security;
grant select on public.discovery_story_settings to authenticated;
create policy discovery_story_settings_owner on public.discovery_story_settings
  for select to authenticated using (client_id = (select auth.uid()));

create function private.story_settings_json(p public.discovery_story_settings) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('excludedFields', to_jsonb(p.excluded_fields), 'revision', p.revision,
    'updatedAt', p.updated_at);
$$;

-- discovery_save_story_settings: save the caller's own excluded fields. A null base revision creates the first row;
-- when a row exists already (another device saved first), or the base differs from the stored revision, it answers
-- `stale_revision` with the current settings and writes nothing. A base given while no row exists is `invalid`.
-- Two first saves at once: the primary key keeps one row and the later one answers `stale_revision`.
create function public.discovery_save_story_settings(p_operation_id uuid, p_excluded_fields text[],
  p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_code text; cur public.discovery_story_settings;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'discovery_save_story_settings',
    jsonb_build_object('excludedFields', to_jsonb(p_excluded_fields), 'baseRevision', p_base_revision));
  if v_prior is not null then return v_prior; end if;

  v_code := private.story_fields_check(p_excluded_fields);
  if v_code is not null then
    return private.op_finish(p_operation_id,
      private.err('invalid', jsonb_build_object('field', 'excludedFields', 'code', v_code)));
  end if;

  select * into cur from public.discovery_story_settings where client_id = auth.uid() for update;
  if not found then
    if p_base_revision is not null then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"no_row"}'));
    end if;
    insert into public.discovery_story_settings (client_id, excluded_fields)
    values (auth.uid(), p_excluded_fields)
    on conflict (client_id) do nothing
    returning * into cur;
    if not found then
      select * into cur from public.discovery_story_settings where client_id = auth.uid();
      return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
        'currentRevision', cur.revision, 'current', private.story_settings_json(cur))));
    end if;
    return private.op_finish(p_operation_id, private.ok(private.story_settings_json(cur)));
  end if;

  if p_base_revision is null or cur.revision <> p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.story_settings_json(cur))));
  end if;
  update public.discovery_story_settings
     set excluded_fields = p_excluded_fields, revision = cur.revision + 1, updated_at = now()
   where client_id = cur.client_id
  returning * into cur;
  return private.op_finish(p_operation_id, private.ok(private.story_settings_json(cur)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.discovery_save_story_settings(uuid, text[], integer) to authenticated;

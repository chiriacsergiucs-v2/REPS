-- consent_core (WP-027; F-002, F-003, F-021). Source: docs/flow-04/data-model.md §4.3 (ADR-009, BR-023, BR-024,
-- D-412, D-424, D-431, D-436). Invitations, their commands and the connection views belong to WP-050/WP-051: that
-- migration creates consent_invitations and adds the foreign key from consent_relationships.invitation_id.

create table public.consent_relationships (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references public.identity_profiles (id) on delete cascade,
  trainer_id    uuid not null references public.identity_profiles (id) on delete cascade,
  state         text not null default 'accepted' check (state in ('accepted')),   -- ending: OPEN-318 / F-065
  invitation_id uuid not null unique,               -- foreign key to consent_invitations added with that table (WP-050)
  accepted_at   timestamptz not null default now(),
  check (client_id <> trainer_id),
  unique (id, client_id, trainer_id)
);
create unique index consent_relationships_one_per_pair
  on public.consent_relationships (client_id, trainer_id) where state = 'accepted';   -- D-320, AC-F002-03

create table public.consent_grant_versions (
  id              uuid primary key default gen_random_uuid(),
  relationship_id uuid not null,
  client_id       uuid not null,
  trainer_id      uuid not null,
  category        text not null check (category in ('workouts', 'nutrition')),
  version         integer not null check (version >= 1),
  state           text not null check (state in ('shared', 'not_shared')),
  changed_at      timestamptz not null default now(),
  changed_by      uuid not null references public.identity_profiles (id) on delete cascade,
  operation_id    uuid not null,
  access_from     timestamptz, access_until timestamptz,   -- request-time window   [B:57-59], OPEN-304
  entries_from    date,        entries_until date,         -- entry-date window     [B:57-59], OPEN-304
  foreign key (relationship_id, client_id, trainer_id)
    references public.consent_relationships (id, client_id, trainer_id) on delete cascade,
  unique (relationship_id, category, version),
  check (changed_by = client_id),                                                  -- AC-F002-04
  -- OPEN-304: windows stay null until inclusivity, zone and defaults are decided; dropping this check is the migration
  -- that adopts them (can_read then gains its window clauses). Until then the columns are inert (D-412).
  constraint consent_grant_versions_windows_open_304
    check (access_from is null and access_until is null and entries_from is null and entries_until is null)
);
-- Append-only history (D-412): no update ever. Rows leave only with the cascade of an account deletion (OPEN-314);
-- no client role can delete (§4.8).
create trigger consent_grant_versions_append_only before update on public.consent_grant_versions
  for each row execute function private.forbid_change();

alter table public.consent_relationships   enable row level security;
alter table public.consent_grant_versions  enable row level security;

grant select on public.consent_relationships to authenticated;
create policy consent_relationships_parties_read on public.consent_relationships
  for select to authenticated using ((select auth.uid()) in (client_id, trainer_id));

-- C-CO-09 getGrantHistory: the parties read every version with actor and time (AC-F002-02).
grant select on public.consent_grant_versions to authenticated;
create policy consent_grant_versions_parties_read on public.consent_grant_versions
  for select to authenticated using ((select auth.uid()) in (client_id, trainer_id));

-- C-CO-10 canRead: the single access predicate (ADR-009, BR-023). Default deny; evaluated per request, no cache
-- (BR-024). p_entry_date null = an undated resource of the category (D-433).
create function private.can_read(p_actor uuid, p_client uuid, p_category text, p_entry_date date)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(p_actor = p_client, false) or exists (
    select 1
    from public.consent_relationships r
    cross join lateral (
      select g.state from public.consent_grant_versions g
      where g.relationship_id = r.id and g.category = p_category
      order by g.version desc limit 1) cur
    where r.client_id = p_client and r.trainer_id = p_actor and r.state = 'accepted'
      and cur.state = 'shared');
  -- Window clauses (OPEN-304) are added by the migration that lifts the null-window check.
$$;
grant execute on function private.can_read(uuid, uuid, text, date) to authenticated;

-- C-CO-08 changeGrant (SM-2, BR-024, AC-F021-01..04, TV-038).
create function public.consent_change_grant(p_operation_id uuid, p_relationship_id uuid, p_category text,
  p_state text, p_base_version integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; r public.consent_relationships; cur public.consent_grant_versions; v_new uuid; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  v_prior := private.op_begin(p_operation_id, 'consent_change_grant', jsonb_build_object(
    'relationship_id', p_relationship_id, 'category', p_category, 'state', p_state, 'base_version', p_base_version));
  if v_prior is not null then return v_prior; end if;

  if coalesce(p_category, '') not in ('workouts', 'nutrition') or coalesce(p_state, '') not in ('shared', 'not_shared') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"category_or_state","code":"required"}'));
  end if;
  if p_base_version is null then                                         -- D-431
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseVersion","code":"required"}'));
  end if;
  select * into r from public.consent_relationships where id = p_relationship_id for update;
  if not found or r.client_id <> auth.uid() then                       -- trainers never write grants (AC-F002-04)
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  select * into cur from public.consent_grant_versions
   where relationship_id = r.id and category = p_category order by version desc limit 1;
  if cur.version is distinct from p_base_version then
    return private.op_finish(p_operation_id,
      private.err('stale_revision', jsonb_build_object('currentVersion', cur.version, 'currentState', cur.state)));
  end if;
  if cur.state = p_state then                                            -- same state: no empty version (RV2-032)
    return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
      'grantVersionId', cur.id, 'version', cur.version, 'state', cur.state)));
  end if;
  insert into public.consent_grant_versions (relationship_id, client_id, trainer_id, category, version, state,
    changed_by, operation_id)
  values (r.id, r.client_id, r.trainer_id, p_category, cur.version + 1, p_state, auth.uid(), p_operation_id)
  returning id into v_new;
  perform private.record_event('grant_changed', jsonb_build_object('actor_id', auth.uid(), 'client_id', r.client_id,
    'trainer_id', r.trainer_id, 'relationship_id', r.id, 'grant_version_id', v_new),
    jsonb_build_object('category', p_category, 'state', p_state));
  v_result := private.ok(jsonb_build_object('grantVersionId', v_new, 'version', cur.version + 1, 'state', p_state));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.consent_change_grant(uuid, uuid, text, text, integer) to authenticated;

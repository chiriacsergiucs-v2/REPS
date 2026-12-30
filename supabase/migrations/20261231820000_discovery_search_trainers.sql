-- searchTrainers (Task 500, PT-1038; F-077 Search trainers by format and location). Sources: ADR-057, ADR-009
-- (authorization in the database), ADR-010 (operation ids), owner answer to Question 59. Forward-only and additive
-- (QG-10). `format` and `area` are coarse texts the trainer types: no record lists allowed values, so none is invented,
-- and no coordinate is stored. What a profile must say by law is open (Legal 30).

alter table public.discovery_trainer_profiles
  add column format text not null default '' check (char_length(format) <= 100),
  add column area text not null default '' check (char_length(area) <= 100);

-- A search compares without case; each filter has an index that serves it.
create index discovery_trainer_profiles_search on public.discovery_trainer_profiles (lower(format), lower(area))
  where published;
create index discovery_trainer_profiles_search_area on public.discovery_trainer_profiles (lower(area))
  where published;

-- setSearchTerms: the caller's own profile. The revision moves as for any change of the profile.
create function public.discovery_set_search_terms(p_operation_id uuid, p_format text, p_area text,
  p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_space constant text := E' \t\r\n';
  v_prior jsonb; cur public.discovery_trainer_profiles;
  v_format text := btrim(p_format, v_space); v_area text := btrim(p_area, v_space);
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'discovery_set_search_terms',
    jsonb_build_object('format', p_format, 'area', p_area, 'baseRevision', p_base_revision));
  if v_prior is not null then return v_prior; end if;
  if v_format is null or char_length(v_format) > 100 then
    return private.op_finish(p_operation_id, private.err('invalid', jsonb_build_object(
      'field', 'format', 'code', case when v_format is null then 'required' else 'too_long' end)));
  end if;
  if v_area is null or char_length(v_area) > 100 then
    return private.op_finish(p_operation_id, private.err('invalid', jsonb_build_object(
      'field', 'area', 'code', case when v_area is null then 'required' else 'too_long' end)));
  end if;
  select * into cur from public.discovery_trainer_profiles where account_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if p_base_revision is null or cur.revision <> p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.trainer_profile_json(cur))));
  end if;
  update public.discovery_trainer_profiles
     set format = v_format, area = v_area, revision = cur.revision + 1, updated_at = now()
   where account_id = cur.account_id
  returning * into cur;
  return private.op_finish(p_operation_id, private.ok(private.trainer_profile_json(cur)));
end $$;

-- searchTrainers: published profiles only, for a signed-in account, with the public texts of
-- discovery_published_profiles. An empty filter matches every profile. At most 100 rows.
create function public.discovery_search_trainers(p_format text default null, p_area text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_format text := nullif(lower(btrim(p_format, E' \t\r\n')), '');
  v_area text := nullif(lower(btrim(p_area, E' \t\r\n')), '');
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  return private.ok((
    select coalesce(jsonb_agg(jsonb_build_object('profileId', x.profile_id, 'name', x.name,
             'description', x.description, 'services', x.services, 'conditions', x.conditions,
             'availability', x.availability, 'format', x.format, 'area', x.area)
             order by x.name, x.profile_id), '[]'::jsonb)
    from (
      select p.* from public.discovery_trainer_profiles p
       where p.published
         -- A blocked pair is absent, as discovery_send_inquiry answers it.
         and not exists (select 1 from public.social_blocks k
                           join public.social_blocks o on o.block_id = k.block_id and o.account_id <> k.account_id
                          where k.account_id = auth.uid() and o.account_id = p.account_id)
         and (v_format is null or lower(p.format) = v_format)
         and (v_area is null or lower(p.area) = v_area)
       order by p.name, p.profile_id
       limit 100
    ) x));
end $$;

-- The published view hides a blocked pair too, so it cannot tell what search and send do not. Redefined from
-- 20261231430000_discovery_trainer_profiles.sql; only the block condition is new.
create or replace view public.discovery_published_profiles with (security_barrier = true) as
  select p.profile_id, p.name, p.description, p.services, p.conditions, p.availability
  from public.discovery_trainer_profiles p
  where p.published and (select auth.uid()) is not null
    and not exists (select 1 from public.social_blocks k
                      join public.social_blocks o on o.block_id = k.block_id and o.account_id <> k.account_id
                     where k.account_id = (select auth.uid()) and o.account_id = p.account_id);

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.discovery_set_search_terms(uuid, text, text, integer) to authenticated;
grant execute on function public.discovery_search_trainers(text, text) to authenticated;

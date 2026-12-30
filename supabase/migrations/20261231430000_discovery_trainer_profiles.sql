-- discovery_trainer_profiles (Tasks 497 and 498; F-076 Public trainer profile and offers, FT-01; ADR-057). The profile
-- a trainer writes about themselves and, when they choose, publishes to every signed-in user: one table, one
-- published-only view and one command. Forward-only and additive (QG-10).
--
-- Readers are signed-in accounts only; `anon` has no grant on any of it (owner decision 2026-12-30). A published
-- profile is found by its link: the view has no list screen and no search in this scope.
--
-- Authorization is decided here (F-003, ADR-009). The base table has one policy, the owner's own row, and no write
-- grant or policy; the actor of the command is the session account, never a parameter. "Trainer" is a position in a
-- relationship, not a role (D-318, D-414), so any signed-in account may write its own profile.
--
-- No private field leaves the table: the view shows `profile_id` (a random handle that names no account) and the text
-- the trainer typed for this profile. `name` is typed here and never copied from the private display name (owner
-- decision 2026-12-30). The account id, the flag, the revision and the change time stay with the owner.
--
-- Deleting the account deletes the row (cascade). `account_id` puts the row in the access copy (private.export_account
-- finds tables by that column). Not journal data: absent from private.can_read and outside the health-consent gate.
-- What a profile must say by law is open (Legal 30, Legal 43); nothing here states that a profile was checked.

create table public.discovery_trainer_profiles (
  account_id    uuid primary key references public.identity_profiles (id) on delete cascade,
  profile_id    uuid not null unique default gen_random_uuid(),
  name          text not null default '' check (char_length(name) <= 100),
  description   text not null default '' check (char_length(description) <= 2000),
  services      text not null default '' check (char_length(services) <= 2000),
  conditions    text not null default '' check (char_length(conditions) <= 2000),
  availability  text not null default '' check (char_length(availability) <= 2000),
  published     boolean not null default false,
  revision      integer not null default 1 check (revision >= 1),
  updated_at    timestamptz not null default now(),
  constraint discovery_trainer_profiles_published_text check (not published or description <> '')
);

alter table public.discovery_trainer_profiles enable row level security;
grant select on public.discovery_trainer_profiles to authenticated;
create policy discovery_trainer_profiles_owner on public.discovery_trainer_profiles
  for select to authenticated using (account_id = (select auth.uid()));

-- What another signed-in user may read. It runs with its owner's rights, like consent_counterpart_profiles: an invoker
-- view would need a policy that opens published rows of the base table, account id included.
create view public.discovery_published_profiles with (security_barrier = true) as
  select p.profile_id, p.name, p.description, p.services, p.conditions, p.availability
  from public.discovery_trainer_profiles p
  where p.published and (select auth.uid()) is not null;
grant select on public.discovery_published_profiles to authenticated;

create function private.trainer_profile_json(p public.discovery_trainer_profiles) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('profileId', p.profile_id, 'name', p.name, 'description', p.description,
    'services', p.services, 'conditions', p.conditions, 'availability', p.availability, 'published', p.published,
    'revision', p.revision, 'updatedAt', p.updated_at);
$$;

-- discovery_publish_profile: saves the caller's own profile and sets whether it is published, in one step, so a reader
-- never sees a published flag over text the trainer has not saved. Unpublishing keeps the text and the link. A null
-- base creates the row; a null or different base over a row is `stale_revision` with the current profile and writes
-- nothing; a base with no row is `invalid`. Surrounding white space is not stored; a text over its limit is refused,
-- never cut (QG-15). Publishing needs a description. The same operation id answers the first result again.
create function public.discovery_publish_profile(p_operation_id uuid, p_name text, p_description text,
  p_services text, p_conditions text, p_availability text, p_published boolean, p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_space constant text := E' \t\r\n';
  v_prior jsonb; v_field text; v_code text; cur public.discovery_trainer_profiles;
  v_name text := btrim(p_name, v_space); v_description text := btrim(p_description, v_space);
  v_services text := btrim(p_services, v_space); v_conditions text := btrim(p_conditions, v_space);
  v_availability text := btrim(p_availability, v_space);
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'discovery_publish_profile',
    jsonb_build_object('name', p_name, 'description', p_description, 'services', p_services,
      'conditions', p_conditions, 'availability', p_availability, 'published', p_published,
      'baseRevision', p_base_revision));
  if v_prior is not null then return v_prior; end if;

  -- The first broken rule, in field order.
  select f.field, f.code into v_field, v_code
  from (values
    (1, 'name', case when v_name is null then 'required' when char_length(v_name) > 100 then 'too_long' end),
    (2, 'description', case when v_description is null or (p_published and v_description = '') then 'required'
                            when char_length(v_description) > 2000 then 'too_long' end),
    (3, 'services', case when v_services is null then 'required' when char_length(v_services) > 2000 then 'too_long' end),
    (4, 'conditions', case when v_conditions is null then 'required'
                           when char_length(v_conditions) > 2000 then 'too_long' end),
    (5, 'availability', case when v_availability is null then 'required'
                             when char_length(v_availability) > 2000 then 'too_long' end),
    (6, 'published', case when p_published is null then 'required' end)
  ) f(n, field, code)
  where f.code is not null order by f.n limit 1;
  if v_code is not null then
    return private.op_finish(p_operation_id,
      private.err('invalid', jsonb_build_object('field', v_field, 'code', v_code)));
  end if;

  select * into cur from public.discovery_trainer_profiles where account_id = auth.uid() for update;
  if not found then
    if p_base_revision is not null then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"no_row"}'));
    end if;
    insert into public.discovery_trainer_profiles (account_id, name, description, services, conditions, availability,
      published)
    values (auth.uid(), v_name, v_description, v_services, v_conditions, v_availability, p_published)
    on conflict (account_id) do nothing
    returning * into cur;
    if found then return private.op_finish(p_operation_id, private.ok(private.trainer_profile_json(cur))); end if;
    -- Two first saves at once: the other one created the row.
    select * into cur from public.discovery_trainer_profiles where account_id = auth.uid();
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.trainer_profile_json(cur))));
  end if;

  if p_base_revision is null or cur.revision <> p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.trainer_profile_json(cur))));
  end if;
  update public.discovery_trainer_profiles
     set name = v_name, description = v_description, services = v_services, conditions = v_conditions,
         availability = v_availability, published = p_published, revision = cur.revision + 1, updated_at = now()
   where account_id = cur.account_id
  returning * into cur;
  return private.op_finish(p_operation_id, private.ok(private.trainer_profile_json(cur)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.discovery_publish_profile(uuid, text, text, text, text, text, boolean, integer)
  to authenticated;

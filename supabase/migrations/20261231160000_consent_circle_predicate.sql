-- Circle members in the access predicate and its write counterpart (Task 388, Epic 173; ADR-009, F-003). A subject is
-- a dependent profile, never an account, so no existing account, trainer or client answer changes: the added clause
-- matches only a circle's subject. Question 58: no trainer path. Forward-only (QG-10).

-- Invoker rights and no `set` clause, so the planner inlines it into its definer callers; every name is qualified. No
-- API role may execute it: it answers about any pair. A permission row is a read grant; `can_write` adds the write.
create function private.circle_allows(p_actor uuid, p_subject uuid, p_category text, p_write boolean)
returns boolean language sql stable as $$
  select exists (
    select 1
    from public.consent_circles c
    join public.consent_circle_permissions p on p.circle_id = c.id
    where c.subject_profile_id = p_subject and p.account_id = p_actor and p.category = p_category
      and (not p_write or p.can_write));
$$;
revoke execute on function private.circle_allows(uuid, uuid, text, boolean) from public, anon, authenticated;

create or replace function private.can_read(p_actor uuid, p_client uuid, p_category text, p_entry_date date)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when (select auth.uid()) is not null and p_actor is distinct from (select auth.uid()) then false
    else coalesce(p_actor = p_client, false) or private.grant_shared(p_client, p_actor, p_category)
      or private.circle_allows(p_actor, p_client, p_category, false)
  end;
$$;

-- The write counterpart. A trainer's grant never writes. Only definer commands call it, so no API role may execute it.
create function private.can_write(p_actor uuid, p_client uuid, p_category text, p_entry_date date)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when (select auth.uid()) is not null and p_actor is distinct from (select auth.uid()) then false
    else coalesce(p_actor = p_client, false) or private.circle_allows(p_actor, p_client, p_category, true)
  end;
$$;
revoke execute on function private.can_write(uuid, uuid, text, date) from public, anon, authenticated;

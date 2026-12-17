-- G-091, D-460 (revises D-436): private.can_read answers an API caller only about itself. When the request carries a
-- signed-in subject (auth.uid() is not null) and p_actor is not that subject, the answer is false, so an account can no
-- longer learn whether another trainer currently reads another client's workouts or nutrition (TH-043, BR-023).
-- RLS policies and the coaching functions call it with auth.uid() as the actor, so their results do not change.
-- Internal callers without an API subject (auth.uid() is null: migrations, definer jobs) keep the old behaviour.
-- Forward-only: create or replace keeps the owner and the grant to authenticated (anon and public have none, D-436).
create or replace function private.can_read(p_actor uuid, p_client uuid, p_category text, p_entry_date date)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when (select auth.uid()) is not null and p_actor is distinct from (select auth.uid()) then false
    else coalesce(p_actor = p_client, false) or exists (
      select 1
      from public.consent_relationships r
      cross join lateral (
        select g.state from public.consent_grant_versions g
        where g.relationship_id = r.id and g.category = p_category
        order by g.version desc limit 1) cur
      where r.client_id = p_client and r.trainer_id = p_actor and r.state = 'accepted'
        and cur.state = 'shared')
  end;
$$;
revoke execute on function private.can_read(uuid, uuid, text, date) from public, anon;
grant execute on function private.can_read(uuid, uuid, text, date) to authenticated;

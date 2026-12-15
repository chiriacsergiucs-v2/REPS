-- privacy_retention (WP-083; F-001, ADR-021, LEG-08, LEG-11). Source: docs/flow-04/data-model.md §4.1 and §6.5
-- (D-434, D-435, D-413), the owner's answers of 2026-12-15 (D-487, D-488: personal data is kept until the account is
-- deleted; deletion stays an operator procedure, no self-service command). Two operator functions, never callable by
-- an API client role (D-436; the default privileges of identity_foundation revoke EXECUTE from PUBLIC):
--   private.delete_account  the account deletion of §6.5 (runbook docs/runbooks/account-deletion.md; T-189, T-227)
--   private.export_account  the full copy for an access request (LEG-11; runbook docs/runbooks/access-request-export.md;
--                           T-299, rehearsed on staging as T-190)
-- Not here: the purge functions of soft-deleted rows and receipts (food_purge_deleted, coaching_purge_deleted,
-- platform_purge_receipts) and any schedule: their periods stay open (OPEN-403), so nothing is purged on a timer.

-- Account deletion (D-434). Order: (1) receipts held by other actors whose stored result copies this account's data
-- (D-435): a result that names the account, one of its sessions or a relationship in which it is the client, for
-- example a trainer's note receipt (`sessionId`), cue receipt (`relationshipId`) or goal and comment receipts
-- (`clientId`); results use the contract's camelCase keys, so the match is on the id text, not on one key. (2) The
-- account's strength sessions: their sets cascade first, because strength_sets -> strength_exercises has no cascade
-- (an exercise in use cannot be deleted) and one cascade from auth.users would hit that check mid-way. (3) The auth
-- user: the cascade removes the profile and every owned row in every domain; invitations the account accepted keep
-- `accepted` and `accepted_at` with `accepted_by` and `relationship_id` set null; the frozen pilot frame lets the rows
-- of a deleted account go (measurement_pilot). The measurement trigger records `account_deleted`; pilot events are never
-- rewritten and keep the ids (D-413; whether they must lose them is OPEN-314 and would override their append-only rule).
create function private.delete_account(p_account uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_receipts integer;
begin
  if p_account is null or not exists (select 1 from auth.users where id = p_account) then
    return private.err('not_found');
  end if;
  delete from public.platform_operations o
   where o.actor_id <> p_account and o.result is not null
     and exists (
       select 1
         from (select p_account as id
               union all select s.id from public.strength_sessions s where s.client_id = p_account
               union all select r.id from public.consent_relationships r where r.client_id = p_account) mine
        where strpos(o.result::text, mine.id::text) > 0);
  get diagnostics v_receipts = row_count;
  delete from public.strength_sessions where client_id = p_account;
  delete from auth.users where id = p_account;
  return private.ok(jsonb_build_object('accountId', p_account, 'otherReceiptsDeleted', v_receipts));
end $$;

-- Full copy for an access request (LEG-11, Art. 15(3)): every row of every public table in which the account appears
-- under one of the identity columns, read from the catalog so a table added later is included without a change here.
-- Secret hashes (invitation token and code, receipt payload) are left out: they are no personal data of the requester
-- and must never leave the database (D-410). Pilot events are included: they hold the account's ids (BR-044).
create function private.export_account(p_account uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  r record;
  v_rows jsonb;
  v_tables jsonb := '{}'::jsonb;
begin
  if p_account is null or not exists (select 1 from public.identity_profiles where id = p_account) then
    return private.err('not_found');
  end if;
  for r in
    select c.relname as rel, string_agg(format('t.%I = $1', a.attname), ' or ' order by a.attnum) as cond
      from pg_catalog.pg_class c
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
     where n.nspname = 'public' and c.relkind in ('r', 'p') and a.atttypid = 'pg_catalog.uuid'::pg_catalog.regtype
       and (a.attname in ('client_id', 'trainer_id', 'actor_id', 'account_id', 'changed_by', 'set_by', 'accepted_by')
            or (c.relname = 'identity_profiles' and a.attname = 'id'))
     group by c.relname
     order by c.relname
  loop
    execute format(
      'select coalesce(jsonb_agg(x.doc order by x.doc::text), ''[]''::jsonb) from '
      || '(select to_jsonb(t) - ''token_hash'' - ''code_hash'' - ''payload_hash'' as doc from public.%I t where %s) x',
      r.rel, r.cond)
      into v_rows using p_account;
    v_tables := v_tables || jsonb_build_object(r.rel, v_rows);
  end loop;
  return private.ok(jsonb_build_object('accountId', p_account, 'exportedAt', now(), 'tables', v_tables));
end $$;

-- Operator only (D-436): the service role, as for the pilot functions (measurement_pilot); never anon or authenticated.
grant execute on function private.delete_account(uuid) to service_role;
grant execute on function private.export_account(uuid) to service_role;

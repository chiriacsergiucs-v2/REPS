-- Nice-to-have A6-7 of the 2026-12-20 issue ledger (Task 852): private.delete_account matched every receipt of
-- platform_operations against every id of the account one by one (`strpos` per receipt and per session id). For an
-- athlete with thousands of sessions and a large receipt table that is billions of string searches inside one operator
-- transaction. The ids are collected into one regular expression instead, so each receipt is scanned once.
-- The ids are uuids (hex digits and hyphens), so they carry no regular-expression syntax and need no escaping.
-- Same result, same signature, same rights: create or replace of the function in 20261217000500_privacy_retention.sql.
-- Forward-only (QG-10): the applied migration is not edited.
create or replace function private.delete_account(p_account uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_receipts integer;
  v_n integer;
  v_chunk integer;
  v_ids text[];
  v_pattern text;
begin
  if p_account is null or not exists (select 1 from auth.users where id = p_account) then
    return private.err('not_found');
  end if;
  -- Chunks of 200 ids per pattern (review A6-7): one alternation of thousands of uuids can exceed the regex size limit.
  select coalesce(array_agg(mine.id::text), '{}') into v_ids
    from (select p_account as id
          union all select s.id from public.strength_sessions s where s.client_id = p_account
          union all select r.id from public.consent_relationships r where r.client_id = p_account) mine;
  v_receipts := 0;
  for v_chunk in 1 .. greatest(1, ceil(cardinality(v_ids) / 200.0)::integer) loop
    v_pattern := array_to_string(v_ids[(v_chunk - 1) * 200 + 1 : v_chunk * 200], '|');
    delete from public.platform_operations o
     where o.actor_id <> p_account and o.result is not null
       and o.result::text ~ v_pattern;
    get diagnostics v_n = row_count;
    v_receipts := v_receipts + v_n;
  end loop;
  delete from public.strength_sessions where client_id = p_account;
  delete from auth.users where id = p_account;
  return private.ok(jsonb_build_object('accountId', p_account, 'otherReceiptsDeleted', v_receipts));
end $$;

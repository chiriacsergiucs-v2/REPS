-- identity_health_consents and the consent gate (WP-065; F-001 Accounts and sign-in). Source: ADR-028, D-487, D-493,
-- docs/flow-04/data-model.md §4.1 (health consent), contracts C-ID-07..C-ID-09. The legal basis for journal data is
-- explicit consent under GDPR Art. 9(2)(a) (OD-5 as answered by the owner, D-487). A consent row is the record of one
-- consent: the text version shown, when it was given and when it was withdrawn. Rows are never deleted or rewritten
-- except to set `withdrawn_at` once; a new consent after a withdrawal is a new row (Art. 7(1): the controller can show
-- that consent was given). Reads go through row-level security (owner only); writes go only through the commands below.

create table public.identity_health_consents (
  id                   uuid primary key default gen_random_uuid(),
  account_id           uuid not null references public.identity_profiles (id) on delete cascade,
  text_version         text not null check (length(text_version) between 1 and 40),
  given_at             timestamptz not null default now(),
  withdrawn_at         timestamptz,
  created_operation_id uuid not null unique,
  check (withdrawn_at is null or withdrawn_at >= given_at)
);
alter table public.identity_health_consents enable row level security;
create unique index identity_health_consents_one_current on public.identity_health_consents (account_id)
  where withdrawn_at is null;
create index identity_health_consents_account on public.identity_health_consents (account_id, given_at desc);
grant select on public.identity_health_consents to authenticated;
create policy identity_health_consents_owner on public.identity_health_consents
  for select to authenticated using (account_id = (select auth.uid()));

-- The consent text version the server accepts (D-493). A client that shows an older text gets `invalid`
-- (`textVersion`, `stale`) and must show the current one; changing the text is a forward migration that replaces this.
create function private.health_consent_version() returns text language sql immutable set search_path = '' as
  $$ select 'ro-2026-12-15' $$;

create function private.has_health_consent(p_account uuid) returns boolean language sql stable
security definer set search_path = '' as $$
  select exists (select 1 from public.identity_health_consents c
                 where c.account_id = p_account and c.withdrawn_at is null);
$$;

create function private.health_consent_json(c public.identity_health_consents) returns jsonb language sql immutable
set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'textVersion', c.text_version, 'givenAt', c.given_at,
    'withdrawnAt', c.withdrawn_at);
$$;

-- D-493: which commands the gate covers. Every food and strength command and the import write journal data; a delete
-- (`deleted` true) is erasure and stays open after a withdrawal (Art. 17), a restore (`deleted` false) is a write.
-- `food_set_trainer_goal` is decided by the client's consent, since the goal is the client's data (AC-F001-08); the
-- gate applies only once the caller may read the client's nutrition, so a caller without a grant gets the command's own
-- `denied` and learns nothing about another account's consent (F-003).
create function private.health_consent_subject(p_command text, p_input jsonb) returns uuid language plpgsql stable
set search_path = '' as $$
declare
  v_client uuid; v_from date;
begin
  if not (p_command like 'food\_%' or p_command like 'strength\_%' or p_command = 'transfer_import_batch') then
    return null;
  end if;
  if p_command in ('food_set_entry_deleted', 'food_set_water_deleted', 'strength_set_session_deleted',
                   'strength_set_reminder_deleted') and (p_input->>'deleted')::boolean is true then
    return null;
  end if;
  if p_command = 'food_set_trainer_goal' then
    begin
      v_client := (p_input->>'clientId')::uuid;
      v_from := (p_input#>>'{input,effectiveFrom}')::date;
    exception when others then
      return null;   -- malformed input: the command's own validation answers
    end;
    if v_client is null or v_from is null or v_client = auth.uid()
       or not private.can_read(auth.uid(), v_client, 'nutrition', v_from) then
      return null;   -- not authorized: the command answers `denied` itself
    end if;
    return v_client;
  end if;
  return auth.uid();
end $$;

-- C-PL-01 receipt start, as in 20261209000100_identity_foundation.sql, with the consent gate in front (D-493). A
-- receipt that already exists is answered first, so a command confirmed before a withdrawal replays its stored answer
-- (BR-019). A refusal writes no receipt: after consent is given the same operation id is accepted once (AC-F001-06).
create or replace function private.op_begin(p_operation_id uuid, p_command text, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_hash bytea := extensions.digest(p_input::text, 'sha256');   -- jsonb text form is canonical (sorted keys)
  r public.platform_operations;
  v_subject uuid;
begin
  select * into r from public.platform_operations where operation_id = p_operation_id;
  if not found then
    v_subject := private.health_consent_subject(p_command, p_input);
    if v_subject is not null and not private.has_health_consent(v_subject) then
      return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'consent_required'));
    end if;
    insert into public.platform_operations (operation_id, actor_id, command, payload_hash)
    values (p_operation_id, auth.uid(), p_command, v_hash)
    on conflict (operation_id) do nothing;
    if found then return null; end if;
    select * into r from public.platform_operations where operation_id = p_operation_id;
  end if;
  if r.actor_id <> auth.uid() or r.command <> p_command or r.payload_hash <> v_hash then
    return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'operation_conflict'));
  end if;
  return r.result;
end $$;

-- C-ID-07 giveHealthConsent (AC-F001-05). Giving consent while one is current answers the current one (idempotent by
-- state as well as by operation id). The text version must be the server's current one.
create function public.identity_give_health_consent(p_operation_id uuid, p_text_version text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.identity_health_consents; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'identity_give_health_consent',
    jsonb_build_object('textVersion', p_text_version));
  if v_prior is not null then return v_prior; end if;

  if p_text_version is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"textVersion","code":"required"}'));
  end if;
  if p_text_version <> private.health_consent_version() then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"textVersion","code":"stale"}'));
  end if;

  -- Two operations at once (two tabs or devices): the partial unique index keeps one current row and the later insert
  -- does nothing, then both answer that row (BR-019).
  insert into public.identity_health_consents (account_id, text_version, created_operation_id)
  values (auth.uid(), p_text_version, p_operation_id)
  on conflict (account_id) where withdrawn_at is null do nothing;
  select * into cur from public.identity_health_consents where account_id = auth.uid() and withdrawn_at is null;
  v_result := private.ok(private.health_consent_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- C-ID-08 withdrawHealthConsent (AC-F001-07). Sets `withdrawn_at` on the current consent; with none current it answers
-- `not_found`. Journal data stays (D-488); deleting entries stays possible (D-493).
create function public.identity_withdraw_health_consent(p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.identity_health_consents; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'identity_withdraw_health_consent', '{}'::jsonb);
  if v_prior is not null then return v_prior; end if;

  update public.identity_health_consents set withdrawn_at = greatest(now(), given_at)
   where account_id = auth.uid() and withdrawn_at is null
  returning * into cur;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  v_result := private.ok(private.health_consent_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.identity_give_health_consent(uuid, text) to authenticated;
grant execute on function public.identity_withdraw_health_consent(uuid) to authenticated;

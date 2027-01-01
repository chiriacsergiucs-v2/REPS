-- Dated body weights for the weight trend on SCR-010. A row is kept each time a save of the body profile changes the
-- weight; nothing writes the table directly. Owner only, reads need current health consent (ADR-044). Deleting the
-- profile deletes the history; deleting the account cascades. Forward-only (QG-10).
create table public.body_weights (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.identity_profiles (id) on delete cascade,
  weight_kg   numeric not null check (weight_kg > 0 and weight_kg < 'infinity'::numeric),
  recorded_at timestamptz not null default now()
);
create index body_weights_client on public.body_weights (client_id, recorded_at);
alter table public.body_weights enable row level security;
grant select on public.body_weights to authenticated;
create policy body_weights_owner on public.body_weights
  for select to authenticated using (client_id = (select auth.uid()) and (select exists (
    select 1 from public.identity_health_consents h
    where h.account_id = (select auth.uid()) and h.withdrawn_at is null)));

create function private.body_weights_record() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    delete from public.body_weights where client_id = old.client_id;
    return old;
  end if;
  if new.weight_kg is not null and (tg_op = 'INSERT' or new.weight_kg is distinct from old.weight_kg) then
    insert into public.body_weights (client_id, weight_kg) values (new.client_id, new.weight_kg);
  end if;
  return new;
end $$;
revoke execute on function private.body_weights_record() from public, anon, authenticated;
create trigger body_profiles_weights after insert or update or delete on public.body_profiles
  for each row execute function private.body_weights_record();

-- The weights already saved, dated by their profile.
insert into public.body_weights (client_id, weight_kg, recorded_at)
select client_id, weight_kg, updated_at from public.body_profiles where weight_kg is not null;

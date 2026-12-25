-- coaching_ai_settings and coaching_ai_guidance (Task 397, PT-754; PF-082 AI nutrition coach and guidance). Source:
-- ADR-009 (authorization in the database), Questions 53 and 74 (one ADR per area covers additive tables), Question 55
-- (only a server function calls a provider). Forward-only and additive: two tables and one guard. No command, no
-- provider call, and no column for request content.
--
-- Both tables are owner-only: no trainer read, and no insert, update or delete grant to a client role. A person is
-- opted out until a settings row says `enabled`. Both rows go with the account (cascade from identity_profiles).

create table public.coaching_ai_settings (
  client_id uuid primary key references public.identity_profiles (id) on delete cascade,
  enabled   boolean not null default false,
  revision  integer not null default 1 check (revision >= 1)
);
alter table public.coaching_ai_settings enable row level security;
grant select on public.coaching_ai_settings to authenticated;
create policy coaching_ai_settings_owner on public.coaching_ai_settings
  for select to authenticated using (client_id = (select auth.uid()));

create table public.coaching_ai_guidance (
  client_id  uuid not null references public.identity_profiles (id) on delete cascade,
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('weekly_insight', 'meal_idea')),
  body       text not null check (char_length(btrim(body)) >= 1),
  model_id   text not null check (char_length(btrim(model_id)) >= 1),
  created_at timestamptz not null default now()
);
create index coaching_ai_guidance_client on public.coaching_ai_guidance (client_id, created_at);   -- T-199
alter table public.coaching_ai_guidance enable row level security;
grant select on public.coaching_ai_guidance to authenticated;
create policy coaching_ai_guidance_owner on public.coaching_ai_guidance
  for select to authenticated using (client_id = (select auth.uid()));

-- Guidance is never written for a person who has not opted in. A trigger, so it holds for every writer, including a
-- server function. The share lock makes an opt-out running at the same time wait for this write, or this write see it.
create function private.coaching_ai_require_opt_in() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.coaching_ai_settings s where s.client_id = new.client_id and s.enabled for share;
  if not found then
    raise exception 'coaching_ai_guidance: the person has not opted in' using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke execute on function private.coaching_ai_require_opt_in() from public, anon, authenticated;

create trigger coaching_ai_guidance_opt_in before insert or update on public.coaching_ai_guidance
  for each row execute function private.coaching_ai_require_opt_in();

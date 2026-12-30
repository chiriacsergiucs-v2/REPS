-- health_cycle (Task 362, PF-043, F-140; ADR-058, owner decisions 2026-12-30). Tables, the cycle consent and read
-- policies of the health domain. Cycle data is health data under its own explicit consent, separate from the journal
-- health consent (ADR-028) and withdrawable alone. No client role can write any of these tables: writes go through the
-- functions of the next file. No trainer read policy exists: a trainer reads only through health_trainer_cycle, which
-- returns the shared parts. Account deletion reaches every row through the cascades from identity_profiles.

create table public.health_cycle_consents (
  id                   uuid primary key default gen_random_uuid(),
  account_id           uuid not null references public.identity_profiles (id) on delete cascade,
  text_version         text not null check (length(text_version) between 1 and 40),
  given_at             timestamptz not null default now(),
  withdrawn_at         timestamptz,
  created_operation_id uuid not null unique,
  check (withdrawn_at is null or withdrawn_at >= given_at)
);
create unique index health_cycle_consents_one_current on public.health_cycle_consents (account_id)
  where withdrawn_at is null;
create index health_cycle_consents_account on public.health_cycle_consents (account_id, given_at desc);

-- One row per athlete and calendar day; a deleted row keeps its revision so a later save cannot reuse an old one.
create table public.health_cycle_entries (
  id                   uuid primary key default gen_random_uuid(),
  client_id            uuid not null references public.identity_profiles (id) on delete cascade,
  journal_date         date not null check (isfinite(journal_date)),
  period_start         boolean not null default false,
  period_end           boolean not null default false,
  flow                 text check (flow in ('spotting', 'light', 'medium', 'heavy')),
  symptoms             text[] not null default '{}' check (symptoms <@ array['cramps', 'headache', 'bloating',
                         'fatigue', 'mood_change', 'breast_tenderness', 'back_pain', 'acne']::text[]),
  note                 text check (char_length(note) <= 2000),
  revision             integer not null default 1 check (revision >= 1),
  deleted_at           timestamptz,
  created_operation_id uuid not null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (client_id, journal_date)     -- also the owning-client index of the reads
);

-- What one athlete shows one trainer. A row with every part false means nothing is shared.
create table public.health_cycle_shares (
  relationship_id uuid primary key references public.consent_relationships (id) on delete cascade,
  client_id       uuid not null references public.identity_profiles (id) on delete cascade,
  trainer_id      uuid not null references public.identity_profiles (id) on delete cascade,
  share_dates     boolean not null default false,
  share_flow      boolean not null default false,
  share_symptoms  boolean not null default false,
  share_notes     boolean not null default false,
  share_estimate  boolean not null default false,
  revision        integer not null default 1 check (revision >= 1),
  updated_at      timestamptz not null default now()
);
create index health_cycle_shares_client on public.health_cycle_shares (client_id);
create index health_cycle_shares_trainer on public.health_cycle_shares (trainer_id);

alter table public.health_cycle_consents enable row level security;
alter table public.health_cycle_entries  enable row level security;
alter table public.health_cycle_shares   enable row level security;

grant select on public.health_cycle_consents to authenticated;
create policy health_cycle_consents_own_read on public.health_cycle_consents
  for select to authenticated using (account_id = (select auth.uid()));

-- After a withdrawal the entries stay stored and hidden until the athlete deletes them or consents again.
grant select on public.health_cycle_entries to authenticated;
create policy health_cycle_entries_own_read on public.health_cycle_entries
  for select to authenticated using (client_id = (select auth.uid()) and (select exists (
    select 1 from public.health_cycle_consents c
     where c.account_id = (select auth.uid()) and c.withdrawn_at is null)));

grant select on public.health_cycle_shares to authenticated;
create policy health_cycle_shares_own_read on public.health_cycle_shares
  for select to authenticated using (client_id = (select auth.uid()));

-- The cycle consent text version the server accepts. A new text is a forward migration that replaces this.
create function private.health_cycle_text_version() returns text language sql immutable set search_path = '' as $$
  select 'ro-2026-12-30'::text;
$$;

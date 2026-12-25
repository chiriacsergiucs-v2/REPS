-- consent_circles (Task 387, Epic 173 Care Circle). Tables and read policies only: no functions, so no client role can
-- write any of them (deny by default, ADR-006, ADR-009). The values of role and category are not decided, so both are
-- bounded text without a list; private.can_read and its write counterpart are Task 388.
-- Child data (a dependent profile has no account): the row holds no personal field. Legal items 30, 36 and 38 are open.
-- Account deletion reaches every row through the cascades from identity_profiles. The person columns are named
-- account_id, one of the identity columns private.export_account reads, so these rows are in the access copy.

create table public.identity_dependent_profiles (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid not null references public.identity_profiles (id) on delete cascade,  -- the guardian
  created_at  timestamptz not null default now()
);
create index identity_dependent_profiles_guardian on public.identity_dependent_profiles (account_id);

create table public.consent_circles (
  id                 uuid primary key default gen_random_uuid(),
  subject_profile_id uuid not null references public.identity_dependent_profiles (id) on delete cascade,
  created_at         timestamptz not null default now()
);
create index consent_circles_subject on public.consent_circles (subject_profile_id);

create table public.consent_circle_members (
  circle_id  uuid not null references public.consent_circles (id) on delete cascade,
  account_id uuid not null references public.identity_profiles (id) on delete cascade,
  role       text not null check (char_length(btrim(role)) >= 1 and char_length(role) <= 64),
  created_at timestamptz not null default now(),
  primary key (circle_id, account_id)
);
create index consent_circle_members_member on public.consent_circle_members (account_id);

-- A permission belongs to one membership, not to a person across circles; it leaves with the membership.
create table public.consent_circle_permissions (
  circle_id uuid not null,
  account_id uuid not null,
  category  text not null check (char_length(btrim(category)) >= 1 and char_length(category) <= 64),
  can_write boolean not null default false,
  primary key (circle_id, account_id, category),
  foreign key (circle_id, account_id)
    references public.consent_circle_members (circle_id, account_id) on delete cascade
);
create index consent_circle_permissions_member on public.consent_circle_permissions (account_id);

alter table public.identity_dependent_profiles enable row level security;
alter table public.consent_circles             enable row level security;
alter table public.consent_circle_members      enable row level security;
alter table public.consent_circle_permissions  enable row level security;

grant select on public.identity_dependent_profiles to authenticated;
create policy identity_dependent_profiles_guardian_read on public.identity_dependent_profiles
  for select to authenticated using (account_id = (select auth.uid()));

-- A person sees their own memberships and permissions only; what a member sees of other members is not decided.
grant select on public.consent_circle_members to authenticated;
create policy consent_circle_members_own_read on public.consent_circle_members
  for select to authenticated using (account_id = (select auth.uid()));

grant select on public.consent_circle_permissions to authenticated;
create policy consent_circle_permissions_own_read on public.consent_circle_permissions
  for select to authenticated using (account_id = (select auth.uid()));

grant select on public.consent_circles to authenticated;
create policy consent_circles_member_read on public.consent_circles
  for select to authenticated using (exists (
    select 1 from public.consent_circle_members m
    where m.circle_id = consent_circles.id and m.account_id = (select auth.uid())));

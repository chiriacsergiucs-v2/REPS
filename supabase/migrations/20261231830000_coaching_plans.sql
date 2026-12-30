-- coaching_plans, coaching_plan_versions, coaching_plan_assignments (Task 1019; F-011 Trainer-authored plans and
-- assignments). Sources: ADR-009 (authorization in the database), owner answer to Question 867 (2026-12-30: a
-- rescheduled workout counts in the week it was originally assigned), docs/flow-04/domains.md (coaching owns Plan and
-- Assignment). Tables and access rules only; the commands are Task 1020. Forward-only and additive (QG-10).
--
-- A plan is its trainer's record. A version is never changed; an edit is a new version. An assignment gives one version
-- to one accepted client and hangs on the relationship, so it goes when the relationship goes. A plan gives the trainer
-- no journal access: `private.can_read` does not know these tables. No client role writes any of them.

create table public.coaching_plans (
  id         uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.identity_profiles (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  revision   integer not null default 1 check (revision >= 1),
  unique (id, trainer_id)
);
create index coaching_plans_trainer on public.coaching_plans (trainer_id);

-- The shape of `content` (exercises and targets) belongs to the plan model (Task 1020).
create table public.coaching_plan_versions (
  plan_id    uuid not null,
  version    integer not null check (version >= 1),
  trainer_id uuid not null references public.identity_profiles (id) on delete cascade,
  content    jsonb not null check (jsonb_typeof(content) = 'object'),
  created_at timestamptz not null default now(),
  primary key (plan_id, version),
  unique (plan_id, version, trainer_id),
  foreign key (plan_id, trainer_id) references public.coaching_plans (id, trainer_id) on delete cascade
);
create index coaching_plan_versions_trainer on public.coaching_plan_versions (trainer_id);
create trigger coaching_plan_versions_append_only before update on public.coaching_plan_versions
  for each row execute function private.forbid_change();

-- One row is one assigned workout; its id stays when the workout moves (B: rescheduled assignments). `due_date` is the
-- current date; `original_due_date` never changes, and `counted_week` (the Monday of its week, D-334) follows it.
create table public.coaching_plan_assignments (
  id                uuid primary key default gen_random_uuid(),
  plan_id           uuid not null,
  version           integer not null,
  relationship_id   uuid not null,
  client_id         uuid not null,
  trainer_id        uuid not null,
  original_due_date date not null check (isfinite(original_due_date)),
  due_date          date not null check (isfinite(due_date)),
  counted_week      date not null
    generated always as (original_due_date - (extract(isodow from original_due_date)::integer - 1)) stored,
  assigned_at       timestamptz not null default now(),
  moved_at          timestamptz,
  moved_by          uuid,
  check (moved_by is null or moved_by in (client_id, trainer_id)),
  check ((moved_at is null) = (moved_by is null)),
  foreign key (plan_id, version, trainer_id)
    references public.coaching_plan_versions (plan_id, version, trainer_id) on delete cascade,
  foreign key (relationship_id, client_id, trainer_id)
    references public.consent_relationships (id, client_id, trainer_id) on delete cascade
);
create index coaching_plan_assignments_version on public.coaching_plan_assignments (plan_id, version, trainer_id);
create index coaching_plan_assignments_relationship
  on public.coaching_plan_assignments (relationship_id, client_id, trainer_id);
create index coaching_plan_assignments_client_week on public.coaching_plan_assignments (client_id, counted_week);
create index coaching_plan_assignments_trainer on public.coaching_plan_assignments (trainer_id);

create function private.coaching_keep_assignment() returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.id, new.plan_id, new.version, new.relationship_id, new.client_id, new.trainer_id, new.original_due_date)
     is distinct from
     (old.id, old.plan_id, old.version, old.relationship_id, old.client_id, old.trainer_id, old.original_due_date) then
    raise exception 'an assignment keeps its identity and original due date';
  end if;
  return new;
end $$;
revoke execute on function private.coaching_keep_assignment() from public, anon, authenticated;
create trigger coaching_plan_assignments_keep before update on public.coaching_plan_assignments
  for each row execute function private.coaching_keep_assignment();

alter table public.coaching_plans            enable row level security;
alter table public.coaching_plan_versions    enable row level security;
alter table public.coaching_plan_assignments enable row level security;
grant select on public.coaching_plans, public.coaching_plan_versions, public.coaching_plan_assignments
  to authenticated;

create policy coaching_plan_assignments_pair on public.coaching_plan_assignments for select to authenticated using (
  (select auth.uid()) in (client_id, trainer_id)
  and exists (select 1 from public.consent_relationships r
               where r.id = coaching_plan_assignments.relationship_id and r.state = 'accepted'));
-- The client reads a plan and a version only through an assignment they can read (the policy above).
create policy coaching_plans_trainer_or_assigned on public.coaching_plans for select to authenticated using (
  trainer_id = (select auth.uid())
  or exists (select 1 from public.coaching_plan_assignments a
              where a.plan_id = coaching_plans.id and a.client_id = (select auth.uid())));
create policy coaching_plan_versions_trainer_or_assigned on public.coaching_plan_versions
  for select to authenticated using (
    trainer_id = (select auth.uid())
    or exists (select 1 from public.coaching_plan_assignments a
                where a.plan_id = coaching_plan_versions.plan_id and a.version = coaching_plan_versions.version
                  and a.client_id = (select auth.uid())));

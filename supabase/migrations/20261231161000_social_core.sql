-- social_core (Task 403, Epic 177 Friends and support groups; ADR-006, ADR-009, Question 58). Friendships, groups,
-- group members and each person's friend code. Tables and read policies only: no client role can write any of them,
-- writes go through the functions of the next file. Question 58: a new relationship kind has its own tables and no
-- journal read; nothing here touches private.can_read or a journal table.
-- A friendship is two rows, one per side, each naming only its own account: each person reads and exports their own
-- row, and a visibility choice belongs to the side that made it. What a friend may see is undecided (legal item 38),
-- so the only values are 'none' (default, deny) and 'name' (the display name); more need the owner's answer.
-- Account deletion reaches every row through the cascades from identity_profiles (a deleted owner deletes the group);
-- the other side of a friendship is removed by the trigger below. The person columns are named account_id, one of the
-- identity columns private.export_account reads, so these rows are in the access copy.

create table public.social_friend_codes (
  account_id uuid primary key references public.identity_profiles (id) on delete cascade,
  code       text not null unique check (code ~ '^[0-9a-f]{16}$'),
  created_at timestamptz not null default now()
);

create table public.social_friendships (
  friendship_id uuid not null,
  account_id    uuid not null references public.identity_profiles (id) on delete cascade,
  requested     boolean not null,                      -- true on the side that sent the request
  state         text not null default 'pending' check (state in ('pending', 'accepted')),
  visibility    text not null default 'none' check (visibility in ('none', 'name')),
  created_at    timestamptz not null default now(),
  primary key (friendship_id, account_id)
);
create index social_friendships_account on public.social_friendships (account_id);

create table public.social_groups (
  id         uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.identity_profiles (id) on delete cascade,   -- the owner
  name       text not null check (char_length(btrim(name)) >= 1 and char_length(name) <= 64),
  created_at timestamptz not null default now()
);
create index social_groups_owner on public.social_groups (account_id);

create table public.social_group_members (
  group_id   uuid not null references public.social_groups (id) on delete cascade,
  account_id uuid not null references public.identity_profiles (id) on delete cascade,
  role       text not null check (role in ('owner', 'member')),
  state      text not null check (state in ('invited', 'member')),
  created_at timestamptz not null default now(),
  member_id  uuid not null default gen_random_uuid() unique,  -- the owner's handle: no account id leaves
  primary key (group_id, account_id)
);
create index social_group_members_account on public.social_group_members (account_id);

alter table public.social_friend_codes  enable row level security;
alter table public.social_friendships   enable row level security;
alter table public.social_groups        enable row level security;
alter table public.social_group_members enable row level security;

-- When one side of a friendship goes (its account is deleted), the other side goes too.
create function private.social_drop_friendship() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.social_friendships where friendship_id = old.friendship_id;
  return old;
end $$;
create trigger social_friendships_drop_pair after delete on public.social_friendships
  for each row execute function private.social_drop_friendship();

grant select on public.social_friend_codes to authenticated;
create policy social_friend_codes_own_read on public.social_friend_codes
  for select to authenticated using (account_id = (select auth.uid()));

grant select on public.social_friendships to authenticated;
create policy social_friendships_own_read on public.social_friendships
  for select to authenticated using (account_id = (select auth.uid()));

-- A person reads their own memberships, and a group only once they are a member of it. Other members are read only
-- through social_get_group.
grant select on public.social_group_members to authenticated;
create policy social_group_members_own_read on public.social_group_members
  for select to authenticated using (account_id = (select auth.uid()));

grant select on public.social_groups to authenticated;
create policy social_groups_member_read on public.social_groups
  for select to authenticated using (exists (
    select 1 from public.social_group_members m
    where m.group_id = social_groups.id and m.account_id = (select auth.uid()) and m.state = 'member'));

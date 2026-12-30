-- discovery community posts (Task 462; PT-1000; F-059 recipe posts is PF-059 in the plan). Five tables and one
-- published-only view. Forward-only and additive (QG-10).
--
-- Deny by default (Question 59): `anon` and `authenticated` hold no write grant; a signed-in account reads only its own
-- rows of the tables; a signed-out visitor reads no table. Everyone, signed out too, reads the view, which holds
-- published posts and published fields only (Question 59: published-only views of recipes). Commands come with Task 463.
--
-- No private field leaves the tables. A reader names an author by `author_handle`, a random id that names no account;
-- `author_name` is typed for the post and never copied from the private display name. The publish command (Task 463)
-- gives all posts of one account the same handle, so a follow (which stores only the handle) covers them.
--
-- No foreign key to a journal table in either direction: a post holds its own text. Every table carries `account_id`,
-- so the rows are in the access copy (private.export_account) and go with the account (cascade).
-- Who moderates posted content and what hosting it requires is open (Legal 30, Legal 37); nothing here states that a
-- post was checked.

create table public.discovery_recipe_posts (
  id             uuid primary key default gen_random_uuid(),
  account_id     uuid not null references public.identity_profiles (id) on delete cascade,
  author_handle  uuid not null,
  author_name    text not null default '' check (char_length(author_name) <= 100),
  title          text not null default '' check (char_length(title) <= 100),
  body           text not null default '' check (char_length(body) <= 4000),
  status         text not null default 'draft' check (status in ('draft', 'published', 'hidden')),
  revision       integer not null default 1 check (revision >= 1),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  published_at   timestamptz,
  constraint discovery_recipe_posts_published_text
    check (status <> 'published' or (title <> '' and body <> '' and published_at is not null))
);
create index discovery_recipe_posts_account on public.discovery_recipe_posts (account_id);
create index discovery_recipe_posts_published on public.discovery_recipe_posts (published_at desc)
  where status = 'published';

create table public.discovery_post_comments (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.discovery_recipe_posts (id) on delete cascade,
  account_id  uuid not null references public.identity_profiles (id) on delete cascade,
  body        text not null check (body <> '' and char_length(body) <= 2000),
  created_at  timestamptz not null default now()
);
create index discovery_post_comments_post on public.discovery_post_comments (post_id);
create index discovery_post_comments_account on public.discovery_post_comments (account_id);

create table public.discovery_post_saves (
  account_id  uuid not null references public.identity_profiles (id) on delete cascade,
  post_id     uuid not null references public.discovery_recipe_posts (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (account_id, post_id)
);
create index discovery_post_saves_post on public.discovery_post_saves (post_id);

create table public.discovery_follows (
  account_id     uuid not null references public.identity_profiles (id) on delete cascade,
  author_handle  uuid not null,
  created_at     timestamptz not null default now(),
  primary key (account_id, author_handle)
);

-- Which badges exist and when one is earned is an owner decision; `badge_key` stays data.
create table public.discovery_badges_earned (
  account_id  uuid not null references public.identity_profiles (id) on delete cascade,
  badge_key   text not null check (badge_key <> '' and char_length(badge_key) <= 100),
  earned_at   timestamptz not null default now(),
  primary key (account_id, badge_key)
);

alter table public.discovery_recipe_posts enable row level security;
alter table public.discovery_post_comments enable row level security;
alter table public.discovery_post_saves enable row level security;
alter table public.discovery_follows enable row level security;
alter table public.discovery_badges_earned enable row level security;

grant select on public.discovery_recipe_posts, public.discovery_post_comments, public.discovery_post_saves,
  public.discovery_follows, public.discovery_badges_earned to authenticated;

create policy discovery_recipe_posts_owner on public.discovery_recipe_posts
  for select to authenticated using (account_id = (select auth.uid()));
create policy discovery_post_comments_owner on public.discovery_post_comments
  for select to authenticated using (account_id = (select auth.uid()));
create policy discovery_post_saves_owner on public.discovery_post_saves
  for select to authenticated using (account_id = (select auth.uid()));
create policy discovery_follows_owner on public.discovery_follows
  for select to authenticated using (account_id = (select auth.uid()));
create policy discovery_badges_earned_owner on public.discovery_badges_earned
  for select to authenticated using (account_id = (select auth.uid()));

-- Runs with its owner's rights, like discovery_published_profiles: an invoker view would need a policy that opens
-- published rows of the base table, account id included.
create view public.discovery_published_posts with (security_barrier = true) as
  select p.id as post_id, p.author_handle, p.author_name, p.title, p.body, p.published_at
  from public.discovery_recipe_posts p
  where p.status = 'published';
grant select on public.discovery_published_posts to anon, authenticated;

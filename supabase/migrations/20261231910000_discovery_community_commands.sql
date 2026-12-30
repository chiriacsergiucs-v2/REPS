-- discovery community commands (Task 463; PF-059). Sources: ADR-009 (authorization in the database), ADR-010
-- (operation ids), ADR-012 (errors are values), Question 59 (signed-out visitors read published posts only).
-- Forward-only and additive (QG-10).
--
-- The actor is always the session. Only the author changes, hides or deletes a post; anyone else is answered
-- `not_found`, as for a post that does not exist. A block in either direction answers and reads the same as an absent
-- post, so it is never revealed. No receipt holds a post or comment text (QG-05): a result names ids, a status and a
-- revision only.

-- One handle per account, kept when every post is deleted, so a follow still covers the next post.
create table private.community_authors (
  account_id    uuid primary key references public.identity_profiles (id) on delete cascade,
  author_handle uuid not null unique default gen_random_uuid()
);
alter table private.community_authors enable row level security;

create table public.discovery_post_reports (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid not null references public.identity_profiles (id) on delete cascade,   -- the reporter
  post_id     uuid not null references public.discovery_recipe_posts (id) on delete cascade,
  reason      text not null default '' check (char_length(reason) <= 1000),
  created_at  timestamptz not null default now(),
  unique (account_id, post_id)
);
create index discovery_post_reports_post on public.discovery_post_reports (post_id);
alter table public.discovery_post_reports enable row level security;
grant select on public.discovery_post_reports to authenticated;
create policy discovery_post_reports_owner on public.discovery_post_reports
  for select to authenticated using (account_id = (select auth.uid()));

-- Redefined from 20261231810000_discovery_community_posts.sql; only the block condition is new. A signed-out visitor has
-- no account, so no block applies.
create or replace view public.discovery_published_posts with (security_barrier = true) as
  select p.id as post_id, p.author_handle, p.author_name, p.title, p.body, p.published_at
  from public.discovery_recipe_posts p
  where p.status = 'published'
    and not exists (select 1 from public.social_blocks k
                      join public.social_blocks o on o.block_id = k.block_id and o.account_id <> k.account_id
                     where k.account_id = (select auth.uid()) and o.account_id = p.account_id);

-- The comments of published posts, for signed-in accounts. It names no account: only whether a comment is the reader's
-- own or the post author's. A blocked commenter, and every comment under a blocked author's post, is absent.
create view public.discovery_post_comment_list with (security_barrier = true) as
  select c.id as comment_id, c.post_id, c.body, c.created_at,
    c.account_id = (select auth.uid()) as mine, c.account_id = p.account_id as by_author
  from public.discovery_post_comments c
  join public.discovery_recipe_posts p on p.id = c.post_id and p.status = 'published'
  where (select auth.uid()) is not null
    and not exists (select 1 from public.social_blocks k
                      join public.social_blocks o on o.block_id = k.block_id and o.account_id <> k.account_id
                     where k.account_id = (select auth.uid()) and o.account_id in (p.account_id, c.account_id));
grant select on public.discovery_post_comment_list to authenticated;

-- The author of a published post the caller may see, or null: absent, hidden, draft and blocked all answer null.
create function private.community_post_author(p_post_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select p.account_id from public.discovery_recipe_posts p
  where p.id = p_post_id and p.status = 'published'
    and not exists (select 1 from public.social_blocks k
                      join public.social_blocks o on o.block_id = k.block_id and o.account_id <> k.account_id
                     where k.account_id = auth.uid() and o.account_id = p.account_id);
$$;

create function private.community_post_json(p public.discovery_recipe_posts) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('postId', p.id, 'status', p.status, 'revision', p.revision);
$$;

-- Saves the caller's post: a new one when `p_post_id` is null. `p_publish` true publishes it (and shows a hidden one
-- again); false stores it as a draft, which takes a published post out of the feed.
create function public.discovery_publish_post(p_operation_id uuid, p_post_id uuid, p_author_name text, p_title text,
  p_body text, p_publish boolean, p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_space constant text := E' \t\r\n';
  v_prior jsonb; v_field text; v_code text; v_handle uuid; cur public.discovery_recipe_posts;
  v_name text := btrim(p_author_name, v_space); v_title text := btrim(p_title, v_space);
  v_body text := btrim(p_body, v_space);
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'discovery_publish_post',
    jsonb_build_object('postId', p_post_id, 'authorName', p_author_name, 'title', p_title, 'body', p_body,
      'publish', p_publish, 'baseRevision', p_base_revision));
  if v_prior is not null then return v_prior; end if;

  select f.field, f.code into v_field, v_code
  from (values
    (1, 'authorName', case when v_name is null then 'required' when char_length(v_name) > 100 then 'too_long' end),
    (2, 'title', case when v_title is null or (p_publish and v_title = '') then 'required'
                      when char_length(v_title) > 100 then 'too_long' end),
    (3, 'body', case when v_body is null or (p_publish and v_body = '') then 'required'
                     when char_length(v_body) > 4000 then 'too_long' end),
    (4, 'publish', case when p_publish is null then 'required' end)
  ) f(n, field, code)
  where f.code is not null order by f.n limit 1;
  if v_code is not null then
    return private.op_finish(p_operation_id,
      private.err('invalid', jsonb_build_object('field', v_field, 'code', v_code)));
  end if;

  if p_post_id is null then
    insert into private.community_authors (account_id) values (auth.uid()) on conflict (account_id) do nothing;
    select a.author_handle into v_handle from private.community_authors a where a.account_id = auth.uid();
    insert into public.discovery_recipe_posts (account_id, author_handle, author_name, title, body, status, published_at)
    values (auth.uid(), v_handle, v_name, v_title, v_body,
      case when p_publish then 'published' else 'draft' end, case when p_publish then now() end)
    returning * into cur;
    return private.op_finish(p_operation_id, private.ok(private.community_post_json(cur)));
  end if;

  select * into cur from public.discovery_recipe_posts where id = p_post_id and account_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if p_base_revision is null or cur.revision <> p_base_revision then
    return private.op_finish(p_operation_id,
      private.err('stale_revision', jsonb_build_object('currentRevision', cur.revision)));
  end if;
  update public.discovery_recipe_posts
     set author_name = v_name, title = v_title, body = v_body,
         status = case when p_publish then 'published' else 'draft' end,
         published_at = case when p_publish then coalesce(cur.published_at, now()) else cur.published_at end,
         revision = cur.revision + 1, updated_at = now()
   where id = cur.id
  returning * into cur;
  return private.op_finish(p_operation_id, private.ok(private.community_post_json(cur)));
end $$;

create function public.discovery_hide_post(p_operation_id uuid, p_post_id uuid, p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; cur public.discovery_recipe_posts;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'discovery_hide_post',
    jsonb_build_object('postId', p_post_id, 'baseRevision', p_base_revision));
  if v_prior is not null then return v_prior; end if;
  select * into cur from public.discovery_recipe_posts where id = p_post_id and account_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if p_base_revision is null or cur.revision <> p_base_revision then
    return private.op_finish(p_operation_id,
      private.err('stale_revision', jsonb_build_object('currentRevision', cur.revision)));
  end if;
  update public.discovery_recipe_posts set status = 'hidden', revision = cur.revision + 1, updated_at = now()
   where id = cur.id returning * into cur;
  return private.op_finish(p_operation_id, private.ok(private.community_post_json(cur)));
end $$;

-- Deleting removes the post with its comments, saves and reports.
create function public.discovery_delete_post(p_operation_id uuid, p_post_id uuid, p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; cur public.discovery_recipe_posts;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'discovery_delete_post',
    jsonb_build_object('postId', p_post_id, 'baseRevision', p_base_revision));
  if v_prior is not null then return v_prior; end if;
  select * into cur from public.discovery_recipe_posts where id = p_post_id and account_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if p_base_revision is null or cur.revision <> p_base_revision then
    return private.op_finish(p_operation_id,
      private.err('stale_revision', jsonb_build_object('currentRevision', cur.revision)));
  end if;
  delete from public.discovery_recipe_posts where id = cur.id;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('postId', cur.id)));
end $$;

create function public.discovery_comment_post(p_operation_id uuid, p_post_id uuid, p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_id uuid; v_body text := btrim(p_body, E' \t\r\n');
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'discovery_comment_post',
    jsonb_build_object('postId', p_post_id, 'body', p_body));
  if v_prior is not null then return v_prior; end if;
  if v_body is null or v_body = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"required"}'));
  end if;
  if char_length(v_body) > 2000 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"too_long"}'));
  end if;
  if private.community_post_author(p_post_id) is null then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  insert into public.discovery_post_comments (post_id, account_id, body) values (p_post_id, auth.uid(), v_body)
  returning id into v_id;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('commentId', v_id)));
end $$;

-- Removing a save or a follow only deletes the caller's own row, so it answers the same whatever the post is now.
create function public.discovery_save_post(p_operation_id uuid, p_post_id uuid, p_saved boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'discovery_save_post',
    jsonb_build_object('postId', p_post_id, 'saved', p_saved));
  if v_prior is not null then return v_prior; end if;
  if p_saved is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"saved","code":"required"}'));
  end if;
  if not p_saved then
    delete from public.discovery_post_saves where account_id = auth.uid() and post_id = p_post_id;
  else
    if private.community_post_author(p_post_id) is null then
      return private.op_finish(p_operation_id, private.err('not_found'));
    end if;
    insert into public.discovery_post_saves (account_id, post_id) values (auth.uid(), p_post_id)
    on conflict do nothing;
  end if;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('saved', p_saved)));
end $$;

create function public.discovery_follow_author(p_operation_id uuid, p_author_handle uuid, p_following boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_author uuid;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'discovery_follow_author',
    jsonb_build_object('authorHandle', p_author_handle, 'following', p_following));
  if v_prior is not null then return v_prior; end if;
  if p_following is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"following","code":"required"}'));
  end if;
  if not p_following then
    delete from public.discovery_follows where account_id = auth.uid() and author_handle = p_author_handle;
  else
    select a.account_id into v_author from private.community_authors a where a.author_handle = p_author_handle;
    if v_author = auth.uid() then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"authorHandle","code":"own"}'));
    end if;
    if not exists (select 1 from public.discovery_recipe_posts p
                    where p.author_handle = p_author_handle and private.community_post_author(p.id) is not null) then
      return private.op_finish(p_operation_id, private.err('not_found'));
    end if;
    insert into public.discovery_follows (account_id, author_handle) values (auth.uid(), p_author_handle)
    on conflict do nothing;
  end if;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('following', p_following)));
end $$;

-- One report per account and post; a second one keeps the first. Who reads reports is a later task.
create function public.discovery_report_post(p_operation_id uuid, p_post_id uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_author uuid; v_reason text := btrim(p_reason, E' \t\r\n');
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'discovery_report_post',
    jsonb_build_object('postId', p_post_id, 'reason', p_reason));
  if v_prior is not null then return v_prior; end if;
  if v_reason is null or char_length(v_reason) > 1000 then
    return private.op_finish(p_operation_id, private.err('invalid',
      jsonb_build_object('field', 'reason', 'code', case when v_reason is null then 'required' else 'too_long' end)));
  end if;
  v_author := private.community_post_author(p_post_id);
  if v_author is null then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if v_author = auth.uid() then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"postId","code":"own"}'));
  end if;
  insert into public.discovery_post_reports (account_id, post_id, reason) values (auth.uid(), p_post_id, v_reason)
  on conflict (account_id, post_id) do nothing;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('reported', true)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.discovery_publish_post(uuid, uuid, text, text, text, boolean, integer)
  to authenticated;
grant execute on function public.discovery_hide_post(uuid, uuid, integer) to authenticated;
grant execute on function public.discovery_delete_post(uuid, uuid, integer) to authenticated;
grant execute on function public.discovery_comment_post(uuid, uuid, text) to authenticated;
grant execute on function public.discovery_save_post(uuid, uuid, boolean) to authenticated;
grant execute on function public.discovery_follow_author(uuid, uuid, boolean) to authenticated;
grant execute on function public.discovery_report_post(uuid, uuid, text) to authenticated;

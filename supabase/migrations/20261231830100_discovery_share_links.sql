-- discovery_share_links, discovery_share_attributions (Task 1024; F-026 Stories sharing experiment (O01)). Sources:
-- B:581 (excluded fields leave image and link, no journal values in the URL), ADR-009, ADR-010, ADR-012, owner answer
-- to Question 870 (2026-12-30: count a visitor only after an explicit action). Forward-only and additive (QG-10).
--
-- A link is a random token and the fields its owner left out; the row holds no journal value and the URL carries only
-- the token. Opening a URL writes nothing, so an automated preview counts nobody. A visitor is counted when a signed-in
-- account other than the owner calls `discovery_continue_from_share`; `anon` executes no function (T-020).

create table public.discovery_share_links (
  id              uuid primary key default gen_random_uuid(),
  client_id       uuid not null references public.identity_profiles (id) on delete cascade,
  token           text not null unique check (token ~ '^[A-Za-z0-9_-]{22}$'),
  excluded_fields text[] not null check (private.story_fields_check(excluded_fields) is null),
  created_at      timestamptz not null default now()
);
create index discovery_share_links_client on public.discovery_share_links (client_id);

create table public.discovery_share_attributions (
  link_id    uuid not null references public.discovery_share_links (id) on delete cascade,
  account_id uuid not null references public.identity_profiles (id) on delete cascade,   -- the visitor
  created_at timestamptz not null default now(),
  primary key (link_id, account_id)
);
create index discovery_share_attributions_account on public.discovery_share_attributions (account_id);

alter table public.discovery_share_links        enable row level security;
alter table public.discovery_share_attributions enable row level security;
grant select on public.discovery_share_links, public.discovery_share_attributions to authenticated;
create policy discovery_share_links_owner on public.discovery_share_links
  for select to authenticated using (client_id = (select auth.uid()));
-- The owner of a link does not learn which accounts followed it.
create policy discovery_share_attributions_visitor on public.discovery_share_attributions
  for select to authenticated using (account_id = (select auth.uid()));

create function public.discovery_create_share_link(p_operation_id uuid, p_excluded_fields text[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_code text; l public.discovery_share_links;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'discovery_create_share_link',
    jsonb_build_object('excludedFields', to_jsonb(p_excluded_fields)));
  if v_prior is not null then return v_prior; end if;
  v_code := private.story_fields_check(p_excluded_fields);
  if v_code is not null then
    return private.op_finish(p_operation_id,
      private.err('invalid', jsonb_build_object('field', 'excludedFields', 'code', v_code)));
  end if;
  insert into public.discovery_share_links (client_id, token, excluded_fields)
  values (auth.uid(), rtrim(translate(encode(extensions.gen_random_bytes(16), 'base64'), '+/', '-_'), '='),
    p_excluded_fields)
  returning * into l;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('linkId', l.id, 'token', l.token,
    'excludedFields', to_jsonb(l.excluded_fields))));
end $$;

-- The visitor's explicit action. The owner's own link and a second continue are not counted again.
create function public.discovery_continue_from_share(p_operation_id uuid, p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; l public.discovery_share_links;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'discovery_continue_from_share',
    jsonb_build_object('token', p_token));
  if v_prior is not null then return v_prior; end if;
  select * into l from public.discovery_share_links where token = p_token for share;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if l.client_id <> auth.uid() then
    insert into public.discovery_share_attributions (link_id, account_id) values (l.id, auth.uid())
    on conflict do nothing;
  end if;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('counted', l.client_id <> auth.uid())));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.discovery_create_share_link(uuid, text[]) to authenticated;
grant execute on function public.discovery_continue_from_share(uuid, text) to authenticated;

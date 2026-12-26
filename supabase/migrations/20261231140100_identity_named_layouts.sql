-- identity_named_layouts (Task 913; F-098 Customizable home dashboard, ADR-054): the layouts an account saves under a
-- name, beside the one current layout per surface of identity_dashboard_layouts. Forward-only and additive: one table,
-- one private helper and three commands. A named layout is checked by the same private.dashboard_validate as the
-- current one (BR-050), is not journal data and is never readable by a trainer (BR-051).

create table public.identity_named_layouts (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid not null references public.identity_profiles (id) on delete cascade,
  surface     text not null check (surface in ('client_home', 'trainer_home')),
  name        text not null check (char_length(name) between 1 and 40 and name = btrim(name)),
  layout      jsonb not null,
  revision    integer not null default 1 check (revision >= 1),
  updated_at  timestamptz not null default now()
);
create unique index identity_named_layouts_name on public.identity_named_layouts (account_id, surface, lower(name));

alter table public.identity_named_layouts enable row level security;
grant select on public.identity_named_layouts to authenticated;
-- BR-051: the owner reads their own rows; nobody writes directly (no insert, update or delete policy or grant).
create policy identity_named_layouts_owner on public.identity_named_layouts
  for select to authenticated using (account_id = (select auth.uid()));

create function private.named_layout_json(p public.identity_named_layouts) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'surface', p.surface, 'name', p.name, 'layout', p.layout,
    'revision', p.revision, 'updatedAt', p.updated_at);
$$;

-- C-ID-23 listNamedLayouts: the caller's own named layouts of one surface, by name.
create function public.identity_list_named_layouts(p_surface text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_surface is null or p_surface not in ('client_home', 'trainer_home') then
    return private.err('invalid', '{"field":"surface","code":"invalid"}');
  end if;
  return private.ok(coalesce((
    select jsonb_agg(private.named_layout_json(n) order by lower(n.name), n.id)
      from public.identity_named_layouts n
     where n.account_id = auth.uid() and n.surface = p_surface), '[]'::jsonb));
end $$;

-- C-ID-24 saveNamedLayout: a null id creates, at most 10 per surface; an id replaces name and layout when the base
-- revision is the stored one, else `stale_revision` with the current row. A name is unique per surface, ignoring case.
create function public.identity_save_named_layout(p_operation_id uuid, p_surface text, p_name text, p_layout jsonb,
  p_id uuid, p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_error jsonb; cur public.identity_named_layouts;
  v_name text := btrim(coalesce(p_name, ''));
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'identity_save_named_layout', jsonb_build_object('surface', p_surface,
    'name', p_name, 'layout', p_layout, 'id', p_id, 'baseRevision', p_base_revision));
  if v_prior is not null then return v_prior; end if;

  if p_surface is null or p_surface not in ('client_home', 'trainer_home') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"surface","code":"invalid"}'));
  end if;
  if v_name = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  if char_length(v_name) > 40 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}'));
  end if;
  v_error := private.dashboard_validate(p_surface, p_layout);
  if v_error is not null then return private.op_finish(p_operation_id, v_error); end if;

  -- One writer per account and surface at a time, so the name check and the count of 10 hold.
  perform pg_advisory_xact_lock(hashtextextended('named_layout:' || auth.uid()::text || ':' || p_surface, 0));

  if p_id is not null then
    select * into cur from public.identity_named_layouts
     where id = p_id and account_id = auth.uid() and surface = p_surface for update;
    if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
    if p_base_revision is null or cur.revision <> p_base_revision then
      return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
        'currentRevision', cur.revision, 'current', private.named_layout_json(cur))));
    end if;
  end if;

  if exists (select 1 from public.identity_named_layouts
              where account_id = auth.uid() and surface = p_surface and lower(name) = lower(v_name)
                and id is distinct from p_id) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"duplicate"}'));
  end if;

  if p_id is null then
    if (select count(*) from public.identity_named_layouts
         where account_id = auth.uid() and surface = p_surface) >= 10 then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_many","max":10}'));
    end if;
    insert into public.identity_named_layouts (account_id, surface, name, layout)
    values (auth.uid(), p_surface, v_name, p_layout)
    returning * into cur;
  else
    update public.identity_named_layouts
       set name = v_name, layout = p_layout, revision = cur.revision + 1, updated_at = now()
     where id = cur.id
    returning * into cur;
  end if;
  return private.op_finish(p_operation_id, private.ok(private.named_layout_json(cur)));
end $$;

-- C-ID-25 deleteNamedLayout: removes the caller's own row; a row already gone (or another account's) answers the same.
create function public.identity_delete_named_layout(p_operation_id uuid, p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'identity_delete_named_layout', jsonb_build_object('id', p_id));
  if v_prior is not null then return v_prior; end if;
  delete from public.identity_named_layouts where id = p_id and account_id = auth.uid();
  return private.op_finish(p_operation_id, private.ok('null'::jsonb));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.identity_list_named_layouts(text) to authenticated;
grant execute on function public.identity_save_named_layout(uuid, text, text, jsonb, uuid, integer) to authenticated;
grant execute on function public.identity_delete_named_layout(uuid, uuid) to authenticated;

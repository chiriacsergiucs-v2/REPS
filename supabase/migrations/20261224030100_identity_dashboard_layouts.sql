-- identity_dashboard_layouts (Task 756; F-098 Customizable home dashboard). Source: ADR-033 decisions 4 and 5, contracts
-- C-ID-13 and C-ID-14, BR-050 (layout validity) and BR-051 (layout privacy), data-model.md › DashboardLayout.
-- Forward-only and additive: one registry table, one layout table, two private helpers and two commands.
--
-- The server runs the rules of the shared model (`packages/shared/src/dashboard.ts`, C-PL-06) in the same order: the
-- shape (parseLayout), then 24 widgets, then 8 KB, then each widget's type, surface, size, config and singleton, then
-- the fixed widgets. It never repairs or cuts a layout (QG-15). 8 KB is 8,192 UTF-8 bytes of the compact JSON, the
-- client's `layoutBytes`; `jsonb::text` adds spaces after ':' and ',', so the size is computed from the structure.
--
-- The widget registry is `private.dashboard_widget_types`, the server's copy of each app's `WidgetSpec` data. It starts
-- empty: the task that registers a widget type in the apps adds its row in its own migration (Task 757 for the client
-- home defaults). A layout naming a type that has no row is `unknown_type`.
--
-- A layout is not journal data: it is absent from `private.can_read`, a trainer never reads one (BR-051), and the
-- operation `identity_set_dashboard_layout` is outside the health-consent gate, which covers only `food_*`,
-- `strength_*` and the two import commands (`private.health_consent_subject`, last redefined in
-- 20261222060100_transfer_activities.sql). The actor is the session account, never a parameter.

create table private.dashboard_widget_types (
  type         text primary key check (type ~ '^[a-z0-9_]{1,64}$'),
  surface      text not null check (surface in ('client_home', 'trainer_home')),
  sizes        text[] not null check (cardinality(sizes) between 1 and 3 and sizes <@ array['S', 'M', 'L']),
  removable    boolean not null,
  singleton    boolean not null,
  config_keys  text[] not null default '{}'
);

create table public.identity_dashboard_layouts (
  account_id  uuid not null references public.identity_profiles (id) on delete cascade,
  surface     text not null check (surface in ('client_home', 'trainer_home')),
  layout      jsonb not null,
  revision    integer not null default 1 check (revision >= 1),
  updated_at  timestamptz not null default now(),
  primary key (account_id, surface)
);

alter table public.identity_dashboard_layouts enable row level security;
grant select on public.identity_dashboard_layouts to authenticated;
-- BR-051: the owner reads their own rows; nobody writes directly (no insert, update or delete policy or grant).
create policy identity_dashboard_layouts_owner on public.identity_dashboard_layouts
  for select to authenticated using (account_id = auth.uid());

-- The UTF-8 byte length of the compact JSON text of a value, as `JSON.stringify` writes it (no spaces). Strings and
-- scalars keep Postgres's own text, whose escapes match JSON.stringify's for valid UTF-8 text.
create function private.json_compact_bytes(p jsonb) returns bigint
language plpgsql immutable set search_path = '' as $$
declare
  v_total bigint := 0; v_count integer := 0; k text; v jsonb;
begin
  if jsonb_typeof(p) = 'object' then
    for k, v in select key, value from jsonb_each(p) loop
      v_total := v_total + octet_length(to_jsonb(k)::text) + 1 + private.json_compact_bytes(v);
      v_count := v_count + 1;
    end loop;
    return 2 + v_total + greatest(v_count - 1, 0);
  elsif jsonb_typeof(p) = 'array' then
    for v in select value from jsonb_array_elements(p) loop
      v_total := v_total + private.json_compact_bytes(v);
      v_count := v_count + 1;
    end loop;
    return 2 + v_total + greatest(v_count - 1, 0);
  end if;
  return octet_length(p::text);
end $$;

-- BR-050 for one surface: null when the layout holds, else the first broken rule as
-- `{"ok":false,"error":{"kind":"invalid","field":"layout","code":<kind>,...detail}}`.
create function private.dashboard_validate(p_surface text, p_layout jsonb) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  w jsonb; k text; v jsonb; spec private.dashboard_widget_types;
  v_ids text[] := '{}'; v_types text[] := '{}'; v_count integer; v_bytes bigint;
begin
  -- The shape (parseLayout).
  if jsonb_typeof(p_layout) is distinct from 'object' then
    return private.err('invalid', '{"field":"layout","code":"not_an_object"}');
  end if;
  if p_layout->'version' is distinct from '1'::jsonb then
    return private.err('invalid', '{"field":"layout","code":"version"}');
  end if;
  if p_layout->>'surface' is distinct from p_surface then
    return private.err('invalid', '{"field":"layout","code":"surface"}');
  end if;
  if jsonb_typeof(p_layout->'widgets') is distinct from 'array' then
    return private.err('invalid', '{"field":"layout","code":"widgets"}');
  end if;
  for w in select value from jsonb_array_elements(p_layout->'widgets') loop
    if jsonb_typeof(w) is distinct from 'object' then
      return private.err('invalid', '{"field":"layout","code":"widget"}');
    end if;
    if jsonb_typeof(w->'id') is distinct from 'string' or (w->>'id') !~ '^[A-Za-z0-9_-]{1,64}$' then
      return private.err('invalid', '{"field":"layout","code":"widget_id"}');
    end if;
    if (w->>'id') = any(v_ids) then
      return private.err('invalid', '{"field":"layout","code":"duplicate_id"}');
    end if;
    v_ids := v_ids || (w->>'id');
    if jsonb_typeof(w->'type') is distinct from 'string' or char_length(w->>'type') not between 1 and 64 then
      return private.err('invalid', '{"field":"layout","code":"widget_type"}');
    end if;
    if jsonb_typeof(w->'size') is distinct from 'string' or (w->>'size') not in ('S', 'M', 'L') then
      return private.err('invalid', '{"field":"layout","code":"widget_size"}');
    end if;
    if jsonb_typeof(w->'config') is distinct from 'object' then
      return private.err('invalid', '{"field":"layout","code":"widget_config"}');
    end if;
    if exists (select 1 from jsonb_each(w->'config') as c where jsonb_typeof(c.value) <> 'string') then
      return private.err('invalid', '{"field":"layout","code":"widget_config"}');
    end if;
  end loop;

  -- The limits (Question 767).
  v_count := jsonb_array_length(p_layout->'widgets');
  if v_count > 24 then
    return private.err('invalid', jsonb_build_object('field', 'layout', 'code', 'too_many_widgets',
      'count', v_count, 'max', 24));
  end if;
  v_bytes := private.json_compact_bytes(p_layout);
  if v_bytes > 8192 then
    return private.err('invalid', jsonb_build_object('field', 'layout', 'code', 'layout_too_large',
      'bytes', v_bytes, 'max', 8192));
  end if;

  -- Each widget against the registry, in list order.
  for w in select value from jsonb_array_elements(p_layout->'widgets') loop
    select * into spec from private.dashboard_widget_types where type = w->>'type';
    if not found then
      return private.err('invalid', jsonb_build_object('field', 'layout', 'code', 'unknown_type',
        'widgetId', w->>'id', 'type', w->>'type'));
    end if;
    if spec.surface <> p_surface then
      return private.err('invalid', jsonb_build_object('field', 'layout', 'code', 'wrong_surface',
        'widgetId', w->>'id', 'type', w->>'type'));
    end if;
    if not ((w->>'size') = any(spec.sizes)) then
      return private.err('invalid', jsonb_build_object('field', 'layout', 'code', 'size_not_allowed',
        'widgetId', w->>'id', 'size', w->>'size'));
    end if;
    foreach k in array spec.config_keys loop
      if (w->'config'->>k) is null
         or (w->'config'->>k) !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        return private.err('invalid', jsonb_build_object('field', 'layout', 'code', 'config_invalid',
          'widgetId', w->>'id', 'key', k));
      end if;
    end loop;
    for k in select key from jsonb_each(w->'config') loop
      if not (k = any(spec.config_keys)) then
        return private.err('invalid', jsonb_build_object('field', 'layout', 'code', 'config_invalid',
          'widgetId', w->>'id', 'key', k));
      end if;
    end loop;
    if spec.singleton and spec.type = any(v_types) then
      return private.err('invalid', jsonb_build_object('field', 'layout', 'code', 'duplicate_singleton',
        'type', spec.type));
    end if;
    v_types := v_types || spec.type;
  end loop;

  -- Fixed widgets stay (AC-F098-09).
  for spec in select * from private.dashboard_widget_types
               where surface = p_surface and not removable and not (type = any(v_types)) order by type loop
    return private.err('invalid', jsonb_build_object('field', 'layout', 'code', 'fixed_removed', 'type', spec.type));
  end loop;
  return null;
end $$;

create function private.dashboard_layout_json(p public.identity_dashboard_layouts) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('surface', p.surface, 'layout', p.layout, 'revision', p.revision,
    'updatedAt', p.updated_at);
$$;

-- C-ID-13 getDashboardLayout (AC-F098-07, AC-F098-10): the caller's own row for the surface, or null.
create function public.identity_get_dashboard_layout(p_surface text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  cur public.identity_dashboard_layouts;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_surface is null or p_surface not in ('client_home', 'trainer_home') then
    return private.err('invalid', '{"field":"surface","code":"invalid"}');
  end if;
  select * into cur from public.identity_dashboard_layouts where account_id = auth.uid() and surface = p_surface;
  if not found then return private.ok('null'::jsonb); end if;
  return private.ok(private.dashboard_layout_json(cur));
end $$;

-- C-ID-14 setDashboardLayout (AC-F098-04, AC-F098-08, AC-F098-10, AC-F098-13). A null base revision creates the first
-- row; when a row exists already (another device saved first), it answers `stale_revision` with that row. A base that
-- differs from the stored revision answers the same. A base given while no row exists is `invalid`. Two first saves at
-- once: the primary key keeps one row and the later one answers `stale_revision` (BR-019).
create function public.identity_set_dashboard_layout(p_operation_id uuid, p_surface text, p_layout jsonb,
  p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_error jsonb; cur public.identity_dashboard_layouts;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'identity_set_dashboard_layout',
    jsonb_build_object('surface', p_surface, 'layout', p_layout, 'baseRevision', p_base_revision));
  if v_prior is not null then return v_prior; end if;

  if p_surface is null or p_surface not in ('client_home', 'trainer_home') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"surface","code":"invalid"}'));
  end if;
  v_error := private.dashboard_validate(p_surface, p_layout);
  if v_error is not null then return private.op_finish(p_operation_id, v_error); end if;

  select * into cur from public.identity_dashboard_layouts
   where account_id = auth.uid() and surface = p_surface for update;
  if not found then
    if p_base_revision is not null then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"no_row"}'));
    end if;
    insert into public.identity_dashboard_layouts (account_id, surface, layout)
    values (auth.uid(), p_surface, p_layout)
    on conflict (account_id, surface) do nothing
    returning * into cur;
    if not found then
      select * into cur from public.identity_dashboard_layouts where account_id = auth.uid() and surface = p_surface;
      return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
        'currentRevision', cur.revision, 'current', private.dashboard_layout_json(cur))));
    end if;
    return private.op_finish(p_operation_id, private.ok(private.dashboard_layout_json(cur)));
  end if;

  if p_base_revision is null or cur.revision <> p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.dashboard_layout_json(cur))));
  end if;
  update public.identity_dashboard_layouts set layout = p_layout, revision = cur.revision + 1, updated_at = now()
   where account_id = cur.account_id and surface = cur.surface
  returning * into cur;
  return private.op_finish(p_operation_id, private.ok(private.dashboard_layout_json(cur)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.identity_get_dashboard_layout(text) to authenticated;
grant execute on function public.identity_set_dashboard_layout(uuid, text, jsonb, integer) to authenticated;

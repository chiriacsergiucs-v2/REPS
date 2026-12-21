-- Nice-to-have A7-15 of the 2026-12-20 issue ledger (Task 860): private.dashboard_validate measured the compact byte
-- size with the recursive private.json_compact_bytes before applying the 8,192-byte cap, so a layout with a deeply
-- nested extra key could hit Postgres's stack-depth error and answer a raw error instead of the typed
-- `layout_too_large`. The size and the nesting depth are now checked first. Everything else is as in
-- 20261224030100_identity_dashboard_layouts.sql: same signature, `stable`, search_path and callers (create or replace).
-- Forward-only (QG-10): the applied migration is not edited.

create or replace function private.dashboard_validate(p_surface text, p_layout jsonb) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  w jsonb; k text; v jsonb; spec private.dashboard_widget_types;
  v_ids text[] := '{}'; v_types text[] := '{}'; v_count integer; v_bytes bigint;
begin
  -- The shape (parseLayout).
  if jsonb_typeof(p_layout) is distinct from 'object' then
    return private.err('invalid', '{"field":"layout","code":"not_an_object"}');
  end if;
  -- A7-15: reject before anything recurses over the payload. The jsonb text is never shorter than the compact JSON
  -- text (it only adds spaces after ':' and ','), and at worst about twice as long, so a text over four times the cap
  -- cannot hold. A legitimate layout nests four levels (layout, widgets, widget, config): a deeper value hides in an
  -- extra key and would make private.json_compact_bytes recurse until the stack-depth error (a raw error, not typed).
  if octet_length(p_layout::text) > 4 * 8192 or jsonb_path_exists(p_layout, '$.**{8 to last}') then
    return private.err('invalid', jsonb_build_object('field', 'layout', 'code', 'layout_too_large', 'max', 8192));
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

-- One rule for "the grant is currently shared" (ledger P3-22; ADR-009, F-003): `private.grant_shared` holds it, and
-- `private.can_read`, `food_get_goals` and `transfer_export_journal` call it. No access changes. The bodies are otherwise
-- the ones they replace (20261214130200, 20261231093900, 20261231097300). Forward-only (QG-10).

-- Invoker rights and no `set` clause, so the planner inlines it into its definer callers; every name is qualified. No API
-- role may execute it (D-436): it answers about any pair of accounts.
create function private.grant_shared(p_client uuid, p_trainer uuid, p_category text)
returns boolean language sql stable as $$
  select exists (
    select 1
    from public.consent_relationships r
    cross join lateral (
      select g.state from public.consent_grant_versions g
      where g.relationship_id = r.id and g.category = p_category
      order by g.version desc limit 1) cur
    where r.client_id = p_client and r.trainer_id = p_trainer and r.state = 'accepted'
      and cur.state = 'shared');
$$;
revoke execute on function private.grant_shared(uuid, uuid, text) from public, anon, authenticated;

create or replace function private.can_read(p_actor uuid, p_client uuid, p_category text, p_entry_date date)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when (select auth.uid()) is not null and p_actor is distinct from (select auth.uid()) then false
    else coalesce(p_actor = p_client, false) or private.grant_shared(p_client, p_actor, p_category)
  end;
$$;

create or replace function public.food_get_goals()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(private.goal_json(g) order by g.effective_from desc, g.created_at desc), '[]'::jsonb)
  from public.food_goals g
  where g.client_id = auth.uid() and private.has_health_consent(auth.uid())
    and (g.set_by = g.client_id or private.grant_shared(g.client_id, g.set_by, 'nutrition'));
$$;

create or replace function public.transfer_export_journal()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  r record;
  v_rows jsonb;
  v_tables jsonb := '{}'::jsonb;
  v_where text;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  for r in
    select c.relname as rel,
           bool_or(a.attname = 'deleted_at') as soft_delete,
           string_agg(format('%L, t.%I::text', a.attname, a.attname), ', ' order by a.attnum)
             filter (where a.atttypid = 'pg_catalog.numeric'::pg_catalog.regtype) as decimals
      from pg_catalog.pg_class c
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
     where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relname ~ '^(food|strength|transfer)_'
     group by c.relname
    having bool_or(a.attname = 'client_id')
     order by c.relname
  loop
    v_where := 't.client_id = $1';
    if r.rel = 'food_personal_foods' then
      v_where := v_where || ' and (t.deleted_at is null or exists (select 1 from public.food_recipe_ingredients i '
        || 'where i.food_id = t.id and i.client_id = $1) or exists (select 1 from public.food_meal_plan_items p '
        || 'where p.food_id = t.id and p.client_id = $1))';
    elsif r.soft_delete then
      v_where := v_where || ' and t.deleted_at is null';
    end if;
    if r.rel = 'strength_sets' then
      v_where := v_where || ' and exists (select 1 from public.strength_sessions s '
        || 'where s.id = t.session_id and s.deleted_at is null)';
    elsif r.rel = 'transfer_import_rows' then
      v_where := v_where || ' and not exists (select 1 from public.strength_sessions s '
        || 'where s.id = t.session_id and s.deleted_at is not null)';
    elsif r.rel = 'food_personal_servings' then
      v_where := v_where || ' and exists (select 1 from public.food_personal_foods f where f.id = t.food_id '
        || 'and (f.deleted_at is null or exists (select 1 from public.food_recipe_ingredients i '
        || 'where i.food_id = f.id and i.client_id = $1) or exists (select 1 from public.food_meal_plan_items p '
        || 'where p.food_id = f.id and p.client_id = $1)))';
    elsif r.rel = 'food_entry_details' then
      v_where := v_where || ' and exists (select 1 from public.food_entries e '
        || 'where e.id = t.entry_id and e.deleted_at is null)';
    elsif r.rel = 'food_goals' then
      v_where := v_where || ' and (t.set_by = t.client_id or private.grant_shared(t.client_id, t.set_by, ''nutrition''))';
    end if;
    execute format(
      'select coalesce(jsonb_agg(x.doc), ''[]''::jsonb) from '
      || '(select (to_jsonb(t) || jsonb_build_object(%s)) - ''{client_id,created_operation_id,last_operation_id,'
      || 'operation_id,name_key,fingerprint,file_fingerprint,storage_path}''::text[] as doc from public.%I t where %s) x',
      coalesce(r.decimals, ''), r.rel, v_where)
      into v_rows using auth.uid();
    v_tables := v_tables || jsonb_build_object(r.rel, v_rows);
  end loop;
  return private.ok(jsonb_build_object('tables', v_tables));
end $$;

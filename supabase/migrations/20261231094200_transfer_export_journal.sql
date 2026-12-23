-- transfer_export_journal (Task 908; C-TR-18; ADR-044, owner decision 2026-12-23): the caller's whole journal as one
-- answer, so that nothing the consent gate hides is out of reach after a withdrawal. Security definer, no parameter:
-- only the caller's own rows come back, and no consent is needed. `transfer_export_workouts` and `transfer_export_food`
-- and their files do not change.
--
-- Every public `food_*`, `strength_*` and `transfer_*` table with a `client_id` is read from the catalog, so a new
-- journal table is included without a change here. Left out: soft-deleted rows (as in the other two exports), except a
-- deleted personal food that a recipe still names (and its servings); the import rows of a deleted session; the
-- account, operation, lookup-key, file fingerprint and storage path columns. Rows are in no set order. A goal set by a
-- trainer is included under the rule of `food_get_goals` (the grant is still shared). Numeric values are text (D-408).

create function public.transfer_export_journal()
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
        || 'where i.food_id = t.id and i.client_id = $1))';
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
        || 'where i.food_id = f.id and i.client_id = $1)))';
    elsif r.rel = 'food_entry_details' then
      v_where := v_where || ' and exists (select 1 from public.food_entries e '
        || 'where e.id = t.entry_id and e.deleted_at is null)';
    elsif r.rel = 'food_goals' then
      v_where := v_where || ' and (t.set_by = t.client_id or exists (select 1 from public.consent_relationships l '
        || 'cross join lateral (select g.state from public.consent_grant_versions g where g.relationship_id = l.id '
        || 'and g.category = ''nutrition'' order by g.version desc limit 1) cur where l.client_id = t.client_id '
        || 'and l.trainer_id = t.set_by and l.state = ''accepted'' and cur.state = ''shared''))';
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

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.transfer_export_journal() to authenticated;

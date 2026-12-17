-- food_repeat_entry repeats an energy-only entry (Task 79; F-014 multi-day repeat, BR-049). Source: owner decision
-- D-513 (2026-12-15, "Copy as is"): an energy-only source has no label basis; it is repeated by copying its stored
-- energy value exactly, guessing nothing. Nothing is derived or recomputed, so D-301 (a copy never infers a basis) and
-- BR-008 (energy is the declared value) hold. Forward-only (QG-10): the applied 20261220000210 is not edited; the
-- function is replaced with the same signature, so its grant stays.
--
-- The table keeps the energy-only shape tied to its route (BR-013: route `energy_only` = basis `whole_portion`), so a
-- repeat of an energy-only source stores rows of route `energy_only`, basis `whole_portion`, with the source's
-- label and stored energy, name, macros and whole-portion confirmation, and `copied_from` = the source. Such a row
-- revises and is replaced by a label entry exactly as any energy-only entry. The one schema change: the check that
-- allowed `copied_from` only on route `copy` now also allows it on route `energy_only`. It loosens a check and no
-- existing row changes. A label source is repeated as before (route `copy`, whole_portion_confirmed false).

do $$
declare v_name text; v_count integer;
begin
  select count(*), min(conname) into v_count, v_name
    from pg_constraint
   where conrelid = 'public.food_entries'::regclass and contype = 'c'
     and pg_get_constraintdef(oid) like '%copied_from IS NULL%';
  if v_count <> 1 then
    raise exception 'food_entries: expected one copied_from check, found % (D-513)', v_count;
  end if;
  execute format('alter table public.food_entries drop constraint %I', v_name);
end $$;

alter table public.food_entries
  add constraint food_entries_copied_from_route
  check (copied_from is null or route in ('copy', 'energy_only'));                     -- D-513

-- C-FO-34 repeatFoodEntry: as 20261220000210, with the energy-only refusal replaced by an exact copy (D-513).
create or replace function public.food_repeat_entry(p_operation_id uuid, p_source_id uuid, p_dates date[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; src public.food_entries; v_ids uuid[]; v_result jsonb; v_date date; v_id uuid; v_route text;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_repeat_entry', jsonb_build_object('sourceId', p_source_id,
    'dates', (select coalesce(jsonb_agg(d order by d), '[]'::jsonb) from unnest(p_dates) as d)));
  if v_prior is not null then return v_prior; end if;

  if p_dates is null or cardinality(p_dates) = 0 or array_position(p_dates, null) is not null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dates","code":"required"}'));
  end if;
  if cardinality(p_dates) > 7 then                                                             -- BR-049, TV-040
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dates","code":"too_many","max":7}'));
  end if;
  if (select count(distinct d) from unnest(p_dates) as d) <> cardinality(p_dates) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dates","code":"duplicate"}'));
  end if;

  select * into src from public.food_entries
   where id = p_source_id and client_id = auth.uid() and deleted_at is null;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  -- D-513: an energy-only source keeps its route and its stored values; a label source becomes a `copy`.
  v_route := case when src.route = 'energy_only' then 'energy_only' else 'copy' end;

  foreach v_date in array (select array_agg(d order by d) from unnest(p_dates) as d) loop
    insert into public.food_entries (client_id, route, food_name, label_energy_value, energy_unit, basis,
      preparation_state, portion_quantity, portion_measure, energy_value, protein_per_basis, fat_per_basis,
      carbohydrate_per_basis, fibre_per_basis, sugars_per_basis, salt_per_basis, saturated_fat_per_basis,
      cholesterol_per_basis, sodium_per_basis, whole_portion_confirmed, journal_date, entry_zone, copied_from,
      created_operation_id)
    values (auth.uid(), v_route, src.food_name, src.label_energy_value, src.energy_unit, src.basis,
      src.preparation_state, src.portion_quantity, src.portion_measure, src.energy_value, src.protein_per_basis,
      src.fat_per_basis, src.carbohydrate_per_basis, src.fibre_per_basis, src.sugars_per_basis, src.salt_per_basis,
      src.saturated_fat_per_basis, src.cholesterol_per_basis, src.sodium_per_basis,
      v_route = 'energy_only' and src.whole_portion_confirmed, v_date, src.entry_zone,
      src.id, md5(p_operation_id::text || ':' || v_date::text)::uuid)
    returning id into v_id;
    v_ids := array_append(v_ids, v_id);
    perform private.record_event('food_entry_created', jsonb_build_object('actor_id', auth.uid(),
      'client_id', auth.uid(), 'entry_id', v_id), jsonb_build_object('route', v_route));
  end loop;

  select private.ok(jsonb_build_object('entries',
           jsonb_agg(private.food_entry_json(e) order by e.journal_date)))
    into v_result from public.food_entries e where e.id = any (v_ids);
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file. Unchanged from 20261220000210.
grant execute on function public.food_repeat_entry(uuid, uuid, date[]) to authenticated;

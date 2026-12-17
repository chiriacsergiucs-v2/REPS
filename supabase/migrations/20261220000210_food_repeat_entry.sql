-- food_repeat_entry (Task 79, PT-004; F-014 multi-day repeat, BR-049, BR-014). Source: ADR-025 (one additive
-- owner-only food pattern, cited, no ADR of its own: a command over the existing `food_entries` row shape, no new
-- table, no column), ADR-010 (idempotent commands), ADR-012 (errors are values), contracts C-FO-34. Forward-only and
-- additive: one function and its grant.
--
-- BR-049 as confirmed by the owner on 2026-12-15: 1 to 7 destination dates, not counting the source's own day, on any
-- dates (not only consecutive ones). More than 7 is refused as `invalid` (field `dates`, code `too_many`) and never
-- cut to 7 (QG-15). A date listed twice is refused (one row per date). The confirm of the preview is the device's
-- explicit Save (BR-014); this command is that Save.
--
-- One transaction: every destination date gets one `copy` row with `copied_from` = the source and the source's inputs
-- and stored energy; any failure stores nothing. Each row's `created_operation_id` is derived from the operation id and
-- its date, so the unique receipt column still names one row. A retry with the same operation id answers the first
-- result (`op_begin`); a changed source or date list under the same id is `operation_conflict` and stores nothing. The
-- date list is hashed sorted, so the same set in another order is the same intent.
--
-- Owner only, decided here: the source must be the caller's live entry; anything else is `not_found` with no content.
-- An energy-only source has no label basis, and a copy never infers one (D-301, prefillCopy), so it is refused as
-- `invalid` (field `route`, code `energy_only_source`). The health-consent gate of `op_begin` applies (food_ prefix).
create function public.food_repeat_entry(p_operation_id uuid, p_source_id uuid, p_dates date[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; src public.food_entries; v_ids uuid[]; v_result jsonb; v_date date; v_id uuid;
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
  if src.route = 'energy_only' then
    return private.op_finish(p_operation_id,
      private.err('invalid', '{"field":"route","code":"energy_only_source"}'));
  end if;

  foreach v_date in array (select array_agg(d order by d) from unnest(p_dates) as d) loop
    insert into public.food_entries (client_id, route, food_name, label_energy_value, energy_unit, basis,
      preparation_state, portion_quantity, portion_measure, energy_value, protein_per_basis, fat_per_basis,
      carbohydrate_per_basis, fibre_per_basis, sugars_per_basis, salt_per_basis, saturated_fat_per_basis,
      cholesterol_per_basis, sodium_per_basis, whole_portion_confirmed, journal_date, entry_zone, copied_from,
      created_operation_id)
    values (auth.uid(), 'copy', src.food_name, src.label_energy_value, src.energy_unit, src.basis,
      src.preparation_state, src.portion_quantity, src.portion_measure, src.energy_value, src.protein_per_basis,
      src.fat_per_basis, src.carbohydrate_per_basis, src.fibre_per_basis, src.sugars_per_basis, src.salt_per_basis,
      src.saturated_fat_per_basis, src.cholesterol_per_basis, src.sodium_per_basis, false, v_date, src.entry_zone,
      src.id, md5(p_operation_id::text || ':' || v_date::text)::uuid)
    returning id into v_id;
    v_ids := array_append(v_ids, v_id);
    perform private.record_event('food_entry_created', jsonb_build_object('actor_id', auth.uid(),
      'client_id', auth.uid(), 'entry_id', v_id), '{"route":"copy"}'::jsonb);
  end loop;

  select private.ok(jsonb_build_object('entries',
           jsonb_agg(private.food_entry_json(e) order by e.journal_date)))
    into v_result from public.food_entries e where e.id = any (v_ids);
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_repeat_entry(uuid, uuid, date[]) to authenticated;

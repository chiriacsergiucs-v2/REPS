-- Trainer read of the entry time of a client's food entry (Task 905; F-036 Optional time on a food entry: the trainer
-- sees the same time precision as the client; ADR-036 revision 2026-12-22, owner decision). Forward-only and additive.
--
-- The time lives in the owner-only table food_entry_details beside the meal, which stays owner-only. A row policy for
-- the trainer would expose the whole row, so the table keeps its one owner policy and a definer function answers the
-- times only, as `{ entryId: eatenAt }`: of the live entries of one journal date, to a caller private.can_read allows for
-- 'nutrition' on that date, evaluated at each request (BR-023, BR-024). The owner passes can_read too. Anything else
-- answers `{}`.
create function public.food_client_entry_times(p_client_id uuid, p_date date)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(e.id, d.eaten_at), '{}'::jsonb)
    from public.food_entries e
    join public.food_entry_details d on d.entry_id = e.id
   where e.client_id = p_client_id and e.journal_date = p_date and e.deleted_at is null and d.eaten_at is not null
     and private.can_read((select auth.uid()), e.client_id, 'nutrition', e.journal_date);
$$;

-- C-FO-08 as in 20261216000100, with `eatenAt`. Still an invoker: food_entries_owner_or_granted decides the rows.
create or replace function public.food_get_client_day(p_client_id uuid, p_date date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', e.id, 'clientId', e.client_id, 'route', e.route, 'foodName', e.food_name,
      'labelEnergyValue', trim_scale(e.label_energy_value)::text, 'energyUnit', e.energy_unit, 'basis', e.basis,
      'preparationState', e.preparation_state, 'portionQuantity', trim_scale(e.portion_quantity)::text,
      'portionMeasure', e.portion_measure, 'energyValue', trim_scale(e.energy_value)::text,
      'proteinPerBasis', trim_scale(e.protein_per_basis)::text, 'fatPerBasis', trim_scale(e.fat_per_basis)::text,
      'carbohydratePerBasis', trim_scale(e.carbohydrate_per_basis)::text,
      'fibrePerBasis', trim_scale(e.fibre_per_basis)::text, 'sugarsPerBasis', trim_scale(e.sugars_per_basis)::text,
      'saltPerBasis', trim_scale(e.salt_per_basis)::text, 'saturatedFatPerBasis', trim_scale(e.saturated_fat_per_basis)::text,
      'cholesterolPerBasis', trim_scale(e.cholesterol_per_basis)::text, 'sodiumPerBasis', trim_scale(e.sodium_per_basis)::text,
      'journalDate', e.journal_date,
      'entryZone', e.entry_zone, 'copiedFrom', e.copied_from, 'replacedBy', e.replaced_by,
      'recordedAt', e.recorded_at, 'updatedAt', e.updated_at, 'deletedAt', e.deleted_at, 'revision', e.revision)
      -- Present only when set, as in private.food_entry_json; never the meal.
      || jsonb_strip_nulls(jsonb_build_object('eatenAt',
           (select public.food_client_entry_times(p_client_id, p_date)) ->> e.id::text))
    order by e.recorded_at, e.id), '[]'::jsonb)
  from public.food_entries e
  where e.client_id = p_client_id and e.journal_date = p_date and e.deleted_at is null;
$$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_client_entry_times(uuid, date) to authenticated;

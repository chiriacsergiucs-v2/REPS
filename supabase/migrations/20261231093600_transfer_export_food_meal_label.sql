-- transfer_export_food names the meal of each entry (Task 204; C-TR-10; ADR-036). As in 20261220000211 with `mealLabel`
-- added to an entry that has a meal; `eatenAt` already comes with the entry. Still the caller's own rows only.
-- Forward-only (QG-10): signature and grant stay.

create or replace function public.transfer_export_food(p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_entries jsonb; v_totals jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_from is null then return private.err('invalid', '{"field":"from","code":"required"}'); end if;
  if p_to is null then return private.err('invalid', '{"field":"to","code":"required"}'); end if;
  if p_to < p_from then return private.err('invalid', '{"field":"to","code":"before_from"}'); end if;

  select coalesce(jsonb_agg(private.food_entry_json(e)
           || coalesce((select jsonb_build_object('mealLabel', s.label)
                          from public.food_entry_details d
                          join public.food_meal_slots s on s.id = d.meal_slot_id and s.client_id = d.client_id
                         where d.entry_id = e.id), '{}'::jsonb)
         order by e.journal_date, e.recorded_at, e.id), '[]'::jsonb)
    into v_entries
    from public.food_entries e
   where e.client_id = auth.uid() and e.deleted_at is null and e.journal_date between p_from and p_to;

  select coalesce(jsonb_agg(jsonb_build_object('journalDate', t.journal_date, 'energyUnit', t.energy_unit,
           'totalUnrounded', trim_scale(t.total_unrounded)::text, 'entryCount', t.entry_count)
           order by t.journal_date, t.energy_unit), '[]'::jsonb)
    into v_totals
    from public.food_day_totals t
   where t.journal_date between p_from and p_to;

  return private.ok(jsonb_build_object('entries', v_entries, 'totals', v_totals));
end $$;

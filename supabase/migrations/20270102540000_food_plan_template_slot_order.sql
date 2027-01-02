-- The meals of a four-meal plan template land in the right meal slots (Task 452, F-144). A template numbers its meals in
-- the order of the day: breakfast, lunch, snack, dinner. An account starts with the slots Mic dejun, Prânz, Cină and
-- Gustări (food_save_meal_slots), so its dinner went into Gustări and its snack into Cină. For an account whose third and
-- fourth slots still carry those two labels, meals 3 and 4 of a four-meal template change places; every other account and
-- template keeps the position as the match. Meal slots are never touched. Forward-only (QG-10): the live function is
-- edited, not copied, so its grants stay.

do $$
declare
  v_oid oid := 'public.food_apply_plan_template(uuid, jsonb)'::regprocedure;
  v_def text := pg_catalog.pg_get_functiondef(v_oid);
  v_new text := v_def;
  v_edit text[];
begin
  foreach v_edit slice 1 in array array[
    ['v_slot uuid;', 'v_slot uuid; v_snack_last boolean;'],
    [$old$  -- First pass: every line is checked$old$,
     $new$  v_snack_last := (select max(i->>'meal') = '4' from jsonb_array_elements(v_body->'items') i)
    and exists (select 1 from public.food_meal_slots s
                 where s.client_id = auth.uid() and s.position = 3 and s.label = 'Cină')
    and exists (select 1 from public.food_meal_slots s
                 where s.client_id = auth.uid() and s.position = 4 and s.label = 'Gustări');

  -- First pass: every line is checked$new$],
    [$old$s.position = (v_item->>'meal')::integer for share;$old$,
     $new$s.position = case
         when v_snack_last and v_item->>'meal' = '3' then 4
         when v_snack_last and v_item->>'meal' = '4' then 3
         else (v_item->>'meal')::integer end
       for share;$new$]
  ] loop
    if pg_catalog.strpos(v_new, v_edit[1]) = 0 then
      raise exception 'food_apply_plan_template: text not found: %', v_edit[1];
    end if;
    v_new := replace(v_new, v_edit[1], v_edit[2]);
  end loop;
  execute v_new;
end $$;

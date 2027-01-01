-- The weight unit before any equipment is typed (setup wizard, goal setup-wizard-2027-01-01): an equipment profile may
-- hold only the unit, with no bar mass, no collars and no plate pairs. No default bar or plate set is added (D-331,
-- BR-034). Forward-only (QG-10): the live function is edited, not copied.

alter table public.strength_equipment alter column bar_mass drop not null;
alter table public.strength_equipment add constraint strength_equipment_unit_only
  check (bar_mass is not null or (not collars_counted and plate_pairs = '[]'::jsonb));

do $$
declare
  v_oid oid := 'public.strength_save_equipment(uuid, integer, jsonb)'::regprocedure;
  v_def text := pg_catalog.pg_get_functiondef(v_oid);
  v_edit text[];
  v_new text;
begin
  foreach v_edit slice 1 in array array[
    -- A JSON null bar mass with no plates is the unit alone; any other bar mass is checked as before.
    ['if coalesce(p_equipment->>''barMass'', '''') !~ v_dec or',
     'if not coalesce(p_equipment->''barMass'' = ''null''::jsonb and p_equipment->''platePairs'' = ''[]''::jsonb
        and p_equipment->''collarsCounted'' = ''false''::jsonb, false)
     and (coalesce(p_equipment->>''barMass'', '''') !~ v_dec or'],
    ['(p_equipment->>''barMass'')::numeric <= 0 then', '(p_equipment->>''barMass'')::numeric <= 0) then'],
    ['or jsonb_array_length(p_equipment->''platePairs'') = 0 then',
     'or (jsonb_array_length(p_equipment->''platePairs'') = 0 and p_equipment->''barMass'' <> ''null''::jsonb) then'],
    ['(select jsonb_agg(', '(select coalesce(jsonb_agg('],
    ['''pairs'', (x->>''pairs'')::int))', '''pairs'', (x->>''pairs'')::int)), ''[]''::jsonb)']
  ] loop
    v_new := replace(v_def, v_edit[1], v_edit[2]);
    if v_new = v_def then raise exception 'strength_save_equipment: % not found', v_edit[1]; end if;
    v_def := v_new;
  end loop;
  execute v_def;
end $$;

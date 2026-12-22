-- food_meal_slots and food_save_meal_slots (Task 202 with Task 230; ADR-036, accepted 2026-12-21; F-124
-- Personalisation). Sources: ADR-036 points 1, 2 and 6, ADR-025 (additive owner-only food pattern), ADR-010
-- (idempotent commands), ADR-012 (errors are values), owner decisions G1 and G4 (2026-12-20) and Question 787
-- (2026-12-21): a label is 1 to 40 characters after trim; a new owner starts with Mic dejun, Prânz, Cină and Gustări;
-- a slot that entries use may be deleted (the entries keep their time and show no slot; 20261231093000 holds that
-- foreign key). Forward-only and additive: `food_meal_labels` (20261230010100) is left as it is; the slot table is the
-- model ADR-036 decides.
--
-- One set per owner. The set carries one revision (every row holds the same value). Owner-only: no trainer policy and
-- no `private.can_read` call, no insert, update or delete grant; writes go only through the command.

create table public.food_meal_slots (
  id                uuid primary key default gen_random_uuid(),
  client_id         uuid not null references public.identity_profiles (id) on delete cascade,
  position          integer not null check (position >= 1),
  label             text not null check (char_length(label) between 1 and 40 and label = btrim(label)),
  revision          integer not null check (revision >= 1),
  updated_at        timestamptz not null default now(),
  last_operation_id uuid not null,
  unique (id, client_id),
  unique (client_id, position) deferrable initially deferred
);
alter table public.food_meal_slots enable row level security;
grant select on public.food_meal_slots to authenticated;
create policy food_meal_slots_owner on public.food_meal_slots
  for select to authenticated using (client_id = (select auth.uid()));

-- food_save_meal_slots: the actor is the session account, never a parameter. An owner with no slot is first seeded with
-- the four slots of Question 787. Without `slots` in the input the command only answers the set (the first use). With
-- `slots` (1 to 50 objects `{ id?, label }`, in meal order) and `baseRevision` the set is replaced: a row with an `id`
-- is renamed and moved, a row without one is added, a slot left out is deleted. The set is never emptied, so the seed
-- never runs a second time. Refusals are typed (`slots` or `baseRevision`, with the 1-based `index`), nothing is
-- clamped and nothing of the input is stored. A mismatched revision answers `stale_revision` with the current set.
create function public.food_save_meal_slots(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_slot jsonb; v_text text; v_id uuid; v_idx integer := 0; v_ids uuid[] := '{}';
  v_texts text[] := '{}'; v_base integer; v_cur integer; v_next integer; v_set jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_meal_slots', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  -- One save of a client's set at a time: held until this transaction ends, so the seed and the revision check are safe.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('food_save_meal_slots:' || auth.uid()::text, 0));
  select coalesce(max(s.revision), 0) into v_cur from public.food_meal_slots s where s.client_id = auth.uid();
  if v_cur = 0 then
    insert into public.food_meal_slots (client_id, position, label, revision, last_operation_id)
    select auth.uid(), t.ord::integer, t.label, 1, p_operation_id
      from unnest(array['Mic dejun', 'Prânz', 'Cină', 'Gustări']) with ordinality as t(label, ord);
    v_cur := 1;
  end if;
  select jsonb_agg(jsonb_build_object('id', s.id, 'label', s.label, 'position', s.position, 'revision', s.revision)
                   order by s.position)
    into v_set from public.food_meal_slots s where s.client_id = auth.uid();

  if not coalesce(p_input ? 'slots', false) then
    return private.op_finish(p_operation_id, private.ok(jsonb_build_object('slots', v_set, 'revision', v_cur)));
  end if;

  if jsonb_typeof(p_input->'slots') is distinct from 'array' or jsonb_array_length(p_input->'slots') = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"slots","code":"required"}'));
  end if;
  if jsonb_array_length(p_input->'slots') > 50 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"slots","code":"too_many"}'));
  end if;
  if jsonb_typeof(p_input->'baseRevision') is distinct from 'number'
     or (p_input->>'baseRevision') !~ '^\d{1,9}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  v_base := (p_input->>'baseRevision')::integer;
  if v_cur <> v_base then
    return private.op_finish(p_operation_id, private.err('stale_revision',
      jsonb_build_object('currentRevision', v_cur, 'current', v_set)));
  end if;

  for v_slot in select value from jsonb_array_elements(p_input->'slots') loop
    v_idx := v_idx + 1;
    v_text := case when jsonb_typeof(v_slot->'label') = 'string' then btrim(v_slot->>'label') else '' end;
    if v_text = '' then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'slots', 'code', 'required', 'index', v_idx)));
    end if;
    if char_length(v_text) > 40 then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'slots', 'code', 'too_long', 'max', 40, 'index', v_idx)));
    end if;
    v_id := null;
    if v_slot->>'id' is not null then
      -- An id of another owner answers the same as an unknown one.
      select s.id into v_id from public.food_meal_slots s
       where s.client_id = auth.uid() and s.id::text = lower(v_slot->>'id');
      if v_id is null or v_id = any (v_ids) then
        return private.op_finish(p_operation_id, private.err('invalid',
          jsonb_build_object('field', 'slots', 'code', 'unknown', 'index', v_idx)));
      end if;
    end if;
    v_ids := v_ids || v_id;
    v_texts := v_texts || v_text;
  end loop;

  v_next := v_cur + 1;
  delete from public.food_meal_slots s
   where s.client_id = auth.uid() and not exists (select 1 from unnest(v_ids) as k(id) where k.id = s.id);
  update public.food_meal_slots s
     set label = t.label, position = t.ord::integer, revision = v_next, updated_at = now(),
         last_operation_id = p_operation_id
    from unnest(v_ids, v_texts) with ordinality as t(id, label, ord)
   where s.id = t.id and s.client_id = auth.uid();
  insert into public.food_meal_slots (client_id, position, label, revision, last_operation_id)
  select auth.uid(), t.ord::integer, t.label, v_next, p_operation_id
    from unnest(v_ids, v_texts) with ordinality as t(id, label, ord)
   where t.id is null;

  select jsonb_agg(jsonb_build_object('id', s.id, 'label', s.label, 'position', s.position, 'revision', s.revision)
                   order by s.position)
    into v_set from public.food_meal_slots s where s.client_id = auth.uid();
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('slots', v_set, 'revision', v_next)));
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_save_meal_slots(uuid, jsonb) to authenticated;

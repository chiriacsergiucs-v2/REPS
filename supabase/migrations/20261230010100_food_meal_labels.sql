-- food_meal_labels and food_save_meal_labels (Task 230, PT-428; PF-095 name my own meals; F-124 Personalisation).
-- Source: ADR-025 (one additive owner-only food pattern, cited per Questions 53 and 64: own row type, `client_id`,
-- row-level security, a command with an operation id, no trainer path), ADR-010 (idempotent commands), ADR-012 (errors
-- are values), owner decision G1 2026-12-20 (a label is 1 to 40 characters after trim, longer is a typed refusal).
-- Forward-only and additive: one table and one command, nothing else.
--
-- This is the label layer only. Decision G4 (2026-12-20) makes meal slots a reference table with renamable slots
-- (Task 202); that table is a separate piece of work and this migration neither creates nor reads it, so a label here
-- is a position and a text, not a foreign key into a slot list. No meal groups and no saved meals (PF-005), no screen.
--
-- One row per client and position holds the label. The set is replaced whole by the command: it carries a set-level
-- revision (every row of a set holds the same value), the caller sends the revision it last read (0 when it has none),
-- and a mismatch answers `stale_revision` with the current revision (D-431). Owner-only: the select policy allows the
-- owner and no one else and no `private.can_read` call exists, so a trainer reads nothing, with or without a grant
-- (BR-025). Writes go only through the command.

create table public.food_meal_labels (
  client_id         uuid not null references public.identity_profiles (id) on delete cascade,
  position          integer not null check (position >= 1),
  label             text not null check (char_length(label) between 1 and 40 and label = btrim(label)),
  revision          integer not null check (revision >= 1),
  updated_at        timestamptz not null default now(),
  last_operation_id uuid not null,
  primary key (client_id, position)
);
alter table public.food_meal_labels enable row level security;
grant select on public.food_meal_labels to authenticated;
create policy food_meal_labels_owner on public.food_meal_labels
  for select to authenticated using (client_id = (select auth.uid()));

-- food_save_meal_labels: the actor is the session account, never a parameter. Input: `labels` (a non-empty array of
-- strings, in meal order) and `baseRevision` (an integer, 0 when the caller has no saved set). Each label is trimmed and
-- must then be 1 to 40 characters (decision G1): empty is `invalid` (field `labels`, code `required`), longer is
-- `invalid` (code `too_long`, max 40), both with the 1-based `index`; nothing is clamped (ADR-012) and nothing is
-- stored on a refusal. A new operation id with a matching revision replaces the set and adds one revision; a repeat of
-- an operation id returns the stored result and writes nothing again.
create function public.food_save_meal_labels(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_label jsonb; v_text text; v_idx integer := 0; v_texts text[] := '{}'; v_base integer;
  v_cur integer; v_next integer; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_meal_labels', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if jsonb_typeof(p_input->'labels') is distinct from 'array' or jsonb_array_length(p_input->'labels') = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"labels","code":"required"}'));
  end if;
  if jsonb_typeof(p_input->'baseRevision') is distinct from 'number'
     or (p_input->>'baseRevision') !~ '^\d{1,9}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  v_base := (p_input->>'baseRevision')::integer;

  for v_label in select value from jsonb_array_elements(p_input->'labels') loop
    v_idx := v_idx + 1;
    if jsonb_typeof(v_label) is distinct from 'string' then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'labels', 'code', 'required', 'index', v_idx)));
    end if;
    v_text := btrim(v_label #>> '{}');
    if v_text = '' then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'labels', 'code', 'required', 'index', v_idx)));
    end if;
    if char_length(v_text) > 40 then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'labels', 'code', 'too_long', 'max', 40, 'index', v_idx)));
    end if;
    v_texts := v_texts || v_text;
  end loop;

  -- One save of a client's set at a time: held until this transaction ends, so two saves never both pass the check.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('food_save_meal_labels:' || auth.uid()::text, 0));
  select coalesce(max(l.revision), 0) into v_cur from public.food_meal_labels l where l.client_id = auth.uid();
  if v_cur <> v_base then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', v_cur,
      'current', (select coalesce(jsonb_agg(l.label order by l.position), '[]'::jsonb)
                    from public.food_meal_labels l where l.client_id = auth.uid()))));
  end if;

  v_next := v_cur + 1;
  delete from public.food_meal_labels where client_id = auth.uid();
  insert into public.food_meal_labels (client_id, position, label, revision, last_operation_id)
  select auth.uid(), t.ord::integer, t.label, v_next, p_operation_id
    from unnest(v_texts) with ordinality as t(label, ord);

  v_result := private.ok(jsonb_build_object('labels', to_jsonb(v_texts), 'revision', v_next));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_save_meal_labels(uuid, jsonb) to authenticated;

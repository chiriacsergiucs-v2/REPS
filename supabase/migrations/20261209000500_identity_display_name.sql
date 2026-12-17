-- identity_display_name (WP-026; F-001, C-ID-06). Source: docs/flow-04/data-model.md §4.1 (the function moved here
-- from identity_foundation, whose header lists it for WP-026) and D-423 (null or blank clears the name).
-- Own profile only (BR-047): the actor is auth.uid(), never a parameter (T-186). Idempotent through
-- private.op_begin / private.op_finish (BR-019, C-PL-01). The upper length bound stays OPEN-401 (no invented limit).

create function public.identity_update_display_name(p_operation_id uuid, p_display_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_name text; p public.identity_profiles;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then
    return private.err('invalid', '{"field":"operationId","code":"required"}');
  end if;
  v_prior := private.op_begin(p_operation_id, 'identity_update_display_name',
    jsonb_build_object('display_name', p_display_name));
  if v_prior is not null then return v_prior; end if;

  -- D-423: null or blank clears it; stored NFC-normalized and trimmed (data-model.md §2 Text).
  v_name := nullif(btrim(normalize(coalesce(p_display_name, ''), NFC)), '');
  update public.identity_profiles set display_name = v_name where id = auth.uid() returning * into p;
  if not found then
    return private.op_finish(p_operation_id, private.err('unauthenticated'));
  end if;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
    'id', p.id, 'email', p.email, 'displayName', p.display_name, 'createdAt', p.created_at)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.identity_update_display_name(uuid, text) to authenticated;

-- identity_profiles.onboarding_seen_at and identity_mark_onboarding_seen (Task 479, PT-1017; PF-087 Pro trial,
-- subscriptions and onboarding walkthrough). Source: Question 53 (one ADR per area; an additive column cites it),
-- ADR-010 (idempotent commands), ADR-012 (errors are values). Forward-only and additive: one nullable column with no
-- default, so existing rows are not rewritten and read as not seen, and one command.
--
-- The first mark is kept: a later call under a new operation id answers the stored time and changes nothing. The owner
-- reads the column through the existing `identity_profiles` select grant and policy (own row only); no client role holds
-- an update grant. The command is outside the health-consent gate (`identity_*`).

alter table public.identity_profiles add column onboarding_seen_at timestamptz;

-- identity_mark_onboarding_seen: the actor is the session account, never a parameter.
create function public.identity_mark_onboarding_seen(p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_seen timestamptz;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'identity_mark_onboarding_seen', '{}'::jsonb);
  if v_prior is not null then return v_prior; end if;

  update public.identity_profiles set onboarding_seen_at = coalesce(onboarding_seen_at, now())
    where id = auth.uid() returning onboarding_seen_at into v_seen;
  if not found then
    return private.op_finish(p_operation_id, private.err('unauthenticated'));
  end if;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('onboardingSeenAt', v_seen)));
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.identity_mark_onboarding_seen(uuid) to authenticated;

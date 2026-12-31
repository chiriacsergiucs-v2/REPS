-- One row per plan: its latest version, so the plan list does not download every version ever saved (audit 2026-12-31).
-- `security_invoker`: the policies of `coaching_plan_versions` decide the rows (ADR-009). Forward-only (QG-10).

create view public.coaching_plan_latest_versions with (security_invoker = true) as
  select distinct on (plan_id, trainer_id) plan_id, trainer_id, version, content
    from public.coaching_plan_versions
   order by plan_id, trainer_id, version desc;
grant select on public.coaching_plan_latest_versions to authenticated;

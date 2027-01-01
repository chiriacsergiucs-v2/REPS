-- The access copy (LEG-11, Art. 15(3)) with the trainer's plans, plan versions and food templates that the account's own
-- assignments and sends point at, as far as row-level security lets the account read them. Redefined whole from
-- 20261231820100_discovery_redeem_invitation.sql; only the three reads after the loop are new. The grant stays.
-- Forward-only (QG-10).
create or replace function private.export_account(p_account uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  r record;
  v_rows jsonb;
  v_tables jsonb := '{}'::jsonb;
begin
  if p_account is null or not exists (select 1 from public.identity_profiles where id = p_account) then
    return private.err('not_found');
  end if;
  for r in
    select c.relname as rel, string_agg(format('t.%I = $1', a.attname), ' or ' order by a.attnum) as cond
      from pg_catalog.pg_class c
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
     where n.nspname = 'public' and c.relkind in ('r', 'p') and a.atttypid = 'pg_catalog.uuid'::pg_catalog.regtype
       and (a.attname in ('client_id', 'trainer_id', 'actor_id', 'account_id', 'changed_by', 'set_by', 'accepted_by', 'updated_by', 'granted_by')
            or (c.relname = 'identity_profiles' and a.attname = 'id'))
     group by c.relname
     order by c.relname
  loop
    execute format(
      'select coalesce(jsonb_agg(x.doc order by x.doc::text), ''[]''::jsonb) from '
      || '(select to_jsonb(t) - ''token_hash'' - ''code_hash'' - ''payload_hash'' as doc from public.%I t where %s) x',
      r.rel, case when r.rel = 'social_blocks' then '(' || r.cond || ') and t.blocker' else r.cond end)
      into v_rows using p_account;
    v_tables := v_tables || jsonb_build_object(r.rel, v_rows);
  end loop;
  -- A plan, a plan version and a food template name only their trainer, so the loop above does not give a client the
  -- ones given to them. The conditions are those of their select policies (this function is not bound by them): an
  -- assignment or send of an accepted relationship, and for a template also a current health consent.
  select jsonb_agg(to_jsonb(p) order by to_jsonb(p)::text) into v_rows
    from public.coaching_plans p
   where p.trainer_id = p_account
      or exists (select 1 from public.coaching_plan_assignments a
                   join public.consent_relationships k on k.id = a.relationship_id and k.state = 'accepted'
                  where a.plan_id = p.id and a.client_id = p_account);
  v_tables := v_tables || jsonb_build_object('coaching_plans', coalesce(v_rows, '[]'::jsonb));
  select jsonb_agg(to_jsonb(v) order by to_jsonb(v)::text) into v_rows
    from public.coaching_plan_versions v
   where v.trainer_id = p_account
      or exists (select 1 from public.coaching_plan_assignments a
                   join public.consent_relationships k on k.id = a.relationship_id and k.state = 'accepted'
                  where a.plan_id = v.plan_id and a.version = v.version and a.client_id = p_account);
  v_tables := v_tables || jsonb_build_object('coaching_plan_versions', coalesce(v_rows, '[]'::jsonb));
  select jsonb_agg(to_jsonb(f) order by to_jsonb(f)::text) into v_rows
    from public.food_trainer_templates f
   where f.trainer_id = p_account
      or exists (select 1 from public.food_trainer_template_sends s
                   join public.consent_relationships k on k.id = s.relationship_id and k.state = 'accepted'
                  where s.template_id = f.id and s.client_id = p_account
                    and exists (select 1 from public.identity_health_consents h
                                 where h.account_id = p_account and h.withdrawn_at is null));
  v_tables := v_tables || jsonb_build_object('food_trainer_templates', coalesce(v_rows, '[]'::jsonb));
  -- An inquiry names two accounts, and the published profile hides the trainer's (ADR-057): each party gets their own id
  -- only. The inquirer also gets the profile's public handle.
  select jsonb_agg(case when x->>'account_id' = p_account::text
                        then x - 'trainer_id' || jsonb_build_object('profile_id', p.profile_id)
                        else x - 'account_id' end order by x->>'id') into v_rows
    from jsonb_array_elements(v_tables->'discovery_inquiries') x
    left join public.discovery_trainer_profiles p on p.account_id = (x->>'trainer_id')::uuid;
  v_tables := v_tables || jsonb_build_object('discovery_inquiries', coalesce(v_rows, '[]'::jsonb));
  -- consent_circles has no identity column, so the loop above does not reach it (Task 387): a circle is the account's
  -- when the account is a member of it or is the guardian of its subject. A key is present only when it has rows.
  select jsonb_agg(to_jsonb(c) order by c.id) into v_rows
    from public.consent_circles c
   where exists (select 1 from public.consent_circle_members m where m.circle_id = c.id and m.account_id = p_account)
      or exists (select 1 from public.identity_dependent_profiles d
                  where d.id = c.subject_profile_id and d.account_id = p_account);
  if v_rows is not null then v_tables := v_tables || jsonb_build_object('consent_circles', v_rows); end if;
  -- Own dependent's events: no account id of another caregiver. Events recorded in other circles hold only the own id.
  select jsonb_agg(case when d.id is null then to_jsonb(e)
                        else to_jsonb(e) - 'actor_id'
                          || jsonb_build_object('recordedByMe', e.actor_id is not distinct from p_account)
                   end order by e.id) into v_rows
    from public.consent_circle_events e
    left join public.identity_dependent_profiles d on d.id = e.subject_profile_id and d.account_id = p_account
   where e.actor_id = p_account or d.id is not null;
  if v_rows is not null then v_tables := v_tables || jsonb_build_object('consent_circle_events', v_rows); end if;
  -- The three private tables that name an account. A key is present only when it has rows.
  select jsonb_agg(to_jsonb(t) order by t.invitation_id) into v_rows
    from private.invitation_bindings t where t.account_id = p_account;
  if v_rows is not null then v_tables := v_tables || jsonb_build_object('invitation_bindings', v_rows); end if;
  select jsonb_agg(to_jsonb(t) order by t.account_id) into v_rows
    from private.admins t where t.account_id = p_account or t.granted_by = p_account;
  if v_rows is not null then v_tables := v_tables || jsonb_build_object('admins', v_rows); end if;
  select jsonb_agg(to_jsonb(t) order by t.id) into v_rows
    from private.app_settings_audit t where t.actor_id = p_account;
  if v_rows is not null then v_tables := v_tables || jsonb_build_object('app_settings_audit', v_rows); end if;
  return private.ok(jsonb_build_object('accountId', p_account, 'exportedAt', now(), 'tables', v_tables));
end $$;

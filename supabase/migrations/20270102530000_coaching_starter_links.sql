-- coaching_starter_links, coaching_starter_link_saves (Task 1041; F-066 Save a starter routine from a link). Sources:
-- B:534 (a versioned template without client history or personal data; the recipient reviews it and saves a personal
-- copy; a copy is no assignment and grants no journal access), ADR-009, ADR-010, ADR-012, ADR-042 (the copy is the
-- recipient's own routine), owner answer to Question 870 (count a visitor only after an explicit action).
-- Forward-only and additive (QG-10).
--
-- A link is a random token for one plan of its trainer; a plan has at most one. It shows the plan's latest version: its
-- name and the exercises with their sets and repetitions. The note and the loads are left out, because a trainer may
-- have written them for one client, and nothing names the trainer. Opening the link writes nothing; only a save does.

create table public.coaching_starter_links (
  id         uuid primary key default gen_random_uuid(),
  plan_id    uuid not null,
  trainer_id uuid not null references public.identity_profiles (id) on delete cascade,
  token      text not null unique check (token ~ '^[A-Za-z0-9_-]{22}$'),
  created_at timestamptz not null default now(),
  unique (plan_id, trainer_id),
  foreign key (plan_id, trainer_id) references public.coaching_plans (id, trainer_id) on delete cascade
);
create index coaching_starter_links_trainer on public.coaching_starter_links (trainer_id);

create table public.coaching_starter_link_saves (
  link_id    uuid not null references public.coaching_starter_links (id) on delete cascade,
  account_id uuid not null references public.identity_profiles (id) on delete cascade,   -- who saved a copy
  created_at timestamptz not null default now(),
  primary key (link_id, account_id)
);
create index coaching_starter_link_saves_account on public.coaching_starter_link_saves (account_id);

alter table public.coaching_starter_links      enable row level security;
alter table public.coaching_starter_link_saves enable row level security;
grant select on public.coaching_starter_links, public.coaching_starter_link_saves to authenticated;
create policy coaching_starter_links_trainer on public.coaching_starter_links
  for select to authenticated using (trainer_id = (select auth.uid()));
-- The trainer does not learn which accounts saved a copy.
create policy coaching_starter_link_saves_account on public.coaching_starter_link_saves
  for select to authenticated using (account_id = (select auth.uid()));

-- Saving the copy writes the recipient's own journal, so it needs their health consent, like strength_save_routine. The
-- live definition is edited, not copied, so a change made by an earlier migration is kept.
do $$
declare
  v_oid oid := 'private.health_consent_subject(text, jsonb)'::regprocedure;
  v_old text := pg_catalog.pg_get_functiondef(v_oid);
  v_new text := replace(v_old, 'if p_command = ''coaching_answer_questionnaire'' then',
    'if p_command in (''coaching_answer_questionnaire'', ''coaching_save_starter_routine'') then');
begin
  if v_new = v_old then raise exception 'health_consent_subject: questionnaire branch not found'; end if;
  execute v_new;
end $$;

-- createStarterLink: the plan's link, made once; a second call answers the same one.
create function public.coaching_create_starter_link(p_operation_id uuid, p_plan_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; l public.coaching_starter_links;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_create_starter_link', jsonb_build_object('planId', p_plan_id));
  if v_prior is not null then return v_prior; end if;
  perform 1 from public.coaching_plans where id = p_plan_id and trainer_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  insert into public.coaching_starter_links (plan_id, trainer_id, token)
  values (p_plan_id, auth.uid(), rtrim(translate(encode(extensions.gen_random_bytes(16), 'base64'), '+/', '-_'), '='))
  on conflict (plan_id, trainer_id) do nothing;
  select * into l from public.coaching_starter_links where plan_id = p_plan_id and trainer_id = auth.uid();
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('planId', l.plan_id, 'token', l.token)));
end $$;

-- deleteStarterLink: the link stops working; copies already saved stay with the people who saved them.
create function public.coaching_delete_starter_link(p_operation_id uuid, p_plan_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_delete_starter_link', jsonb_build_object('planId', p_plan_id));
  if v_prior is not null then return v_prior; end if;
  -- The plan first, as in the create: the two never run at the same time for one plan.
  perform 1 from public.coaching_plans where id = p_plan_id and trainer_id = auth.uid() for update;
  delete from public.coaching_starter_links where plan_id = p_plan_id and trainer_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('planId', p_plan_id)));
end $$;

-- getStarterRoutine: what the link shows to any signed-in account that holds the token. It writes nothing.
create function public.coaching_get_starter_routine(p_token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_found jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  select jsonb_build_object('name', p.name, 'version', v.version,
      'own', l.trainer_id = auth.uid(),
      'saved', exists (select 1 from public.coaching_starter_link_saves s
                        where s.link_id = l.id and s.account_id = auth.uid()),
      'exercises', (select jsonb_agg(jsonb_build_object('name', e.value->'name', 'sets', e.value->'sets',
                        'reps', e.value->'reps') order by e.ordinality)
                      from jsonb_array_elements(v.content->'exercises') with ordinality e))
    into v_found
    from public.coaching_starter_links l
    join public.coaching_plans p on p.id = l.plan_id
    join lateral (select x.version, x.content from public.coaching_plan_versions x
                   where x.plan_id = p.id order by x.version desc limit 1) v on true
   where l.token = p_token;
  if v_found is null then return private.err('not_found'); end if;
  return private.ok(v_found);
end $$;

-- saveStarterRoutine: a personal routine of the caller from the version they reviewed. If the trainer saved a newer one
-- meanwhile, `stale_revision` names it and nothing is stored. Each exercise is the caller's own with that name, else it
-- is created (D-309). The routine is the caller's (owner and author) with no day, and no tie to the trainer: no
-- relationship, assignment or grant is read or written. A trainer's save of their own link is not counted.
create function public.coaching_save_starter_routine(p_operation_id uuid, p_token text, p_version integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_done jsonb; v_lines jsonb;
  l public.coaching_starter_links; p public.coaching_plans; v public.coaching_plan_versions;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_save_starter_routine',
    jsonb_build_object('token', p_token, 'version', p_version));
  if v_prior is not null then return v_prior; end if;

  -- The plan is locked before the link, the order in which a deleted plan takes its link with it.
  select * into p from public.coaching_plans
   where id = (select x.plan_id from public.coaching_starter_links x where x.token = p_token) for share;
  select * into l from public.coaching_starter_links where token = p_token for share;
  if l.id is null or p.id is null then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  select * into v from public.coaching_plan_versions where plan_id = p.id order by version desc limit 1;
  if v.version is distinct from p_version then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', v.version, 'current', null)));
  end if;

  -- In one order of names, so two saves of one account never wait for each other.
  insert into public.strength_exercises (client_id, name, name_key)
  select distinct on (n.name_key) auth.uid(), n.name, n.name_key
    from (select x.name, private.strength_name_key(x.name) as name_key, x.ordinality
            from (select private.strength_trim(normalize(e.value->>'name', NFC)) as name, e.ordinality
                    from jsonb_array_elements(v.content->'exercises') with ordinality e) x) n
   order by n.name_key, n.ordinality
  on conflict (client_id, name_key) do nothing;
  select jsonb_agg(jsonb_build_object('exerciseId', x.id, 'targetSets', e.value->'sets', 'repsLow', e.value->'reps',
           'repsHigh', e.value->'reps', 'restSeconds', null) order by e.ordinality)
    into v_lines
    from jsonb_array_elements(v.content->'exercises') with ordinality e
    join public.strength_exercises x on x.client_id = auth.uid()
     and x.name_key = private.strength_name_key(private.strength_trim(normalize(e.value->>'name', NFC)));
  -- A derived operation id, so a retry of this command never saves twice.
  v_done := public.strength_save_routine(md5(p_operation_id::text || ':save')::uuid, null, null,
    jsonb_build_object('name', p.name, 'weekday', null, 'lines', v_lines));
  -- The plan commands check the same bounds, so a refusal here is a defect: nothing of this save may stay.
  if v_done->'ok' is distinct from 'true'::jsonb then
    raise exception 'starter routine: the plan version does not make a routine';
  end if;
  if l.trainer_id <> auth.uid() then
    insert into public.coaching_starter_link_saves (link_id, account_id) values (l.id, auth.uid())
    on conflict do nothing;
  end if;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('routineId', v_done#>'{value,id}')));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.coaching_create_starter_link(uuid, uuid) to authenticated;
grant execute on function public.coaching_delete_starter_link(uuid, uuid) to authenticated;
grant execute on function public.coaching_get_starter_routine(text) to authenticated;
grant execute on function public.coaching_save_starter_routine(uuid, text, integer) to authenticated;

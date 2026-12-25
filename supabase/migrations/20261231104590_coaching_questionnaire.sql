-- coaching_questionnaire (Task 459; PT-848, PF-130, F-073). Source: the trainer-owned table pattern of
-- 20261222050200_coaching_week_tags.sql, the shared-category rule of 20261231095900, one ADR per area (questions 53, 65,
-- 74), and the answered category decision for new data kinds (questions 58, 67, 79): owner-only class, no trainer path.
--
-- In: the questionnaire of a relationship (questions, weekly day), its answers, and the define, answer and skip
-- commands. Out: no message, no question content, no screen.
--
-- Read rule, decided here in SQL:
--   * questionnaire: the trainer of an accepted relationship while the client shares workouts or nutrition with them
--     (private.can_read), and the client of that accepted relationship;
--   * answers: the client only. They are the client's own rows, stay with the client after the relationship ends, and no
--     policy gives the trainer any of them.
-- Missing, someone else's and denied answer the same `denied` (T-187). Question and answer text is never raised in a
-- message, logged or written to a measurement event (QG-05).
--
-- A blank answer is stored as null. `answered_at` stays null while every answer is blank. An answer row keeps the
-- questions it was given for, so a later change of the questionnaire does not change what an answer means. Text length
-- and question count have no decided bound, so only the empty check exists (never clamped, ADR-012).

create table public.coaching_questionnaires (
  relationship_id  uuid primary key,
  client_id        uuid not null,
  trainer_id       uuid not null,
  questions        text[] not null check (cardinality(questions) >= 1),
  weekday          smallint not null check (weekday between 1 and 7),   -- ISO: 1 is Monday (D-334)
  updated_at       timestamptz not null default now(),
  revision         integer not null default 1 check (revision >= 1),
  operation_id     uuid not null,
  foreign key (relationship_id, client_id, trainer_id)
    references public.consent_relationships (id, client_id, trainer_id) on delete cascade
);
create index coaching_questionnaires_client on public.coaching_questionnaires (client_id);
create index coaching_questionnaires_trainer on public.coaching_questionnaires (trainer_id);

-- No foreign key to the relationship: the answers belong to the client and do not go when the relationship row goes.
create table public.coaching_questionnaire_answers (
  relationship_id  uuid not null,
  client_id        uuid not null references public.identity_profiles (id) on delete cascade,
  due_date         date not null,
  questions        text[] not null,
  answers          text[],                                              -- null when skipped; null element when blank
  answered_at      timestamptz,
  skipped_at       timestamptz,
  operation_id     uuid not null,
  primary key (relationship_id, due_date),
  check (answered_at is null or skipped_at is null),
  check (answers is null or cardinality(answers) = cardinality(questions))
);
create index coaching_questionnaire_answers_client on public.coaching_questionnaire_answers (client_id, due_date);

alter table public.coaching_questionnaires enable row level security;
alter table public.coaching_questionnaire_answers enable row level security;

grant select on public.coaching_questionnaires to authenticated;
create policy coaching_questionnaires_pair on public.coaching_questionnaires for select to authenticated
  using (exists (select 1 from public.consent_relationships r
                 where r.id = coaching_questionnaires.relationship_id and r.state = 'accepted')
         and (client_id = (select auth.uid())
              or (trainer_id = (select auth.uid())
                  and (private.can_read((select auth.uid()), client_id, 'workouts', null)
                       or private.can_read((select auth.uid()), client_id, 'nutrition', null)))));

grant select on public.coaching_questionnaire_answers to authenticated;
create policy coaching_questionnaire_answers_owner on public.coaching_questionnaire_answers for select to authenticated
  using (client_id = (select auth.uid()));

create function private.coaching_questionnaire_json(q public.coaching_questionnaires) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('relationshipId', q.relationship_id, 'questions', to_jsonb(q.questions),
    'weekday', q.weekday, 'updatedAt', q.updated_at, 'revision', q.revision);
$$;

create function private.coaching_questionnaire_answer_json(a public.coaching_questionnaire_answers) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('relationshipId', a.relationship_id, 'dueDate', a.due_date,
    'questions', to_jsonb(a.questions), 'answers', to_jsonb(a.answers), 'answeredAt', a.answered_at,
    'skippedAt', a.skipped_at);
$$;

-- Define or replace: the trainer of an accepted relationship with a shared category. p_base_revision is null for the
-- first definition and the current revision for a change.
create function public.coaching_define_questionnaire(p_operation_id uuid, p_relationship_id uuid, p_questions text[],
  p_weekday integer, p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; r public.consent_relationships; q public.coaching_questionnaires; v_questions text[];
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_define_questionnaire', jsonb_build_object(
    'relationship_id', p_relationship_id, 'questions', p_questions, 'weekday', p_weekday,
    'base_revision', p_base_revision));
  if v_prior is not null then return v_prior; end if;

  select * into r from public.consent_relationships
   where id = p_relationship_id and state = 'accepted' for share;
  if not found or r.trainer_id <> auth.uid()
     or not (private.can_read(auth.uid(), r.client_id, 'workouts', null)
             or private.can_read(auth.uid(), r.client_id, 'nutrition', null)) then
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  if coalesce(array_ndims(p_questions), 0) <> 1
     or exists (select 1 from unnest(p_questions) as u(x) where char_length(btrim(coalesce(u.x, ''))) = 0) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"questions","code":"empty"}'));
  end if;
  if p_weekday is null or p_weekday not between 1 and 7 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekday","code":"out_of_range"}'));
  end if;
  select array_agg(btrim(u.x) order by u.n) into v_questions from unnest(p_questions) with ordinality as u(x, n);

  select * into q from public.coaching_questionnaires where relationship_id = r.id for update;
  if not found then
    if p_base_revision is not null then
      return private.op_finish(p_operation_id, private.err('denied'));
    end if;
    insert into public.coaching_questionnaires (relationship_id, client_id, trainer_id, questions, weekday,
      operation_id)
    values (r.id, r.client_id, r.trainer_id, v_questions, p_weekday, p_operation_id)
    on conflict (relationship_id) do nothing
    returning * into q;
    if found then
      return private.op_finish(p_operation_id, private.ok(private.coaching_questionnaire_json(q)));
    end if;
    select * into q from public.coaching_questionnaires where relationship_id = r.id for update;
  end if;
  if q.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', q.revision, 'current', private.coaching_questionnaire_json(q))));
  end if;
  update public.coaching_questionnaires
     set questions = v_questions, weekday = p_weekday, updated_at = now(), revision = revision + 1,
         operation_id = p_operation_id
   where relationship_id = r.id
  returning * into q;
  return private.op_finish(p_operation_id, private.ok(private.coaching_questionnaire_json(q)));
end $$;

-- Answer: the client of an accepted relationship, only their own questionnaire. One row per due date; a later answer
-- replaces it. p_answers has one element per question. p_base_revision is the revision the client saw.
create function public.coaching_answer_questionnaire(p_operation_id uuid, p_relationship_id uuid, p_due_date date,
  p_answers text[], p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; r public.consent_relationships; q public.coaching_questionnaires;
  a public.coaching_questionnaire_answers; v_answers text[];
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_answer_questionnaire', jsonb_build_object(
    'relationship_id', p_relationship_id, 'due_date', p_due_date, 'answers', p_answers,
    'base_revision', p_base_revision));
  if v_prior is not null then return v_prior; end if;

  select * into r from public.consent_relationships
   where id = p_relationship_id and state = 'accepted' for share;
  if not found or r.client_id <> auth.uid() then
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  select * into q from public.coaching_questionnaires where relationship_id = r.id for share;
  if not found then return private.op_finish(p_operation_id, private.err('denied')); end if;
  if q.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', q.revision, 'current', private.coaching_questionnaire_json(q))));
  end if;
  -- One day ahead of the server date covers a client whose local date is already the next one.
  if p_due_date is null or extract(isodow from p_due_date) <> q.weekday or p_due_date > current_date + 1 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dueDate","code":"not_due"}'));
  end if;
  if coalesce(array_ndims(p_answers), 0) <> 1 or cardinality(p_answers) <> cardinality(q.questions) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"answers","code":"count_mismatch"}'));
  end if;
  select array_agg(nullif(btrim(u.x), '') order by u.n) into v_answers
    from unnest(p_answers) with ordinality as u(x, n);

  insert into public.coaching_questionnaire_answers (relationship_id, client_id, due_date, questions, answers,
    answered_at, operation_id)
  values (r.id, r.client_id, p_due_date, q.questions, v_answers,
    case when cardinality(array_remove(v_answers, null)) > 0 then now() end, p_operation_id)
  on conflict (relationship_id, due_date)
  do update set questions = excluded.questions, answers = excluded.answers, answered_at = excluded.answered_at,
    skipped_at = null, operation_id = excluded.operation_id
  returning * into a;
  return private.op_finish(p_operation_id, private.ok(private.coaching_questionnaire_answer_json(a)));
end $$;

-- Skip: same actor and due rule. An answered date is not erased by a skip.
create function public.coaching_skip_questionnaire(p_operation_id uuid, p_relationship_id uuid, p_due_date date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; r public.consent_relationships; q public.coaching_questionnaires;
  a public.coaching_questionnaire_answers;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_skip_questionnaire', jsonb_build_object(
    'relationship_id', p_relationship_id, 'due_date', p_due_date));
  if v_prior is not null then return v_prior; end if;

  select * into r from public.consent_relationships
   where id = p_relationship_id and state = 'accepted' for share;
  if not found or r.client_id <> auth.uid() then
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  select * into q from public.coaching_questionnaires where relationship_id = r.id for share;
  if not found then return private.op_finish(p_operation_id, private.err('denied')); end if;
  if p_due_date is null or extract(isodow from p_due_date) <> q.weekday or p_due_date > current_date + 1 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dueDate","code":"not_due"}'));
  end if;

  insert into public.coaching_questionnaire_answers as t (relationship_id, client_id, due_date, questions, skipped_at,
    operation_id)
  values (r.id, r.client_id, p_due_date, q.questions, now(), p_operation_id)
  on conflict (relationship_id, due_date)
  do update set questions = excluded.questions, answers = null, skipped_at = excluded.skipped_at,
    operation_id = excluded.operation_id
    where t.answered_at is null
  returning * into a;
  if not found then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dueDate","code":"already_answered"}'));
  end if;
  return private.op_finish(p_operation_id, private.ok(private.coaching_questionnaire_answer_json(a)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.coaching_define_questionnaire(uuid, uuid, text[], integer, integer) to authenticated;
grant execute on function public.coaching_answer_questionnaire(uuid, uuid, date, text[], integer) to authenticated;
grant execute on function public.coaching_skip_questionnaire(uuid, uuid, date) to authenticated;

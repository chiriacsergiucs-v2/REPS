-- Client comments on sessions (WP-057; F-069, F-013): T-170 (visible to the trainer with time while workouts are
-- shared), T-171 (workouts not shared: the trainer's request returns nothing), T-172 (revoked: the next request returns
-- nothing), the commands C-CH-05..C-CH-07 (author only, revision, delete and Undo, D-342) and AC-F069-04 (server half:
-- only a confirmed session of the author). Synthetic accounts (FX-02, FX-04).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(30);

create function tap.add(p_sub uuid, p_op uuid, p_session uuid, p_body text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.coaching_add_comment(%L::uuid, %L::uuid, %L)', p_op, p_session, p_body));
$$;
create function tap.edit(p_sub uuid, p_op uuid, p_id uuid, p_base int, p_body text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.coaching_edit_comment(%L::uuid, %L::uuid, %L::int, %L)',
    p_op, p_id, p_base, p_body));
$$;
create function tap.del(p_sub uuid, p_op uuid, p_id uuid, p_base int, p_deleted boolean) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.coaching_set_comment_deleted(%L::uuid, %L::uuid, %L::int, %L::boolean)',
    p_op, p_id, p_base, p_deleted));
$$;
-- C-CH-08 as the screens read it.
create function tap.list_comments(p_sub uuid, p_session uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format($q$ select coalesce(jsonb_agg(jsonb_build_object('body', body, 'at', created_at is not null,
    'deleted', deleted_at is not null) order by created_at, id), '[]')
    from public.coaching_session_comments where session_id = %L::uuid $q$, p_session));
$$;
-- One comment as the caller reads it (both comments of a test share created_at inside the transaction).
create function tap.comment_deleted(p_sub uuid, p_id uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format($q$ select coalesce(jsonb_agg(deleted_at is not null), '[]')
    from public.coaching_session_comments where id = %L::uuid $q$, p_id));
$$;

-- T-170 / AC-F069-01: the client comments; the trainer reads it with its time while workouts are shared.
create temp table k1 as
  select tap.add(:c2, '7e0f0000-0000-4000-8000-0000000000b1', tap.s('c2', 8), ' Am trecut la ramat la scripete ') as r;
select is((select r #>> '{value,body}' from k1), 'Am trecut la ramat la scripete', 'T-170 C-CH-05 the comment is saved trimmed');
select is(tap.list_comments(:t, tap.s('c2', 8)), '[{"at": true, "body": "Am trecut la ramat la scripete", "deleted": false}]',
  'T-170 AC-F069-01 the trainer reads the comment with its time');
select is(tap.events('comment_saved'), 1::bigint, 'T-170 one comment_saved event');
select is((select attrs from public.measurement_events where event_type = 'comment_saved'
           and comment_id = (select (r #>> '{value,id}')::uuid from k1)), '{}', 'BR-044 the event holds no text');
select is(tap.add(:c2, '7e0f0000-0000-4000-8000-0000000000b1', tap.s('c2', 8), ' Am trecut la ramat la scripete ')
          #>> '{value,id}', (select r #>> '{value,id}' from k1), 'BR-019 a retry answers the first comment');
select is(tap.add(:c2, '7e0f0000-0000-4000-8000-0000000000b2', tap.s('c2', 8), 'Și am scăzut pauza') #>> '{ok}', 'true',
  'AC-F069-01 several comments on one session');
select is(jsonb_array_length(tap.list_comments(:c2, tap.s('c2', 8))), 2, 'the client reads both comments');

-- AC-F069-04 server half: only the author's confirmed session; whitespace refused; nobody else writes.
select is(tap.add(:c2, '7e0f0000-0000-4000-8000-0000000000b3', gen_random_uuid(), 'x') #>> '{error,kind}', 'not_found',
  'AC-F069-04 a session not on the server (a draft) takes no comment');
select is(tap.add(:t, '7e0f0000-0000-4000-8000-0000000000b4', tap.s('c2', 8), 'x') #>> '{error,kind}', 'not_found',
  'BR-030 the trainer cannot comment as the client');
select is(tap.add(:c2, '7e0f0000-0000-4000-8000-0000000000b5', tap.s('c2', 8), '   ') #>> '{error,field}', 'body',
  'BR-030 whitespace-only text is refused');

-- C-CH-06 / C-CH-07: edit and delete with Undo, author only, revision checked.
select is(tap.edit(:c2, '7e0f0000-0000-4000-8000-0000000000b6', (select (r #>> '{value,id}')::uuid from k1), 1,
  'Am trecut la ramat la scripete, 3 × 12') #>> '{value,revision}', '2', 'C-CH-06 the author edits her comment');
select is(tap.edit(:c2, '7e0f0000-0000-4000-8000-0000000000b7', (select (r #>> '{value,id}')::uuid from k1), 1, 'x')
          #>> '{error,kind}', 'stale_revision', 'C-CH-06 an edit on an old revision is stale');
select is(tap.edit(:t, '7e0f0000-0000-4000-8000-0000000000b8', (select (r #>> '{value,id}')::uuid from k1), 2, 'x')
          #>> '{error,kind}', 'not_found', 'C-CH-06 the trainer cannot edit the comment');
select is(tap.del(:c2, '7e0f0000-0000-4000-8000-0000000000b9', (select (r #>> '{value,id}')::uuid from k1), 2, true)
          #>> '{value,revision}', '3', 'C-CH-07 the author deletes the comment');
select is(jsonb_array_length(tap.list_comments(:t, tap.s('c2', 8))), 1, 'C-CH-07 the trainer no longer reads it');
select is(tap.comment_deleted(:c2, (select (r #>> '{value,id}')::uuid from k1)), '[true]',
  'D-342 the client keeps it for Undo');
select is(tap.del(:c2, '7e0f0000-0000-4000-8000-0000000000ba', (select (r #>> '{value,id}')::uuid from k1), 3, false)
          #>> '{value,body}', 'Am trecut la ramat la scripete, 3 × 12', 'C-CH-07 Undo restores the same comment');
select is(jsonb_array_length(tap.list_comments(:t, tap.s('c2', 8))), 2, 'C-CH-07 the trainer reads it again');

-- T-171 / AC-F069-02: workouts not shared: the trainer's request returns nothing.
select tap.add(:c3, '7e0f0000-0000-4000-8000-0000000000bb', tap.s('c3', 8), 'Nu se vede');
select is(tap.list_comments(:t, tap.s('c3', 8)), '[]', 'T-171 workouts not shared: the comment request returns nothing');
select is(tap.list_comments(:c3, tap.s('c3', 8)) #>> '{0,body}', 'Nu se vede', 'T-171 the client reads her own comment');

-- T-172 / AC-F069-03: a visible comment; workouts revoked and confirmed; the next request returns nothing.
select is(jsonb_array_length(tap.list_comments(:t, tap.s('c2', 8))), 2, 'T-172 the comments are visible before');
select tap.revoke_workouts(:c2, :r2);
select is(tap.list_comments(:t, tap.s('c2', 8)), '[]', 'T-172 BR-024 the next request after the revocation returns nothing');

-- Owner decision 2026-12-24 (ADR-028, D-494; migration 20261231096200): after the health consent is withdrawn a comment
-- cannot be written or edited; the author can still delete one.
create temp table k3 as select tap.add(:c4, '7e0f0000-0000-4000-8000-0000000000c1', tap.s('c4', 8), 'Inainte') as r;
create function tap.k3_id() returns uuid language sql as $$ select (r #>> '{value,id}')::uuid from k3 $$;
create function tap.k3_row() returns text language sql as $$
  select count(*) || '/' || string_agg(body || '/' || revision, ',') from public.coaching_session_comments
   where session_id = tap.s('c4', 8);
$$;
select is(tap.call(:c4, 'select public.identity_withdraw_health_consent(gen_random_uuid())') ->> 'ok', 'true',
  'the client withdraws the health consent');
select is(tap.add(:c4, '7e0f0000-0000-4000-8000-0000000000c2', tap.s('c4', 8), 'Dupa') #> '{error}',
  '{"kind": "consent_required"}'::jsonb, 'ADR-028 a comment without consent is refused');
select is(tap.edit(:c4, '7e0f0000-0000-4000-8000-0000000000c3', tap.k3_id(), 1, 'Schimbat') #> '{error}',
  '{"kind": "consent_required"}'::jsonb, 'ADR-028 an edit without consent is refused');
select is(tap.k3_row(), '1/Inainte/1', 'and neither stores anything');
select is((select count(*) from public.platform_operations where operation_id in
  ('7e0f0000-0000-4000-8000-0000000000c2', '7e0f0000-0000-4000-8000-0000000000c3')), 0::bigint,
  'D-494 a refusal writes no receipt');
select is(tap.add(:c4, '7e0f0000-0000-4000-8000-0000000000c1', tap.s('c4', 8), 'Inainte'), (select r from k3),
  'BR-019 a command confirmed before the withdrawal replays its answer');
select is(tap.del(:c4, '7e0f0000-0000-4000-8000-0000000000c4', tap.k3_id(), 1, true) ->> 'ok', 'true',
  'Art. 17 the author still deletes her comment');
select tap.call(:c4, format('select public.identity_give_health_consent(gen_random_uuid(), %L)', v))
  from (select private.health_consent_version() as v) x;
select is(tap.add(:c4, '7e0f0000-0000-4000-8000-0000000000c2', tap.s('c4', 8), 'Dupa') ->> 'ok', 'true',
  'after a new consent the same operation id is accepted');

select * from finish();
rollback;

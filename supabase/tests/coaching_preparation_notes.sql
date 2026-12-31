-- Trainer preparation cue (WP-056; F-068): T-167 (no client request returns the cue), T-168 (unpin: no cue after
-- reload), T-169 (saving a cue writes no publication event), T-235 (unpin hides, Undo shows the same text, D-348), and
-- one cue per pair (F-068 E2). Synthetic pairs only (FX-02).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(23);

create function tap.save_cue(p_sub uuid, p_op uuid, p_rel uuid, p_base int, p_body text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.coaching_save_prep_note(%L::uuid, %L::uuid, %L::int, %L)',
    p_op, p_rel, p_base, p_body));
$$;
create function tap.hide(p_sub uuid, p_op uuid, p_rel uuid, p_base int, p_hidden boolean) returns jsonb
language sql as $$
  select tap.call(p_sub, format('select public.coaching_set_prep_note_hidden(%L::uuid, %L::uuid, %L::int, %L::boolean)',
    p_op, p_rel, p_base, p_hidden));
$$;
-- C-CH-11 as the screen reads it.
create function tap.cue(p_sub uuid, p_rel uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format($q$ select coalesce(jsonb_agg(jsonb_build_object('body', body, 'revision', revision)),
    '[]') from public.coaching_preparation_notes where relationship_id = %L::uuid $q$, p_rel));
$$;
-- Events of this fixture's accounts only (the shared local stack may hold other runs' events).
create function tap.my_events() returns bigint language sql as $$
  select count(*) from public.measurement_events where actor_id in (
    '7e000000-0000-4000-8000-0000000000a1', '7e000000-0000-4000-8000-0000000000a2',
    '7e000000-0000-4000-8000-0000000000c2') $$;
create temp table events_before as select tap.my_events() as n;

-- Audit 2026-12-31 (20261231950100): the first write takes the row key's advisory lock before it reads. One session
-- cannot race itself, so the lock is what is checked; it lasts until the transaction ends.
create function tap.cue_locks(p_rel uuid) returns bigint language sql as $$
  select count(*) from pg_locks, hashtextextended('coaching_prep_note:' || p_rel::text, 0) k
   where locktype = 'advisory' and pid = pg_backend_pid() and granted and objsubid = 1
     and classid::bigint = (k >> 32) & 4294967295 and objid::bigint = k & 4294967295 $$;
select is(tap.cue_locks(:r2), 0::bigint, 'precondition: no lock on the cue key');

-- AC-F068-01: the trainer pins a cue; it is read back at the top of the client page.
select is(tap.save_cue(:t, '7e0f0000-0000-4000-8000-0000000000f1', :r2, 0, ' Genunchiul stâng: fără sărituri ')
          #>> '{value,body}', 'Genunchiul stâng: fără sărituri', 'C-CH-09 the trainer pins a cue (trimmed)');
select is(tap.cue_locks(:r2), 1::bigint, 'the first write holds the advisory lock of its pair');
select is(tap.cue(:t, :r2), '[{"body": "Genunchiul stâng: fără sărituri", "revision": 1}]',
  'AC-F068-01 C-CH-11 the trainer reads the pinned cue');
select is(tap.save_cue(:t, '7e0f0000-0000-4000-8000-0000000000f1', :r2, 0, ' Genunchiul stâng: fără sărituri ')
          #>> '{value,revision}', '1', 'BR-019 a retry answers the first save');

-- T-169 / AC-F068-04: no measurement event at all for a cue.
select is(tap.my_events() - (select n from events_before), 0::bigint,
  'T-169 saving a cue writes no event (not a publication)');

-- F-068 E2: one cue per pair: a second pin is stale with the current cue.
select is(tap.save_cue(:t, '7e0f0000-0000-4000-8000-0000000000f2', :r2, 0, 'Altă notă') #>> '{error,kind}',
  'stale_revision', 'F-068 E2 a second pin is refused as stale');
select is(tap.save_cue(:t, '7e0f0000-0000-4000-8000-0000000000f3', :r2, 0, 'Altă notă') #>> '{error,current,body}',
  'Genunchiul stâng: fără sărituri', 'F-068 E2 the refusal carries the current cue for editing');
select is(tap.save_cue(:t, '7e0f0000-0000-4000-8000-0000000000f4', :r2, 1, 'Genunchiul stâng: fără sărituri, fără fandări')
          #>> '{value,revision}', '2', 'C-CH-09 an edit with the current revision replaces the text');
select is(tap.save_cue(:t, '7e0f0000-0000-4000-8000-0000000000f5', :r2, 1, '  ') #>> '{error,field}', 'body',
  'C-CH-09 an empty cue is refused');

-- T-167 / AC-F068-02 / BR-031: the client never reads the cue; another trainer neither; nobody else writes it.
select is(tap.cue(:c2, :r2), '[]', 'T-167 the client''s read of the cue table returns nothing');
select is(tap.call(:c2, 'select count(*) from public.coaching_preparation_notes'), '0',
  'T-167 no client request returns any cue');
select is(tap.cue(:t2, :r2), '[]', 'T-167 another trainer reads no cue');
select is(tap.save_cue(:c2, '7e0f0000-0000-4000-8000-0000000000f6', :r2, 2, 'x') #>> '{error,kind}', 'denied',
  'BR-031 the client cannot write the cue');
select is(tap.hide(:c2, '7e0f0000-0000-4000-8000-0000000000f7', :r2, 2, true) #>> '{error,kind}', 'denied',
  'BR-031 the client cannot unpin the cue');
select is(tap.save_cue(:t2, '7e0f0000-0000-4000-8000-0000000000f8', :r2, 0, 'x') #>> '{error,kind}', 'denied',
  'BR-031 a trainer of no pair cannot pin a cue');

-- T-235 / AC-F068-05 / D-348: unpin hides it; Undo shows the same text again.
select is(tap.hide(:t, '7e0f0000-0000-4000-8000-0000000000f9', :r2, 2, true) #>> '{value,hidden}', 'true',
  'T-235 C-CH-10 unpin hides the cue');
select is(tap.cue(:t, :r2), '[]', 'T-168 AC-F068-03 after the unpin, a reload shows no cue');
select is(tap.hide(:t, '7e0f0000-0000-4000-8000-0000000000fa', :r2, 3, false) #>> '{value,body}',
  'Genunchiul stâng: fără sărituri, fără fandări', 'T-235 Undo shows the same text again');
select is(tap.cue(:t, :r2) #>> '{0,body}', 'Genunchiul stâng: fără sărituri, fără fandări',
  'T-235 the cue is pinned again after Undo');

-- D-348: a new pin on a hidden cue replaces its text.
select tap.hide(:t, '7e0f0000-0000-4000-8000-0000000000fb', :r2, 4, true);
select is(tap.save_cue(:t, '7e0f0000-0000-4000-8000-0000000000fc', :r2, 0, 'Notă nouă') #>> '{value,body}', 'Notă nouă',
  'D-348 a new pin on a hidden cue replaces its text');
select is(tap.cue(:t, :r2) #>> '{0,body}', 'Notă nouă', 'D-348 the new text is pinned');
select is(tap.my_events() - (select n from events_before), 0::bigint,
  'T-169 AC-F068-04 no event after pins, edits, unpins and Undo');

select * from finish();
rollback;

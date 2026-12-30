-- Menstrual cycle tracking (Tasks 362, 363; PF-043; ADR-057): consent, owner-only reads, commands, sharing and the one
-- trainer read. Synthetic accounts only (FX-01, FX-04).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(43);

create function tap.cmd(p_sub uuid, p_fn text, p_args text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.%I(gen_random_uuid()%s)', p_fn, p_args)) $$;
create function tap.save(p_sub uuid, p_base int, p_date text, p_extra jsonb default '{"periodStart":true}')
returns jsonb language sql as $$
  select tap.cmd(p_sub, 'health_save_cycle_entry',
    format(', %s, %L::jsonb', p_base, jsonb_build_object('journalDate', p_date) || p_extra)) $$;
create function tap.share(p_sub uuid, p_rel uuid, p_base int, p_dates boolean, p_flow boolean default false,
  p_estimate boolean default false) returns jsonb language sql as $$
  select tap.cmd(p_sub, 'health_set_cycle_sharing', format(', %L::uuid, %s, %L::jsonb', p_rel, p_base,
    jsonb_build_object('dates', p_dates, 'flow', p_flow, 'symptoms', false, 'notes', false, 'estimate', p_estimate))) $$;
create function tap.trainer(p_sub uuid, p_client uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.health_trainer_cycle(%L::uuid, date ''2026-01-01'', date ''2026-12-31'')',
    p_client)) $$;
create function tap.n(p_sub uuid, p_rel text) returns text language sql as $$
  select tap.as_role('authenticated', p_sub, format('select count(*)::int from public.%I', p_rel))->>'value' $$;

-- Consent first.
select is(tap.save(:c3, 0, '2026-03-01') #>> '{error,kind}', 'consent_required', 'a save without consent is refused');
select is(tap.cmd(:c3, 'health_give_cycle_consent', ', ''ro-2026-01-01''') #>> '{error,code}', 'stale',
  'a stale consent text is refused');
select is(tap.cmd(:c3, 'health_give_cycle_consent', ', ''ro-2026-12-30''') #>> '{ok}', 'true', 'consent is given');
select is(tap.as_role('anon', null, 'select 1 from public.health_cycle_entries')->>'sqlstate', '42501',
  'anon cannot read cycle entries');
select is(tap.as_role('authenticated', :c3, 'delete from public.health_cycle_entries returning 1')->>'sqlstate',
  '42501', 'no direct write');

-- Commands.
select is(tap.save(:c3, 0, '2026-03-01') #>> '{value,revision}', '1', 'an entry is saved');
select is(tap.save(:c3, 0, '2026-03-01') #>> '{error,kind}', 'stale_revision', 'a stale base revision is refused');
select is(tap.save(:c3, 1, '2026-03-01', '{"periodStart":true,"flow":"light","note":"x"}') #>> '{value,revision}', '2',
  'the day is revised');
select is(tap.save(:c3, 0, '2026-03-02', '{"flow":"torrential"}') #>> '{error,field}', 'flow', 'an unknown flow');
select is(tap.save(:c3, 0, '2026-03-02', '{"symptoms":["nausea"]}') #>> '{error,field}', 'symptoms', 'an unknown symptom');
select is(tap.save(:c3, 0, '2026-03-02', '{}') #>> '{error,field}', 'entry', 'an empty entry');
select is(tap.save(:c3, 0, 'infinity') #>> '{error,field}', 'journalDate', 'a non-finite date');
select is(tap.save(:c3, 0, '2026-03-29') #>> '{ok}', 'true', 'second start');
select is(tap.call(:c3, 'select to_jsonb(public.health_cycle_estimate())') #>> '{}', null, 'two starts give no estimate');
select is(tap.save(:c3, 0, '2026-04-26') #>> '{ok}', 'true', 'third start');
select is(tap.call(:c3, 'select to_jsonb(public.health_cycle_estimate())') #>> '{}', '2026-05-24',
  'three starts give an estimate');
select is(tap.save(:c3, 0, '2026-05-24') #>> '{ok}', 'true', 'fourth start');
select is(tap.call(:c3, 'select to_jsonb(public.health_cycle_estimate())') #>> '{}', '2026-06-21',
  'it moves with the fourth start');
select is(tap.n(:c3, 'health_cycle_entries'), '4', 'the owner reads her entries');
select is(tap.n(:t, 'health_cycle_entries'), '0', 'a trainer with a nutrition grant reads no cycle row');

select is(tap.as_role('authenticated', :t, 'select count(*)::int from public.health_cycle_consents')->>'value', '0',
  'T-010 a trainer reads no cycle consent');
select is(tap.as_role('authenticated', :t, 'select count(*)::int from public.health_cycle_entries')->>'value', '0',
  'T-010 a trainer reads no cycle entry');
select is(tap.as_role('authenticated', :t, 'select count(*)::int from public.health_cycle_shares')->>'value', '0',
  'T-010 a trainer reads no share row');

-- Sharing.
select is(tap.trainer(:t, :c3) #>> '{error,kind}', 'denied', 'nothing is shared by default');
select is(tap.share(:c4, :r3, 0, true) #>> '{error,kind}', 'consent_required', 'sharing needs consent');
select is(tap.share(:c3, :r4, 0, true) #>> '{error,kind}', 'denied', 'another pair''s relationship is refused');
select is(tap.share(:c3, :r3, 0, true) #>> '{value,revision}', '1', 'dates are shared');
select is(tap.trainer(:t, :c3) #>> '{value,entries,0,periodStart}', 'true', 'the trainer reads the dates');
select ok(not (tap.trainer(:t, :c3) #> '{value,entries,0}') ?| array['flow', 'note', 'symptoms']
  and not (tap.trainer(:t, :c3) -> 'value') ? 'estimate', 'parts not shared are absent');
select is(tap.trainer(:t2, :c3) #>> '{error,kind}', 'denied', 'an unconnected trainer is denied');
select is(tap.n(:t, 'health_cycle_shares'), '0', 'a trainer does not read the share rows');
select is(tap.share(:c3, :r3, 1, false, false, true) #>> '{value,revision}', '2', 'only the estimate is shared');
select is(tap.trainer(:t, :c3) #>> '{value,estimate}', '2026-06-21', 'the trainer reads the estimate');
select is(tap.trainer(:t, :c3) #>> '{value,entries}', '[]', 'and no day');

-- Withdrawal, then erasure.
select is(tap.cmd(:c3, 'health_withdraw_cycle_consent', '') #>> '{ok}', 'true', 'consent is withdrawn');
select is(tap.trainer(:t, :c3) #>> '{error,kind}', 'denied', 'the trainer read stops');
select is(tap.n(:c3, 'health_cycle_entries'), '0', 'entries are hidden');
select is((select count(*)::int from public.health_cycle_entries where client_id = :c3), 4, 'and still stored');
select is((select share_estimate from public.health_cycle_shares where client_id = :c3), false, 'sharing is off');
select is(tap.save(:c3, 0, '2026-06-01') #>> '{error,kind}', 'consent_required', 'writes stop');
select ok(tap.call(:c3, 'select public.transfer_export_journal()') #> '{value,tables,health_cycle_entries,0}' is not null,
  'the export still holds the entries');
select is(tap.cmd(:c3, 'health_delete_cycle_data', '') #>> '{value,deleted}', '4', 'all cycle data is erased');
select is((select count(*)::int from public.platform_operations o
   where o.command like 'health\_%' and o.result::text ~ '2026-03-|light'), 0, 'receipts hold no cycle value');

select * from finish();
rollback;

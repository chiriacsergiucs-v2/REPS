-- AI guidance and opt-in tables (Task 397; PF-082), migration 20261231103970. Owner-only read, no client write grant,
-- and the opt-in trigger holds for every writer. T-017, T-018, T-020. Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(16);

create function tap.seen(p_sub uuid, p_table text) returns text language sql as $$
  select tap.call(p_sub, format('select count(*) from public.%I', p_table)) #>> '{}' $$;
create function tap.guide(p_client uuid) returns void language sql as $$
  insert into public.coaching_ai_guidance (client_id, kind, body, model_id)
  values (p_client, 'weekly_insight', 'Text sintetic', 'model-sintetic') $$;

select is((select count(*) from unnest(array['coaching_ai_settings', 'coaching_ai_guidance']) t
    where tap.as_role('anon', null, format('select count(*) from public.%I', t))->>'sqlstate' = '42501'), 2::bigint,
  'T-020 anon reads neither table');
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r
    cross join unnest(array['public.coaching_ai_settings', 'public.coaching_ai_guidance']) t
    where has_table_privilege(r, t, 'INSERT, UPDATE, DELETE, TRUNCATE')), 'client roles hold no write grant');

-- Opted out until a settings row says enabled.
select throws_ok(format('select tap.guide(%L)', :c4), '23514', null, 'no settings row: guidance is refused');
insert into public.coaching_ai_settings (client_id) values (:c4);
select is((select enabled from public.coaching_ai_settings where client_id = :c4), false, 'the default is opted out');
select throws_ok(format('select tap.guide(%L)', :c4), '23514', null, 'enabled = false: guidance is refused');
update public.coaching_ai_settings set enabled = true where client_id = :c4;
select lives_ok(format('select tap.guide(%L)', :c4), 'after opt-in guidance is written');
update public.coaching_ai_settings set enabled = false where client_id = :c4;
select throws_ok($$ update public.coaching_ai_guidance set body = 'Alt text' $$, '23514', null,
  'after opt-out an update is refused too');

-- Owner-only reads; c4 shares both categories with trainer T.
select is(tap.seen(:c4, 'coaching_ai_settings'), '1', 'the owner reads her settings');
select is(tap.seen(:c4, 'coaching_ai_guidance'), '1', 'and her guidance');
select is(tap.seen(:c3, 'coaching_ai_settings'), '0', 'T-018 another account reads no settings');
select is(tap.seen(:c3, 'coaching_ai_guidance'), '0', 'T-018 and no guidance');
select is(tap.seen(:t, 'coaching_ai_settings'), '0', 'T-017 the trainer reads no settings');
select is(tap.seen(:t, 'coaching_ai_guidance'), '0', 'T-017 and no guidance');
select is(tap.as_role('authenticated', :c4, 'with u as (update public.coaching_ai_settings set enabled = true returning 1) select to_jsonb(count(*)) from u')
  ->> 'sqlstate', '42501', 'the owner cannot write the settings directly');
select hasnt_column('public', 'coaching_ai_guidance', 'request', 'no request content column');

-- A fresh account: a raw delete of c4 would trip over the fixture's strength rows.
select tap.new_account('e3970000-0000-4000-8000-0000000000a1', 'ai-gone@example.test');
insert into public.coaching_ai_settings (client_id, enabled) values ('e3970000-0000-4000-8000-0000000000a1', true);
select tap.guide('e3970000-0000-4000-8000-0000000000a1');
delete from public.identity_profiles where id = 'e3970000-0000-4000-8000-0000000000a1';
select is((select count(*) from public.coaching_ai_settings where client_id = 'e3970000-0000-4000-8000-0000000000a1')
  + (select count(*) from public.coaching_ai_guidance where client_id = 'e3970000-0000-4000-8000-0000000000a1'),
  0::bigint, 'both rows go with the account');

select * from finish();
rollback;

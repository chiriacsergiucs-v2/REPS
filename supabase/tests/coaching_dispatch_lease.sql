-- Lease claim and confirm of scheduled messages (Task 806; Questions 848, 849): migration 20261231090200. The claim, the
-- once-only answer within the lease and the edit refusal are in coaching_scheduled_messages.sql; this file holds the
-- 15-minute expiry and private.coaching_confirm_message_sent. Synthetic accounts only (FX-01, FX-04).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(15);

insert into public.coaching_scheduled_messages (id, relationship_id, client_id, trainer_id, body, send_at, claimed_at,
  created_operation_id)
select ('80600000-0000-4000-8000-00000000000' || k)::uuid, '7e7e0000-0000-4000-8000-0000000000c2',
  '7e000000-0000-4000-8000-0000000000c2', '7e000000-0000-4000-8000-0000000000a1', b, now() - interval '1 day',
  now() - age, gen_random_uuid()
from (values (1, 'old-claim', interval '16 minutes'), (2, 'young-claim', interval '14 minutes'),
             (3, 'unclaimed', null::interval)) v(k, b, age);

create function tap.bodies(p jsonb) returns text language sql as $$
  select coalesce(string_agg(e ->> 'body', ',' order by e ->> 'body'), '') from jsonb_array_elements(p) e $$;
create function tap.sent(p_body text) returns timestamptz language sql as $$
  select sent_at from public.coaching_scheduled_messages where body = p_body $$;

-- API roles cannot run the confirm (T-020).
select is(tap.as_role('anon', null, 'select to_jsonb(private.coaching_confirm_message_sent(gen_random_uuid()))') ->> 'sqlstate',
  '42501', 'T-020 anon cannot run the confirm');
select is(tap.as_role('authenticated', :t, 'select to_jsonb(private.coaching_confirm_message_sent(''80600000-0000-4000-8000-000000000001''))')
  ->> 'sqlstate', '42501', 'T-020 the trainer cannot run the confirm');
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r
  where has_function_privilege(r, 'private.coaching_confirm_message_sent(uuid)', 'execute')),
  'API roles hold no execute right on the confirm');
select is(tap.sent('old-claim'), null, 'the refused calls marked nothing');

select is(private.coaching_confirm_message_sent('80600000-0000-4000-8000-000000000003'), false,
  'a message never claimed is not confirmed');
select is(tap.sent('unclaimed'), null, 'and stays unsent');

select is(tap.bodies(private.coaching_dispatch_due_messages()), 'old-claim,unclaimed',
  'a claim older than 15 minutes is claimed again, a younger one is not');
select is((select claimed_at = now() from public.coaching_scheduled_messages where body = 'old-claim'), true,
  'the new claim renews claimed_at');
select is((select claimed_at = now() - interval '14 minutes' from public.coaching_scheduled_messages where body = 'young-claim'),
  true, 'the younger claim is unchanged');

select is(private.coaching_confirm_message_sent('80600000-0000-4000-8000-000000000001'), true, 'the confirm answers true');
select is(tap.sent('old-claim'), now(), 'the confirm sets sent_at');
update public.coaching_scheduled_messages set sent_at = now() - interval '1 hour' where body = 'old-claim';
select is(private.coaching_confirm_message_sent('80600000-0000-4000-8000-000000000001'), false, 'a second confirm answers false');
select is(tap.sent('old-claim'), now() - interval '1 hour', 'and does not move sent_at');
select is(private.coaching_confirm_message_sent(gen_random_uuid()), false, 'an unknown id answers false');

update public.coaching_scheduled_messages set claimed_at = now() - interval '1 day' where body = 'old-claim';
select is(tap.bodies(private.coaching_dispatch_due_messages()), '', 'a confirmed message is never claimed again');

select * from finish();
rollback;

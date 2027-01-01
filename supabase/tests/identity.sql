-- Identity (WP-026): the SQL part of T-001 (a new account owns an empty journal and reads only its own profile,
-- BR-047) and C-ID-06 identity_update_display_name (D-423; idempotent, BR-019; own profile only). Synthetic accounts
-- only (FX-01). The sign-in by emailed code is proved against the auth API in tests/integration/sign-in.test.ts.
begin;
\ir _helpers.psql
select plan(18);

select tap.new_account('aaaaaaaa-1111-4111-8111-111111111111', 'new@example.test');
select tap.new_account('bbbbbbbb-2222-4222-8222-222222222222', 'other@example.test');

create function tap.rename(p_sub uuid, p_op uuid, p_name text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub,
    format('select public.identity_update_display_name(%L::uuid, %L::text)', p_op, p_name));
$$;
create function tap.profiles(p_sub uuid) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub,
    'select coalesce(jsonb_agg(jsonb_build_object(''id'', id, ''email'', email, ''display_name'', display_name)), ''[]'')
       from public.identity_profiles');
$$;

-- T-001: sign-up created the profile; the new account reads exactly its own row and an empty journal.
select is((select count(*)::int from public.identity_profiles where id = 'aaaaaaaa-1111-4111-8111-111111111111'), 1,
  'T-001 the sign-up trigger creates one profile for the new account');
select is(tap.profiles('aaaaaaaa-1111-4111-8111-111111111111')->'value',
  '[{"id": "aaaaaaaa-1111-4111-8111-111111111111", "email": "new@example.test", "display_name": null}]'::jsonb,
  'T-001 the new account reads only its own profile, with no display name (BR-047)');
select is(tap.as_role('authenticated', 'aaaaaaaa-1111-4111-8111-111111111111',
    'select count(*)::int from public.consent_relationships')->'value', '0'::jsonb,
  'T-001 the new account has no connection');
select is((select count(*)::int from public.measurement_events
            where event_type = 'account_created' and actor_id = 'aaaaaaaa-1111-4111-8111-111111111111'), 1,
  'T-001 sign-up records one account_created event (D-430)');

-- C-ID-06: own profile only, NFC, trimmed; blank and null clear it (D-423).
select is(tap.rename('aaaaaaaa-1111-4111-8111-111111111111', '0d000000-0000-4000-8000-000000000001', '  Ana  ')->'value',
  jsonb_build_object('ok', true, 'value', jsonb_build_object('id', 'aaaaaaaa-1111-4111-8111-111111111111',
    'email', 'new@example.test', 'displayName', 'Ana',
    'createdAt', (select created_at from public.identity_profiles where id = 'aaaaaaaa-1111-4111-8111-111111111111'))),
  'C-ID-06 updateDisplayName stores the trimmed name and returns the profile');
select is((select display_name from public.identity_profiles where id = 'bbbbbbbb-2222-4222-8222-222222222222'), null,
  'C-ID-06 another account''s profile is unchanged (BR-047)');
select is(tap.rename('aaaaaaaa-1111-4111-8111-111111111111', '0d000000-0000-4000-8000-000000000002',
    U&'Ana Ma\0301ria')->'value'->'value'->>'displayName', U&'Ana M\00E1ria',
  'C-ID-06 the name is stored NFC-normalized');
select is(tap.rename('aaaaaaaa-1111-4111-8111-111111111111', '0d000000-0000-4000-8000-000000000003', '   ')
    ->'value'->'value'->'displayName', 'null'::jsonb, 'C-ID-06 a blank name clears it (D-423)');
select is(tap.rename('aaaaaaaa-1111-4111-8111-111111111111', '0d000000-0000-4000-8000-000000000004', null)
    ->'value'->'value'->'displayName', 'null'::jsonb, 'C-ID-06 null clears it (D-423)');

-- BR-019: the same id and payload replays the stored result; the same id with another payload is a conflict.
select is(tap.rename('aaaaaaaa-1111-4111-8111-111111111111', '0d000000-0000-4000-8000-000000000001', '  Ana  ')
    ->'value'->'value'->>'displayName', 'Ana', 'C-ID-06 an exact retry returns the original result (BR-019)');
select is((select display_name from public.identity_profiles where id = 'aaaaaaaa-1111-4111-8111-111111111111'), null,
  'C-ID-06 the replay changes nothing stored');
select is(tap.rename('aaaaaaaa-1111-4111-8111-111111111111', '0d000000-0000-4000-8000-000000000001', 'Altceva')
    ->'value', '{"ok": false, "error": {"kind": "operation_conflict"}}'::jsonb,
  'C-ID-06 the same id with another payload is a conflict (BR-019)');
select is(tap.rename('bbbbbbbb-2222-4222-8222-222222222222', '0d000000-0000-4000-8000-000000000001', '  Ana  ')
    ->'value', '{"ok": false, "error": {"kind": "operation_conflict"}}'::jsonb,
  'C-ID-06 another account reusing an id gets a conflict, not the first account''s result');
select is(tap.rename('aaaaaaaa-1111-4111-8111-111111111111', null, 'Ana')->'value'->'error'->>'field', 'operationId',
  'C-ID-06 a missing operation id is invalid and stores nothing');

-- T-020 for this function: the anonymous role cannot call it.
select is(tap.as_role('anon', null,
    $$ select public.identity_update_display_name(gen_random_uuid(), 'x') $$)->>'sqlstate', '42501',
  'T-020 an anonymous call of identity_update_display_name is refused');

-- The profile email follows the auth user's email.
update auth.users set email = 'changed@example.test' where id = 'aaaaaaaa-1111-4111-8111-111111111111';
select is((select email from public.identity_profiles where id = 'aaaaaaaa-1111-4111-8111-111111111111'),
  'changed@example.test', 'a changed auth email is copied to the profile');
select is((select email from public.identity_profiles where id = 'bbbbbbbb-2222-4222-8222-222222222222'),
  'other@example.test', 'another profile keeps its email');
update auth.users set email = null where id = 'aaaaaaaa-1111-4111-8111-111111111111';
select is((select email from public.identity_profiles where id = 'aaaaaaaa-1111-4111-8111-111111111111'),
  'changed@example.test', 'a removed auth email leaves the profile''s last one');

select * from finish();
rollback;

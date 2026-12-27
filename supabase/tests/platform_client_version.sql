-- platform_min_client_version (G-009; D-450): the oldest supported client build. A signed-in account reads it, anon
-- cannot call it, and 0 means every build is supported. A migration that raises it changes the first assertion.
begin;
\ir _helpers.psql
select plan(2);

select is(tap.as_role('authenticated', '1e000000-0000-4000-8000-000000000001',
  'select to_jsonb(public.platform_min_client_version())') -> 'value', '0'::jsonb, 'every build is supported');
select is(tap.as_role('anon', null, 'select to_jsonb(public.platform_min_client_version())') ->> 'sqlstate', '42501',
  'T-020 anon cannot call it');

select * from finish();
rollback;

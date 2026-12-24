-- food_set_favourite (Task 258, C-FO-74) and food_set_rating (Task 267, C-FO-76): migrations 20261231094800 and
-- 20261231095000. Owner-only marks on a catalog product or an own personal food. Synthetic accounts and foods only.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(30);

select tap.new_account('e9580000-0000-4000-8000-0000000000a1', 'fav-owner@example.test');
select tap.new_account('e9580000-0000-4000-8000-0000000000a2', 'fav-other@example.test');
insert into public.food_catalog_products (id, source, source_code, name, fetched_at)
values ('e9580000-0000-4000-8000-0000000000f1', 'curated', 'sintetic-958', 'Iaurt sintetic', now());
insert into public.food_personal_foods (id, client_id, name, basis, energy_unit, energy_value, entry_zone, entry_date,
  created_operation_id)
values ('e9580000-0000-4000-8000-0000000000d1', 'e9580000-0000-4000-8000-0000000000a1', 'Orez', 'per_100_g', 'kcal', 350,
  'Europe/Bucharest', '2026-12-08', gen_random_uuid());

-- Calls one SQL expression as `me` or `other` and returns its jsonb answer.
create function tap.me(p_expr text) returns jsonb language sql as $$
  select tap.as_role('authenticated', 'e9580000-0000-4000-8000-0000000000a1', 'select ' || p_expr) -> 'value';
$$;
create function tap.other(p_expr text) returns jsonb language sql as $$
  select tap.as_role('authenticated', 'e9580000-0000-4000-8000-0000000000a2', 'select ' || p_expr) -> 'value';
$$;
create function tap.fav(p_op uuid, p_reference jsonb, p_on boolean) returns text language sql as $$
  select format('public.food_set_favourite(%L::uuid, %L::jsonb, %L::boolean)', p_op, p_reference, p_on);
$$;
create function tap.rate(p_op uuid, p_reference jsonb, p_rating numeric) returns text language sql as $$
  select format('public.food_set_rating(%L::uuid, %L::jsonb, %L::numeric)', p_op, p_reference, p_rating);
$$;
create function tap.product() returns jsonb language sql as
  $$ select '{"catalogProductId":"e9580000-0000-4000-8000-0000000000f1"}'::jsonb $$;
create function tap.own_food() returns jsonb language sql as
  $$ select '{"personalFoodId":"e9580000-0000-4000-8000-0000000000d1"}'::jsonb $$;

-- Favourites: set, retry, repeat.
select is(tap.me(tap.fav('e9580000-0000-4000-8000-000000000001', tap.product(), true)) ->> 'ok', 'true',
  'a catalog product is marked');
select is(tap.me(tap.fav('e9580000-0000-4000-8000-000000000001', tap.product(), true)) ->> 'ok', 'true',
  'the same operation answers again');
select is(tap.me(tap.fav('e9580000-0000-4000-8000-000000000001', tap.product(), false)) #>> '{error,kind}',
  'operation_conflict', 'one operation id cannot mean another command');
select is(tap.me(tap.fav(gen_random_uuid(), tap.product(), true)) ->> 'ok', 'true', 'marking again is no error');
select is(tap.me(tap.fav(gen_random_uuid(), tap.own_food(), true)) ->> 'ok', 'true', 'an own personal food is marked');
select is((select count(*)::int from public.food_favourites
            where client_id = 'e9580000-0000-4000-8000-0000000000a1'), 2, 'one row per food');

-- Another account.
select is(tap.other(tap.fav(gen_random_uuid(), tap.own_food(), true)) #>> '{error,kind}', 'not_found',
  'another account cannot mark my personal food');
select is(tap.other('to_jsonb((select count(*) from public.food_favourites))'), '0'::jsonb,
  'another account reads no favourite of mine');
select is(tap.other(tap.fav(gen_random_uuid(), tap.product(), false)) ->> 'ok', 'true', 'their removal answers ok');
select is((select count(*)::int from public.food_favourites
            where client_id = 'e9580000-0000-4000-8000-0000000000a1'), 2, 'and removes nothing of mine');

-- No client writes past the command.
select is(tap.as_role('authenticated', 'e9580000-0000-4000-8000-0000000000a1',
  'delete from public.food_favourites returning to_jsonb(id)') ->> 'sqlstate', '42501', 'no direct delete');
select is(tap.as_role('anon', null, 'select ' || tap.fav(gen_random_uuid(), tap.product(), true)) ->> 'sqlstate',
  '42501', 'anon cannot run the favourite command');

-- References.
select is(tap.me(tap.fav(gen_random_uuid(), tap.product() || tap.own_food(), true)) #>> '{error,code}',
  'exactly_one', 'two references are refused');
select is(tap.me(tap.fav(gen_random_uuid(), '{"catalogProductId":"nu"}', true)) #>> '{error,code}', 'invalid',
  'a malformed id is refused');

-- Ratings: scale, replacement, owner only.
select is(tap.me(tap.rate(gen_random_uuid(), tap.product(), c.v)) #>> '{error,code}', 'out_of_range',
  'refused, never rounded: ' || c.v)
from (values (0::numeric), (6), (3.5)) c(v);
select is(tap.me(tap.rate(gen_random_uuid(), tap.product(), 4)) #>> '{value,rating}', '4', 'a rating is saved');
select is(tap.me(tap.rate(gen_random_uuid(), tap.product(), 2)) #>> '{value,rating}', '2', 'rating again replaces it');
select is((select string_agg(rating::text, ',') from public.food_ratings
            where client_id = 'e9580000-0000-4000-8000-0000000000a1'), '2', 'one row per food');
select is(tap.other('to_jsonb((select count(*) from public.food_ratings))'), '0'::jsonb,
  'another account reads no rating of mine');
select is(tap.other(tap.rate(gen_random_uuid(), tap.own_food(), 5)) #>> '{error,kind}', 'not_found',
  'another account cannot rate my personal food');

-- A trainer the client shares nutrition with still sees no mark: the pattern is owner-only (ADR-025).
select is(tap.as_role('authenticated', :c3, 'select ' || tap.fav(gen_random_uuid(), tap.product(), true)) #>> '{value,ok}',
  'true', 'the sharing client marks a product');
select is(tap.as_role('authenticated', :c3, 'select ' || tap.rate(gen_random_uuid(), tap.product(), 5)) #>> '{value,ok}',
  'true', 'and rates it');
select is(tap.as_role('authenticated', :t,
    'select to_jsonb((select count(*) from public.food_favourites) + (select count(*) from public.food_ratings))'),
  '{"value": 0}'::jsonb, 'the trainer reads neither');
select is((select count(*)::int from pg_catalog.pg_indexes where schemaname = 'public'
            and indexname in ('food_favourites_personal_food', 'food_favourites_catalog_product',
              'food_ratings_personal_food', 'food_ratings_catalog_product')), 4, 'the reference indexes exist');

-- Withdrawn health consent: nothing read, nothing added, a favourite can still be removed (D-494).
update public.identity_health_consents set withdrawn_at = now()
 where account_id = 'e9580000-0000-4000-8000-0000000000a1';
select is(tap.me('to_jsonb((select count(*) from public.food_favourites) + (select count(*) from public.food_ratings))'),
  '0'::jsonb, 'without consent the marks are not read');
select is(tap.me(tap.fav(gen_random_uuid(), tap.product(), true)) #>> '{error,kind}', 'consent_required',
  'no new favourite without consent');
select is(tap.me(tap.rate(gen_random_uuid(), tap.product(), 5)) #>> '{error,kind}', 'consent_required',
  'no rating without consent');
select is(tap.me(tap.fav(gen_random_uuid(), tap.product(), false)) ->> 'ok', 'true',
  'a favourite can be removed without consent');

select * from finish();
rollback;

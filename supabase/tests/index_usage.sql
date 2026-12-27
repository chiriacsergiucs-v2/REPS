-- Two indexes that no plan test covered: food_match_text (Task 264) and strength_sets by exercise (audit P6-03), which
-- the trainer's exercise policy probes. Synthetic rows only (FX-01). The index-scan counters are those of this
-- transaction, so they count what the statements below did.
begin;
\ir _helpers.psql
select plan(3);

select tap.new_account('1d000000-0000-4000-8000-000000000001', 'idx@example.test');
\set c '''1d000000-0000-4000-8000-000000000001'''
insert into public.food_catalog_products (source, source_code, name, fetched_at)
select 'curated', 'sintetic-idx-' || n, 'Produs sintetic ' || md5(n::text), now() from generate_series(1, 20000) n;
insert into public.food_catalog_products (source, source_code, name, fetched_at)
values ('curated', 'sintetic-idx-match', 'Brânză sintetică', now());
analyze public.food_catalog_products;

create function tap.scans(p_index text) returns bigint language sql volatile as $$
  select pg_stat_get_xact_numscans(p_index::regclass) $$;

create temp table before as select tap.scans('public.food_catalog_products_match') n;
select is(tap.as_role('authenticated', :c, $$ select public.food_match_text('branza') $$)
  #>> '{value,value,lines,0,products,0,name}', 'Brânză sintetică', 'the word is found without its diacritics');
select cmp_ok(tap.scans('public.food_catalog_products_match'), '>', (select n from before),
  'food_match_text reads a large catalog through food_catalog_products_match');

insert into public.strength_exercises (id, client_id, name, name_key)
select md5('ex' || n)::uuid, :c, 'Exercitiu ' || n, 'exercitiu ' || n from generate_series(1, 200) n;
insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, revision, created_operation_id)
values (md5('s')::uuid, :c, '2026-12-08', 'Europe/Bucharest', 'logged', 1, gen_random_uuid());
insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps)
select gen_random_uuid(), md5('s')::uuid, :c, md5('ex' || (n % 200 + 1))::uuid, n, 30, 'kg', 8
  from generate_series(1, 5000) n;
analyze public.strength_sets;
set local enable_seqscan = off;
create function tap.plan_text(p_sql text) returns text language plpgsql as $$
declare v json;
begin execute 'explain (format json) ' || p_sql into v; return v::text; end $$;
select matches(tap.plan_text(format('select 1 from public.strength_sets where exercise_id = %L', md5('ex1')::uuid)),
  '"strength_sets_exercise"', 'P6-03 a probe by exercise alone uses strength_sets_exercise');

select * from finish();
rollback;

-- Named layouts (Task 913; F-098, ADR-054, C-ID-23 to C-ID-25, BR-050, BR-051). Synthetic accounts and a synthetic
-- widget registry only.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(17);

select tap.new_account('f9810000-0000-4000-8000-0000000000a1', 'named-owner@example.test');
select tap.new_account('f9810000-0000-4000-8000-0000000000a2', 'named-other@example.test');
\set a  '''f9810000-0000-4000-8000-0000000000a1'''
\set b  '''f9810000-0000-4000-8000-0000000000a2'''

delete from private.dashboard_widget_types;
insert into private.dashboard_widget_types (type, surface, sizes, removable, singleton, config_keys) values
  ('tap_food', 'client_home', array['M'], true, true, '{}');
\set good '''{"version":1,"surface":"client_home","widgets":[{"id":"a","type":"tap_food","size":"M","config":{}}]}'''
\set bad  '''{"version":1,"surface":"client_home","widgets":[{"id":"a","type":"tap_nope","size":"M","config":{}}]}'''

create function tap.save(p_sub uuid, p_op uuid, p_name text, p_layout jsonb, p_id uuid, p_base integer) returns jsonb
language sql as $$
  select tap.as_role('authenticated', p_sub, format(
    'select public.identity_save_named_layout(%L::uuid, %L, %L, %L::jsonb, %L::uuid, %L::integer)',
    p_op, 'client_home', p_name, p_layout, p_id, p_base));
$$;
create function tap.list(p_sub uuid) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, 'select public.identity_list_named_layouts(''client_home'')');
$$;
create function tap.remove(p_sub uuid, p_op uuid, p_id uuid) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub,
    format('select public.identity_delete_named_layout(%L::uuid, %L::uuid)', p_op, p_id));
$$;

select is(tap.save(:a, 'f9810000-0000-4000-8000-000000000001', '  Sală  ', :good::jsonb, null, null)
  #>> '{value,value,name}', 'Sală', 'a save creates a layout under the trimmed name');
select is(tap.save(:a, 'f9810000-0000-4000-8000-000000000001', '  Sală  ', :good::jsonb, null, null)
  #>> '{value,value,revision}', '1', 'a repeated operation id returns the stored result');
select is(jsonb_array_length(tap.list(:a) #> '{value,value}'), 1, 'the retry stored nothing twice');
select is(tap.save(:a, 'f9810000-0000-4000-8000-000000000002', 'SALĂ', :good::jsonb, null, null)
  #>> '{value,error,code}', 'duplicate', 'a name is unique ignoring case');
select is(tap.save(:a, 'f9810000-0000-4000-8000-000000000003', '   ', :good::jsonb, null, null)
  #>> '{value,error,code}', 'required', 'an empty name is refused');
select is(tap.save(:a, 'f9810000-0000-4000-8000-000000000004', repeat('a', 41), :good::jsonb, null, null)
  #>> '{value,error,code}', 'too_long', 'a name over 40 characters is refused');
select is(tap.save(:a, 'f9810000-0000-4000-8000-000000000005', 'Alt', :bad::jsonb, null, null)
  #>> '{value,error,code}', 'unknown_type', 'BR-050 is checked as for the current layout');

select id as named from public.identity_named_layouts where account_id = :a \gset

select is(jsonb_array_length(tap.list(:b) #> '{value,value}'), 0, 'BR-051 another account lists nothing');
select is(tap.save(:b, 'f9810000-0000-4000-8000-000000000006', 'Furat', :good::jsonb, :'named', 1)
  #>> '{value,error,kind}', 'not_found', 'another account cannot replace the row');
select tap.remove(:b, 'f9810000-0000-4000-8000-000000000007', :'named');
select is(jsonb_array_length(tap.list(:a) #> '{value,value}'), 1, 'another account cannot delete the row');
select is(tap.as_role('authenticated', :b, 'select count(*)::int::text::jsonb from public.identity_named_layouts')
  #>> '{value}', '0', 'RLS hides the row from a direct read');
select throws_ok(format('set local role authenticated; insert into public.identity_named_layouts
  (account_id, surface, name, layout) values (%L, %L, %L, %L)', :a, 'client_home', 'x', '{}'), '42501');
reset role;

select is(tap.save(:a, 'f9810000-0000-4000-8000-000000000008', 'Acasă', :good::jsonb, :'named', 1)
  #>> '{value,value,revision}', '2', 'a replace on the current revision stores revision 2');
select is(tap.save(:a, 'f9810000-0000-4000-8000-000000000009', 'Vechi', :good::jsonb, :'named', 1)
  #>> '{value,error,kind}', 'stale_revision', 'a stale base revision stores nothing');

select tap.save(:a, ('f9810000-0000-4000-8000-0000000001' || lpad(i::text, 2, '0'))::uuid, 'N' || i, :good::jsonb,
  null, null) from generate_series(1, 9) as i;
select is(tap.save(:a, 'f9810000-0000-4000-8000-000000000010', 'Prea mult', :good::jsonb, null, null)
  #>> '{value,error,code}', 'too_many', 'an eleventh layout is refused');

select is(tap.remove(:a, 'f9810000-0000-4000-8000-000000000011', :'named') #>> '{value,ok}', 'true',
  'the owner deletes a layout');
select is(jsonb_array_length(tap.list(:a) #> '{value,value}'), 9, 'the deleted row is gone');

select * from finish();
rollback;

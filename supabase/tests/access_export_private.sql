-- The access copy reads private.admins and private.app_settings_audit (Goal all-fix batch 2; LEG-11), migration
-- 20261231096000. A key is present only when the account has rows. Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
select plan(6);

select tap.new_account('e0960000-0000-4000-8000-0000000000a1', 'export-admin@example.test');
select tap.new_account('e0960000-0000-4000-8000-0000000000a2', 'export-granter@example.test');
select tap.new_account('e0960000-0000-4000-8000-0000000000a3', 'export-plain@example.test');
\set a '''e0960000-0000-4000-8000-0000000000a1'''
\set g '''e0960000-0000-4000-8000-0000000000a2'''
\set p '''e0960000-0000-4000-8000-0000000000a3'''
insert into private.admins (account_id, granted_by) values (:a, :g);
insert into private.app_settings_audit (key, old_value, new_value, actor_id) values ('default_mode', 'system', 'dark', :a);

select is(jsonb_array_length(private.export_account(:a) #> '{value,tables,admins}'), 1, 'the admin''s copy holds their row');
select is(private.export_account(:a) #>> '{value,tables,app_settings_audit,0,new_value}', 'dark', 'and their audit row');
select is(jsonb_array_length(private.export_account(:g) #> '{value,tables,admins}'), 1, 'the granter''s copy holds the grant');
select ok(not (private.export_account(:g) #> '{value,tables}' ? 'app_settings_audit'), 'but no audit row of another account');
select ok(not (private.export_account(:p) #> '{value,tables}' ? 'admins'), 'no admins key without rows');
select ok(not (private.export_account(:p) #> '{value,tables}' ? 'app_settings_audit'), 'no audit key without rows');

select * from finish();
rollback;

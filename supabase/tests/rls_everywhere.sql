-- EN-8 server boundary (WP-024): T-017 and T-018. docs/flow-04/data-model.md §4.8, domains.md EN-8, test-matrix.md.
-- Generic over the catalog: a table added later is checked without editing this file.
begin;
\ir _helpers.psql
select plan(11);

-- Owning domain from the table-name prefix (D-402, data-model.md §5) and the allowed edges (domains.md › Allowed
-- dependencies). An edge to the own domain is always allowed.
create table tap.domain_prefix (prefix text primary key, domain text not null);
insert into tap.domain_prefix values
  ('identity_', 'identity'), ('platform_', 'identity'), ('measurement_', 'measurement'), ('consent_', 'consent'),
  ('food_', 'food'), ('strength_', 'strength'), ('coaching_', 'coaching'), ('transfer_', 'transfer'),
  ('discovery_', 'discovery'), ('commerce_', 'commerce'), ('social_', 'social'),
  ('health_', 'health'), ('body_', 'body'), ('community_', 'community');
create table tap.allowed_edge (from_domain text, to_domain text, primary key (from_domain, to_domain));
insert into tap.allowed_edge values
  ('measurement', 'identity'),
  ('consent', 'identity'), ('consent', 'measurement'),
  ('food', 'consent'), ('food', 'measurement'), ('food', 'identity'),
  ('strength', 'consent'), ('strength', 'measurement'), ('strength', 'identity'),
  ('coaching', 'strength'), ('coaching', 'food'), ('coaching', 'consent'), ('coaching', 'measurement'),
  ('coaching', 'identity'),
  ('transfer', 'strength'), ('transfer', 'consent'), ('transfer', 'measurement'), ('transfer', 'identity'),
  ('transfer', 'food'),                                    -- food export (Task 96; Task 95 note, Questions 49, 86)
  ('discovery', 'food'), ('discovery', 'measurement'), ('discovery', 'identity'),
  ('discovery', 'social'),                                  -- a blocked pair sends no inquiry (Task 502)
  ('discovery', 'consent'),                                 -- accept creates a coaching invitation (Task 503)
  ('commerce', 'discovery'), ('commerce', 'identity'),
  ('social', 'identity'),                                  -- friends and groups (Task 403, Question 49)
  ('health', 'identity'), ('health', 'consent'),           -- cycle tracking (ADR-058)
  ('body', 'identity'), ('body', 'consent'), ('body', 'measurement'); -- ADR-059
-- EN-8 allow-list: one entry, the operator view measurement_event_gaps (data-model.md §4.8; WP-075, 20261212000200).
create table tap.edge_allow_list (relname text primary key);
insert into tap.edge_allow_list values ('measurement_event_gaps');

create function tap.domain_of(p_rel text) returns text language sql stable as $$
  -- The journal health consent helpers (ADR-028) are identity's, older than the health_ prefix (ADR-058).
  select case when p_rel in ('health_consent_version', 'health_consent_subject', 'health_consent_json') then null
    else (select domain from tap.domain_prefix where p_rel like prefix || '%') end;
$$;

-- Exposed relations: the schemas the API serves (config.toml [api] schemas).
create view tap.exposed_tables as
  select c.oid, n.nspname, c.relname, c.relrowsecurity
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('public', 'graphql_public') and c.relkind in ('r', 'p');

select ok((select count(*) from tap.exposed_tables) > 0, 'T-017 the exposed schemas hold tables to check');

select is_empty(
  $$ select nspname || '.' || relname from tap.exposed_tables where not relrowsecurity $$,
  'T-017 row-level security is enabled on every exposed table');

select is_empty(
  $$ select r.rolname || ' ' || p.priv || ' ' || t.nspname || '.' || t.relname
     from tap.exposed_tables t
     cross join (values ('anon'), ('authenticated')) r(rolname)
     cross join (values ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE')) p(priv)
     where has_table_privilege(r.rolname, t.oid, p.priv) $$,
  'T-017 anon and authenticated hold no write privilege on any exposed table');

select is_empty(
  $$ select relname from tap.exposed_tables where tap.domain_of(relname) is null $$,
  'T-017 every exposed table names its owning domain by prefix (D-402)');

select is_empty(
  $$ select c.conrelid::regclass || ' -> ' || c.confrelid::regclass
     from pg_constraint c
     join pg_class s on s.oid = c.conrelid join pg_namespace sn on sn.oid = s.relnamespace
     join pg_class d on d.oid = c.confrelid join pg_namespace dn on dn.oid = d.relnamespace
     where c.contype = 'f' and sn.nspname = 'public' and dn.nspname = 'public'
       and tap.domain_of(s.relname) is distinct from tap.domain_of(d.relname)
       and not exists (select 1 from tap.allowed_edge e
                       where e.from_domain = tap.domain_of(s.relname) and e.to_domain = tap.domain_of(d.relname)) $$,
  'T-017 every cross-domain foreign key follows an allowed edge');

-- Policies and views reference only tables of their own domain and its allowed dependencies (RV2-007).
select is_empty(
  $$ with refs as (
       -- A policy on a provider table (storage.objects) belongs to the domain its policy name starts with.
       select case when ptn.nspname = 'storage' then pol.polname::text else pt.relname::text end as owner_rel,
              ref.relname::text as ref_rel
       from pg_policy pol
       join pg_class pt on pt.oid = pol.polrelid
       join pg_namespace ptn on ptn.oid = pt.relnamespace
       join pg_depend dep on dep.classid = 'pg_policy'::regclass and dep.objid = pol.oid
                         and dep.refclassid = 'pg_class'::regclass
       join pg_class ref on ref.oid = dep.refobjid
       join pg_namespace rn on rn.oid = ref.relnamespace and rn.nspname = 'public'
       union
       select v.relname::text, ref.relname::text
       from pg_rewrite rw
       join pg_class v on v.oid = rw.ev_class and v.relkind in ('v', 'm')
       join pg_namespace vn on vn.oid = v.relnamespace and vn.nspname = 'public'
       join pg_depend dep on dep.classid = 'pg_rewrite'::regclass and dep.objid = rw.oid
                         and dep.refclassid = 'pg_class'::regclass
       join pg_class ref on ref.oid = dep.refobjid and ref.oid <> v.oid
       join pg_namespace rn on rn.oid = ref.relnamespace and rn.nspname = 'public')
     select owner_rel || ' -> ' || ref_rel from refs
     where owner_rel not in (select relname from tap.edge_allow_list)
       and tap.domain_of(owner_rel) is distinct from tap.domain_of(ref_rel)
       and not exists (select 1 from tap.allowed_edge e
                       where e.from_domain = tap.domain_of(owner_rel) and e.to_domain = tap.domain_of(ref_rel)) $$,
  'T-017 policies and views reference only allowed domains');

-- Function bodies (audit 2026-12-24 P3-04): pg_depend records nothing for them, so the body text is read, comments
-- removed. A function belongs to the domain of its name's prefix; it may name a public relation or a public or private
-- function of another domain only over an allowed edge. A function without a domain prefix has no owner to check.
create view tap.body_refs as
  with fn as (
    select n.nspname || '.' || p.proname as owner, p.proname as owner_name,
           regexp_replace(regexp_replace(p.prosrc, '/\*.*?\*/', ' ', 'g'), '--[^\n]*', ' ', 'g') as body
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')),
  target as (
    select n.nspname as nsp, c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm')
    union
    select n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'private'))
  select distinct fn.owner, t.nsp || '.' || t.name as ref, tap.domain_of(fn.owner_name) as from_domain,
         tap.domain_of(t.name) as to_domain
  from fn join target t on fn.body ~ ('\m' || t.nsp || '\.' || t.name || '\M')
  where tap.domain_of(fn.owner_name) <> tap.domain_of(t.name);
create table tap.body_allow_list (owner text, ref text, primary key (owner, ref));
-- Open, not accepted: audit P3-03 (strength reads coaching's session-note counts) waits for an architecture decision.
-- Remove this entry with that change.
insert into tap.body_allow_list values ('public.strength_reassign_sets', 'private.coaching_note_counts');

select is_empty(
  $$ select r.owner || ' -> ' || r.ref from tap.body_refs r
     where not exists (select 1 from tap.allowed_edge e
                       where e.from_domain = r.from_domain and e.to_domain = r.to_domain)
       and not exists (select 1 from tap.body_allow_list a where a.owner = r.owner and a.ref = r.ref)
     order by 1 $$,
  'T-017 function bodies name only allowed domains');

-- T-018: every direct write by a client role is refused with insufficient_privilege (42501), whatever the table.
create function tap.first_column(p_rel oid) returns text language sql stable as $$
  select quote_ident(attname) from pg_attribute where attrelid = p_rel and attnum > 0 and not attisdropped
    and attidentity = '' and attgenerated = ''   -- an identity or generated column cannot be the update target
  order by attnum limit 1;
$$;
create table tap.direct_write (role text, op text, rel text, sqlstate text);
insert into tap.direct_write
  select r.rolname, w.op, t.nspname || '.' || t.relname,
         tap.as_role(r.rolname, '00000000-0000-4000-8000-000000000001',
           case w.op
             when 'insert' then format('insert into %I.%I default values', t.nspname, t.relname)
             when 'update' then format('update %I.%I set %s = %s where false', t.nspname, t.relname,
                                       tap.first_column(t.oid), tap.first_column(t.oid))
             when 'delete' then format('delete from %I.%I where false', t.nspname, t.relname)
             else format('truncate %I.%I', t.nspname, t.relname) end)->>'sqlstate'
  from tap.exposed_tables t
  cross join (values ('anon'), ('authenticated')) r(rolname)
  cross join (values ('insert'), ('update'), ('delete'), ('truncate')) w(op);

select ok((select count(*) from tap.direct_write) = 8 * (select count(*) from tap.exposed_tables),
  'T-018 every exposed table was attempted with insert, update, delete and truncate by both client roles');
select is_empty(
  $$ select role || ' ' || op || ' ' || rel || ' -> ' || coalesce(sqlstate, 'accepted')
     from tap.direct_write where sqlstate is distinct from '42501' $$,
  'T-018 direct insert, update, delete and truncate by anon and authenticated are refused on every table');

-- Task 96 (C-TR-10): the transfer -> food edge. The foreign-key check above passes with the edge in the allow-list
-- (a transfer table referencing a food table is the case it covers); the same check must fail without it. The probe
-- is a transfer-prefixed table with a foreign key to a food table, created inside this rolled-back transaction.
create table public.transfer_tap_probe (entry_id uuid references public.food_entries (id));
create function tap.edge_violations() returns setof text language sql as $$
  select c.conrelid::regclass || ' -> ' || c.confrelid::regclass
  from pg_constraint c
  join pg_class s on s.oid = c.conrelid join pg_namespace sn on sn.oid = s.relnamespace
  join pg_class d on d.oid = c.confrelid join pg_namespace dn on dn.oid = d.relnamespace
  where c.contype = 'f' and sn.nspname = 'public' and dn.nspname = 'public'
    and tap.domain_of(s.relname) is distinct from tap.domain_of(d.relname)
    and not exists (select 1 from tap.allowed_edge e
                    where e.from_domain = tap.domain_of(s.relname) and e.to_domain = tap.domain_of(d.relname))
$$;
select is_empty($$ select * from tap.edge_violations() $$,
  'T-017 a transfer-to-food reference passes with the (transfer, food) edge');
delete from tap.allowed_edge where from_domain = 'transfer' and to_domain = 'food';
select results_eq($$ select * from tap.edge_violations() $$, $$ values ('transfer_tap_probe -> food_entries') $$,
  'T-017 a transfer-to-food reference fails without the (transfer, food) edge');

select * from finish();
rollback;

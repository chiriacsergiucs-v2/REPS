# supabase/tests/api_surface.sql (Task 462)
T-020 "every table and view in public refuses an anonymous read" fails on `discovery_published_posts` (anon may read it,
Question 59). Change: add `and c.relname <> 'discovery_published_posts'` to that query's `where`, and add
`select is(tap.as_role('anon', null, 'select count(*)::int from public.discovery_published_posts')->>'sqlstate', null, 'T-020 a signed-out visitor reads the published posts');`
(adjust to tap.as_role's success shape; raise `plan()` by one).

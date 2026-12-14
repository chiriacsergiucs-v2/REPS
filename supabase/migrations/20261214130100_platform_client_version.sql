-- platform_client_version (G-009; D-450 revises D-428). The oldest supported client build, readable by a signed-in
-- account only: `anon` holds no execute right on any function (data-model.md §4.8, EN-8, T-020). Source:
-- docs/flow-04/data-model.md §4.1. The function was in the data model but in no earlier file of the series.
-- Security invoker: it reads no table and takes no actor, so it needs no elevated rights (T-186 concerns definers).
-- The release whose migration breaks older clients replaces this function with its own build number in a new
-- forward migration; 0 means every build is supported.
create function public.platform_min_client_version() returns integer
language sql stable security invoker set search_path = '' as $$ select 0 $$;
revoke execute on function public.platform_min_client_version() from public, anon;
grant execute on function public.platform_min_client_version() to authenticated;

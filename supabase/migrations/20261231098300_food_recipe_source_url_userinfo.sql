-- The source link of a recipe refuses userinfo (`https://user:password@host`): an address that carries credentials, or
-- that reads as one host and opens another, must not become a link on a screen. Sources: 20261231096700 (Task 279,
-- F-119 Recipe links to any URL), ADR-012. Forward-only (QG-10).
--
-- A row stored before this migration keeps its address without the userinfo part, so the column check still holds on its
-- next update; if nothing valid is left, the address is removed.

create or replace function private.valid_source_url(p text) returns boolean language sql immutable set search_path = '' as $$
  select p ~ '^https://[[:alnum:]\[][^[:space:][:cntrl:]/?#\\@]*([/?#][^[:space:][:cntrl:]]*)?$';
$$;

update public.food_recipes r
   set source_url = case when private.valid_source_url(s.stripped) then s.stripped end
  from (select id, regexp_replace(source_url, '^https://[^/?#]*@', 'https://') as stripped
          from public.food_recipes where source_url ~ '^https://[^/?#]*@') s
 where r.id = s.id;

-- food_ratings and food_set_rating (Task 267, PT-519; F-104 Food ratings). Sources: Question 118 (a rating means taste,
-- whole stars 1 to 5), ADR-025 (additive owner-only food pattern, Question 64), ADR-009, ADR-010, ADR-012, ADR-028 and
-- ADR-044 (health consent on journal writes and reads), contracts C-FO-76, C-FO-77.
--
-- One rating per client and food (a catalog product or one of the client's own personal foods). Owner-only: no trainer
-- policy and no average across users. Rating again replaces the value. A value outside the scale is refused, never
-- rounded or clamped (QG-15). No way to remove a rating is built: none is in the task.

create table public.food_ratings (
  id                 uuid primary key default gen_random_uuid(),
  client_id          uuid not null references public.identity_profiles (id) on delete cascade,
  catalog_product_id uuid references public.food_catalog_products (id) on delete cascade,
  personal_food_id   uuid,
  rating             smallint not null check (rating between 1 and 5),
  rated_at           timestamptz not null default now(),
  check (num_nonnulls(catalog_product_id, personal_food_id) = 1),
  -- One row per client and food; also the index of the owning column (T-199).
  unique nulls not distinct (client_id, catalog_product_id, personal_food_id),
  foreign key (personal_food_id, client_id) references public.food_personal_foods (id, client_id) on delete cascade
);
alter table public.food_ratings enable row level security;
create index food_ratings_personal_food on public.food_ratings (personal_food_id);
create index food_ratings_catalog_product on public.food_ratings (catalog_product_id);
grant select on public.food_ratings to authenticated;
create policy food_ratings_owner on public.food_ratings
  for select to authenticated using (client_id = (select auth.uid()) and (select exists (
    select 1 from public.identity_health_consents h
     where h.account_id = (select auth.uid()) and h.withdrawn_at is null)));

-- C-FO-76 setRating. `p_rating` is numeric so that 3.5 reaches the check and is refused as a typed value.
create function public.food_set_rating(p_operation_id uuid, p_reference jsonb, p_rating numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_error jsonb; v_catalog uuid; v_personal uuid; r public.food_ratings; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_set_rating',
    jsonb_build_object('reference', p_reference, 'rating', p_rating));
  if v_prior is not null then return v_prior; end if;

  v_error := private.food_reference_error(p_reference);
  if v_error is not null then return private.op_finish(p_operation_id, v_error); end if;
  if p_rating is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"rating","code":"required"}'));
  end if;
  if p_rating not in (1, 2, 3, 4, 5) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"rating","code":"out_of_range"}'));
  end if;
  v_catalog := (p_reference->>'catalogProductId')::uuid;
  v_personal := (p_reference->>'personalFoodId')::uuid;
  if not private.food_reference_exists(auth.uid(), v_catalog, v_personal) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;

  insert into public.food_ratings (client_id, catalog_product_id, personal_food_id, rating)
  values (auth.uid(), v_catalog, v_personal, p_rating::smallint)
  on conflict (client_id, catalog_product_id, personal_food_id)
    do update set rating = excluded.rating, rated_at = now()
  returning * into r;

  v_result := private.ok(jsonb_build_object('catalogProductId', r.catalog_product_id,
    'personalFoodId', r.personal_food_id, 'rating', r.rating, 'ratedAt', r.rated_at));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_set_rating(uuid, jsonb, numeric) to authenticated;

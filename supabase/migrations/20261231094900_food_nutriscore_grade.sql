-- Nutri-Score grade of a catalog product (Task 256, PT-508; F-100). Owner answer to Question 119 (2026-12-17): the
-- precomputed Open Food Facts grade is shown with its source; no own formula; null when the product has none.
-- Forward-only and additive (QG-10): existing rows stay null. An unknown letter is refused, never clamped (QG-15).
-- The import does not fill it yet: the export column that carries the grade is not confirmed in the repository.

alter table public.food_catalog_products
  add column nutriscore_grade text
    constraint food_catalog_products_nutriscore_grade check (nutriscore_grade in ('a', 'b', 'c', 'd', 'e'));

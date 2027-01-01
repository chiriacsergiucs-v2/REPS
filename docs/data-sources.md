# Data sources: research and decisions

Owner request of 2026-12-27: find free sources for the data the app lacks, at most 3 research rounds per type, and record
the decisions taken on the owner's behalf. Bar: free; the licence allows commercial use and redistribution; no scraping
against a site's terms; matched by barcode or exact id; source and licence stored or credited. An unclear licence means
no import. Counts are from the research run of 2026-12-27 and were measured by the research session, not re-verified
unless a line says so.

## Energy and macros of Open Food Facts products

- Round 1: **use** Open Food Facts' own export (ODbL, legal item 56). When the kcal column is empty, kcal is the kJ value
  divided by 4.184 (a unit conversion). A value over 900 kcal, or beside macros summing over 105 g, is left empty. About
  253 rows gain. USDA Branded matched 1 barcode: rejected. About 34,000 rows have no nutrients at all: not found.

## Portion weights of packaged products

- Round 1: **use** Open Food Facts `quantity` / `product_quantity` when there is no serving size. It is the package
  weight, so it is labelled "1 ambalaj" (a multipack "1 bucată"), never a serving. About 5,200 rows. USDA Branded matched
  12: rejected.

## Exercise instructions

- Round 1: **use** Open Exercise Atlas (CC0; 516 of 516; 14 records adapted from trainer organisations' material) and
  free-exercise-db (Unlicense; 571 of 573; legal item 55), translated to Romanian and marked unreviewed (`instructions_reviewed` false). Shown in the exercise detail (C-ST-52).
  MoveKit ships no
  instructions, so its 557 exercises stay without.

## Exercise images

- Round 1: **use** Open Exercise Atlas illustrations only (516; CC0 or MIT with the notice "Copyright (c) 2026 Yağız
  Eren Tunay"; AI-generated, unreviewed), served from our own storage. free-exercise-db pictures (origin unclear) and
  MoveKit media (not licensed) are rejected. Owner choice of 2026-12-28: the files are kept in the database (table
  `strength_exercise_images`, WebP, at most 512 px), since the import job has no storage key. Shown in the exercise detail
  (C-ST-52) with its credit and, for MIT, the licence text.

## Exercise type and difficulty

- Round 1: **use** the three catalog sources' own fields (difficulty 1,646; category 1,089; mechanic 1,377; force 1,304).
  MoveKit has no category: left empty. free-exercise-db
  `expert` is stored as advanced; a MoveKit force other than push, pull or static is left empty. Shown in the exercise
  detail (C-ST-52).

## Food categories

- Round 1: **use** Open Food Facts `pnns_groups_2`, then `categories_tags` (about 10,400 rows), and USDA food categories
  (8,167). The 265 Romanian dishes have no source category: left empty, none assigned by us. Eggs share a category with
  dairy, as USDA states them together. Shown in the catalog search results and the comparison.

## Vitamins and minerals

- Round 1: **use** USDA FoodData Central (CC0; 8,141 rows) and Open Food Facts (about 2,800 rows). A value below 0 or
  above a plausible bound is left empty (scripts/ops/food-micronutrients.mjs). Shown per 100 g on the form filled from a
  product.

## Product photos

- Round 1: **do not import**. Open Food Facts licenses the photo (CC BY-SA 3.0) but states that rights in the packaging
  design and trademarks are not covered: unclear (legal item 59). 41,864 rows would have a photo if that is resolved.
- Round 2: **use** Wikimedia Commons photos of Wikidata items that carry the food's FoodData Central id or NDB number,
  CC0 or CC BY, for generic USDA foods only (table `food_images`, database as for exercise images). Each was checked by
  eye; packaging, brands, living animals, whole trees and a CC BY file without an author were dropped. A photo is
  representative, not the exact preparation. Shown on the form filled from a product, with its author, licence (linked)
  and source.

## Allergens

- Round 1: **not found** (no source adds declared allergens matched by barcode or exact id). Found a fault in the loaded
  data: the import read Open Food Facts `allergens_en`, which also holds allergens read out of ingredient text (15 of 25
  sampled such products had no declared allergen). Decision: read `allergens` only and reload, so those are cleared.
  Fewer products show allergens.
- Rounds 2 and 3: **not found**. Official menu datasets state dish allergens without energy or a matching id;
  manufacturer files have no reuse licence. Generic foods and Romanian dishes stay without allergens.

## Recipes

- Round 1: **not found**. NHLBI recipes (54, English) are public domain but ask that nothing be changed, so translating
  them is unclear. Openly licensed wikis and repositories state no energy per portion, which the recipe library requires.
- Round 2: **not found** (official Romanian and US school collections: no reuse licence or no per-recipe energy).
- Round 3: NHS Healthier Families (Open Government Licence v3.0; 174 recipes with energy per portion) passes, but only
  4 have every ingredient in g, mL or spoons, which the recipe table takes. Owner choice of 2026-12-28: **skip**.

## EFSA reference values

- No research: `scripts/ops/data/efsa-drv.json` (EFSA DRV Finder, re-use with EFSA named) is loaded into the table
  `food_reference_values`. It holds energy, macronutrients, fibre, sugars, sodium and, since Task 933, every vitamin and
  mineral row; the day view compares with it (below).

## Staging after the loads (counted 2026-12-28)

Open Food Facts 50,103 rows: energy 16,410, all four macros 16,036, portion 13,394, category 10,406, micronutrients
2,792, declared allergens 407. USDA 8,167 rows: all four macros 8,157, portion 4,404, category 8,167, micronutrients
8,138. Dishes and recipes catalog 265 rows. Exercises 1,646: instructions 1,087, images on 516 (518 files). Generic food
photos 227 rows. EFSA reference values 253 rows; the energy, macronutrient, vitamin and mineral tables together are 538 rows (Task 933). The EFSA values are on screen (below).

EFSA reference values on screen (Task 933): the day view (web and phone) has a section that compares the day's fibre,
sodium, vitamins and minerals with the EFSA value for the chosen age and sex and says "Sursa: EFSA". The extract holds
538 rows: the label nutrients and every vitamin and mineral row, without upper levels. The import workflow has to run
again to load them. Not compared: energy, protein, fats, carbohydrates, sugars and saturated fat; thiamin and niacin
(per MJ); adult zinc (depends on phytate intake); iron for women aged 40 to 59 (menopause). Vitamin A (RE), folate (DFE)
and vitamin K (K1) are shown with a note.

## Store catalog: Mega Image (name-only rows; decision of 2027-01-01)

- Sample of 50 product pages (one request per second, 2027-01-01): 0 carried a barcode; 36 stated energy per 100 g.
  Rows are name-only (`gtin` null) and found by name search. Source value `mega_image`; source address is the product
  page. Pages that state no energy are skipped, never stored as zero.
- Terms: the site's "Termeni și condiții" reserve content and forbid reproduction without written consent. Owner accepted
  the legal risk in writing on 2027-01-01 (legal item 61). Photos are not imported in this step.
- Removal: `node scripts/ops/import-store-catalog.mjs --chain mega_image --remove` (dry run first).

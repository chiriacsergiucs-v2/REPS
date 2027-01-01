# Store catalog import — design

Status: owner decisions recorded 2027-01-01; not built. Plan and build follow in separate pull requests.

## Intent

Add products sold by Romanian chains to the food catalog, with facts and photos, so athletes find more products by
barcode and by name.

## Owner decisions (2027-01-01, in session)

- Import by reading the chains' websites. The owner accepted the legal risk in writing: stores may claim breach of terms,
  copyright and database rights, block access, demand removal or sue.
- Chains: Carrefour, Auchan, Mega Image, Profi, Kaufland, Lidl, Penny.
- Copy facts and photos.
- Build by extending the current import.

These override the bar in `docs/data-sources.md` ("no scraping against a site's terms; an unclear licence means no
import") for these chains only. That file changes in the same pull request as the first adapter, and a legal item is added
to `planning/legal.json`.

## What was checked (one product page per chain, 2027-01-01)

| Chain      | Reuse terms                           | Product page                   |
| ---------- | ------------------------------------- | ------------------------------ |
| Carrefour  | clause not found                      | barcode and nutrition          |
| Auchan     | written consent needed                | barcode and a kcal field       |
| Mega Image | written consent needed                | 50 sampled: 0 barcode, 36 nutrition |
| Penny      | written permission needed             | not checked                    |
| Kaufland   | site terms not found                  | not checked                    |
| Lidl       | site terms not found                  | not checked                    |
| Profi      | not readable: home and robots.txt 403 | not checked                    |

## Goals

- A scanned barcode that the catalog lacks, and a listed chain publishes, resolves.
- Every imported row and photo names its chain and page address.
- One chain's rows and photos can be removed with one command, without touching journal entries already logged.

## Non-goals

- Prices, offers, stock, descriptions, reviews.
- Production: the import runs against staging only, as the current workflow does.
- Changing values of Open Food Facts, USDA or L-12 rows.

## Anti-goals

- Getting around a refusal: no proxy rotation, browser disguise, login, or CAPTCHA solving. A 403 or 429 stops that chain.
- Reading any path robots.txt disallows.
- A value the page does not state. Missing stays null (BR-008).

## Approaches

| Approach                                          | Trade-off                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------ |
| **Extend the current import** (chosen)            | Reuses barcode matching, covers name search; one adapter per chain |
| Fetch when a scan misses                          | Less data copied; slow, no gain for name search                    |
| Separate crawler service                          | Scales better; a new system to run                                 |

## Design

- `scripts/ops/import-store-catalog.mjs --chain <name> [--dry-run]`, one adapter per chain under
  `scripts/ops/stores/`. An adapter lists product addresses from the chain's sitemap and maps one page to: barcode, name,
  brand, quantity, energy, protein, fat, carbohydrate, and one front photo.
- Polite reading: at most one request per second, a generic client name, no personal data in headers.
- A run is resumable and bounded, so it fits the workflow time limit.
- A new manual workflow, one chain per run, in the `staging` environment. Logs hold counts only.
- One forward migration: `source` also allows one value per chain.
- A store row is its own row; other sources' rows are never edited. It is added when no row has its barcode, or when the
  rows with that barcode lack energy or a macro. Barcode lookup and name search then answer one row per barcode: the
  complete one, and among complete ones the existing order (curated, Open Food Facts, USDA) before any store.
- A product without a barcode is added as a name-search row.
- Photos backfill: a product without a photo gets the store's front photo, also when its row comes from another source.
  That row's values stay untouched. Credit: the chain's name, its page address, and a licence text saying it was copied
  without permission.
- Store photos live in a Supabase Storage bucket, not in `food_images.bytes` (owner choice): signed-in users read, only
  the import writes. It needs a new upload secret in the `staging` environment and photo loading changes on web and phone.
  Existing photos stay in the database.
- The removal command deletes a chain's rows, its photo records and its bucket files, including backfilled ones.
- Coverage (my call): every food and drink product a chain lists, over as many manual runs as needed; no total cap. The
  run reports bucket size.
- Web and phone show the chain as the source (typed Romanian text keys).

## Mega Image (owner decision 2027-01-01)

- Name-only rows: no barcode exists on its pages, so rows carry no gtin. Only pages stating energy are imported; the
  others are skipped. Found by name search only. Chain credit and licence text as for every store row.
- Owner accepted the written-consent clause in session.

## Order

1. Carrefour, with the migration, the removal command and the screens.
2. Auchan.
3. Mega Image (name-only, as above), Kaufland, Lidl, Penny: one sampled page each first. A chain with no nutrition on its pages is reported and
   skipped.
4. Profi: only if it stops refusing or gives permission.

## Left to the builder

- Page parsing per chain, resume bookkeeping, photo resizing within the current 500 KB limit.
- Tests follow `planning/test-gaps.md` rules; adapters get one saved-page parser test each.

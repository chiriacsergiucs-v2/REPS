# Mega Image name-only import Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Mega Image product pages that state energy to the food catalog as name-only rows, with a removal command.

**Architecture:** A pure page parser (one saved-page fixture test), a forward migration allowing source `mega_image`, and a manual import script that reads Mega Image's sitemap, honours robots.txt, sleeps one second per request and upserts through the existing `private.food_catalog_upsert`. Run from a manual staging workflow, as the current imports do.

**Tech Stack:** Node 24 ESM scripts in `scripts/ops/`, Vitest, SQL migration, GitHub Actions (SHA-pinned, `staging` environment).

**Spec:** `docs/superpowers/specs/2027-01-01-store-catalog-import-design.md` (Mega Image section).

## Global Constraints

- Exact values from the spec: source value `mega_image`; name-only, so `gtin` is null; only pages stating energy are kept.
- At most one request per second; User-Agent is a generic client name, no personal data.
- Paths that robots.txt disallows are never requested (`/auth/`, `/mobile/`, `*start-sso`, `*init-sso`, `*end-sso`, `*sso-callback`, `/reg/`).
- Logs hold counts only (QG-05, QG-12). No database URL in output.
- Visible text through `t()`; no new UI in this plan.
- Migrations forward-only (QG-10).

## Review Focus

- A sitemap that is cut or returns an HTML error page: the run stops with a count error, nothing is upserted.
- A page without a name or with a non-numeric energy value: skipped with a reason, never stored as zero (BR-008).
- Removal run twice: the second run removes nothing and exits 0.
- A 403 or 429 from the site: the run stops at once (anti-goal in the spec).
- A product name already in the catalog from another source: stored as its own row; no other source's row is edited.

## Task 1: Page parser

**Files:**
- Create: `scripts/ops/store-catalog/mega-image.mjs`
- Test: `tests/ops/store-catalog-mega-image.test.ts`
- Create: `tests/fixtures/mega-image-page.html` (a saved page, copied from one sampled product page)

**Interfaces:**
- Produces: `export function mapMegaImagePage(html: string, url: string, fetchedAt: string): { row: StoreRow } | { skip: string }`, where `StoreRow = { source: 'mega_image', sourceCode: string, name: string, gtin: null, energyKcalPer100g: string | null, proteinPer100g: string | null, fatPer100g: string | null, carbohydratePer100g: string | null, fetchedAt: string }`. `sourceCode` is the numeric id at the end of the product address.

- [ ] **Step 1: Write the failing test**

```ts
import { mapMegaImagePage } from '../../scripts/ops/store-catalog/mega-image.mjs';
import { readFileSync } from 'node:fs';

const html = readFileSync('tests/fixtures/mega-image-page.html', 'utf8');
const url = 'https://www.mega-image.ro/Dulciuri-si-snacks/Napolitane/Napolitana-Choco-Wafer-30g/p/98966';

it('maps a page that states energy to a name-only row', () => {
  const r = mapMegaImagePage(html, url, '2027-01-01T00:00:00Z');
  expect(r).toMatchObject({ row: { source: 'mega_image', sourceCode: '98966', gtin: null, energyKcalPer100g: '540' } });
});

it('skips a page without energy, never as zero', () => {
  expect(mapMegaImagePage('<html><h1>X</h1></html>', url, '2027-01-01T00:00:00Z')).toEqual({ skip: 'noEnergy' });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run tests/ops/store-catalog-mega-image.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `mapMegaImagePage` in `scripts/ops/store-catalog/mega-image.mjs`**

Parse the "Valori nutritionale" table: `Valoare energetica kcal`, protein, fat, carbohydrate per 100 g. Name from the page heading. Use the regex approach used by `scripts/ops/import-food-catalog.mjs` `facts()`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run tests/ops/store-catalog-mega-image.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add scripts/ops/store-catalog tests/ops/store-catalog-mega-image.test.ts tests/fixtures/mega-image-page.html
git commit -m "Add Mega Image page parser for the store catalog import"
```

## Task 2: Migration allowing source `mega_image`

**Files:**
- Create: `supabase/migrations/<timestamp>_food_catalog_mega_image_source.sql`
- Test: `supabase/tests/food_catalog_mega_image.sql`

**Interfaces:**
- Consumes: constraint on `public.food_catalog_products.source` (check list `open_food_facts`, `usda_fdc`, `curated`).
- Produces: source list now includes `mega_image`; `private.food_catalog_upsert` unchanged.

- [ ] **Step 1: Write the failing SQL test**: insert a row with `source = 'mega_image'` and `gtin` null; expect success. Expect the insert of `source = 'other'` to fail.
- [ ] **Step 2: Run** `pnpm test:sql` (needs local stack; run in CI S3). Expected: FAIL, check violation.
- [ ] **Step 3: Write the migration**: drop the check constraint, re-add it with `mega_image` added. Forward-only.
- [ ] **Step 4: Run** `pnpm test:sql`. Expected: PASS.
- [ ] **Step 5: Commit** with message `Allow the Mega Image source in the food catalog`.

## Task 3: Import script with dry run and removal

**Files:**
- Create: `scripts/ops/import-store-catalog.mjs`
- Test: `tests/ops/import-store-catalog.test.ts`

**Interfaces:**
- Consumes: `mapMegaImagePage` (Task 1).
- Produces: CLI `node scripts/ops/import-store-catalog.mjs --chain mega_image [--dry-run] [--remove]`. Exports `parseSitemap(xml: string): string[]`, `isAllowed(path: string, robotsTxt: string): boolean`, `run({chain, dryRun, remove, databaseUrl, fetchPage}): Promise<Counts>`.

- [ ] **Step 1: Write failing tests**: `parseSitemap` reads `<loc>` entries; `isAllowed` refuses `/auth/x` and allows a `/p/` path; `run` with `dryRun` counts and writes nothing; `run` with `remove` emits a delete for `source = 'mega_image'` only.
- [ ] **Step 2: Run** `pnpm exec vitest run tests/ops/import-store-catalog.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** per the spec: sitemap `https://www.mega-image.ro/sitemap/delhaizesitemap-{0,1,2}.xml.gz`, gunzip, robots check, one request per second, stop on 403/429, batches of 1000 via `private.food_catalog_upsert`, counts-only output.
- [ ] **Step 4: Run** the test file. Expected: PASS.
- [ ] **Step 5: Commit** with message `Add the store catalog import for Mega Image`.

## Task 4: Manual staging workflow

**Files:**
- Create: `.github/workflows/store-catalog-import.yml`

**Interfaces:**
- Consumes: `scripts/ops/import-store-catalog.mjs` (Task 3).

- [ ] **Step 1: Write the workflow** copied from `.github/workflows/food-catalog-import.yml`: `workflow_dispatch` with `dry_run` (default true); job runs the dry run or the import in the `staging` environment. Actions pinned by SHA as in the existing file.
- [ ] **Step 2: Run** `pnpm check:workflows`. Expected: exit 0.
- [ ] **Step 3: Commit** with message `Add the manual store catalog import workflow`.

## Task 5: Legal item and data-source record

**Files:**
- Modify: `planning/legal.json` (new item, next number after 60)
- Modify: `docs/data-sources.md` (Mega Image entry under the store section)

**Interfaces:** none.

- [ ] **Step 1: Add the legal item**: Mega Image's terms ask for written consent before reuse of content; owner accepted the risk 2027-01-01 (spec). Status open.
- [ ] **Step 2: Add the data-sources entry** with the sample figures (0 of 50 barcodes, 36 of 50 nutrition).
- [ ] **Step 3: Run** `pnpm plan:check`. Expected: exit 0.
- [ ] **Step 4: Commit** with message `Record the Mega Image legal item and source figures`.

## Task 6: Checks and planning status

**Files:**
- Modify: `planning/tasks.json` (new task with status and evidence, D-728)

- [ ] **Step 1: Run** `node scripts/ci/static-checks.mjs` and `pnpm exec vitest related --run <changed files>`. Expected: every command exits 0.
- [ ] **Step 2: Write the task** with status and evidence lines.
- [ ] **Step 3: Commit** with message `Record the Mega Image import task and checks`.

## Not in this plan

- Product photos (spec: Supabase Storage bucket). Needs an upload secret and screen changes; its own plan.

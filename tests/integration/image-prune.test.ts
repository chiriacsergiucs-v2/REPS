// Task 994: a picture dropped from the pinned data is removed by the next import, and the others stay. Runs only with
// `pnpm test:integration` after `supabase start` (CI S3); the database is the local one. Synthetic rows only.
import { afterAll, beforeAll, expect, test } from 'vitest';
import { prune, store } from '../../scripts/ops/image-import.mjs';
import { psqlNumber } from '../../scripts/ops/psql.mjs';

const DB = 'postgres://postgres:postgres@127.0.0.1:54322/postgres';
const SOURCE = 'curated';
const row = (position: number) => ({
  source: SOURCE,
  sourceCode: 'zz-prune',
  position,
  licence: 'CC0',
  attribution: 'Zz',
  sourceUrl: 'https://example.test/p',
  bytes: 'AQI=',
});
const clean = `with gone as (delete from public.food_catalog_products where source_code = 'zz-prune' returning 1),
  images as (delete from public.food_images where source_code = 'zz-prune' returning 1) select count(*) from gone;`;

beforeAll(() => {
  psqlNumber(DB, clean);
  psqlNumber(
    DB,
    `with made as (insert into public.food_catalog_products (source, source_code, name, fetched_at)
       values ('${SOURCE}', 'zz-prune', 'Zzprune', now()) returning 1) select count(*) from made;`,
  );
});
afterAll(() => void psqlNumber(DB, clean));

test('only the pictures no longer in the set are removed', () => {
  expect(store(DB, 'food_images_upsert', [row(1), row(2)])).toBe(2);
  expect(prune(DB, 'food_images', [row(1)])).toBe(1);
  expect(psqlNumber(DB, `select count(*) from public.food_images where source_code = 'zz-prune';`)).toBe(1);
});

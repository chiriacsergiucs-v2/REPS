// Test-gap catch-up, Tasks 980 to 988 and 990 to 992: the pure mappings of the catalog importers, on invented rows. A
// value the source lacks is absent, never zero (BR-008). No download and no database.
import { execFileSync } from 'node:child_process';
import { describe, expect, test, vi } from 'vitest';
import { offCategory, usdaCategory } from '../../scripts/ops/food-categories.mjs';
import { MICRONUTRIENTS } from '../../scripts/ops/food-micronutrients.mjs';
import { download, prune, sha256, shrink, store } from '../../scripts/ops/image-import.mjs';
import { columnIndexes, facts, mapLine } from '../../scripts/ops/import-food-catalog.mjs';
import { facts as dishFacts, ingredientTable, run as importL12 } from '../../scripts/ops/import-l12-recipes.mjs';
import { portions } from '../../scripts/ops/import-usda-foods.mjs';
import { run as importExerciseImages } from '../../scripts/ops/import-exercise-images.mjs';
import { run as importFoodImages } from '../../scripts/ops/import-food-images.mjs';

const cell = (cells: Record<string, string>) => (key: string) => cells[key] ?? '';

describe('Open Food Facts facts (Tasks 980, 986)', () => {
  test('allergens come from the declared tags only; values are kept as stated, salt included', () => {
    expect(facts(cell({ allergens: 'en:milk,en:sesame seeds,en:zz', salt: '1.2345', sugar: '0' }))).toEqual({
      sugar: 0,
      salt: 1.235,
      allergens: ['milk', 'sesame'],
    });
    expect(facts(cell({ ingredients: '', fiber: '101' }))).toBeNull();
  });

  test('a serving in grams wins; without one the printed pack or piece weight, never a volume', () => {
    const portion = (cells: Record<string, string>) => facts(cell(cells))?.portions;
    expect(portion({ servingSize: '30 g', servingQuantity: '30' })).toEqual([{ label: '30 g', grams: 30 }]);
    expect(portion({ quantity: '1 kg', productQuantity: '1000' })).toEqual([{ label: '1 ambalaj', grams: 1000 }]);
    expect(portion({ quantity: '4 x 125 g' })).toEqual([{ label: '1 bucată', grams: 125 }]);
    expect(portion({ quantity: '500 g', productQuantity: '450' })).toBeUndefined();
    expect(portion({ quantity: '500 ml', productQuantity: '500' })).toBeUndefined();
  });
});

describe('Open Food Facts line (Tasks 983, 990)', () => {
  const columns = [
    'code',
    'product_name',
    'countries_tags',
    'generic_name',
    'brands',
    'fiber_100g',
    'sugars_100g',
    'saturated-fat_100g',
    'salt_100g',
    'allergens',
    'ingredients_text',
    'serving_size',
    'serving_quantity',
    'quantity',
    'product_quantity',
    'stores',
    'energy-kcal_100g',
    'energy-kj_100g',
    'energy_100g',
    'proteins_100g',
    'fat_100g',
    'carbohydrates_100g',
    'nutriscore_grade',
    'states_tags',
    'pnns_groups_2',
    'categories_tags',
    'data_quality_errors_tags',
    ...Object.values(MICRONUTRIENTS).map(([, column]) => `${column}_100g`),
  ];
  const indexes = columnIndexes(columns.join('\t'));
  const map = (over: Record<string, string>) => {
    const row: Record<string, string> = { code: '5941234567890', product_name: 'Zz', ...over };
    const line = columns.map((column) => row[column] ?? '').join('\t');
    return mapLine(line, indexes, columns.length, '2026-12-28T00:00:00Z') as {
      row: Record<string, unknown>;
    };
  };

  test('an empty energy is converted from kJ; a stated one is kept; an implausible one stays empty', () => {
    expect(Number(map({ 'energy-kj_100g': '418.4' }).row.energyKcalPer100g)).toBe(100);
    expect(Number(map({ 'energy-kcal_100g': '90', energy_100g: '418.4' }).row.energyKcalPer100g)).toBe(90);
    expect(map({ energy_100g: '9000' }).row.energyKcalPer100g).toBeNull();
  });

  test('a macro above 100 g per 100 g is left out and no energy is derived beside it', () => {
    const { row } = map({ proteins_100g: '101', energy_100g: '418.4' });
    expect([row.proteinPer100g, row.energyKcalPer100g]).toEqual([null, null]);
  });
});

test('each source category maps to one code, never from a name (Task 987)', () => {
  expect(usdaCategory('Fast Foods')).toBe(offCategory('Sandwiches', ''));
  expect(offCategory('', 'en:dietary-supplements,en:sweets')).toBe('other');
  expect(offCategory('unknown', 'en:zz')).toBeNull();
  expect(usdaCategory('Zz')).toBeNull();
});

test('USDA household portions are said in Romanian, at most four, an unknown unit left out (Task 981)', () => {
  const part = (word: string, amount = 1) => ({ word, amount, grams: 10.04 });
  expect(portions([part('cups', 2), part('cup'), part('oz'), part('slice')])).toEqual([
    { label: '2 cești', grams: 10 },
    { label: '1 felie', grams: 10 },
  ]);
  expect(portions(['cup', 'tbsp', 'tsp', 'slice', 'piece'].map((word) => part(word)))).toHaveLength(4);
});

test('a dish extra is left out when one ingredient lacks it, and a portion needs a stated weight (Task 982)', () => {
  const table = ingredientTable('zza\t\t\t100\t10\t1\t5\t2\t1\t\t\nzzb\t\t\t100\t10\t1\t5\t4\t\t\t');
  const ingredients = ['Zza', 'Zzb'].map((foodName) => ({ foodName, quantity: 1000, measure: 'g' }));
  const dish = { title: 'ZZ', energyPerPortion: 200, portionGrams: 200, ingredients };
  expect(dishFacts(dish, table)).toEqual({
    fiber: 3,
    ingredients: 'zza, zzb',
    portions: [{ label: '1 porție', grams: 200 }],
  });
  expect(dishFacts({ ...dish, portionGrams: null }, table)).toEqual({ ingredients: 'zza, zzb' });
});

describe('image importers (Tasks 991, 992, 994)', () => {
  test('a download is retried on a busy host and fails on a missing file', async () => {
    const answers = [new Response('', { status: 503 }), new Response('zz')];
    expect((await download('https://example.invalid', async () => answers.shift() as Response, 0)).toString()).toBe(
      'zz',
    );
    await expect(download('https://example.invalid', async () => new Response('', { status: 404 }), 0)).rejects.toThrow(
      'HTTP 404',
    );
  });

  test('the pin is the sha256 of the bytes, and a picture is shrunk to WebP within the size', () => {
    expect(sha256(Buffer.from('zz'))).toMatch(/^[0-9a-f]{64}$/);
    let converter = true;
    try {
      execFileSync('convert', ['-version'], { stdio: 'ignore' });
    } catch {
      converter = false;
    }
    if (!converter) return;
    const png = execFileSync('convert', ['-size', '900x600', 'xc:red', 'png:-']);
    const out = shrink(png, 300);
    expect(out.subarray(8, 12).toString()).toBe('WEBP');
    const size = execFileSync('convert', ['webp:-', '-format', '%wx%h', 'info:-'], { input: out }).toString();
    expect(size).toBe('300x200');
  });

  test('an empty set stores and removes nothing', () => {
    expect(store('postgres://zz', 'zz', [])).toBe(0);
    expect(prune('postgres://zz', 'zz', [])).toBe(0);
  });
});

test('an L-12 document other than the pinned one fails before it is read (Task 990)', async () => {
  vi.stubGlobal('fetch', async () => new Response('zz'));
  await expect(importL12({ file: undefined, dryRun: true, databaseUrl: '' })).rejects.toThrow('the document changed');
  vi.unstubAllGlobals();
});

test('an image that is not the pinned one is refused by both image importers (Tasks 991, 992)', async () => {
  vi.stubGlobal('fetch', async () => new Response('zz'));
  await expect(importExerciseImages({ dryRun: true, databaseUrl: '' })).rejects.toThrow('an image changed');
  await expect(importFoodImages({ dryRun: true, databaseUrl: '' })).rejects.toThrow('an image changed');
  vi.unstubAllGlobals();
});

// Tasks 985, 990 and 993: what a whole import run refuses or merges. The downloads, the converters and the pin check are
// stood in; no network and no database.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterAll, afterEach, describe, expect, test, vi } from 'vitest';
import { MICRONUTRIENTS } from '../../scripts/ops/food-micronutrients.mjs';
import { run as importExercises, SOURCE_SHA256 as EXERCISES_SHA } from '../../scripts/ops/import-exercise-catalog.mjs';
import { run as importFood } from '../../scripts/ops/import-food-catalog.mjs';
import { run as importL12, SOURCE_SHA256 as L12_SHA } from '../../scripts/ops/import-l12-recipes.mjs';
import { run as importUsda } from '../../scripts/ops/import-usda-foods.mjs';

const stand = vi.hoisted(() => ({ digest: '', text: null as unknown as (args: string[]) => string }));
vi.mock('node:crypto', async (original) => ({
  ...(await original<typeof import('node:crypto')>()),
  createHash: () => ({ update: () => ({ digest: () => stand.digest }) }),
}));
vi.mock('node:child_process', async (original) => ({
  ...(await original<typeof import('node:child_process')>()),
  execFileSync: (_command: string, args: string[]) => stand.text(args),
}));

const folder = mkdtempSync(join(tmpdir(), 'reps-guards-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));
afterEach(() => vi.unstubAllGlobals());
const answer = (body: BodyInit) => vi.stubGlobal('fetch', async () => new Response(body));
const dry = { dryRun: true, databaseUrl: '' };

test('a food export with far too few Romanian products fails', async () => {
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
  const line = columns.map((c) => (c === 'code' ? '5941234567890' : c === 'product_name' ? 'Zz' : '')).join('\t');
  answer(gzipSync(`${columns.join('\t')}\n${line}\n`));
  await expect(importFood({ file: undefined, ...dry })).rejects.toThrow('far fewer Romanian products');
});

test('a USDA download with far too few foods fails', async () => {
  stand.text = (args) => {
    const name = args.at(-1) ?? '';
    if (name === '*.json') {
      return JSON.stringify({
        FoundationFoods: [{ fdcId: 1, description: 'Zz', foodNutrients: [{ nutrient: { id: 1008 }, amount: 10 }] }],
      });
    }
    if (name === '*/food.csv') return '"fdc_id","description"\n';
    if (name === '*/food_nutrient.csv') return '"fdc_id","nutrient_id","amount"\n';
    if (name === '*/food_portion.csv') return '"fdc_id","amount","modifier","gram_weight"\n';
    return '"id","description"\n';
  };
  answer('zz');
  await expect(importUsda({ foundation: undefined, srLegacy: undefined, ...dry })).rejects.toThrow(
    'far fewer foods than expected',
  );
});

test('a recipe document with far too few recipes fails', async () => {
  stand.digest = L12_SHA;
  stand.text = () =>
    [
      'ANEXA Nr. 9',
      '1. ZZ SUPA',
      'Materii prime',
      '- Zzfaina    g    100',
      'Calorii: 400 cal/porție',
      'Se serveste.',
    ].join('\n');
  answer('zz');
  await expect(importL12({ file: undefined, ...dry })).rejects.toThrow('far fewer recipes');
});

describe('exercise rows from the data files', () => {
  test('type, difficulty and instructions come from the files, joined by source and id', async () => {
    const data = (name: string) => JSON.parse(readFileSync(`scripts/ops/data/${name}`, 'utf8'));
    const names = data('exercise-names-ro.json') as Record<string, string>;
    const [id] = Object.keys(names);
    const file = join(folder, 'exercises.json');
    writeFileSync(file, JSON.stringify([{ id, name: { en: 'Zz' } }]));
    stand.digest = EXERCISES_SHA;
    const counts: Record<string, number> = {};
    await importExercises({ file, counts, ...dry });
    const instructions = data('exercise-instructions-ro.json') as Record<string, string[]>;
    const extra = data('exercises-extra.json') as Array<{ source: string; sourceCode: string; category?: string }>;
    const own = instructions[`open_exercise_atlas:${id}`] ? 1 : 0;
    const joined = extra.filter((row) => instructions[`${row.source}:${row.sourceCode}`]?.length).length;
    expect(counts.exercises).toBe(extra.length + 1);
    expect(counts.withInstructions).toBe(joined + own);
    expect(joined).toBeGreaterThan(0);
    expect(extra.some((row) => row.category)).toBe(true);
  });
});

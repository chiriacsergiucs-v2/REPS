// Task 249 (PT-501): the catalog import's pure half. Columns are taken by name, only products sold in Romania are kept,
// an unknown nutrient stays null and what is printed holds counts, never a product value. No database is used.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { gzipSync } from 'node:zlib';
import { afterAll, describe, expect, test } from 'vitest';
import { columnIndexes, download, mapLine } from '../../scripts/ops/import-food-catalog.mjs';

import { MICRONUTRIENTS } from '../../scripts/ops/food-micronutrients.mjs';
const HEADER = [
  'code',
  'creator',
  'product_name',
  'countries_tags',
  'energy-kcal_100g',
  'energy-kj_100g',
  'pnns_groups_2',
  'categories_tags',
  ...Object.values(MICRONUTRIENTS).map(([, column]) => `${column}_100g`),
  'quantity',
  'product_quantity',
  'energy_100g',
  'proteins_100g',
  'fat_100g',
  'carbohydrates_100g',
  'nutriscore_grade',
  'states_tags',
  'data_quality_errors_tags',
  'generic_name',
  'stores',
  'brands',
  'fiber_100g',
  'sugars_100g',
  'saturated-fat_100g',
  'salt_100g',
  'allergens',
  'ingredients_text',
  'serving_size',
  'serving_quantity',
];
const line = (cells: Partial<Record<string, string>>) =>
  HEADER.map(
    (column) =>
      ({
        code: '4006381333931',
        creator: 'PRIVATE-CREATOR',
        product_name: 'SECRET-NAME',
        countries_tags: 'en:france,en:romania',
        ...cells,
      })[column] ?? '',
  ).join('\t');
const indexes = columnIndexes(HEADER.join('\t'));
const map = (cells: Partial<Record<string, string>> = {}) => mapLine(line(cells), indexes, HEADER.length, 'now');

const folder = mkdtempSync(join(tmpdir(), 'reps-import-test-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

describe('column mapping', () => {
  test('a missing column fails by its name', () => {
    expect(() => columnIndexes('code\tproduct_name')).toThrow('countries_tags');
  });

  test('a Romanian product keeps only the catalog fields, with unknown values null and zero zero', () => {
    expect(map({ 'energy-kcal_100g': '60.5', fat_100g: '0' })).toEqual({
      invalid: 0,
      row: {
        source: 'open_food_facts',
        sourceCode: '4006381333931',
        name: 'SECRET-NAME',
        gtin: '4006381333931',
        fetchedAt: 'now',
        energyKcalPer100g: 60.5,
        proteinPer100g: null,
        fatPer100g: 0,
        carbohydratePer100g: null,
        nutriscoreGrade: null,
        verification: null,
        brand: null,
        aliases: null,
        facts: null,
        category: null,
        micronutrients: null,
      },
    });
  });

  test('the grade is the export letter; no grade is null, never one of our own (Question 119)', () => {
    for (const grade of ['a', 'b', 'c', 'd', 'e']) {
      expect(map({ nutriscore_grade: grade })).toMatchObject({ invalid: 0, row: { nutriscoreGrade: grade } });
    }
    for (const none of ['', 'unknown', 'not-applicable']) {
      expect(map({ nutriscore_grade: none })).toMatchObject({ invalid: 0, row: { nutriscoreGrade: null } });
    }
    expect(map({ nutriscore_grade: 'f' })).toMatchObject({ invalid: 1, row: { nutriscoreGrade: null } });
  });

  test('a product not sold in Romania is left out, a broken line is named', () => {
    expect(map({ countries_tags: 'en:france' })).toBeNull();
    expect(mapLine('4006381333931\tx', indexes, HEADER.length, 'now')).toEqual({ skip: 'malformed' });
    expect(map({ code: ' ' })).toEqual({ skip: 'noCode' });
    expect(map({ product_name: '' })).toEqual({ skip: 'noName' });
  });

  test.each([
    ['the Romanian barcode prefix, 13 digits', { code: '5941234567890' }],
    ['the Romanian barcode prefix, 8 digits', { code: '59412345' }],
    ['a Romanian store', { stores: 'Mega Image' }],
    ['the Profi store in a list', { stores: 'Altul, Profi' }],
    ['a name with a Romanian letter', { product_name: 'Zzbrânzică dulce și acră' }],
    ['a Romanian food word', { product_name: 'Iaurt zz' }],
  ])('Task 941 %s keeps a product whose countries do not name Romania', (_why, cells) => {
    expect(map({ countries_tags: 'en:france', ...cells })).toMatchObject({ row: { source: 'open_food_facts' } });
  });

  test.each([
    ['a 594 code of another length', { code: '594123' }],
    ['a store word inside another name', { stores: 'Profiterol Shop' }],
    ['a food word inside a longer word', { product_name: 'Iaurtiera zz' }],
  ])('Task 941 %s does not make a product Romanian', (_why, cells) => {
    expect(map({ countries_tags: 'en:france', ...cells })).toBeNull();
  });

  test('a value the table refuses becomes null and is counted; a code that is no barcode has no gtin', () => {
    const mapped = map({ code: 'abc', 'energy-kcal_100g': '100001', proteins_100g: '-1', fat_100g: 'mult' });
    expect(mapped).toMatchObject({
      invalid: 3,
      row: { gtin: null, energyKcalPer100g: null, proteinPer100g: null, fatPer100g: null },
    });
  });
});

describe('a dry run over a file', () => {
  test('prints counts only, no product value and no contributor', () => {
    const file = join(folder, 'dump.csv.gz');
    const lines = [HEADER.join('\t'), line({}), line({}), line({ countries_tags: 'en:france' }), line({ code: '' })];
    writeFileSync(file, gzipSync(lines.join('\n') + '\n'));
    const out = execFileSync('node', ['scripts/ops/import-food-catalog.mjs', '--dry-run', '--file', file], {
      encoding: 'utf8',
    });
    expect(out).toContain('dry run, nothing written');
    expect(JSON.parse(out.slice(out.indexOf('{')))).toMatchObject({
      products: 4,
      romania: 3,
      kept: 2,
      duplicateCodesInBatch: 1,
      skippedNoCode: 1,
      written: 0,
    });
    expect(out).not.toMatch(/SECRET-NAME|PRIVATE-CREATOR|4006381333931/);
  });
});

test('downloads the export again after a cut connection', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'reps-dl-'));
  let calls = 0;
  const open = async () => {
    calls += 1;
    if (calls === 1) throw new Error('UND_ERR_SOCKET');
    return Readable.from(['export']);
  };
  try {
    const path = await download(join(folder, 'dump'), open);
    expect(readFileSync(path, 'utf8')).toBe('export');
    expect(calls).toBe(2);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

// Tasks 931 and 941: the USDA import's parsing and mapping halves, on invented rows. A lost column or layout fails or
// skips, never guesses (BR-008). No download, no unzip, no database.
import { describe, expect, test } from 'vitest';
import { foundationRows, parseCsv, srLegacyRows, toRow, translate } from '../../scripts/ops/import-usda-foods.mjs';

const csv = (...rows: string[][]) =>
  rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\r\n') + '\r\n';
const food = csv(['fdc_id', 'data_type', 'description'], ['1', 'sr', 'Zz oats, "raw"'], ['2', 'sr', 'Zz empty']);
const nutrients = csv(
  ['id', 'fdc_id', 'nutrient_id', 'amount'],
  ['1', '1', '1008', '100'],
  ['2', '1', '1003', ''],
  ['3', '1', '1004', '0'],
  ['4', '1', '9999', '7'],
);

describe('Task 931 USDA parsing', () => {
  test('CSV keeps quoted commas, doubled quotes, line breaks and a last line with no newline', () => {
    expect(parseCsv('a,"b,c","d ""e""\nf"\r\ng,,h')).toEqual([
      ['a', 'b,c', 'd "e"\nf'],
      ['g', '', 'h'],
    ]);
  });

  test('an SR Legacy food takes its values by column name; an empty or absent value is null, zero stays zero', () => {
    const [oats, empty] = srLegacyRows(food, nutrients, 'now');
    expect(oats).toMatchObject({
      source: 'usda_fdc',
      sourceCode: '1',
      name: 'Zz oats, "raw"',
      energyKcalPer100g: 100,
      proteinPer100g: null,
      fatPer100g: 0,
      carbohydratePer100g: null,
    });
    expect(empty).toMatchObject({ energyKcalPer100g: null, fatPer100g: null });
  });

  test.each(['fdc_id', 'nutrient_id', 'amount'])('a nutrient file without %s fails', (column) => {
    expect(() => srLegacyRows(food, nutrients.replace(`"${column}"`, '"zzrenamed"'), 'now')).toThrow('lost a column');
  });

  test.each(['fdc_id', 'description'])('a food file without %s fails', (column) => {
    expect(() => srLegacyRows(food.replace(`"${column}"`, '"zzrenamed"'), nutrients, 'now')).toThrow('lost a column');
  });

  test('a Foundation food is read from its list; energy prefers the specific, then the general Atwater value', () => {
    const nutrient = (id: number, amount: number) => ({ nutrient: { id }, amount });
    const json = JSON.stringify({
      FoundationFoods: [
        { fdcId: 5, description: ' Zz bean ', foodNutrients: [nutrient(2047, 90), nutrient(2048, 80)] },
        { fdcId: 6, description: 'Zz pea', foodNutrients: [nutrient(2047, 70), nutrient(1008, 60)] },
      ],
    });
    expect(foundationRows(json, 'now')).toMatchObject([
      { sourceCode: '5', name: 'Zz bean', energyKcalPer100g: 80 },
      { sourceCode: '6', name: 'Zz pea', energyKcalPer100g: 70 },
    ]);
  });

  test('a Foundation file with another layout fails', () => {
    expect(() => foundationRows(JSON.stringify({ Foods: [] }), 'now')).toThrow();
  });

  test('a negative or non-numeric amount is null', () => {
    const row = toRow(
      7,
      'Zz',
      new Map([
        [1008, -1],
        [1003, Number.NaN],
      ]),
      'now',
    );
    expect(row).toMatchObject({ energyKcalPer100g: null, proteinPer100g: null });
  });
});

describe('Task 941 Romanian USDA names', () => {
  const rows = [toRow(1, 'Zz oats', new Map(), 'now'), toRow(2, 'Zz rye', new Map(), 'now')];

  test('a named food takes the Romanian name and keeps the English one as a search word; the rest are unchanged', () => {
    const [named, unnamed] = translate(rows, '1\t Zzovăz \n2\t  \n');
    expect(named).toMatchObject({ name: 'Zzovăz', aliases: 'Zz oats' });
    expect(unnamed).toEqual(rows[1]);
  });
});

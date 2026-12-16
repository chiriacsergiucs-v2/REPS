// Task 97 (C-TR-11; T-160, T-156, T-157): formatFoodExportCsv. One row per entry with the `food_day_totals` row of its
// date and unit as read (an absent total is an empty cell, never 0); BOM, comma, CRLF, ISO dates, decimal point; formula
// cells get an apostrophe; unknown macros are empty cells; the file reads back through parseCsvText.
import { describe, expect, test } from 'vitest';
import {
  FOOD_EXPORT_COLUMNS,
  formatFoodExportCsv,
  parseCsvText,
  type FoodExport,
  type FoodExportHeaders,
} from '../../apps/web/src/domains/transfer/model/index.ts';
import type { FoodEntry } from '../../apps/web/src/domains/food/index.ts';
import type { Decimal } from '../../apps/web/src/shared/decimal.ts';
import type { AccountId, Uuid } from '../../apps/web/src/shared/ids.ts';
import type { CivilDate, IanaZone, Instant } from '../../apps/web/src/shared/time.ts';

const headers = Object.fromEntries(FOOD_EXPORT_COLUMNS.map((c) => [c, c])) as FoodExportHeaders;
const TODAY = '2026-12-15' as CivilDate;
const ID1 = 'f0000000-0000-4000-8000-000000000001' as Uuid;
const ID2 = 'f0000000-0000-4000-8000-000000000002' as Uuid;
const BOM = String.fromCharCode(0xfeff);
const D = (v: string) => v as Decimal;

const entry = (over: Partial<FoodEntry> = {}): FoodEntry => ({
  id: ID1,
  clientId: 'a0000000-0000-4000-8000-000000000001' as AccountId,
  route: 'copy',
  foodName: 'Iaurt',
  labelEnergyValue: D('60'),
  energyUnit: 'kcal',
  basis: 'per_100_g',
  preparationState: null,
  portionQuantity: D('150'),
  portionMeasure: 'g',
  energyValue: D('90'),
  proteinPerBasis: D('3.5'),
  fatPerBasis: D('2'),
  carbohydratePerBasis: D('5'),
  fibrePerBasis: null,
  sugarsPerBasis: null,
  saltPerBasis: null,
  saturatedFatPerBasis: null,
  cholesterolPerBasis: null,
  sodiumPerBasis: null,
  journalDate: '2026-12-08' as CivilDate,
  entryZone: 'Europe/Bucharest' as IanaZone,
  copiedFrom: null,
  replacedBy: null,
  recordedAt: '2026-12-08T10:00:00.000Z' as Instant,
  updatedAt: null,
  deletedAt: null,
  revision: 1,
  ...over,
});
const lines = (text: string) => text.split('\r\n');

describe('formatFoodExportCsv', () => {
  test('T-156 BOM first, header row, comma, CRLF, ISO date, decimal point, file name from today', () => {
    const file: FoodExport = {
      entries: [entry()],
      totals: [
        { journalDate: '2026-12-08' as CivilDate, energyUnit: 'kcal', totalUnrounded: D('90.5'), entryCount: 1 },
      ],
    };
    const out = formatFoodExportCsv(file, headers, TODAY);
    expect(out.fileName).toBe('ritm-mancare-2026-12-15.csv');
    expect(out.text.startsWith(BOM)).toBe(true);
    expect(out.text.endsWith('\r\n')).toBe(true);
    expect(out.text).toBe(
      `${BOM}${FOOD_EXPORT_COLUMNS.join(',')}\r\n` +
        `${ID1},2026-12-08,Iaurt,60,per_100_g,150,g,90,kcal,3.5,2,5,90.5,1\r\n`,
    );
  });

  test('an entry with no total row in the read gets empty cells, never 0; a total of another unit is not used', () => {
    const out = formatFoodExportCsv(
      {
        entries: [entry()],
        totals: [{ journalDate: '2026-12-08' as CivilDate, energyUnit: 'kJ', totalUnrounded: D('300'), entryCount: 1 }],
      },
      headers,
      TODAY,
    );
    expect(lines(out.text)[1]?.endsWith(',5,,')).toBe(true);
  });

  test('each entry takes the total of its own date and unit', () => {
    const second = entry({
      id: ID2,
      journalDate: '2026-12-09' as CivilDate,
      energyUnit: 'kJ',
      energyValue: D('400'),
      labelEnergyValue: D('400'),
    });
    const out = formatFoodExportCsv(
      {
        entries: [entry(), second],
        totals: [
          { journalDate: '2026-12-08' as CivilDate, energyUnit: 'kcal', totalUnrounded: D('90'), entryCount: 1 },
          { journalDate: '2026-12-09' as CivilDate, energyUnit: 'kJ', totalUnrounded: D('400'), entryCount: 3 },
        ],
      },
      headers,
      TODAY,
    );
    const rows = lines(out.text);
    expect(rows[1]?.endsWith(',90,1')).toBe(true);
    expect(rows[2]?.endsWith(',kJ,3.5,2,5,400,3')).toBe(true);
  });

  test('T-160 a name starting = + - or @ gets a leading apostrophe; a header is protected the same way', () => {
    const names = ['=SUM(A1)', '+1', '-x', '@cmd'];
    const out = formatFoodExportCsv(
      { entries: names.map((foodName) => entry({ foodName })), totals: [] },
      { ...headers, foodName: '=nume' },
      TODAY,
    );
    const rows = lines(out.text);
    expect(rows[0]).toContain(",'=nume,");
    names.forEach((name, i) => expect(rows[i + 1]).toContain(`,'${name},`));
  });

  test('T-157 a name with a comma or quote is quoted, quotes doubled; a name with a line break is quoted', () => {
    const out = formatFoodExportCsv(
      { entries: [entry({ foodName: 'Ovăz, "bio"' }), entry({ foodName: 'a\nb' })], totals: [] },
      headers,
      TODAY,
    );
    expect(out.text).toContain(',"Ovăz, ""bio""",');
    expect(out.text).toContain(',"a\nb",');
  });

  test('an unknown macro, a missing portion and a missing name are empty cells, never 0', () => {
    const out = formatFoodExportCsv(
      {
        entries: [
          entry({
            foodName: null,
            portionQuantity: null,
            portionMeasure: null,
            proteinPerBasis: null,
            fatPerBasis: D('0'),
            carbohydratePerBasis: null,
          }),
        ],
        totals: [],
      },
      headers,
      TODAY,
    );
    expect(lines(out.text)[1]).toBe(`${ID1},2026-12-08,,60,per_100_g,,,90,kcal,,0,,,`);
  });

  test('no entries gives the header row only', () => {
    const out = formatFoodExportCsv({ entries: [], totals: [] }, headers, TODAY);
    expect(out.text).toBe(`${BOM}${FOOD_EXPORT_COLUMNS.join(',')}\r\n`);
  });

  test('the file reads back through parseCsvText with every value intact', () => {
    const awkward = entry({ id: ID2, foodName: 'Ovăz, "bio"\n=1+1', proteinPerBasis: null });
    const out = formatFoodExportCsv(
      {
        entries: [entry(), awkward],
        totals: [
          { journalDate: '2026-12-08' as CivilDate, energyUnit: 'kcal', totalUnrounded: D('90'), entryCount: 2 },
        ],
      },
      headers,
      TODAY,
    );
    const parsed = parseCsvText(out.text.slice(1), 'comma');
    expect(out.text.charAt(0)).toBe(BOM);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.rows).toHaveLength(3);
    expect(parsed.value.rows[0]).toEqual([...FOOD_EXPORT_COLUMNS]);
    expect(parsed.value.rows[1]?.[2]).toBe('Iaurt');
    expect(parsed.value.rows[1]?.[12]).toBe('90');
    expect(parsed.value.rows[2]?.[0]).toBe(ID2);
    expect(parsed.value.rows[2]?.[2]).toBe('Ovăz, "bio"\n=1+1');
    expect(parsed.value.rows[2]?.[9]).toBe('');
    expect(parsed.value.rows.every((r) => r.length === FOOD_EXPORT_COLUMNS.length)).toBe(true);
  });
});

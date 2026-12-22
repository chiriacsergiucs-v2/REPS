// Food export file (Task 97, PT-022; Epic 142 Data export, PF-049). A pure builder over the answer of C-TR-10
// `exportFood` (`transfer_export_food`, Task 96): one row per entry, with every stored nutrient (A7-13), and the day total of its journal date and energy
// unit as the read returned it (`food_day_totals`), never recomputed (D-409, RV2-026); an entry whose day total is
// absent from the read gets an empty cell, never 0.
//
// Format: the comma variant the owner decided for exports on 2026-12-14 (OPEN-312, D-476, Question 16): RFC 4180
// (comma, CRLF line ends, a field quoted when it holds a comma, quote, CR or LF, quotes doubled), ISO dates, decimal
// point, UTF-8; the task source (PT-022) adds a byte-order mark first so a spreadsheet reads the file as UTF-8. Formula
// cells (G-037, D-470, OWASP): a text cell (the food name, the meal name and the header names) whose first character is `=`, `+`, `-`
// or `@` is written with a leading apostrophe. Decimal and date cells are written as stored (canonical decimals with a
// point; an unknown value is an empty cell, never 0, BR-008). The header names are passed in, so the caller writes them
// in the UI language (QG-07). Imports only the kernel and the food index types (EN-4; transfer → food, domains.md).
//
// Legal 31 (export rights, retention, legal basis) stays open; the owner acknowledged it on 2026-12-15 for this build.
import type { Decimal } from '@reps/shared/decimal';
import { wallClock, type CivilDate } from '@reps/shared/time';
import type { EnergyUnit, FoodEntry } from '@reps/domain-food';
import { cell, textCell } from './csv-cell.ts';

/** One `totals` row of C-TR-10: a `food_day_totals` row as read. */
export type FoodExportTotal = {
  journalDate: CivilDate;
  energyUnit: EnergyUnit;
  totalUnrounded: Decimal;
  entryCount: number;
};

/** The answer of C-TR-10 `exportFood`. */
export type FoodExportEntry = FoodEntry & { mealLabel?: string };
export type FoodExport = { entries: ReadonlyArray<FoodExportEntry>; totals: ReadonlyArray<FoodExportTotal> };

export const FOOD_EXPORT_COLUMNS = [
  'entryId',
  'journalDate',
  'foodName',
  'labelEnergyValue',
  'basis',
  'portionQuantity',
  'portionMeasure',
  'energyValue',
  'energyUnit',
  'proteinPerBasis',
  'fatPerBasis',
  'carbohydratePerBasis',
  'fibrePerBasis',
  'sugarsPerBasis',
  'saltPerBasis',
  'saturatedFatPerBasis',
  'cholesterolPerBasis',
  'sodiumPerBasis',
  'dayTotal',
  'dayEntryCount',
  'eatenTime',
  'mealLabel',
] as const;
export type FoodExportColumn = (typeof FOOD_EXPORT_COLUMNS)[number];
export type FoodExportHeaders = Record<FoodExportColumn, string>;

/** UTF-8 byte-order mark, written first (PT-022). */
const BOM = '﻿';

const opt = (value: string | null): string => cell(value ?? '');

export function formatFoodExportCsv(
  file: FoodExport,
  headers: FoodExportHeaders,
  today: CivilDate,
): { fileName: string; text: string } {
  const totals = new Map(file.totals.map((row) => [`${row.journalDate}|${row.energyUnit}`, row]));
  const lines = [FOOD_EXPORT_COLUMNS.map((c) => textCell(headers[c]))];
  for (const entry of file.entries) {
    const total = totals.get(`${entry.journalDate}|${entry.energyUnit}`);
    const row: Record<FoodExportColumn, string> = {
      entryId: cell(entry.id),
      journalDate: cell(entry.journalDate),
      foodName: textCell(entry.foodName ?? ''),
      labelEnergyValue: cell(entry.labelEnergyValue),
      basis: cell(entry.basis),
      portionQuantity: opt(entry.portionQuantity),
      portionMeasure: opt(entry.portionMeasure),
      energyValue: cell(entry.energyValue),
      energyUnit: cell(entry.energyUnit),
      proteinPerBasis: opt(entry.proteinPerBasis),
      fatPerBasis: opt(entry.fatPerBasis),
      carbohydratePerBasis: opt(entry.carbohydratePerBasis),
      fibrePerBasis: opt(entry.fibrePerBasis),
      sugarsPerBasis: opt(entry.sugarsPerBasis),
      saltPerBasis: opt(entry.saltPerBasis),
      saturatedFatPerBasis: opt(entry.saturatedFatPerBasis),
      cholesterolPerBasis: opt(entry.cholesterolPerBasis),
      sodiumPerBasis: opt(entry.sodiumPerBasis),
      dayTotal: total ? cell(total.totalUnrounded) : '',
      dayEntryCount: total ? cell(String(total.entryCount)) : '',
      // The wall-clock time in the entry's zone, as entered (ADR-036); empty when none was.
      eatenTime: entry.eatenAt ? cell(wallClock(entry.eatenAt, entry.entryZone).time) : '',
      mealLabel: textCell(entry.mealLabel ?? ''),
    };
    lines.push(FOOD_EXPORT_COLUMNS.map((c) => row[c]));
  }
  return {
    fileName: `reps-mancare-${today}.csv`,
    text: `${BOM}${lines.map((l) => l.join(',')).join('\r\n')}\r\n`,
  };
}

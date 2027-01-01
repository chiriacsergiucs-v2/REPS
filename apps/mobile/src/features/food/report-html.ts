// The nutrition report as a printable document (Task 896; web: the print stylesheet of SCR-064): the same title, range,
// day table, nutrient list and note as the screen, black on white. Every value is escaped and the document names no
// address. The two line texts are shared with the screen's preview.
import { formatCivilDate, t } from '@reps/i18n';
import {
  dailyMacroAverages,
  formatAmount,
  formatEnergy,
  NUTRIENT_UNIT,
  type MacroKey,
  type NutritionReport,
} from '@reps/domain-food';
import { dayCountText, periodLines } from '@reps/app-core/food-range';
import { rangeText } from './range.tsx';
import { AMOUNT_UNIT_KEY, NUTRIENT_LABEL, UNIT_KEY } from './shared.ts';

export const MACRO_COL = {
  carbohydrate: 'food.report.col.carbohydrate',
  protein: 'food.report.col.protein',
  fat: 'food.report.col.fat',
} as const satisfies Record<MacroKey, string>;
export const MACRO_ORDER: ReadonlyArray<MacroKey> = ['carbohydrate', 'protein', 'fat'];

export function macroText(day: NutritionReport['days'][number], macro: MacroKey): string {
  const line = day.macros.find((m) => m.macro === macro);
  if (!line || line.total === null) return t('food.report.unknown');
  const value = formatAmount(line.total);
  return line.entriesWithout > 0 ? t('food.report.incomplete', { value }) : value;
}

export function averageText(average: ReturnType<typeof dailyMacroAverages>, macro: MacroKey): string {
  const value = average[macro];
  return value === null ? t('food.report.unknown') : formatAmount(value);
}

export function nutrientText(n: NutritionReport['nutrients'][number]): string {
  const name = t(NUTRIENT_LABEL[n.nutrient]);
  if (n.total === null) return t('food.report.nutrientUnknown', { nutrient: name });
  const line = t('food.report.nutrientLine', {
    nutrient: name,
    amount: formatAmount(n.total),
    unit: t(AMOUNT_UNIT_KEY[NUTRIENT_UNIT[n.nutrient]]),
  });
  return n.incompleteCount > 0 ? t('food.report.nutrientIncomplete', { line, n: String(n.incompleteCount) }) : line;
}

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = (text: string): string => text.replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c);
const tag = (name: string, text: string): string => `<${name}>${escape(text)}</${name}>`;

export function reportHtml(report: NutritionReport): string {
  const head = [t('food.report.col.date'), t('food.report.col.energy'), ...MACRO_ORDER.map((m) => t(MACRO_COL[m]))];
  const rows = report.days.map((day) => {
    const energy = day.energy
      .map((line) =>
        escape(t('food.report.energyCell', { value: formatEnergy(line.totalUnrounded), unit: t(UNIT_KEY[line.unit]) })),
      )
      .join('<br>');
    const macros = MACRO_ORDER.map((macro) => tag('td', macroText(day, macro))).join('');
    return `<tr>${tag('th', formatCivilDate(day.journalDate, 'short'))}<td>${energy}</td>${macros}</tr>`;
  });
  const averages = dailyMacroAverages(report.days);
  const foot = MACRO_ORDER.map((macro) => tag('td', averageText(averages, macro))).join('');
  const items = [
    ...periodLines(report).map((line) => [line.label, line.value].join(': ')),
    ...report.nutrients.map(nutrientText),
  ];
  const nutrients =
    items.length > 0
      ? `${tag('h2', t('food.report.nutrientsHeading'))}<ul>${items.map((item) => tag('li', item)).join('')}</ul>`
      : '';
  return [
    '<!doctype html><html lang="ro"><head><meta charset="utf-8">',
    '<style>body{font-family:sans-serif;color:#000;background:#fff}table{border-collapse:collapse;width:100%}',
    'th,td{border:1px solid #888;padding:4px;text-align:left}tr{break-inside:avoid}</style></head><body>',
    tag('h1', t('food.report.title')),
    tag('p', rangeText(report.from, report.to)),
    tag('p', dayCountText(report.days.length)),
    `<table>${tag('caption', t('food.report.daysHeading'))}<thead><tr>${head.map((h) => tag('th', h)).join('')}</tr>`,
    `</thead><tbody>${rows.join('')}</tbody><tfoot><tr>${tag('th', t('food.report.average'))}<td></td>${foot}</tr></tfoot></table>`,
    nutrients,
    tag('p', t('food.report.note')),
    '</body></html>',
  ].join('');
}

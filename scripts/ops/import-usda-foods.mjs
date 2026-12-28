#!/usr/bin/env node
// Generic foods from USDA FoodData Central into the food catalog (F-005; Question "Romanian dishes": "USDA generic
// foods bridged"). Sources: the Foundation Foods JSON and SR Legacy CSV downloads of https://fdc.nal.usda.gov/
// download-datasets, public domain under CC0 1.0 (https://fdc.nal.usda.gov/api-guide/), credit requested. No API key.
// The Romanian names in data/usda-names-ro.tsv were written by an AI model on 2026-12-26 and are not reviewed; the
// English name stays as a search word. A food without a Romanian name keeps the English one. Only counts are printed.
//
//   node scripts/ops/import-usda-foods.mjs [--dry-run] [--foundation <zip>] [--sr-legacy <zip>]
//
// Needs `unzip`, and without --dry-run also REPS_DB_URL and psql. Upserts are idempotent per (source, fdc_id).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isMain } from '../lib/is-main.mjs';
import { usdaCategory } from './food-categories.mjs';
import { MICRONUTRIENTS, usdaMicronutrients } from './food-micronutrients.mjs';
import { ImportError, parserEnv, upsert } from './import-food-catalog.mjs';

const BASE = 'https://fdc.nal.usda.gov/fdc-datasets/';
export const FOUNDATION_URL = `${BASE}FoodData_Central_foundation_food_json_2026-10-29.zip`;
export const SR_LEGACY_URL = `${BASE}FoodData_Central_sr_legacy_food_csv_2018-04.zip`;
const BATCH_SIZE = 1000;
// About half of the 8167 foods kept from both downloads on 2026-12-28.
const MIN_KEPT = 4000;
const NAMES = new URL('./data/usda-names-ro.tsv', import.meta.url);
// FDC nutrient ids. Energy: Foundation foods carry Atwater specific (2048) or general (2047) instead of 1008.
const ENERGY = [2048, 2047, 1008];
const MACROS = { proteinPer100g: 1003, fatPer100g: 1004, carbohydratePer100g: 1005 };
// Fibre, total sugars (SR Legacy 2000, Foundation also 1063), saturated fat (g) and sodium (mg).
const FIBER = [1079];
const SUGAR = [2000, 1063];
const SATURATED_FAT = [1258];
const SODIUM = 1093;
const MICRO_IDS = Object.values(MICRONUTRIENTS)
  .map(([id]) => id)
  .filter(Boolean);
const WANTED = new Set([
  ...ENERGY,
  ...Object.values(MACROS),
  ...FIBER,
  ...SUGAR,
  ...SATURATED_FAT,
  SODIUM,
  ...MICRO_IDS,
]);
// The portion words that can be said in Romanian; a weight unit (oz, lb) or an unknown word is left out.
// Singular and plural, as the amount needs.
const CUP = ['ceașcă', 'cești'];
const SPOON = ['lingură', 'linguri'];
const TEASPOON = ['linguriță', 'lingurițe'];
const PORTION_WORDS = {
  cup: CUP,
  tbsp: SPOON,
  tablespoon: SPOON,
  tsp: TEASPOON,
  teaspoon: TEASPOON,
  slice: ['felie', 'felii'],
  piece: ['bucată', 'bucăți'],
  large: ['bucată mare', 'bucăți mari'],
  medium: ['bucată medie', 'bucăți medii'],
  small: ['bucată mică', 'bucăți mici'],
  serving: ['porție', 'porții'],
  fruit: ['fruct', 'fructe'],
  fillet: ['file', 'fileuri'],
};

/** `{ amount, word, grams }` → `[{ label, grams }]`, at most 4, one per Romanian word. */
export function portions(list) {
  const out = new Map();
  for (const { amount, word, grams } of list) {
    const first = /^[a-z]+/.exec((word ?? '').trim().toLowerCase())?.[0];
    const ro = PORTION_WORDS[first] ?? PORTION_WORDS[first?.replace(/s$/, '')];
    if (!ro || !(grams > 0 && grams <= 2000) || out.has(ro) || out.size === 4) continue;
    const count = amount || 1;
    const label = `${String(count).replace('.', ',')} ${ro[count > 1 ? 1 : 0]}`;
    out.set(ro, { label, grams: Math.round(grams * 10) / 10 });
  }
  return [...out.values()];
}

/** Comma separated values with quoted fields and doubled quotes. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') cell += text[(i += 1)];
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) rows.push([...row, cell]);
  return rows;
}

/** A value the source does not give, or a negative one, is null, never zero (BR-008). */
export function toRow(fdcId, name, amounts, fetchedAt, weights = [], category = undefined) {
  const value = (id) => {
    const amount = amounts.get(id);
    return Number.isFinite(amount) && amount >= 0 ? amount : null;
  };
  const facts = {};
  const sodium = value(SODIUM);
  for (const [key, number] of [
    ['fiber', FIBER.map(value).find((v) => v !== null)],
    ['sugar', SUGAR.map(value).find((v) => v !== null)],
    ['saturatedFat', SATURATED_FAT.map(value).find((v) => v !== null)],
    // Salt is sodium × 2.5 (Regulation (EU) 1169/2011, Annex I); sodium is in mg.
    ['salt', sodium === null ? undefined : (sodium * 2.5) / 1000],
  ])
    if (number !== undefined && number !== null) facts[key] = Math.round(number * 1000) / 1000;
  const list = portions(weights);
  if (list.length) facts.portions = list;
  return {
    source: 'usda_fdc',
    sourceCode: String(fdcId),
    name: name.trim(),
    gtin: null,
    energyKcalPer100g: ENERGY.map(value).find((v) => v !== null) ?? null,
    ...Object.fromEntries(Object.entries(MACROS).map(([field, id]) => [field, value(id)])),
    nutriscoreGrade: null,
    verification: null,
    facts: Object.keys(facts).length ? facts : null,
    category: usdaCategory(category),
    micronutrients: usdaMicronutrients(amounts),
    fetchedAt,
  };
}

export function foundationRows(json, fetchedAt) {
  return JSON.parse(json).FoundationFoods.map((food) =>
    toRow(
      food.fdcId,
      food.description,
      new Map((food.foodNutrients ?? []).map((n) => [n.nutrient?.id, n.amount])),
      fetchedAt,
      (food.foodPortions ?? []).map((part) => ({
        amount: part.amount,
        word: part.modifier || part.measureUnit?.name,
        grams: part.gramWeight,
      })),
      food.foodCategory?.description,
    ),
  );
}

export function srLegacyRows(foodCsv, nutrientCsv, fetchedAt, portionCsv = '', categoryCsv = '') {
  const table = (text) => {
    const [header, ...rows] = parseCsv(text);
    return { rows, at: (name) => header.indexOf(name) };
  };
  const nutrients = table(nutrientCsv);
  const [fdc, id, amount] = ['fdc_id', 'nutrient_id', 'amount'].map(nutrients.at);
  const amounts = new Map();
  for (const row of nutrients.rows) {
    const nutrient = Number(row[id]);
    if (!WANTED.has(nutrient) || row[amount] === '') continue;
    if (!amounts.has(row[fdc])) amounts.set(row[fdc], new Map());
    amounts.get(row[fdc]).set(nutrient, Number(row[amount]));
  }
  const weights = new Map();
  if (portionCsv) {
    const parts = table(portionCsv);
    const [food, count, word, grams] = ['fdc_id', 'amount', 'modifier', 'gram_weight'].map(parts.at);
    if (food < 0 || word < 0 || grams < 0) throw new ImportError('an SR Legacy file lost a column');
    for (const row of parts.rows) {
      if (!weights.has(row[food])) weights.set(row[food], []);
      weights.get(row[food]).push({ amount: Number(row[count]), word: row[word], grams: Number(row[grams]) });
    }
  }
  const foods = table(foodCsv);
  const [foodId, description] = ['fdc_id', 'description'].map(foods.at);
  if (fdc < 0 || id < 0 || amount < 0 || foodId < 0 || description < 0)
    throw new ImportError('an SR Legacy file lost a column');
  const categories = new Map();
  if (categoryCsv) {
    const list = table(categoryCsv);
    for (const row of list.rows) categories.set(row[list.at('id')], row[list.at('description')]);
  }
  const categoryId = foods.at('food_category_id');
  return foods.rows
    .filter((row) => row[foodId])
    .map((row) =>
      toRow(
        row[foodId],
        row[description],
        amounts.get(row[foodId]) ?? new Map(),
        fetchedAt,
        weights.get(row[foodId]),
        categories.get(row[categoryId]),
      ),
    );
}

/** `id<TAB>Romanian name` lines → the row with that name, the English one kept as an alias. */
export function translate(rows, tsv) {
  const names = new Map(
    tsv
      .split('\n')
      .filter(Boolean)
      .map((line) => line.split('\t')),
  );
  return rows.map((row) => {
    const name = names.get(row.sourceCode)?.trim();
    return name ? { ...row, name, aliases: row.name } : row;
  });
}

const unzip = (zip, pattern) =>
  execFileSync('unzip', ['-p', zip, pattern], { encoding: 'utf8', maxBuffer: 200_000_000, env: parserEnv() });

async function download(url, directory, name) {
  const response = await fetch(url, { headers: { 'user-agent': 'Reps-catalog-import/1.0' }, redirect: 'error' });
  if (!response.ok) throw new ImportError(`the download answered HTTP ${response.status}`);
  const file = join(directory, name);
  writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  return file;
}

export async function run({ foundation, srLegacy, dryRun, databaseUrl, counts = {} }) {
  const directory = mkdtempSync(join(tmpdir(), 'reps-usda-'));
  try {
    const fetchedAt = new Date().toISOString();
    const foundationZip = foundation ?? (await download(FOUNDATION_URL, directory, 'foundation.zip'));
    const srZip = srLegacy ?? (await download(SR_LEGACY_URL, directory, 'sr.zip'));
    const all = [
      ...foundationRows(unzip(foundationZip, '*.json'), fetchedAt),
      ...srLegacyRows(
        unzip(srZip, '*/food.csv'),
        unzip(srZip, '*/food_nutrient.csv'),
        fetchedAt,
        unzip(srZip, '*/food_portion.csv'),
        unzip(srZip, '*/food_category.csv'),
      ),
    ];
    const rows = translate(
      all.filter((row) => row.name && row.energyKcalPer100g !== null),
      readFileSync(NAMES, 'utf8'),
    );
    Object.assign(counts, {
      foods: all.length,
      kept: rows.length,
      skippedNoNameOrEnergy: all.length - rows.length,
      allFourNutrients: rows.filter((row) => Object.keys(MACROS).every((f) => row[f] !== null)).length,
      translated: rows.filter((row) => row.aliases).length,
      withPortions: rows.filter((row) => row.facts?.portions).length,
      written: 0,
    });
    if (!rows.length) throw new ImportError('no food was found: the download or its format changed');
    if (!foundation && !srLegacy && rows.length < MIN_KEPT) throw new ImportError('far fewer foods than expected');
    for (let i = 0; !dryRun && i < rows.length; i += BATCH_SIZE)
      counts.written += upsert(databaseUrl, rows.slice(i, i + BATCH_SIZE));
    return counts;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

async function main() {
  const args = process.argv.slice(2);
  const options = { dryRun: false };
  while (args.length) {
    const arg = args.shift();
    if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--foundation' && args.length) options.foundation = args.shift();
    else if (arg === '--sr-legacy' && args.length) options.srLegacy = args.shift();
    else {
      console.error(
        'usage: node scripts/ops/import-usda-foods.mjs [--dry-run] [--foundation <zip>] [--sr-legacy <zip>]',
      );
      process.exit(2);
    }
  }
  options.databaseUrl = (process.env.REPS_DB_URL ?? '').trim();
  if (!options.dryRun && !options.databaseUrl) {
    console.error('::error::secret REPS_DB_URL is not set in this GitHub environment');
    process.exit(2);
  }
  const counts = {};
  try {
    await run({ ...options, counts });
    console.log(`${options.dryRun ? 'dry run, nothing written' : 'import done'}: ${JSON.stringify(counts)}`);
  } catch (error) {
    console.error(
      `::error::usda import: ${error instanceof ImportError ? error.message : (error.cause?.code ?? error.code ?? error.name)}`,
    );
    console.error(`written before the failure: ${counts.written ?? 0}`);
    process.exit(1);
  }
}

if (isMain(import.meta.url)) await main();

#!/usr/bin/env node
// Food catalog import (Task 249, PT-501; F-005): streams the Open Food Facts CSV export, keeps the products sold in
// Romania and upserts them in batches through private.food_catalog_upsert (migration 20261231094600).
// Sources: Questions 24, 51 (text only, Romania-filtered, server-side, ODbL); the export and its field names are those
// of https://world.openfoodfacts.org/data (tab-separated, UTF-8, header row; `countries_tags` comma separated).
// Only the columns in COLUMNS are read, so contributor and user names (`creator`, `last_modified_by`, `owner`) never
// leave the parser. Only counts are printed: never a product value or the database URL (QG-05, QG-12).
//
//   node scripts/ops/import-food-catalog.mjs [--dry-run] [--file <dump.csv.gz>]
//
// --dry-run counts and touches no database. Without it REPS_DB_URL is needed (database owner; psql on the PATH).
// Upserts are idempotent per (source, source_code), so a failed run is simply run again. A product that left the dump
// stays in the table.
import { createReadStream, createWriteStream, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { StringDecoder } from 'node:string_decoder';
import { createGunzip } from 'node:zlib';
import { isMain } from '../lib/is-main.mjs';
import { offCategory } from './food-categories.mjs';
import { MICRONUTRIENTS, offMicronutrients } from './food-micronutrients.mjs';
import { ImportError, psqlNumber } from './psql.mjs';

export { ImportError };

export const DUMP_URL = 'https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz';
const BATCH_SIZE = 1000;
// The export redirects to its object storage; no other host is followed.
const HOSTS = new Set(['static.openfoodfacts.org', 'openfoodfacts-ds.s3.eu-west-3.amazonaws.com']);
const MAX_LINE = 5_000_000;
// A downloaded export with fewer kept products is cut or changed; about half of the 50102 seen on 2026-12-28.
const MIN_KEPT = 25_000;
// A product is Romanian when it is sold in Romania, carries a Romanian (594) barcode, is sold by a Romania-only store
// or has a name only Romanian writes (ș, ț with a comma, or these words).
const RO_NAME = /[șț]|(?<!\p{L})(fără|brânză|branza|cașcaval|cascaval|iaurt|smântână|smantana|pâine|zahăr)(?!\p{L})/iu;
// The export's `stores` column is free text as contributors typed it.
const RO_STORE = /mega[\s-]?image|(^|,)\s*profi\s*(,|$)|la[\s-]doi[\s-]pa[sș]i|annabella|artima/i;

/** The 14 allergens of Regulation (EU) 1169/2011, by the export's tag. */
const ALLERGENS = new Map(
  Object.entries({
    gluten: 'gluten',
    milk: 'milk',
    eggs: 'eggs',
    nuts: 'nuts',
    peanuts: 'peanuts',
    soybeans: 'soy',
    fish: 'fish',
    crustaceans: 'crustaceans',
    molluscs: 'molluscs',
    celery: 'celery',
    mustard: 'mustard',
    'sesame-seeds': 'sesame',
    'sulphur-dioxide-and-sulphites': 'sulphites',
    lupin: 'lupin',
  }),
);

const round1 = (grams) => Math.round(grams * 10) / 10;
const inRange = (grams) => grams >= 1 && grams <= 2000;
const GRAMS = /^(\d+(?:[.,]\d+)?)\s*(g|gr|grame|kg)\.?\s*,?\s*[e℮]?$/i;
const MULTIPACK = /^\d+\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*(?:g|gr|grame)\.?\s*[e℮]?$/i;
const number = (text) => Number(text.replace(',', '.'));
// A stored string: no NUL (Postgres refuses it) and no half of a surrogate pair left by the cut.
const stored = (text, max) => text.replaceAll('\0', '').slice(0, max).toWellFormed().trim();

function servingPortion(cell) {
  const size = stored(cell('servingSize'), 40);
  const stated = size.match(GRAMS);
  const grams = Number(cell('servingQuantity')) || (stated && stated[2].toLowerCase() !== 'kg' ? number(stated[1]) : 0);
  return inRange(grams) ? { label: size || 'porție', grams: round1(grams) } : null;
}

// Without a serving size, the weight printed on the pack: a package, never called a serving. Volumes are left out,
// since grams would need a density. `product_quantity` (the export's own reading) has to agree.
function packagePortion(cell) {
  const text = cell('quantity');
  const piece = text.match(MULTIPACK);
  if (piece) return inRange(number(piece[1])) ? { label: '1 bucată', grams: round1(number(piece[1])) } : null;
  const whole = text.match(GRAMS);
  if (!whole) return null;
  const grams = number(whole[1]) * (whole[2].toLowerCase() === 'kg' ? 1000 : 1);
  const agrees = Math.abs(grams - Number(cell('productQuantity') || NaN)) <= 0.5;
  return agrees && inRange(grams) ? { label: '1 ambalaj', grams: round1(grams) } : null;
}

/** What the product states beyond energy and macros; null when it states nothing. */
export function facts(cell) {
  const out = {};
  for (const key of ['fiber', 'sugar', 'saturatedFat', 'salt']) {
    const value = cell(key) === '' ? NaN : Number(cell(key));
    if (value >= 0 && value <= 100) out[key] = Math.round(value * 1000) / 1000;
  }
  // Only `allergens`, what contributors declared. `allergens_en` also holds what Open Food Facts reads out of the
  // ingredient text, and no allergen is derived from ingredient names.
  const tags = cell('allergens').split(',');
  const code = (tag) => ALLERGENS.get(tag.trim().toLowerCase().replace(/^en:/, '').replaceAll(' ', '-')) ?? [];
  const allergens = [...new Set(tags.flatMap(code))];
  if (allergens.length) out.allergens = allergens;
  const ingredients = stored(cell('ingredients'), 1000);
  if (ingredients) out.ingredients = ingredients;
  const portion = servingPortion(cell) ?? packagePortion(cell);
  if (portion) out.portions = [portion];
  return Object.keys(out).length ? out : null;
}

/** Our field → the export's column. */
const COLUMNS = {
  code: 'code',
  name: 'product_name',
  countries: 'countries_tags',
  genericName: 'generic_name',
  brands: 'brands',
  fiber: 'fiber_100g',
  sugar: 'sugars_100g',
  saturatedFat: 'saturated-fat_100g',
  salt: 'salt_100g',
  allergens: 'allergens',
  ingredients: 'ingredients_text',
  servingSize: 'serving_size',
  servingQuantity: 'serving_quantity',
  quantity: 'quantity',
  productQuantity: 'product_quantity',
  stores: 'stores',
  energyKcalPer100g: 'energy-kcal_100g',
  energyKj: 'energy-kj_100g',
  energyAny: 'energy_100g',
  proteinPer100g: 'proteins_100g',
  fatPer100g: 'fat_100g',
  carbohydratePer100g: 'carbohydrates_100g',
  nutriscoreGrade: 'nutriscore_grade',
  states: 'states_tags',
  pnnsGroup: 'pnns_groups_2',
  categories: 'categories_tags',
  dataQualityErrors: 'data_quality_errors_tags',
};
const NUMBERS = ['energyKcalPer100g', 'proteinPer100g', 'fatPer100g', 'carbohydratePer100g'];
// The table refuses a larger energy value (migration 20261231094400).
const MAX_KCAL = 100000;
// Open Food Facts' own grade (Question 119: no formula here). Its two words for "no grade" are not errors.
const GRADES = new Set(['a', 'b', 'c', 'd', 'e']);
const NO_GRADE = new Set(['', 'unknown', 'not-applicable']);

export function columnIndexes(header) {
  const names = header.split('\t');
  const micro = Object.values(MICRONUTRIENTS).map(([, column]) => [`${column}_100g`, `${column}_100g`]);
  return Object.fromEntries(
    [...Object.entries(COLUMNS), ...micro].map(([field, column]) => {
      const index = names.indexOf(column);
      if (index < 0) throw new ImportError(`the export has no column ${column}`);
      return [field, index];
    }),
  );
}

// 1 kcal = 4.184 kJ. The export's `energy_100g` is in kJ.
function fromKilojoules(cells, indexes, row) {
  const kj = Number(cells[indexes.energyKj].trim() || cells[indexes.energyAny].trim() || NaN);
  const kcal = Math.round((kj / 4.184) * 10) / 10;
  const macros = (row.proteinPer100g ?? 0) + (row.fatPer100g ?? 0) + (row.carbohydratePer100g ?? 0);
  return kj > 0 && kcal <= 900 && macros <= 105 ? kcal : null;
}

/**
 * One data line → { row } to upsert, { skip: reason } or null (not sold in Romania). A nutrient the source leaves empty
 * is null, never zero (BR-008); one the table would refuse is also null and counted in `invalid`.
 */
export function mapLine(line, indexes, width, fetchedAt) {
  const cells = line.split('\t');
  if (cells.length !== width) return { skip: 'malformed' };
  const code = cells[indexes.code].trim();
  const name = cells[indexes.name].trim() || cells[indexes.genericName].trim();
  const romanian =
    cells[indexes.countries].split(',').includes('en:romania') ||
    /^594([0-9]{5}|[0-9]{10})$/.test(code) ||
    RO_STORE.test(cells[indexes.stores]) ||
    RO_NAME.test(name);
  if (!romanian) return null;
  const sourceCode = code;
  if (!sourceCode || sourceCode.length > 200 || sourceCode.includes('\0')) return { skip: 'noCode' };
  if (!name || [...name].length > 2000 || name.includes('\0')) return { skip: 'noName' };
  // The first of the comma separated brands; also a search word.
  const brand = stored(cells[indexes.brands].split(',')[0].trim(), 200) || null;
  const row = {
    source: 'open_food_facts',
    sourceCode,
    name,
    gtin: /^([0-9]{8}|[0-9]{12,14})$/.test(sourceCode) ? sourceCode : null,
    fetchedAt,
    brand,
    aliases: brand,
    facts: facts((key) => cells[indexes[key]].trim()),
    micronutrients: offMicronutrients((column) => cells[indexes[column]].trim()),
    category: offCategory(cells[indexes.pnnsGroup].trim(), cells[indexes.categories].trim()),
  };
  let invalid = 0;
  // A macro above 100 g per 100 g cannot be right; no energy is derived from kJ beside it.
  let excess = false;
  for (const field of NUMBERS) {
    const text = cells[indexes[field]].trim();
    const value = text === '' ? null : Number(text);
    const max = field === 'energyKcalPer100g' ? MAX_KCAL : 100;
    if (field !== 'energyKcalPer100g' && value > max) excess = true;
    const ok = value === null || (value >= 0 && value <= max);
    if (!ok) invalid += 1;
    row[field] = ok ? value : null;
  }
  if (row.energyKcalPer100g === null && !excess) row.energyKcalPer100g = fromKilojoules(cells, indexes, row);
  const grade = cells[indexes.nutriscoreGrade].trim();
  if (!GRADES.has(grade) && !NO_GRADE.has(grade)) invalid += 1;
  row.nutriscoreGrade = GRADES.has(grade) ? grade : null;
  // Question 120: Open Food Facts' checked state, no data-quality error and nutrition facts present.
  const states = cells[indexes.states].split(',');
  row.verification =
    states.includes('en:checked') &&
    states.includes('en:nutrition-facts-completed') &&
    cells[indexes.dataQualityErrors].trim() === ''
      ? 'verified'
      : null;
  return { row, invalid };
}

/** Lines split on "\n" only: a product text may hold U+2028, which node:readline would split on. */
async function* linesOf(chunks) {
  const decoder = new StringDecoder('utf8');
  let rest = '';
  for await (const chunk of chunks) {
    const parts = (rest + decoder.write(chunk)).split('\n');
    rest = parts.pop();
    if (rest.length > MAX_LINE) throw new ImportError('a line of the export is longer than the limit');
    yield* parts;
  }
  rest += decoder.end();
  if (rest) yield rest;
}

/** The environment for a parser of downloaded files: without the database URL. */
export function parserEnv() {
  const env = { ...process.env };
  delete env.REPS_DB_URL;
  return env;
}

/** Base64 keeps every product character out of the SQL text; `sqlstate` keeps row values out of error output. */
export function upsert(databaseUrl, rows) {
  const data = Buffer.from(JSON.stringify(rows), 'utf8').toString('base64');
  const sql = `select private.food_catalog_upsert(convert_from(decode('${data}', 'base64'), 'UTF8')::jsonb);`;
  return psqlNumber(databaseUrl, sql);
}

async function request() {
  let url = new URL(DUMP_URL);
  let response;
  for (let hops = 0; hops < 3; hops += 1) {
    if (url.protocol !== 'https:' || !HOSTS.has(url.hostname))
      throw new ImportError('the dump moved to an unlisted host');
    response = await fetch(url, { headers: { 'user-agent': 'Reps-catalog-import/1.0' }, redirect: 'manual' });
    const location = response.status >= 300 && response.status < 400 && response.headers.get('location');
    if (!location) break;
    url = new URL(location, url);
  }
  if (!response.ok) throw new ImportError(`the dump answered HTTP ${response.status}`);
  return Readable.fromWeb(response.body);
}

/**
 * The whole export is written to `path` before any row is read: database writes pause the reader, and the host drops a
 * connection left idle that long. A cut download starts again.
 */
export async function download(path, open = request, attempts = 3) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await pipeline(await open(), createWriteStream(path));
      return path;
    } catch (error) {
      if (attempt >= attempts) throw error;
    }
  }
}

export async function run({ file, dryRun, databaseUrl, counts = {} }) {
  Object.assign(counts, {
    products: 0,
    romania: 0,
    kept: 0,
    withGtin: 0,
    allFourNutrients: 0,
    skippedNoName: 0,
    skippedNoCode: 0,
    malformedLines: 0,
    invalidValuesSetToNull: 0,
    duplicateCodesInBatch: 0,
    written: 0,
  });
  const fetchedAt = new Date().toISOString();
  // Keyed by code: one statement may not update the same row twice.
  const batch = new Map();
  const flush = () => {
    if (batch.size && !dryRun) counts.written += upsert(databaseUrl, [...batch.values()]);
    batch.clear();
  };
  const gunzip = createGunzip();
  const folder = mkdtempSync(join(tmpdir(), 'reps-off-'));
  try {
    // A network or decompression error (a cut download included) destroys `gunzip`, so the loop below throws.
    const path = file ?? (await download(join(folder, 'dump.csv.gz')));
    const feed = pipeline(createReadStream(path), gunzip);
    feed.catch(() => {});
    let indexes;
    let width;
    for await (const line of linesOf(gunzip)) {
      if (!indexes) {
        indexes = columnIndexes(line);
        width = line.split('\t').length;
        continue;
      }
      counts.products += 1;
      const mapped = mapLine(line, indexes, width, fetchedAt);
      if (!mapped) continue;
      if (mapped.skip === 'malformed') {
        counts.malformedLines += 1;
        continue;
      }
      counts.romania += 1;
      if (mapped.skip) {
        counts[mapped.skip === 'noName' ? 'skippedNoName' : 'skippedNoCode'] += 1;
        continue;
      }
      const { row, invalid } = mapped;
      counts.kept += 1;
      counts.invalidValuesSetToNull += invalid;
      if (row.gtin) counts.withGtin += 1;
      if (NUMBERS.every((field) => row[field] !== null)) counts.allFourNutrients += 1;
      if (batch.has(row.sourceCode)) counts.duplicateCodesInBatch += 1;
      batch.set(row.sourceCode, row);
      if (batch.size >= BATCH_SIZE) flush();
    }
    await feed;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
  flush();
  if (!counts.kept) throw new ImportError('no Romanian product was found: the export or its format changed');
  // Known only at the end: the batches already upserted stay.
  if (!file && counts.kept < MIN_KEPT) throw new ImportError('far fewer Romanian products than expected');
  return counts;
}

async function main() {
  const args = process.argv.slice(2);
  let dryRun = false;
  let file;
  while (args.length) {
    const arg = args.shift();
    if (arg === '--dry-run') dryRun = true;
    else if (arg === '--file' && args.length) file = args.shift();
    else {
      console.error('usage: node scripts/ops/import-food-catalog.mjs [--dry-run] [--file <dump.csv.gz>]');
      process.exit(2);
    }
  }
  const databaseUrl = (process.env.REPS_DB_URL ?? '').trim();
  if (!dryRun && !databaseUrl) {
    console.error('::error::secret REPS_DB_URL is not set in this GitHub environment');
    process.exit(2);
  }
  const counts = {};
  try {
    await run({ file, dryRun, databaseUrl, counts });
    console.log(`${dryRun ? 'dry run, nothing written' : 'import done'}: ${JSON.stringify(counts)}`);
  } catch (error) {
    // Any other error text could quote the data, so only its code or name is printed.
    console.error(
      `::error::food catalog import: ${error instanceof ImportError ? error.message : (error.cause?.code ?? error.code ?? error.name)}`,
    );
    // Batches commit one by one, so a partial run says how far it got; running it again is safe.
    console.error(`written before the failure: ${counts.written ?? 0}`);
    process.exit(1);
  }
}

if (isMain(import.meta.url)) await main();

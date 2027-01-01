#!/usr/bin/env node
// Library recipes from the Romanian army food instruction L-12, annex 9 (F-128 In-app recipe library, F-117 Meal ideas).
// Source: the PDF published at SOURCE_URL. It states no licence: whether Law 8/1996 art. 9 (official texts) covers it
// is not confirmed; the owner accepted that risk on 2026-12-26 (planning/legal.json). The text is never committed.
// A recipe is kept only when every part is read without guessing: title, at least one ingredient, every ingredient in
// g, kg, mL, l or pieces, energy per portion, at least one step. A dish whose energy is per weight instead becomes a
// catalog food. Where every ingredient and the finished weight are known, the food also gets protein, fat and
// carbohydrate computed from data/l12-ingredients.tsv (USDA values, matched by an AI model, unreviewed). Everything else is counted as skipped, never completed.
// "cal/portie" in the source is read as kcal. Portions are the source's first quantity column (10 portions).
//
//   node scripts/ops/import-l12-recipes.mjs [--dry-run] [--file <l12.pdf>]
//
// Needs `pdftotext` (poppler-utils), and without --dry-run also REPS_DB_URL and psql.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isMain } from '../lib/is-main.mjs';
import { ImportError, parserEnv, upsert as upsertCatalog } from './import-food-catalog.mjs';
import { psqlNumber } from './psql.mjs';

export const SOURCE_URL = 'https://mta.ro/wp-content/uploads/2023/03/bibliografie%20concurs%20bucatari.pdf';
// The downloaded PDF as it was read on 2026-12-28; a changed one is checked again before it is parsed.
export const SOURCE_SHA256 = '6ecbe6a8de4dc996abdf4fda0adab10f4abdc019725fdb6034cab0fde3040edd';
// About half of the 334 recipes and 260 catalog rows read on 2026-12-28.
const MIN_RECIPES = 167;
const MIN_CATALOG = 130;
const PORTIONS = 10;
const INGREDIENTS = new URL('./data/l12-ingredients.tsv', import.meta.url);
const UNITS = { g: ['g', 1], gr: ['g', 1], kg: ['g', 1000], ml: ['mL', 1], l: ['mL', 1000], buc: ['piece', 1] };

const TITLE = /^\s*\d{1,3}\s*\.\s*(\p{Lu}[^\p{Ll}]{2,})$/u;
const INGREDIENT = /^\s*-\s*(\S.*?)\s{2,}([\p{L}.]+)\s+(\d+(?:[.,]\d+)?)(?:\s|$)/u;
const ENERGY = /Calorii\s*:\s*(\d+)\s*k?cal\s*\/\s*por[tț]ie/iu;
// The other form the source uses: energy per a weight, for breads and pastry.
const ENERGY_PER_WEIGHT = /Calorii\s*:\s*(\d+)\s*k?cal\s*\/\s*(\d+)\s*g(?!\p{L})/iu;
// Per-100-g values that cannot be right as printed: 566 to 827 kcal per 100 g for cooked pasta whose stated finished
// portion is several hundred grams. They are left out and counted, not corrected.
const DOUBTFUL = /^(PASTE|PENNE|SPAGHETE|TAGLIATELLE)\b/;
// A dash this far right is the source's finished-weight column, not an ingredient.
const WEIGHT_COLUMN = 60;
const HEADINGS =
  /^(Proces tehnologic|Opera[tț]ii preg[aă]titoare|Tehnica prepar[aă]rii|Prezentarea [sș]i servirea)\s*:?$/iu;

/** The source prints titles in capitals; they are shown in sentence case. `sourceCode` keeps the printed title. */
export const sentenceCase = (title) => {
  const [first = '', ...rest] = title.toLocaleLowerCase('ro-RO');
  return first.toLocaleUpperCase('ro-RO') + rest.join('');
};

/** The blocks of annex 9, one per numbered title that is followed by an ingredient table. */
function blocks(text) {
  const lines = text.replaceAll('\f', '').split('\n');
  const start = lines.findLastIndex((line) => /ANEXA\s+Nr\.\s*9/.test(line));
  if (start < 0) throw new ImportError('the document has no annex 9: it or its format changed');
  const out = [];
  for (const line of lines.slice(start)) {
    const title = TITLE.exec(line);
    if (title) out.push({ title: title[1].replace(/\s+/g, ' ').trim(), lines: [] });
    else out.at(-1)?.lines.push(line);
  }
  return out.filter((block) => block.lines.some((line) => line.includes('Materii prime')));
}

/** Finished weight of one portion in grams, from the table's right column; null when it is not stated clearly. */
export function portionGrams(lines) {
  // The slice can start inside the 100-portion column; the weight is the last group of the line.
  const cells = lines
    .map((line) =>
      line
        .slice(WEIGHT_COLUMN)
        .trim()
        .split(/\s{3,}/)
        .pop(),
    )
    .filter(Boolean);
  const totals = cells.map((cell) => /^(\d+)\s*g\.?$/i.exec(cell)?.[1]).filter(Boolean);
  if (totals.length === 1) return Number(totals[0]);
  const parts = cells.filter((cell) => cell.startsWith('-'));
  const weights = parts.map((cell) => /(\d+)\s*g(?!\p{L})/iu.exec(cell)?.[1]).filter(Boolean);
  if (totals.length || !parts.length || weights.length !== parts.length) return null;
  return weights.reduce((sum, weight) => sum + Number(weight), 0);
}

/** The extra values per 100 g an ingredient may state; a blank cell stays unknown. */
const EXTRAS = ['fiber', 'sugar', 'saturatedFat', 'salt'];

/**
 * `ingredient, g per mL, g per piece, kcal, protein, fat, carbohydrate, fibre, sugar, saturated fat, salt` (per 100 g,
 * from USDA FoodData Central).
 */
export function ingredientTable(tsv) {
  const number = (cell) => (cell ? Number(cell) : null);
  return new Map(
    tsv
      .split('\n')
      .filter((line) => line && !line.startsWith('#'))
      .map((line) => {
        const [name, perMl, perPiece, kcal, protein, fat, carbohydrate, ...more] = line.split('\t');
        const extras = Object.fromEntries(EXTRAS.map((key, i) => [key, more[i]]));
        const values = { perMl, perPiece, kcal, protein, fat, carbohydrate, ...extras };
        return [name, Object.fromEntries(Object.entries(values).map(([key, value]) => [key, number(value)]))];
      }),
  );
}

const NUTRIENTS = ['kcal', 'protein', 'fat', 'carbohydrate'];

/**
 * A dish's values per 100 g, computed from its ingredients: an estimate that ignores what cooking adds or drains. Null
 * when an ingredient or the finished weight is unknown, or when the computed energy is more than 25 % away from the
 * energy the source states.
 */
export function computed(dish, table) {
  if (!dish.portionGrams) return null;
  const totals = Object.fromEntries(NUTRIENTS.map((key) => [key, 0]));
  for (const { foodName, quantity, measure } of dish.ingredients) {
    const food = table.get(foodName.toLowerCase());
    const factor = measure === 'g' ? 1 : measure === 'mL' ? food?.perMl : food?.perPiece;
    if (!food || !factor || NUTRIENTS.some((key) => food[key] === null)) return null;
    for (const key of NUTRIENTS) totals[key] += (food[key] * quantity * factor) / 100;
  }
  const per100 = (value) => Math.round((value / PORTIONS / dish.portionGrams) * 1000) / 10;
  const stated = dish.energyKcalPer100g ?? (dish.energyPerPortion * 100) / dish.portionGrams;
  if (!(Math.abs(per100(totals.kcal) - stated) <= stated * 0.25)) return null;
  return {
    energyKcalPer100g: Math.round(stated * 10) / 10,
    proteinPer100g: per100(totals.protein),
    fatPer100g: per100(totals.fat),
    carbohydratePer100g: per100(totals.carbohydrate),
  };
}

/**
 * What the source states or its ingredients give beyond energy and macros: one portion's weight, the ingredient list,
 * and each extra value per 100 g that every ingredient states, only where the dish's macros could be computed. No
 * allergen is derived from an ingredient name (owner choice 2026-12-27).
 */
export function facts(dish, table) {
  const out = {};
  if (computed(dish, table)) {
    for (const key of EXTRAS) {
      let total = 0;
      for (const { foodName, quantity, measure } of dish.ingredients) {
        const food = table.get(foodName.toLowerCase());
        const value = food[key] ?? null;
        if (value === null) {
          total = null;
          break;
        }
        const factor = measure === 'g' ? 1 : measure === 'mL' ? food.perMl : food.perPiece;
        total += (value * quantity * factor) / 100;
      }
      if (total !== null) out[key] = Math.round((total / PORTIONS / dish.portionGrams) * 1000) / 10;
    }
  }
  const names = dish.ingredients.map(({ foodName }) => foodName.replace(/\*+/g, '').toLowerCase());
  out.ingredients = names.join(', ').slice(0, 1000);
  if (dish.portionGrams >= 1 && dish.portionGrams <= 2000)
    out.portions = [{ label: '1 porție', grams: dish.portionGrams }];
  return out;
}

/** One block → { recipe } or { dish } or { skip: reason }. */
export function parseRecipe({ title, lines }) {
  const energyAt = lines.findIndex((line) => /Calorii/i.test(line));
  if (energyAt < 0) return { skip: 'noEnergy' };
  const ingredients = [];
  for (const line of lines.slice(0, energyAt)) {
    if (!/^\s*-/.test(line) || line.indexOf('-') >= WEIGHT_COLUMN) continue;
    const match = INGREDIENT.exec(line);
    const unit = match && UNITS[match[2].toLowerCase().replace(/\.$/, '')];
    if (!unit) return { skip: match ? 'unitNotMassOrVolume' : 'ingredientNotRead' };
    const quantity = Math.round(Number(match[3].replace(',', '.')) * unit[1] * 1000) / 1000;
    if (!(quantity > 0)) return { skip: 'ingredientNotRead' };
    ingredients.push({ foodName: match[1].replace(/\s+/g, ' ').trim(), quantity, measure: unit[0] });
  }
  if (!ingredients.length) return { skip: 'noIngredients' };
  const grams = portionGrams(lines.slice(0, energyAt));
  const energy = ENERGY.exec(lines[energyAt]);
  if (!energy) {
    const [, kcal, weight] = ENERGY_PER_WEIGHT.exec(lines[energyAt]) ?? [];
    if (!(Number(weight) > 0)) return { skip: 'energyNotRead' };
    if (DOUBTFUL.test(title)) return { skip: 'doubtfulEnergy' };
    const energyKcalPer100g = Math.round((Number(kcal) * 1000) / Number(weight)) / 10;
    return { dish: { title, energyKcalPer100g, portionGrams: grams, ingredients } };
  }
  // Steps are the paragraphs after the energy line; headings, page numbers and blank lines separate them.
  const steps = [];
  let open = [];
  const close = () => {
    if (open.length) steps.push(open.join(' ').replace(/\s+/g, ' '));
    open = [];
  };
  for (const line of lines.slice(energyAt + 1)) {
    const text = line.trim();
    if (/^(CAPITOLUL|SEC[TȚ]IUNEA)\b/i.test(text) || /^[IVX]+\.\s+\p{Lu}+/u.test(text)) break;
    if (!text || HEADINGS.test(text) || /^\d+$/.test(text)) close();
    else {
      // An indented line starts a new paragraph.
      if (/^\s{4,}\S/.test(line)) close();
      open.push(text);
    }
  }
  close();
  if (!steps.length) return { skip: 'noSteps' };
  const energyPerPortion = Number(energy[1]);
  return { recipe: { title, portions: PORTIONS, energyPerPortion, portionGrams: grams, ingredients, steps } };
}

export function parse(text) {
  const recipes = new Map();
  const dishes = new Map();
  const skipped = {};
  const found = blocks(text);
  for (const block of found) {
    const { recipe, dish, skip } = parseRecipe(block);
    const reason = skip ?? ((dish ? dishes.has(dish.title) : recipes.has(recipe.title)) ? 'duplicateTitle' : null);
    if (reason) skipped[reason] = (skipped[reason] ?? 0) + 1;
    else if (dish) dishes.set(dish.title, dish);
    else
      recipes.set(recipe.title, {
        source: 'ro_army_l12',
        sourceCode: recipe.title,
        ...recipe,
        title: sentenceCase(recipe.title),
      });
  }
  return { found: found.length, recipes: [...recipes.values()], dishes: [...dishes.values()], skipped };
}

/**
 * Food catalog rows: every dish or recipe whose values could be computed, and every dish whose energy the source gives
 * per weight (then without protein, fat or carbohydrate when they could not be computed).
 */
export function catalogRows(recipes, dishes, table, fetchedAt) {
  const rows = new Map();
  for (const dish of [...recipes, ...dishes]) {
    // A recipe carries the printed title as its code; a dish still holds it as its title.
    const title = dish.sourceCode ?? dish.title;
    const values =
      computed(dish, table) ??
      (dish.energyKcalPer100g === undefined
        ? null
        : {
            energyKcalPer100g: dish.energyKcalPer100g,
            proteinPer100g: null,
            fatPer100g: null,
            carbohydratePer100g: null,
          });
    if (!values) continue;
    const sourceCode = `ro_army_l12:${title}`.slice(0, 200);
    rows.set(sourceCode, {
      source: 'curated',
      sourceCode,
      name: sentenceCase(title),
      gtin: null,
      ...values,
      nutriscoreGrade: null,
      verification: null,
      facts: facts(dish, table),
      fetchedAt,
    });
  }
  return [...rows.values()];
}

function upsertRecipes(databaseUrl, rows) {
  const data = Buffer.from(JSON.stringify(rows), 'utf8').toString('base64');
  const sql = `select private.food_library_upsert(convert_from(decode('${data}', 'base64'), 'UTF8')::jsonb);`;
  return psqlNumber(databaseUrl, sql);
}

export async function run({ file, dryRun, databaseUrl, counts = {} }) {
  const directory = mkdtempSync(join(tmpdir(), 'reps-l12-'));
  try {
    let pdf = file;
    if (!pdf) {
      const response = await fetch(SOURCE_URL, {
        headers: { 'user-agent': 'Reps-catalog-import/1.0' },
        redirect: 'error',
      });
      if (!response.ok) throw new ImportError(`the download answered HTTP ${response.status}`);
      pdf = join(directory, 'l12.pdf');
      const bytes = Buffer.from(await response.arrayBuffer());
      if (createHash('sha256').update(bytes).digest('hex') !== SOURCE_SHA256)
        throw new ImportError('the document changed since it was checked');
      writeFileSync(pdf, bytes);
    }
    const text = execFileSync('pdftotext', ['-layout', pdf, '-'], {
      encoding: 'utf8',
      maxBuffer: 50_000_000,
      env: parserEnv(),
    });
    const { found, recipes, dishes, skipped } = parse(text);
    const catalog = catalogRows(
      recipes,
      dishes,
      ingredientTable(readFileSync(INGREDIENTS, 'utf8')),
      new Date().toISOString(),
    );
    Object.assign(counts, {
      found,
      recipes: recipes.length,
      dishes: dishes.length,
      catalog: catalog.length,
      computedMacros: catalog.filter((row) => row.proteinPer100g !== null).length,
      skipped,
      written: 0,
    });
    if (!recipes.length) throw new ImportError('no recipe was read: the document or its format changed');
    if (!file && (recipes.length < MIN_RECIPES || catalog.length < MIN_CATALOG))
      throw new ImportError('far fewer recipes than expected');
    if (!dryRun) {
      counts.written = upsertRecipes(databaseUrl, recipes);
      if (catalog.length) counts.written += upsertCatalog(databaseUrl, catalog);
    }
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
    else if (arg === '--file' && args.length) options.file = args.shift();
    else {
      console.error('usage: node scripts/ops/import-l12-recipes.mjs [--dry-run] [--file <l12.pdf>]');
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
      `::error::l12 import: ${error instanceof ImportError ? error.message : (error.cause?.code ?? error.code ?? error.name)}`,
    );
    console.error(`written before the failure: ${counts.written ?? 0}`);
    process.exit(1);
  }
}

if (isMain(import.meta.url)) await main();

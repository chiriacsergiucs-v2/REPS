#!/usr/bin/env node
// Shared exercise catalog (F-007, F-052) from Open Exercise Atlas, data dedicated to the public domain under CC0 1.0
// (https://github.com/yagizerentunay/open-exercise-atlas/blob/main/DATA-LICENSE.md). Media is not imported.
// The source has English and Turkish names only: the Romanian names in data/exercise-names-ro.json were written by an
// AI model on 2026-12-26 (a second AI pass fixed some on 2026-12-28); no person has reviewed them. The export is pinned by its commit and sha256; a new one needs new names.
//
//   node scripts/ops/import-exercise-catalog.mjs [--dry-run] [--file <exercises.json>]
//
// Without --dry-run it needs REPS_DB_URL and psql. Upserts are idempotent per (source, id). Only counts are printed.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isMain } from '../lib/is-main.mjs';
import { ImportError, psqlNumber } from './psql.mjs';

export const SOURCE_URL =
  'https://raw.githubusercontent.com/yagizerentunay/open-exercise-atlas/d46835681c450c1fb76d77e5e0cd74e799076e5e/dist/exercises.json';
export const SOURCE_SHA256 = '34ba8e3ebcb1186a647042464a46db4943f21aac42a2abf0a6ccd7e55031776d';
const NAMES = new URL('./data/exercise-names-ro.json', import.meta.url);
const ALIASES = new URL('./data/exercise-aliases.tsv', import.meta.url);
// Exercises MoveKit (https://movekit.com, CC BY 4.0, commit 8aeb7b5) and free-exercise-db (Unlicense; the origin of its
// text is unconfirmed, planning/legal.json) add to the atlas, with their Romanian names, prepared once.
const EXTRA = new URL('./data/exercises-extra.json', import.meta.url);
// Instruction steps of the atlas and free-exercise-db, translated by an AI model on 2026-12-28 and not yet reviewed,
// keyed by `source:sourceCode`. MoveKit publishes none.
const INSTRUCTIONS = new URL('./data/exercise-instructions-ro.json', import.meta.url);

/** An exercise without a Romanian name is an error, never shown in another language. */
// One vocabulary for the three sources.
const MUSCLE_NAMES = { abdominals: 'abs', 'tibialis-anterior': 'tibialis', trapezius: 'traps' };
export function muscles(list = []) {
  const code = (name) => name.toLowerCase().replaceAll(' ', '-');
  return [...new Set(list.map((name) => MUSCLE_NAMES[code(name)] ?? code(name)))];
}

export function toRows(exercises, names, aliases = new Map()) {
  return exercises.map((exercise) => {
    const name = names[exercise.id];
    if (!name) throw new ImportError('an exercise has no Romanian name');
    return {
      source: 'open_exercise_atlas',
      sourceCode: exercise.id,
      name,
      nameSource: exercise.name.en,
      equipment: exercise.equipment ?? [],
      muscles: muscles(exercise.primaryMuscles),
      secondaryMuscles: muscles(exercise.secondaryMuscles),
      aliases: [exercise.name.en, aliases.get(exercise.id)].filter(Boolean).join(' '),
      // Type and difficulty as the source states them; null when it states none.
      category: exercise.category ?? null,
      difficulty: exercise.difficulty ?? null,
      mechanic: exercise.mechanic ?? null,
      force: exercise.force ?? null,
    };
  });
}

function upsert(databaseUrl, rows) {
  const data = Buffer.from(JSON.stringify(rows), 'utf8').toString('base64');
  const sql = `select private.strength_exercise_catalog_upsert(convert_from(decode('${data}', 'base64'), 'UTF8')::jsonb);`;
  return psqlNumber(databaseUrl, sql);
}

export async function run({ file, dryRun, databaseUrl, counts = {} }) {
  let bytes;
  if (file) bytes = readFileSync(file);
  else {
    const response = await fetch(SOURCE_URL, {
      headers: { 'user-agent': 'Reps-catalog-import/1.0' },
      redirect: 'error',
    });
    if (!response.ok) throw new ImportError(`the download answered HTTP ${response.status}`);
    bytes = Buffer.from(await response.arrayBuffer());
  }
  if (createHash('sha256').update(bytes).digest('hex') !== SOURCE_SHA256)
    throw new ImportError('the export changed since it was checked and named');
  const aliases = new Map(
    readFileSync(ALIASES, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => line.split('\t')),
  );
  const rows = [
    ...toRows(JSON.parse(bytes.toString('utf8')), JSON.parse(readFileSync(NAMES, 'utf8')), aliases),
    ...JSON.parse(readFileSync(EXTRA, 'utf8')),
  ];
  const instructions = JSON.parse(readFileSync(INSTRUCTIONS, 'utf8'));
  for (const row of rows) row.instructions = instructions[`${row.source}:${row.sourceCode}`] ?? [];
  Object.assign(counts, {
    exercises: rows.length,
    withEquipment: rows.filter((row) => row.equipment.length).length,
    withInstructions: rows.filter((row) => row.instructions.length).length,
    written: 0,
  });
  if (!dryRun) counts.written = upsert(databaseUrl, rows);
  return counts;
}

async function main() {
  const args = process.argv.slice(2);
  const options = { dryRun: false };
  while (args.length) {
    const arg = args.shift();
    if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--file' && args.length) options.file = args.shift();
    else {
      console.error('usage: node scripts/ops/import-exercise-catalog.mjs [--dry-run] [--file <exercises.json>]');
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
      `::error::exercise import: ${error instanceof ImportError ? error.message : (error.cause?.code ?? error.code ?? error.name)}`,
    );
    process.exit(1);
  }
}

if (isMain(import.meta.url)) await main();

#!/usr/bin/env node
// Representative photos of generic USDA foods: the Wikimedia Commons image of the Wikidata item that carries the food's
// FoodData Central id or NDB number, CC0 or CC BY only, each checked by eye (no packaging or brand). The licence and the
// author of each file are stored beside it (docs/data-sources.md), and each file is pinned by its sha256 in
// data/usda-images.json. Only counts are printed.
//
//   node scripts/ops/import-food-images.mjs [--dry-run]
//
// Needs ImageMagick, and without --dry-run REPS_DB_URL and psql. Upserts are idempotent per (food, position).
import { readFileSync } from 'node:fs';
import { isMain } from '../lib/is-main.mjs';
import { download, prune, sha256, shrink, store } from './image-import.mjs';
import { ImportError } from './import-food-catalog.mjs';

const DATA = new URL('./data/usda-images.json', import.meta.url);
const SIZE = 330;
// Wikimedia asks for slow, one-at-a-time downloads.
const PAUSE_MS = 1000;

export async function run({ dryRun, databaseUrl, counts = {} }) {
  const images = JSON.parse(readFileSync(DATA, 'utf8'));
  const files = new Map();
  Object.assign(counts, { rows: images.length, files: 0, written: 0 });
  const rows = [];
  for (const image of images) {
    if (!files.has(image.url)) {
      const bytes = await download(image.url);
      if (sha256(bytes) !== image.sha256) throw new ImportError('an image changed since it was checked');
      files.set(image.url, shrink(bytes, SIZE).toString('base64'));
      await new Promise((done) => setTimeout(done, PAUSE_MS));
    }
    rows.push({
      source: 'usda_fdc',
      sourceCode: image.fdcId,
      position: 1,
      licence: image.licence,
      attribution: image.attribution,
      sourceUrl: image.sourceUrl,
      bytes: files.get(image.url),
    });
  }
  counts.files = files.size;
  if (!dryRun) {
    counts.written = store(databaseUrl, 'food_images_upsert', rows);
    counts.removed = prune(databaseUrl, 'food_images', rows);
  }
  return counts;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args[0] === '--dry-run';
  if (args.length > (dryRun ? 1 : 0)) {
    console.error('usage: node scripts/ops/import-food-images.mjs [--dry-run]');
    process.exit(2);
  }
  const databaseUrl = (process.env.REPS_DB_URL ?? '').trim();
  if (!dryRun && !databaseUrl) {
    console.error('::error::secret REPS_DB_URL is not set in this GitHub environment');
    process.exit(2);
  }
  try {
    const counts = await run({ dryRun, databaseUrl });
    console.log(`${dryRun ? 'dry run, nothing written' : 'import done'}: ${JSON.stringify(counts)}`);
  } catch (error) {
    console.error(`::error::food images: ${error instanceof ImportError ? error.message : (error.code ?? error.name)}`);
    process.exit(1);
  }
}

if (isMain(import.meta.url)) await main();

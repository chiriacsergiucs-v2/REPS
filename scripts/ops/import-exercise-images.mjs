#!/usr/bin/env node
// Exercise illustrations of Open Exercise Atlas (CC0 1.0 originals and MIT illustrations; the licence and the credit of
// each file are stored beside it, docs/data-sources.md). They are AI-generated and not reviewed. The files are pinned by
// the commit and the sha256 in data/exercise-images.json. Only counts are printed.
//
//   node scripts/ops/import-exercise-images.mjs [--dry-run]
//
// Needs ImageMagick, and without --dry-run REPS_DB_URL and psql. Upserts are idempotent per (exercise, position).
import { readFileSync } from 'node:fs';
import { isMain } from '../lib/is-main.mjs';
import { download, prune, sha256, shrink, store } from './image-import.mjs';
import { ImportError } from './import-food-catalog.mjs';

const DATA = new URL('./data/exercise-images.json', import.meta.url);
const SIZE = 512;

export async function run({ dryRun, databaseUrl, counts = {} }) {
  const { repository, commit, images } = JSON.parse(readFileSync(DATA, 'utf8'));
  Object.assign(counts, { images: images.length, bytes: 0, written: 0 });
  const rows = [];
  for (const image of images) {
    const bytes = await download(`https://raw.githubusercontent.com/${repository}/${commit}/${image.path}`);
    if (sha256(bytes) !== image.sha256) throw new ImportError('an image changed since it was checked');
    const small = shrink(bytes, SIZE);
    counts.bytes += small.length;
    rows.push({
      source: 'open_exercise_atlas',
      sourceCode: image.sourceCode,
      position: image.position,
      licence: image.licence,
      attribution: image.attribution,
      sourceUrl: image.sourceUrl,
      bytes: small.toString('base64'),
    });
  }
  if (!dryRun) {
    counts.written = store(databaseUrl, 'strength_exercise_images_upsert', rows);
    counts.removed = prune(databaseUrl, 'strength_exercise_images', rows);
  }
  return counts;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args[0] === '--dry-run';
  if (args.length > (dryRun ? 1 : 0)) {
    console.error('usage: node scripts/ops/import-exercise-images.mjs [--dry-run]');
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
    console.error(
      `::error::exercise images: ${error instanceof ImportError ? error.message : (error.code ?? error.name)}`,
    );
    process.exit(1);
  }
}

if (isMain(import.meta.url)) await main();

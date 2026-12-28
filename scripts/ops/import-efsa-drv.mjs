#!/usr/bin/env node
// EFSA Dietary Reference Values into the database, from the unmodified extract data/efsa-drv.json (its `source`, `url`,
// `licence` and `retrieved` fields say where it came from). Only counts are printed.
//
//   node scripts/ops/import-efsa-drv.mjs [--dry-run]
//
// Without --dry-run it needs REPS_DB_URL and psql. The load replaces the table, so it can be run again.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { isMain } from '../lib/is-main.mjs';

const DATA = new URL('./data/efsa-drv.json', import.meta.url);

export function load(databaseUrl, rows) {
  const data = Buffer.from(JSON.stringify(rows), 'utf8').toString('base64');
  const sql = `select private.food_reference_values_load(convert_from(decode('${data}', 'base64'), 'UTF8')::jsonb);`;
  return Number(
    execFileSync('psql', [databaseUrl, '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=sqlstate'], {
      input: sql,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 120_000,
    }).trim(),
  );
}

function main() {
  const args = process.argv.slice(2);
  const dryRun = args[0] === '--dry-run';
  if (args.length > (dryRun ? 1 : 0)) {
    console.error('usage: node scripts/ops/import-efsa-drv.mjs [--dry-run]');
    process.exit(2);
  }
  const databaseUrl = (process.env.REPS_DB_URL ?? '').trim();
  if (!dryRun && !databaseUrl) {
    console.error('::error::secret REPS_DB_URL is not set in this GitHub environment');
    process.exit(2);
  }
  const { rows } = JSON.parse(readFileSync(DATA, 'utf8'));
  try {
    const written = dryRun ? 0 : load(databaseUrl, rows);
    console.log(
      `${dryRun ? 'dry run, nothing written' : 'import done'}: ${JSON.stringify({ rows: rows.length, written })}`,
    );
  } catch (error) {
    const state = String(error.stderr ?? '').match(/ERROR:\s+([0-9A-Z]{5})/)?.[1];
    console.error(
      `::error::efsa import: the load failed (${state ? `SQLSTATE ${state}` : `psql exit ${error.status ?? '?'}`})`,
    );
    process.exit(1);
  }
}

if (isMain(import.meta.url)) main();

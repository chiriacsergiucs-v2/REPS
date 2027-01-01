#!/usr/bin/env node
// Store catalog import (docs/superpowers/specs/2027-01-01-store-catalog-import-design.md; owner decisions 2027-01-01).
// Reads one chain's product pages from its public sitemap, one request per second, and upserts the pages that state
// energy through private.food_catalog_upsert. Mega Image only for now: its pages carry no barcode, so rows are
// name-only. Stops at once when the site refuses (HTTP 403 or 429). A disallowed path in robots.txt is never requested.
//
//   node scripts/ops/import-store-catalog.mjs --chain mega_image [--dry-run] [--offset N] [--limit N]
//   node scripts/ops/import-store-catalog.mjs --chain mega_image --remove [--dry-run]
//
// --dry-run counts and touches no database. Without it REPS_DB_URL is needed (database owner; psql on the PATH).
// Logs hold counts only (QG-05, QG-12). Upserts are idempotent, so a cut run is simply run again with --offset.
import { gunzipSync } from 'node:zlib';
import { isMain } from '../lib/is-main.mjs';
import { ImportError, psqlNumber } from './psql.mjs';
import { mapMegaImagePage, SOURCE as MEGA_IMAGE } from './store-catalog/mega-image.mjs';

export { ImportError };

const USER_AGENT = 'Reps-catalog-import/1.0';
const DELAY_MS = 1000;
const BATCH_SIZE = 200;
const DEFAULT_LIMIT = 1500;
const REFUSED = new Set([403, 429]);

/** Each chain: its site, its sitemap files, the page mapper and its source value. */
export const CHAINS = {
  mega_image: {
    origin: 'https://www.mega-image.ro',
    sitemaps: [0, 1, 2].map((n) => `/sitemap/delhaizesitemap-${n}.xml.gz`),
    source: MEGA_IMAGE,
    map: mapMegaImagePage,
  },
};

/** Every `<loc>` address of a sitemap document. */
export function parseSitemap(xml) {
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((match) => match[1]);
}

/** Product addresses (`/p/<digits>`), each once, in sitemap order. */
export function productPaths(urls) {
  const seen = new Set();
  const out = [];
  for (const url of urls) {
    const path = new URL(url).pathname;
    if (!/\/p\/\d+\/?$/.test(path) || seen.has(path)) continue;
    seen.add(path);
    out.push(path);
  }
  return out;
}

/** One robots.txt Disallow value as a regular expression anchored at the path's start: `*` any run, `$` the end. */
function rule(value) {
  const escaped = value.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${escaped}`);
}

/** Whether robots.txt lets `*` crawlers request `path`. Only the `User-agent: *` group is read. */
export function isAllowed(path, robotsTxt) {
  let inStar = false;
  const disallowed = [];
  for (const raw of robotsTxt.split('\n')) {
    const line = raw.replace(/#.*/, '').trim();
    const [field, ...rest] = line.split(':');
    const key = field?.trim().toLowerCase();
    const value = rest.join(':').trim();
    if (key === 'user-agent') inStar = value === '*';
    else if (inStar && key === 'disallow' && value) disallowed.push(value);
  }
  return !disallowed.some((value) => rule(value).test(path));
}

/** The sleep between two requests; a function so the tests need no wait. */
export const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** GET a public page or file; HTTP 404 is `null`, a refusal or any other failure stops the run. */
export async function fetchPublic(url, { fetcher = fetch } = {}) {
  const response = await fetcher(url, { headers: { 'user-agent': USER_AGENT }, redirect: 'manual' });
  if (response.status === 404) return null;
  if (REFUSED.has(response.status))
    throw new ImportError(`the site refused the request (HTTP ${response.status}); stopped`);
  if (!response.ok) throw new ImportError(`the site answered HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

/** Our row → the upsert's JSON: numbers as numbers, every key the upsert reads present. */
export function upsertRow(row) {
  const num = (text) => (text === null || text === undefined ? null : Number(text));
  return {
    source: row.source,
    sourceCode: row.sourceCode,
    name: row.name,
    gtin: null,
    energyKcalPer100g: num(row.energyKcalPer100g),
    proteinPer100g: num(row.proteinPer100g),
    fatPer100g: num(row.fatPer100g),
    carbohydratePer100g: num(row.carbohydratePer100g),
    fetchedAt: row.fetchedAt,
    nutriscoreGrade: null,
    verification: null,
    aliases: null,
    brand: null,
    facts: null,
    category: null,
    micronutrients: null,
  };
}

/** Base64 keeps every product character out of the SQL text; the same pattern as the food catalog import. */
export function upsert(databaseUrl, rows) {
  const data = Buffer.from(JSON.stringify(rows), 'utf8').toString('base64');
  const sql = `select private.food_catalog_upsert(convert_from(decode('${data}', 'base64'), 'UTF8')::jsonb);`;
  return psqlNumber(databaseUrl, sql);
}

/**
 * Runs one chain. `fetcher`, `wait` and `write` are injectable for tests. Returns the counts; never a product value.
 */
export async function run({
  chain,
  dryRun = false,
  remove = false,
  offset = 0,
  limit = DEFAULT_LIMIT,
  databaseUrl,
  fetcher = fetch,
  wait = pause,
  write = upsert,
  counts = {},
}) {
  const config = CHAINS[chain];
  if (!config) throw new ImportError('the chain is not known');
  if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 5000)
    throw new ImportError('offset and limit must be whole numbers in range');
  if (!dryRun && !databaseUrl) throw new ImportError('REPS_DB_URL is needed without --dry-run');
  Object.assign(counts, { chain, listed: 0, requested: 0, robotsSkipped: 0, skipped: {}, kept: 0, written: 0 });

  if (remove) {
    const sql = `select count(*) from public.food_catalog_products where source = '${config.source}';`;
    if (dryRun) counts.wouldRemove = databaseUrl ? await psqlNumber(databaseUrl, sql) : null;
    else
      counts.removed = await psqlNumber(
        databaseUrl,
        `select count(*) from (delete from public.food_catalog_products where source = '${config.source}' returning 1) d;`,
      );
    return counts;
  }

  const urls = [];
  for (const file of config.sitemaps) {
    const xml = await fetchPublic(`${config.origin}${file}`, { fetcher });
    if (!xml) throw new ImportError('a sitemap file is missing; stopped');
    urls.push(...parseSitemap(gunzipSync(xml).toString('utf8')));
  }
  const paths = productPaths(urls);
  counts.listed = paths.length;
  if (paths.length < 100) throw new ImportError('the sitemap lists too few products; stopped');

  const robotsBytes = await fetchPublic(`${config.origin}/robots.txt`, { fetcher });
  const robotsTxt = robotsBytes ? robotsBytes.toString('utf8') : '';
  const fetchedAt = new Date().toISOString();
  const batch = [];
  const flush = async () => {
    if (!batch.length) return;
    if (!dryRun) counts.written += await write(databaseUrl, batch.splice(0).map(upsertRow));
    else batch.length = 0;
  };

  const slice = paths.slice(offset, offset + limit);
  let first = true;
  for (const path of slice) {
    if (!isAllowed(path, robotsTxt)) {
      counts.robotsSkipped += 1;
      continue;
    }
    if (!first) await wait(DELAY_MS);
    first = false;
    counts.requested += 1;
    const bytes = await fetchPublic(`${config.origin}${path}`, { fetcher });
    if (!bytes) {
      counts.skipped.notFound = (counts.skipped.notFound ?? 0) + 1;
      continue;
    }
    const result = config.map(bytes.toString('utf8'), `${config.origin}${path}`, fetchedAt);
    if (result.skip) {
      counts.skipped[result.skip] = (counts.skipped[result.skip] ?? 0) + 1;
      continue;
    }
    counts.kept += 1;
    batch.push(result.row);
    if (batch.length >= BATCH_SIZE) await flush();
  }
  await flush();
  return counts;
}

async function main(argv = process.argv.slice(2), env = process.env) {
  const args = new Map();
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--dry-run' || argv[i] === '--remove') args.set(argv[i], true);
    else if (argv[i] === '--chain' || argv[i] === '--offset' || argv[i] === '--limit')
      args.set(argv[i], argv[(i += 1)]);
    else throw new ImportError(`unknown argument ${argv[i]}`);
  }
  const counts = await run({
    chain: args.get('--chain'),
    dryRun: args.has('--dry-run'),
    remove: args.has('--remove'),
    offset: Number(args.get('--offset') ?? 0),
    limit: args.has('--limit') ? Number(args.get('--limit')) : DEFAULT_LIMIT,
    databaseUrl: env.REPS_DB_URL,
  });
  console.log(JSON.stringify(counts));
}

if (isMain(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof ImportError ? error.message : 'the import failed');
    process.exitCode = 1;
  });
}

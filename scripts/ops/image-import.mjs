// Shared by the image importers: download a pinned file, check it, shrink it to WebP and hand it to the database.
// Needs ImageMagick (`convert`); the converter never receives the database URL.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ImportError, parserEnv } from './import-food-catalog.mjs';
import { psqlNumber } from './psql.mjs';

const BATCH = 25;
const PAUSE_MS = 1000;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** A slow or refusing host is asked again, waiting longer each time. */
export async function download(url, fetcher = fetch, pause = PAUSE_MS) {
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetcher(url, { headers: { 'user-agent': 'Reps-catalog-import/1.0' }, redirect: 'error' });
    if (response.ok) return Buffer.from(await response.arrayBuffer());
    if (attempt === 6 || (response.status !== 429 && response.status < 500))
      throw new ImportError(`a download answered HTTP ${response.status}`);
    await wait(pause * 2 ** attempt);
  }
}

export function shrink(bytes, size) {
  const directory = mkdtempSync(join(tmpdir(), 'reps-image-'));
  try {
    const input = join(directory, 'in');
    const output = join(directory, 'out.webp');
    writeFileSync(input, bytes);
    execFileSync('convert', [input, '-resize', `${size}x${size}>`, '-strip', '-quality', '80', output], {
      env: parserEnv(),
      stdio: ['ignore', 'ignore', 'pipe'],
      timeout: 60_000,
    });
    return readFileSync(output);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

/** `loader` is the database function that takes a JSON array of rows with base64 `bytes`. */
export function store(databaseUrl, loader, rows) {
  let written = 0;
  for (let i = 0; i < rows.length; i += BATCH) {
    const data = Buffer.from(JSON.stringify(rows.slice(i, i + BATCH)), 'utf8').toString('base64');
    const sql = `select private.${loader}(convert_from(decode('${data}', 'base64'), 'UTF8')::jsonb);`;
    written += psqlNumber(databaseUrl, sql);
  }
  return written;
}

/**
 * Removes the images of the loaded sources that are no longer in the full set, so a picture dropped from the pinned data
 * file (licence or content) is not served. Call it only after every batch of `rows` was stored. `table` is a constant.
 */
export function prune(databaseUrl, table, rows) {
  if (!rows.length) return 0;
  const keys = rows.map(({ source, sourceCode, position }) => ({ source, sourceCode, position }));
  const data = Buffer.from(JSON.stringify(keys), 'utf8').toString('base64');
  return psqlNumber(
    databaseUrl,
    `with kept as (select * from jsonb_to_recordset(convert_from(decode('${data}', 'base64'), 'UTF8')::jsonb)
       as k(source text, "sourceCode" text, position integer)),
     gone as (delete from public.${table} i where i.source in (select source from kept)
       and not exists (select 1 from kept k where k.source = i.source and k."sourceCode" = i.source_code
         and k.position = i.position) returning 1)
     select count(*) from gone;`,
  );
}

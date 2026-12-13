#!/usr/bin/env node
// Bundle size report for S4 (T-201, QG-18; G-015): the size of every file in the build's assets folder, raw and
// gzip, keyed by its name without the content hash, and a comparison with the report of the previous `main` build.
// Each chunk says whether index.html loads it at start (the entry script, its preloads and the style sheet) or it loads
// on demand (a route chunk, the backend SDK chunk; G-092), and the start chunks have their own total.
// Report only: QG-18 sets no size budget until a decision record cites a measured baseline (D-604), so no difference
// fails the build. Exit 0 unless the arguments are wrong or the build folder cannot be read.
// Usage:
//   node scripts/ci/bundle-size.mjs report <assets dir> <out.json>
//   node scripts/ci/bundle-size.mjs compare <current.json> <previous.json>   (a missing previous file is reported)
// The comparison is written as Markdown to stdout and, in CI, to $GITHUB_STEP_SUMMARY.
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

/** `index-C0HgP8Gn.js` → `index.js`: the content hash changes with every build, the chunk name does not. */
export function sizeKey(file) {
  return file.replace(/-[A-Za-z0-9_-]{8}(?=\.[a-z0-9]+$)/, '');
}

/** The asset file names index.html loads at start: `src` and `href` values under `assets/` (script, preload, CSS). */
export function startFiles(html) {
  return [...html.matchAll(/(?:src|href)="[^"]*\/assets\/([^"/]+)"/g)].map((m) => m[1]);
}

const sum = (list) =>
  list.reduce((s, c) => ({ bytes: s.bytes + c.bytes, gzip: s.gzip + c.gzip }), { bytes: 0, gzip: 0 });

/**
 * The report of a list of files ({ file, bytes, gzip }), one entry per hash-free name; a repeated name gets `#n`.
 * `start` names the files index.html loads at start; they are marked and totalled apart.
 */
export function buildReport(files, start = []) {
  const atStart = new Set(start);
  /** @type {Record<string, { file: string; bytes: number; gzip: number; start: boolean }>} */
  const chunks = {};
  for (const f of [...files].sort((a, b) => a.file.localeCompare(b.file))) {
    let key = sizeKey(f.file);
    for (let n = 2; key in chunks; n += 1) key = `${sizeKey(f.file)}#${n}`;
    chunks[key] = { file: f.file, bytes: f.bytes, gzip: f.gzip, start: atStart.has(f.file) };
  }
  const all = Object.values(chunks);
  return { chunks, total: sum(all), start: sum(all.filter((c) => c.start)) };
}

/** Measures the assets folder; the start files come from the index.html beside it, when there is one. */
export function measure(dir) {
  const html = join(dir, '..', 'index.html');
  return buildReport(
    readdirSync(dir)
      .filter((name) => statSync(join(dir, name)).isFile())
      .map((name) => {
        const body = readFileSync(join(dir, name));
        return { file: name, bytes: body.length, gzip: gzipSync(body).length };
      }),
    existsSync(html) ? startFiles(readFileSync(html, 'utf8')) : [],
  );
}

/** One row per chunk in either report: previous and current bytes (null when absent) and the difference. */
export function compareReports(current, previous) {
  const keys = [...new Set([...Object.keys(current.chunks), ...Object.keys(previous?.chunks ?? {})])].sort();
  const row = (key, now, before) => ({
    key,
    previous: before ?? null,
    current: now ?? null,
    delta: now !== undefined && before !== undefined ? now - before : null,
  });
  return {
    rows: keys.map((k) => ({
      ...row(k, current.chunks[k]?.bytes, previous?.chunks[k]?.bytes),
      gzip: row(k, current.chunks[k]?.gzip, previous?.chunks[k]?.gzip),
    })),
    total: {
      ...row('total', current.total.bytes, previous?.total.bytes),
      gzip: row('total', current.total.gzip, previous?.total.gzip),
    },
    // A report written before G-092 has no start total: its side is shown as absent.
    start: {
      ...row('start', current.start?.bytes, previous?.start?.bytes),
      gzip: row('start', current.start?.gzip, previous?.start?.gzip),
    },
    startKeys: Object.keys(current.chunks).filter((k) => current.chunks[k]?.start),
  };
}

const num = (n) => (n === null ? '—' : String(n));
/** `+100 (+10.0 %)`, `-5 (-2.0 %)`, `0 (0.0 %)`; `—` when the chunk is in one report only. */
const change = (delta, before) => {
  if (delta === null) return '—';
  const sign = delta > 0 ? '+' : '';
  return before ? `${sign}${delta} (${sign}${((delta / before) * 100).toFixed(1)} %)` : `${sign}${delta}`;
};

export function formatComparison(comparison, hasPrevious) {
  const lines = ['## Bundle size (T-201, report only, QG-18)', ''];
  lines.push(
    hasPrevious
      ? 'Compared with the size report of the last `main` build that kept one. No size budget is set (QG-18, D-604).'
      : 'No size report of a previous `main` build was found: sizes only. No size budget is set (QG-18, D-604).',
    '',
    '`(start)` marks a file index.html loads at start; every other chunk loads on demand (a route, the backend SDK).',
    '',
    '| Chunk | Previous bytes | Bytes | Change | Previous gzip | Gzip | Gzip change |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
  );
  const start = new Set(comparison.startKeys ?? []);
  const label = (r) => {
    if (r === comparison.total) return '**total**';
    if (r === comparison.start) return '**at start**';
    return `\`${r.key}\`${start.has(r.key) ? ' (start)' : ''}`;
  };
  for (const r of [...comparison.rows, comparison.total, ...(comparison.start ? [comparison.start] : [])]) {
    const name = label(r);
    lines.push(
      `| ${name} | ${num(r.previous)} | ${num(r.current)} | ${change(r.delta, r.previous)} | ` +
        `${num(r.gzip.previous)} | ${num(r.gzip.current)} | ${change(r.gzip.delta, r.gzip.previous)} |`,
    );
  }
  return lines.join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [command, first, second] = process.argv.slice(2);
  if (command === 'report' && first && second) {
    if (!existsSync(first)) {
      console.error(`bundle-size: no build folder at ${first}`);
      process.exit(1);
    }
    const report = measure(first);
    mkdirSync(dirname(second), { recursive: true });
    writeFileSync(second, `${JSON.stringify(report, null, 2)}\n`);
    console.log(
      `bundle-size: ${Object.keys(report.chunks).length} files, ${report.total.bytes} bytes ` +
        `(${report.start.bytes} at start) written to ${second}`,
    );
  } else if (command === 'compare' && first && second) {
    const current = JSON.parse(readFileSync(first, 'utf8'));
    const previous = existsSync(second) ? JSON.parse(readFileSync(second, 'utf8')) : null;
    const md = `${formatComparison(compareReports(current, previous), previous !== null)}\n`;
    process.stdout.write(md);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  } else {
    console.error('usage: bundle-size.mjs report <assets dir> <out.json> | compare <current.json> <previous.json>');
    process.exit(2);
  }
}

// T-201 (QG-18, G-015, G-137): the S4 bundle size report, its comparison with the previous `main` build (a report: it
// never fails) and the hard start budget of D-481; these tests prove the keys, the differences, the text and the limit.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import {
  buildReport,
  checkBudget,
  compareReports,
  formatBudget,
  formatComparison,
  measure,
  sizeKey,
  START_GZIP_BASELINE,
  START_GZIP_BUDGET,
  startFiles,
} from '../../scripts/ci/bundle-size.mjs';

const report = (entries: [string, number, number][]) =>
  buildReport(entries.map(([file, bytes, gzip]) => ({ file, bytes, gzip })));

describe('bundle size report (T-201)', () => {
  test('P: the content hash is dropped from the key, so a chunk keeps its name across builds', () => {
    expect(sizeKey('index-C0HgP8Gn.js')).toBe('index.js');
    expect(sizeKey('index-CRtwxScg.css')).toBe('index.css');
    expect(sizeKey('trainer-shared-Ab_9-xYz.js')).toBe('trainer-shared.js');
    expect(sizeKey('favicon.svg')).toBe('favicon.svg');
  });

  test('P: a report holds every file and the totals; a repeated name is kept apart', () => {
    const r = report([
      ['index-AAAAAAAA.js', 100, 40],
      ['index-BBBBBBBB.js', 50, 20],
      ['index-CCCCCCCC.css', 10, 5],
    ]);
    expect(Object.keys(r.chunks).sort()).toEqual(['index.css', 'index.js', 'index.js#2']);
    expect(r.total).toEqual({ bytes: 160, gzip: 65 });
  });

  test('P: measure reads raw and gzip sizes from a folder', () => {
    const dir = mkdtempSync(join(tmpdir(), 'reps-bundle-'));
    writeFileSync(join(dir, 'index-AAAAAAAA.js'), 'x'.repeat(1000));
    const r = measure(dir);
    expect(r.chunks['index.js']?.bytes).toBe(1000);
    expect(r.chunks['index.js']?.gzip).toBeGreaterThan(0);
    expect(r.chunks['index.js']?.gzip).toBeLessThan(1000);
  });

  test('P: the comparison gives each chunk its previous size, its size and the difference', () => {
    const before = report([
      ['index-AAAAAAAA.js', 1000, 400],
      ['old-AAAAAAAA.js', 50, 30],
    ]);
    const now = report([
      ['index-BBBBBBBB.js', 1100, 420],
      ['new-BBBBBBBB.js', 70, 35],
    ]);
    const c = compareReports(now, before);
    expect(c.rows.map((r) => [r.key, r.previous, r.current, r.delta])).toEqual([
      ['index.js', 1000, 1100, 100],
      ['new.js', null, 70, null],
      ['old.js', 50, null, null],
    ]);
    expect([c.total.previous, c.total.current, c.total.delta]).toEqual([1050, 1170, 120]);
    expect(c.total.gzip.delta).toBe(25);
    const md = formatComparison(c, true);
    expect(md).toContain('| `index.js` | 1000 | 1100 | +100 (+10.0 %) | 400 | 420 | +20 (+5.0 %) |');
    expect(md).toContain('| `old.js` | 50 | — | — | 30 | — | — |');
    expect(md).toContain('hard gzip budget of 197057 bytes (QG-18, D-481, D-734, D-735)');
  });

  test('P: a smaller chunk shows a negative change', () => {
    const c = compareReports(report([['index-BBBBBBBB.js', 980, 390]]), report([['index-AAAAAAAA.js', 1000, 400]]));
    expect(formatComparison(c, true)).toContain(
      '| `index.js` | 1000 | 980 | -20 (-2.0 %) | 400 | 390 | -10 (-2.5 %) |',
    );
  });

  test('N: with no previous report the sizes are listed without a difference, and nothing fails', () => {
    const now = report([['index-BBBBBBBB.js', 1100, 420]]);
    const md = formatComparison(compareReports(now, null), false);
    expect(md).toContain('No size report of a previous `main` build was found');
    expect(md).toContain('| `index.js` | — | 1100 | — | — | 420 | — |');
  });

  test('P: the files index.html loads at start are its entry script, preloads and style sheet (G-092)', () => {
    const html = [
      '<link rel="manifest" href="/REPS/manifest.webmanifest" />',
      '<script type="module" crossorigin src="/REPS/assets/index-AAAAAAAA.js"></script>',
      '<link rel="modulepreload" crossorigin href="/REPS/assets/rolldown-runtime-BBBBBBBB.js">',
      '<link rel="stylesheet" crossorigin href="/REPS/assets/index-CCCCCCCC.css">',
    ].join('\n');
    expect(startFiles(html).sort()).toEqual([
      'index-AAAAAAAA.js',
      'index-CCCCCCCC.css',
      'rolldown-runtime-BBBBBBBB.js',
    ]);
  });

  test('P: each chunk says whether it loads at start, and the start chunks have their own total (G-092)', () => {
    const r = buildReport(
      [
        { file: 'index-AAAAAAAA.js', bytes: 100, gzip: 40 },
        { file: 'index-CCCCCCCC.css', bytes: 10, gzip: 5 },
        { file: 'screens-food-DDDDDDDD.js', bytes: 30, gzip: 12 },
      ],
      ['index-AAAAAAAA.js', 'index-CCCCCCCC.css'],
    );
    expect(r.chunks['index.js']?.start).toBe(true);
    expect(r.chunks['screens-food.js']?.start).toBe(false);
    expect(r.start).toEqual({ bytes: 110, gzip: 45 });
    expect(r.total).toEqual({ bytes: 140, gzip: 57 });
  });

  test('P: measure marks the start files from the index.html beside the assets folder (G-092)', () => {
    const root = mkdtempSync(join(tmpdir(), 'reps-bundle-'));
    const dir = join(root, 'assets');
    mkdirSync(dir);
    writeFileSync(join(dir, 'index-AAAAAAAA.js'), 'x'.repeat(100));
    writeFileSync(join(dir, 'screens-food-DDDDDDDD.js'), 'y'.repeat(50));
    writeFileSync(join(root, 'index.html'), '<script type="module" src="/REPS/assets/index-AAAAAAAA.js"></script>');
    const r = measure(dir);
    expect(r.chunks['index.js']?.start).toBe(true);
    expect(r.chunks['screens-food.js']?.start).toBe(false);
    expect(r.start.bytes).toBe(100);
  });

  test('P: the comparison marks start chunks and adds an at-start total; an older report has none (G-092)', () => {
    // A report written before G-092 has no `start` total.
    const old = report([['index-AAAAAAAA.js', 1000, 400]]);
    const before = { chunks: old.chunks, total: old.total };
    const now = buildReport(
      [
        { file: 'index-BBBBBBBB.js', bytes: 600, gzip: 250 },
        { file: 'screens-food-BBBBBBBB.js', bytes: 300, gzip: 120 },
      ],
      ['index-BBBBBBBB.js'],
    );
    const md = formatComparison(compareReports(now, before), true);
    expect(md).toContain('| `index.js` (start) | 1000 | 600 | -400 (-40.0 %) | 400 | 250 | -150 (-37.5 %) |');
    expect(md).toContain('| `screens-food.js` | — | 300 | — | — | 120 | — |');
    expect(md).toContain('| **at start** | — | 600 | — | — | 250 | — |');
  });

  test('P: the start budget is the PR #94 baseline plus 10 %, plus 10 % again, plus 50 % (D-481, D-734, D-735)', () => {
    expect(START_GZIP_BASELINE).toBe(108_572);
    expect(START_GZIP_BUDGET).toBe(197_057);
  });

  test('P/N: the start JavaScript passes at the budget and fails one byte above it; CSS and route chunks do not count', () => {
    const at = (gzip: number) =>
      buildReport(
        [
          { file: 'index-AAAAAAAA.js', bytes: 1, gzip },
          { file: 'index-AAAAAAAA.css', bytes: 1, gzip: 9_999 },
          { file: 'screens-food-AAAAAAAA.js', bytes: 1, gzip: 99_999 },
        ],
        ['index-AAAAAAAA.js', 'index-AAAAAAAA.css'],
      );
    expect(checkBudget(at(START_GZIP_BUDGET))).toMatchObject({ ok: true, gzip: START_GZIP_BUDGET });
    const over = checkBudget(at(START_GZIP_BUDGET + 1));
    expect(over.ok).toBe(false);
    expect(formatBudget(over)).toContain('OVER BUDGET');
  });

  test('N: a report with no start script fails the budget instead of passing it empty', () => {
    const none = checkBudget(report([['index-AAAAAAAA.js', 100, 40]]));
    expect(none.ok).toBe(false);
    expect(formatBudget(none)).toContain('cannot be checked');
  });
});

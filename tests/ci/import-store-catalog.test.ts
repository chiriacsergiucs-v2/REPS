// Store catalog import (docs/superpowers/specs/2027-01-01-store-catalog-import-design.md): the Mega Image page mapper,
// the sitemap and robots reading, and the run's pacing, refusals and counts. No network and no database.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { describe, expect, test } from 'vitest';
import { mapMegaImagePage, nutrientsOf } from '../../scripts/ops/store-catalog/mega-image.mjs';
import {
  ImportError,
  isAllowed,
  parseSitemap,
  productPaths,
  run as runImport,
} from '../../scripts/ops/import-store-catalog.mjs';

type Counts = {
  listed: number;
  requested: number;
  robotsSkipped: number;
  kept: number;
  written: number;
  skipped: Record<string, number>;
};
// The script is plain JavaScript: its options are typed here, once, for the tests.
const run = runImport as unknown as (options: Record<string, unknown>) => Promise<Counts>;

const fixture = readFileSync('tests/fixtures/mega-image-page.html', 'utf8');
const url =
  'https://www.mega-image.ro/Dulciuri-si-snacks/Napolitane-biscuiti-si-prajituri/Napolitane/Napolitana-cu-ciocolata-Choco-Wafer-30g/p/98966';
const FETCHED = '2027-01-01T00:00:00.000Z';

describe('Mega Image page mapper', () => {
  test('maps a page that states energy to a name-only row, values as the page states them', () => {
    const result = mapMegaImagePage(fixture, url, FETCHED);
    expect(result).toMatchObject({
      row: {
        source: 'mega_image',
        sourceCode: '98966',
        gtin: null,
        energyKcalPer100g: '540',
        proteinPer100g: '6.7',
        fatPer100g: '31',
        carbohydratePer100g: '56.5',
        fetchedAt: FETCHED,
      },
    });
    expect(result).toHaveProperty('row.name', expect.stringContaining('Choco Wafer'));
  });

  test('skips a page that states no energy; never stores zero (BR-008)', () => {
    expect(mapMegaImagePage('<h1>Produs</h1><p>fără valori</p>', url, FETCHED)).toEqual({ skip: 'noEnergy' });
  });

  test('skips a page with no name', () => {
    expect(mapMegaImagePage(fixture.replace(/<h1[\s\S]*?<\/h1>/, ''), url, FETCHED)).toEqual({ skip: 'noName' });
  });

  test('reads the nutrition cells and ignores a macro above 100 g', () => {
    const html =
      '<table><tr><td>Grasimi</td><td>120 g/100 g</td></tr><tr><td>Valoare energetica kcal</td><td>200 kcal/100 g</td></tr></table>';
    expect(nutrientsOf(html)).toEqual({ energy: 200, fat: 120 });
  });
});

describe('sitemap and robots', () => {
  test('parseSitemap reads every loc', () => {
    expect(
      parseSitemap('<urlset><url><loc>https://a.ro/p/1</loc></url><url><loc> https://a.ro/p/2 </loc></url></urlset>'),
    ).toEqual(['https://a.ro/p/1', 'https://a.ro/p/2']);
  });

  test('productPaths keeps each product address once', () => {
    expect(productPaths(['https://a.ro/x/p/1', 'https://a.ro/x/p/1', 'https://a.ro/category/fructe'])).toEqual([
      '/x/p/1',
    ]);
  });

  test('isAllowed refuses a path robots.txt disallows for every crawler', () => {
    const robots = 'User-agent: *\nDisallow: /auth/\nDisallow: */init-sso\n';
    expect(isAllowed('/auth/login', robots)).toBe(false);
    expect(isAllowed('/Lapte/Lapte-1l/p/5', robots)).toBe(true);
    expect(isAllowed('/x/init-sso', robots)).toBe(false);
  });

  test('isAllowed ignores the groups of other crawlers', () => {
    expect(isAllowed('/secret/p/1', 'User-agent: Googlebot\nDisallow: /secret/\n')).toBe(true);
  });
});

function site(pages: Record<string, { status: number; body?: string | Buffer }>) {
  const calls: string[] = [];
  const fetcher = async (input: string | URL) => {
    const target = String(input);
    calls.push(target);
    const hit = pages[new URL(target).pathname] ?? { status: 404 };
    const body = hit.body ?? '';
    return new Response(typeof body === 'string' ? body : new Uint8Array(body), { status: hit.status });
  };
  return { fetcher: fetcher as unknown as typeof fetch, calls };
}

const products = Array.from({ length: 120 }, (_, i) => `https://www.mega-image.ro/cat/p/${1000 + i}`);
const sitemaps = {
  '/sitemap/delhaizesitemap-0.xml.gz': {
    status: 200,
    body: gzipSync(`<urlset>${products.map((u) => `<url><loc>${u}</loc></url>`).join('')}</urlset>`),
  },
  '/sitemap/delhaizesitemap-1.xml.gz': { status: 200, body: gzipSync('<urlset></urlset>') },
  '/sitemap/delhaizesitemap-2.xml.gz': { status: 200, body: gzipSync('<urlset></urlset>') },
  '/robots.txt': { status: 200, body: 'User-agent: *\nDisallow: /auth/\n' },
};

describe('run', () => {
  test('counts and writes only pages that state energy; waits one second between requests', async () => {
    const written: unknown[] = [];
    const waits: number[] = [];
    const { fetcher } = site({
      ...sitemaps,
      '/cat/p/1000': { status: 200, body: fixture },
    });
    const counts = await run({
      chain: 'mega_image',
      limit: 2,
      fetcher,
      wait: async (ms: number) => {
        waits.push(ms);
      },
      write: async (_db: unknown, rows: unknown[]) => {
        written.push(...rows);
        return rows.length;
      },
      databaseUrl: 'postgres://x',
    });
    expect(counts).toMatchObject({ listed: 120, requested: 2, kept: 1, written: 1 });
    expect(counts.skipped).toEqual({ notFound: 1 });
    expect(waits).toEqual([1000]);
    expect(written).toHaveLength(1);
  });

  test('stops at once on a refusal', async () => {
    const { fetcher } = site({ ...sitemaps, '/cat/p/1000': { status: 429 } });
    await expect(run({ chain: 'mega_image', limit: 5, fetcher, wait: async () => {}, dryRun: true })).rejects.toThrow(
      ImportError,
    );
  });

  test('a dry run writes nothing', async () => {
    const { fetcher } = site({ ...sitemaps, '/cat/p/1000': { status: 200, body: fixture } });
    let writes = 0;
    const counts = await run({
      chain: 'mega_image',
      limit: 1,
      dryRun: true,
      fetcher,
      wait: async () => {},
      write: async () => {
        writes += 1;
        return 0;
      },
    });
    expect(writes).toBe(0);
    expect(counts.kept).toBe(1);
  });

  test('an unknown chain is refused', async () => {
    await expect(run({ chain: 'nope', dryRun: true })).rejects.toThrow(ImportError);
  });
});

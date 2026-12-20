// T-201 (QG-18, G-012, G-092): what the app loads at start. The backend SDK's realtime, storage and functions clients
// are not in the start chunks (only auth and REST are used; the SDK loads in its own chunk through the one network door,
// EN-5), and each domain's screens load in their own route chunk (G-123). The start JavaScript stays within the gzip
// budget of D-481 (G-137); S4 also checks it on the shipped build (`bundle-size.mjs budget`).
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { checkBudget, measure, START_GZIP_BUDGET } from '../../scripts/ci/bundle-size.mjs';
import { buildApp, scripts, startFiles, startScripts } from './build.ts';

// Strings only the SDK's realtime, storage and functions clients carry.
const SDK_EXTRAS = ['phx_join', 'realtime/v1', 'storage/v1', 'functions/v1'];
// The route modules loaded on demand (apps/web/src/app/screens-*.tsx), by chunk name without the content hash.
const ROUTE_CHUNKS = ['screens-food', 'screens-strength', 'screens-coaching', 'screens-transfer'];

const chunkName = (file: string) => file.replace(/^assets\//, '').replace(/-[A-Za-z0-9_-]{8}\.js$/, '');

describe('T-201 start chunks and route chunks', () => {
  test('T-201 the start chunks carry no realtime, storage or functions client; the SDK is still in the build', async () => {
    const built = await buildApp({ env: { VITE_BACKEND_URL: 'https://abcdefghijklmnop.supabase.co' } });
    const start = startScripts(built);
    expect(start.length).toBeGreaterThan(0);
    for (const marker of SDK_EXTRAS) expect(start.includes(marker), `${marker} at start`).toBe(false);
    expect(scripts(built)).toContain('phx_join');
  });

  test('T-201 each domain screen module is its own chunk, not loaded at start', async () => {
    const built = await buildApp();
    const start = new Set(startFiles(built));
    const js = Object.keys(built.files).filter((f) => f.startsWith('assets/') && f.endsWith('.js'));
    for (const name of ROUTE_CHUNKS) {
      const file = js.find((f) => chunkName(f) === name);
      expect(file, `${name} chunk`).toBeDefined();
      expect(start.has(file ?? ''), `${name} loaded at start`).toBe(false);
    }
  });
  // G-123: the domain screens are tree-shaken out of the start chunk (apps/web/package.json `sideEffects: ["*.css"]`, so a screen
  // module nothing at start uses is dropped, not kept for its CSS import). Before: the route chunks held 1 to 11 kB of
  // composition code and the start chunk 440.8 kB; after: 22 to 44 kB of screens in them and 337.4 kB at start. No size
  // budget in this test (the start budget is the next test, D-481): the check is that each route chunk carries its screens.
  test('T-201 each route chunk holds its domain screens, not only the composition code (G-123)', async () => {
    const built = await buildApp();
    for (const name of ROUTE_CHUNKS) {
      const file = Object.keys(built.files).find((f) => f.startsWith('assets/') && chunkName(f) === name);
      expect(file, `${name} chunk`).toBeDefined();
      expect(Buffer.byteLength(built.files[file ?? ''] ?? ''), `${name} bytes`).toBeGreaterThan(15_000);
    }
  });

  test('T-201 the start JavaScript is within the gzip budget of D-481 (G-137)', async () => {
    const built = await buildApp();
    const result = checkBudget(measure(join(built.dir, 'assets')));
    expect(result.files.length).toBeGreaterThan(0);
    expect(result.gzip, `start gzip ${result.gzip} of ${START_GZIP_BUDGET}`).toBeLessThanOrEqual(START_GZIP_BUDGET);
  });
});

describe('T-201 the activity adapter stays out of the start chunk (Task 88, D-481)', () => {
  test('T-201 the start chunks do not contain the activity adapter while the build does', async () => {
    const built = await buildApp();
    expect(startScripts(built)).not.toContain('strength_log_activity');
    expect(scripts(built)).toContain('strength_log_activity');
  });
});

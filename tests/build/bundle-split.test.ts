// T-201 (QG-18, G-012, G-092): what the app loads at start. The backend SDK's realtime, storage and functions clients
// are not in the start chunks (only auth and REST are used; the SDK loads in its own chunk through the one network door,
// EN-5), and each domain's screens load in their own route chunk. Report only: no size budget (D-604).
import { describe, expect, test } from 'vitest';
import { buildApp, scripts, startFiles, startScripts } from './build.ts';

// Strings only the SDK's realtime, storage and functions clients carry.
const SDK_EXTRAS = ['phx_join', 'realtime/v1', 'storage/v1', 'functions/v1'];
// The route modules loaded on demand (src/app/screens-*.tsx), by chunk name without the content hash.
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
});

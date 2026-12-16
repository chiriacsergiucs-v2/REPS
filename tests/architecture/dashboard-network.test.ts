// WS-T-04-05 (D-WS-59, G-119): the plan dashboard has its own network door. fetch, XMLHttpRequest, WebSocket,
// sendBeacon, EventSource and the backend SDK appear only in docs/research/dashboard/app/src/network.ts, with the
// same rule EN-5 applies to apps/web/src/platform/backend. Proven first on synthetic violations; the lint half lints fixtures
// with the repository's real ESLint config, with a negative control inside the adapter.
import { ESLint } from 'eslint';
import { describe, expect, test } from 'vitest';
import { checkNetwork } from './rules.ts';
import { readTree } from './source.ts';

const ROOT = 'docs/research/dashboard/app/src';
const DOOR = `${ROOT}/network.ts`;
const check = (tree: Record<string, string>) => checkNetwork(tree, DOOR, 'D-WS-59');

describe('WS-T-04-05 dashboard network adapter', () => {
  test('WS-T-04-05 each network API and the SDK outside the adapter is found', () => {
    const tree = {
      [`${ROOT}/data.ts`]: "await fetch('/data/plan.json');",
      [`${ROOT}/views/a.tsx`]: "new WebSocket('wss://x');",
      [`${ROOT}/b.ts`]: "navigator.sendBeacon('/x');",
      [`${ROOT}/c.ts`]: 'new XMLHttpRequest();',
      [`${ROOT}/d.ts`]: "new EventSource('/x');",
      [`${ROOT}/network.tsx`]: "await fetch('/x');",
      [`${ROOT}/planningGateway.ts`]: "const { createClient } = await import('@supabase/supabase-js');",
      [`${ROOT}/types.ts`]: "import type { SupabaseClient } from '@supabase/supabase-js';",
    };
    const found = check(tree);
    expect(found.every((v) => v.rule === 'D-WS-59')).toBe(true);
    expect(found.map((v) => v.detail.split(':')[0])).toEqual([
      `${ROOT}/data.ts`,
      `${ROOT}/views/a.tsx`,
      `${ROOT}/b.ts`,
      `${ROOT}/c.ts`,
      `${ROOT}/d.ts`,
      `${ROOT}/network.tsx`,
      `${ROOT}/planningGateway.ts imports '@supabase/supabase-js'`,
      `${ROOT}/types.ts imports '@supabase/supabase-js'`,
    ]);
  });

  test('WS-T-04-05 the same code inside the adapter passes', () => {
    expect(check({ [DOOR]: "import { createClient } from '@supabase/supabase-js';\nawait fetch('/x');" })).toEqual([]);
  });

  test('WS-T-04-05 the real dashboard uses no network API outside the adapter', () => {
    expect(check(readTree(ROOT))).toEqual([]);
  });
});

describe('WS-T-04-05 lint half', () => {
  const eslint = new ESLint({ cwd: process.cwd() });
  async function networkMessages(code: string, file: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath: file });
    expect(result?.messages.filter((m) => m.fatal)).toEqual([]);
    return (result?.messages ?? []).filter((m) => /D-WS-59/.test(m.message)).map((m) => m.message);
  }
  const code = [
    "export const a = () => fetch('/x');",
    "export const b = () => window.fetch('/x');",
    "export const c = () => new WebSocket('wss://x');",
    "export const d = () => navigator.sendBeacon('/x');",
  ].join('\n');

  test('WS-T-04-05 network APIs in dashboard code are lint errors', async () => {
    expect(await networkMessages(code, `${ROOT}/views/x-network-fixture.tsx`)).toHaveLength(4);
  });

  test('WS-T-04-05 the adapter itself is allowed (negative control)', async () => {
    expect(await networkMessages(code, DOOR)).toEqual([]);
  });
});

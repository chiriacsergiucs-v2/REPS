// WS-T-04-05 (D-WS-59, G-119): the plan dashboard has its own network door. fetch, XMLHttpRequest, WebSocket,
// sendBeacon, EventSource and the backend SDK appear only in docs/research/dashboard/app/src/network.ts, with the
// same rule EN-5 applies to src/platform/backend. Proven first on synthetic violations.
import { describe, expect, test } from 'vitest';
import { checkNetwork } from './rules.ts';
import { readTree } from './source.ts';

const ROOT = 'docs/research/dashboard/app/src';
const DOOR = `${ROOT}/network.ts`;

describe('WS-T-04-05 dashboard network adapter', () => {
  test('WS-T-04-05 each network API and the SDK outside the adapter is found', () => {
    const tree = {
      [`${ROOT}/data.ts`]: "await fetch('/data/plan.json');",
      [`${ROOT}/views/a.tsx`]: "new WebSocket('wss://x');",
      [`${ROOT}/b.ts`]: "navigator.sendBeacon('/x');",
      [`${ROOT}/planningGateway.ts`]: "const { createClient } = await import('@supabase/supabase-js');",
    };
    expect(checkNetwork(tree, DOOR).map((v) => v.detail.split(':')[0])).toEqual([
      `${ROOT}/data.ts`,
      `${ROOT}/views/a.tsx`,
      `${ROOT}/b.ts`,
      `${ROOT}/planningGateway.ts imports '@supabase/supabase-js'`,
    ]);
  });

  test('WS-T-04-05 the same code inside the adapter passes', () => {
    const tree = { [DOOR]: "import { createClient } from '@supabase/supabase-js';\nawait fetch('/x');" };
    expect(checkNetwork(tree, DOOR)).toEqual([]);
  });

  test('WS-T-04-05 the real dashboard uses no network API outside the adapter', () => {
    expect(checkNetwork(readTree(ROOT), DOOR)).toEqual([]);
  });
});

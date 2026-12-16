// T-176 (EN-5; TH-025, TH-001): fetch, XMLHttpRequest, WebSocket, sendBeacon, EventSource and the backend SDK appear
// only under apps/web/src/platform/backend, the one network door. Proven first on synthetic violations.
import { describe, expect, test } from 'vitest';
import { checkNetwork } from './rules.ts';
import { readTree } from './source.ts';

describe('T-176 one network door', () => {
  test('T-176 each network API and the SDK outside apps/web/src/platform/backend is found', () => {
    const tree = {
      'apps/web/src/app/a.ts': "await fetch('/x');",
      'apps/web/src/app/b.ts': 'new XMLHttpRequest();',
      'apps/web/src/app/c.ts': "new WebSocket('wss://x');",
      'apps/web/src/app/d.ts': "navigator.sendBeacon('/x');",
      'apps/web/src/app/e.ts': "new EventSource('/x');",
      'apps/web/src/domains/food/data/f.ts': "import { createClient } from '@supabase/supabase-js';",
    };
    expect(checkNetwork(tree).map((v) => v.detail.split(':')[0])).toEqual([
      'apps/web/src/app/a.ts',
      'apps/web/src/app/b.ts',
      'apps/web/src/app/c.ts',
      'apps/web/src/app/d.ts',
      'apps/web/src/app/e.ts',
      "apps/web/src/domains/food/data/f.ts imports '@supabase/supabase-js'",
    ]);
  });

  test('T-176 the same code inside apps/web/src/platform/backend passes; comments do not count', () => {
    const tree = {
      'apps/web/src/platform/backend/client.ts':
        "import { createClient } from '@supabase/supabase-js';\nawait fetch('/x');",
      'apps/web/src/app/a.ts': '// fetch is never called here\n/* new WebSocket() */',
    };
    expect(checkNetwork(tree)).toEqual([]);
  });

  test('T-176 the real tree uses no network API outside the door', () => {
    expect(checkNetwork(readTree('apps/web/src'))).toEqual([]);
  });
});

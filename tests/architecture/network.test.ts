// T-176 (EN-5; TH-025, TH-001): fetch, XMLHttpRequest, WebSocket, sendBeacon, EventSource and the backend SDK appear
// only in packages/backend, the one network door (`@reps/backend`, ADR-032). Proven first on synthetic violations.
import { describe, expect, test } from 'vitest';
import { checkNetwork } from './rules.ts';
import { preparedWorkspaceTree } from './source.ts';

const real = preparedWorkspaceTree();

describe('T-176 one network door', () => {
  test('T-176 each network API and the SDK outside packages/backend is found', () => {
    const tree = {
      'apps/web/src/app/a.ts': "await fetch('/x');",
      'apps/web/src/app/b.ts': 'new XMLHttpRequest();',
      'apps/web/src/app/c.ts': "new WebSocket('wss://x');",
      'apps/web/src/app/d.ts': "navigator.sendBeacon('/x');",
      'apps/web/src/app/e.ts': "new EventSource('/x');",
      'packages/domain-food/src/data/f.ts': "import { createClient } from '@supabase/supabase-js';",
      'packages/shared/src/g.ts': "await fetch('/x');",
      'packages/device/src/h.ts': "navigator.sendBeacon('/x');",
      'packages/shared/src/i.ts': 'const send = fetch;',
      'apps/mobile/src/j.ts': 'await File.downloadFileAsync(url, dir);',
    };
    expect(checkNetwork(tree).map((v) => v.detail.split(':')[0])).toEqual([
      'apps/web/src/app/a.ts',
      'apps/web/src/app/b.ts',
      'apps/web/src/app/c.ts',
      'apps/web/src/app/d.ts',
      'apps/web/src/app/e.ts',
      'packages/shared/src/g.ts',
      'packages/device/src/h.ts',
      'packages/shared/src/i.ts',
      'apps/mobile/src/j.ts',
      "packages/domain-food/src/data/f.ts imports '@supabase/supabase-js'",
    ]);
  });

  test('T-176 the same code inside packages/backend passes; comments do not count', () => {
    const tree = {
      'packages/backend/src/client.ts': "import { createClient } from '@supabase/supabase-js';\nawait fetch('/x');",
      'apps/web/src/app/a.ts': '// fetch is never called here\n/* new WebSocket() */',
    };
    expect(checkNetwork(tree)).toEqual([]);
  });

  test('T-176 the real tree uses no network API outside the door', () => {
    expect(checkNetwork(real)).toEqual([]);
  });
});

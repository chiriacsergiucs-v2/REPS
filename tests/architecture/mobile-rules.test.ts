// Task 715 (D-729 catch-up for Task 705; T-174, T-176, EN-5): the mobile rules of tests/architecture/rules.ts and of
// eslint.config.js, each proven on a synthetic violation next to a passing control. tests/architecture/boundaries.test.ts
// holds the web and domain rules and the real-tree checks; nothing here repeats them.
import { ESLint } from 'eslint';
import { describe, expect, test } from 'vitest';
import { checkBoundaries, checkNetwork } from './rules.ts';
import type { SourceTree } from './source.ts';

// A minimal valid tree: the kernel, the device port, the door, the tokens, the native kit, the mobile platform folder
// and a route that uses the kit.
const base: SourceTree = {
  'packages/shared/src/result.ts': 'export type R = 1;',
  'packages/i18n/src/index.ts': "import '@reps/shared/result';",
  'packages/device/src/index.ts': "import '@reps/shared/result';",
  'packages/backend/src/index.ts': "import '@reps/shared/result';\nimport '@reps/device';",
  'packages/tokens/src/native.ts': 'export const themes = {};',
  'packages/ui-native/src/index.ts': "export * from './Button.tsx';",
  'packages/ui-native/src/Button.tsx': "import { View } from 'react-native';\nimport { themes } from '@reps/tokens';",
  'apps/mobile/src/platform/setup.ts':
    "import { configureBackend } from '@reps/backend';\nimport { registerDeviceStore } from '@reps/device';\nimport * as Linking from 'expo-linking';\nimport { x } from '@reps/shared/result';",
  'apps/mobile/app/index.tsx':
    "import { useState } from 'react';\nimport { Button } from '@reps/ui-native';\nimport { t } from '@reps/i18n';\nimport { themes } from '@reps/tokens';\nimport '../src/platform/setup.ts';",
};
const plus = (files: SourceTree): SourceTree => ({ ...base, ...files });
const details = (tree: SourceTree) => checkBoundaries(tree).map((v) => `${v.rule}: ${v.detail}`);

describe('T-174 mobile area (Task 705)', () => {
  test('P: the synthetic mobile tree passes', () => {
    expect(checkBoundaries(base)).toEqual([]);
    expect(checkNetwork(base)).toEqual([]);
  });

  test('N: @reps/backend or @reps/device outside apps/mobile/src/platform is reported', () => {
    for (const [file, specifier] of [
      ['apps/mobile/app/x.tsx', '@reps/backend'],
      ['apps/mobile/app/x.tsx', '@reps/device'],
      ['apps/mobile/src/ui/x.ts', '@reps/backend'],
      ['apps/mobile/src/ui/x.ts', '@reps/device'],
    ] as const) {
      const found = details(plus({ [file]: `import '${specifier}';` }));
      expect(found, `${file} → ${specifier}`).toHaveLength(1);
      expect(found[0]).toMatch(/^layer: .*apps\/mobile imports its own files/);
      expect(found[0]).toContain(`'${specifier}'`);
    }
  });

  test('P: the same imports from src/platform are allowed', () => {
    expect(
      checkBoundaries(plus({ 'apps/mobile/src/platform/x.ts': "import '@reps/backend';\nimport '@reps/device';" })),
    ).toEqual([]);
  });

  test('N: apps/web importing apps/mobile is reported', () => {
    const found = details(
      plus({
        'apps/web/src/app/App.tsx': "import '../../../mobile/src/platform/setup.ts';",
        'apps/web/src/main.tsx': "import './app/App.tsx';",
      }),
    );
    expect(
      found.some((line) => line.startsWith('layer:') && line.includes('only apps/mobile imports apps/mobile')),
    ).toBe(true);
  });

  test('N: apps/mobile importing apps/web or an unknown package is reported', () => {
    expect(details(plus({ 'apps/mobile/src/x.ts': "import '../../web/src/main.tsx';" })).length).toBeGreaterThan(0);
    expect(details(plus({ 'apps/mobile/src/x.ts': "import 'lodash';" }))).toEqual([
      expect.stringMatching(/^layer: .*'lodash': package not allowed in mobile/),
    ]);
  });

  test('P: the mobile app may use React Native, Expo, storage and the allowed packages', () => {
    expect(
      checkBoundaries(
        plus({
          'apps/mobile/app/y.tsx':
            "import { View } from 'react-native';\nimport { Stack } from 'expo-router';\nimport AS from '@react-native-async-storage/async-storage';\nimport '@reps/domain-food';",
          'packages/domain-food/src/index.ts': 'export {};',
        }),
      ),
    ).toEqual([]);
  });
});

// Audit mobile W4 (L-19): the V1 domain matrix applies to apps/mobile/src/features/<domain>/ too.
describe('T-174 domain matrix between mobile feature folders', () => {
  const feature = (domain: string) => `apps/mobile/src/features/${domain}/thing.ts`;
  const things = {
    [feature('food')]: 'export const a = 1;',
    [feature('strength')]: 'export const b = 1;',
    [feature('coaching')]: 'export const c = 1;',
    'packages/domain-strength/src/index.ts': 'export {};',
  };

  test('N: a folder reaching another domain folder or package outside the matrix is reported', () => {
    for (const [file, specifier, edge] of [
      ['apps/mobile/src/features/food/x.ts', '../strength/thing.ts', 'food → strength'],
      ['apps/mobile/src/features/food/x.ts', '@reps/domain-strength', 'food → strength'],
      // The matrix is one-way: coaching reaches strength, never the reverse.
      ['apps/mobile/src/features/strength/x.ts', '../coaching/thing.ts', 'strength → coaching'],
    ] as const) {
      expect(details(plus({ ...things, [file]: `import '${specifier}';` })), `${file} → ${specifier}`).toEqual([
        expect.stringContaining(`EN-1/EN-2: ${file} imports '${specifier}': ${edge} is not a V1 TypeScript edge`),
      ]);
    }
  });

  test('P: a matrix edge, the own folder and a composing folder are allowed', () => {
    expect(
      checkBoundaries(
        plus({
          ...things,
          'apps/mobile/src/features/coaching/x.ts':
            "import '../strength/thing.ts';\nimport '../food/thing.ts';\nimport '@reps/domain-strength';",
          'apps/mobile/src/features/food/x.ts': "import './thing.ts';",
          'apps/mobile/src/features/dashboard/x.ts': "import '../food/thing.ts';\nimport '../strength/thing.ts';",
        }),
      ),
    ).toEqual([]);
  });
});

describe('T-174 packages/ui-native and packages/tokens (Task 705)', () => {
  test('N: @reps/ui-native importing @reps/i18n, @reps/backend or a domain is reported (text comes in through props)', () => {
    for (const specifier of ['@reps/i18n', '@reps/backend', '@reps/device', '@reps/shared/result']) {
      const found = details(plus({ 'packages/ui-native/src/x.tsx': `import '${specifier}';` }));
      expect(found, specifier).toHaveLength(1);
      expect(found[0]).toMatch(/^layer: .*@reps\/ui-native imports only itself and @reps\/tokens/);
    }
  });

  test('N: @reps/ui-native importing expo-router or the backend SDK is reported', () => {
    for (const specifier of ['expo-router', '@supabase/supabase-js', 'react-dom']) {
      const found = details(plus({ 'packages/ui-native/src/x.tsx': `import '${specifier}';` }));
      expect(found, specifier).toHaveLength(1);
      expect(found[0]).toMatch(/package not allowed in package/);
    }
  });

  test('P: @reps/ui-native may import react, react-native, the safe-area library and @reps/tokens', () => {
    expect(
      checkBoundaries(
        plus({
          'packages/ui-native/src/x.tsx':
            "import { useMemo } from 'react';\nimport { Text } from 'react-native';\nimport { useSafeAreaInsets } from 'react-native-safe-area-context';\nimport '@reps/tokens';",
        }),
      ),
    ).toEqual([]);
  });

  test('N: @reps/tokens imports nothing, not even the kernel', () => {
    expect(details(plus({ 'packages/tokens/src/x.ts': "import '@reps/shared/result';" }))).toHaveLength(1);
    expect(details(plus({ 'packages/tokens/src/x.ts': "import 'react';" }))).toHaveLength(1);
  });
});

describe('T-176 EN-5 in apps/mobile (Task 705)', () => {
  test('N: a network API in apps/mobile is reported, in the platform folder too', () => {
    const found = checkNetwork(
      plus({
        'apps/mobile/app/a.tsx': "const r = await fetch('/x');",
        'apps/mobile/src/platform/b.ts': "new WebSocket('wss://x');",
        'apps/mobile/src/c.ts': "import { createClient } from '@supabase/supabase-js';",
      }),
    );
    expect(found.map((v) => v.detail.split(':')[0]?.split(' ')[0])).toEqual([
      'apps/mobile/app/a.tsx',
      'apps/mobile/src/platform/b.ts',
      'apps/mobile/src/c.ts',
    ]);
  });
});

// The same rules in eslint.config.js, linted as files of the mobile app (the real configuration, no override).
const eslint = new ESLint({ cwd: process.cwd() });
async function messages(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath });
  expect(result?.messages.filter((m) => m.fatal)).toEqual([]);
  return (result?.messages ?? []).filter(
    (m) => m.ruleId === 'no-restricted-imports' || m.ruleId === 'no-restricted-syntax',
  );
}

describe('eslint.config.js mobile blocks (Task 705)', () => {
  test('N: @reps/backend and @reps/device outside apps/mobile/src/platform are lint errors', async () => {
    for (const file of ['apps/mobile/app/x-fixture.tsx', 'apps/mobile/src/x-fixture.ts']) {
      for (const pkg of ['@reps/backend', '@reps/device']) {
        const found = await messages(`import '${pkg}';`, file);
        expect(found, `${file} ${pkg}`).toHaveLength(1);
        expect(found[0]?.message).toContain(
          'EN-5: @reps/backend and @reps/device are imported only from apps/mobile/src/platform.',
        );
      }
    }
  });

  test('P: control: the same imports in src/platform are allowed', async () => {
    expect(
      await messages("import '@reps/backend';\nimport '@reps/device';", 'apps/mobile/src/platform/x-fixture.ts'),
    ).toEqual([]);
  });

  test('N: apps/web, the backend SDK and a domain sub-path are refused everywhere in apps/mobile', async () => {
    for (const file of ['apps/mobile/app/x-fixture.tsx', 'apps/mobile/src/platform/x-fixture.ts']) {
      for (const specifier of ['../../../apps/web/src/main.tsx', '@supabase/supabase-js', '@reps/domain-food/model']) {
        expect(await messages(`import '${specifier}';`, file), `${file} ${specifier}`).toHaveLength(1);
      }
    }
  });

  test('N: a fetch( in apps/mobile is a lint error; control: other calls are not', async () => {
    expect(
      (await messages("export const r = () => fetch('/x');", 'apps/mobile/src/x-fixture.ts')).map((m) => m.message),
    ).toEqual([expect.stringContaining('EN-5')]);
    expect(await messages('export const r = (f: () => void) => f();', 'apps/mobile/src/x-fixture.ts')).toEqual([]);
  });

  test('N: @reps/ui-native importing @reps/i18n or the backend is a lint error; control: @reps/tokens is allowed', async () => {
    for (const pkg of ['@reps/i18n', '@reps/backend']) {
      const found = await messages(`import '${pkg}';`, 'packages/ui-native/src/x-fixture.ts');
      expect(found.map((m) => m.message)).toEqual([
        expect.stringContaining('@reps/ui-native imports only itself and @reps/tokens'),
      ]);
    }
    expect(await messages("import '@reps/tokens';", 'packages/ui-native/src/x-fixture.ts')).toEqual([]);
  });
});

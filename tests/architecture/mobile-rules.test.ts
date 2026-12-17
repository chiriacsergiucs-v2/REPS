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
  'packages/i18n/src/index.ts': "import '@ritm/shared/result';",
  'packages/device/src/index.ts': "import '@ritm/shared/result';",
  'packages/backend/src/index.ts': "import '@ritm/shared/result';\nimport '@ritm/device';",
  'packages/tokens/src/native.ts': 'export const themes = {};',
  'packages/ui-native/src/index.ts': "export * from './Button.tsx';",
  'packages/ui-native/src/Button.tsx': "import { View } from 'react-native';\nimport { themes } from '@ritm/tokens';",
  'apps/mobile/src/platform/setup.ts':
    "import { configureBackend } from '@ritm/backend';\nimport { registerDeviceStore } from '@ritm/device';\nimport * as Linking from 'expo-linking';\nimport { x } from '@ritm/shared/result';",
  'apps/mobile/app/index.tsx':
    "import { useState } from 'react';\nimport { Button } from '@ritm/ui-native';\nimport { t } from '@ritm/i18n';\nimport { themes } from '@ritm/tokens';\nimport '../src/platform/setup.ts';",
};
const plus = (files: SourceTree): SourceTree => ({ ...base, ...files });
const details = (tree: SourceTree) => checkBoundaries(tree).map((v) => `${v.rule}: ${v.detail}`);

describe('T-174 mobile area (Task 705)', () => {
  test('P: the synthetic mobile tree passes', () => {
    expect(checkBoundaries(base)).toEqual([]);
    expect(checkNetwork(base)).toEqual([]);
  });

  test('N: @ritm/backend or @ritm/device outside apps/mobile/src/platform is reported', () => {
    for (const [file, specifier] of [
      ['apps/mobile/app/x.tsx', '@ritm/backend'],
      ['apps/mobile/app/x.tsx', '@ritm/device'],
      ['apps/mobile/src/ui/x.ts', '@ritm/backend'],
      ['apps/mobile/src/ui/x.ts', '@ritm/device'],
    ] as const) {
      const found = details(plus({ [file]: `import '${specifier}';` }));
      expect(found, `${file} → ${specifier}`).toHaveLength(1);
      expect(found[0]).toMatch(/^layer: .*apps\/mobile imports its own files/);
      expect(found[0]).toContain(`'${specifier}'`);
    }
  });

  test('P: the same imports from src/platform are allowed', () => {
    expect(
      checkBoundaries(plus({ 'apps/mobile/src/platform/x.ts': "import '@ritm/backend';\nimport '@ritm/device';" })),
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
            "import { View } from 'react-native';\nimport { Stack } from 'expo-router';\nimport AS from '@react-native-async-storage/async-storage';\nimport '@ritm/domain-food';",
          'packages/domain-food/src/index.ts': 'export {};',
        }),
      ),
    ).toEqual([]);
  });
});

describe('T-174 packages/ui-native and packages/tokens (Task 705)', () => {
  test('N: @ritm/ui-native importing @ritm/i18n, @ritm/backend or a domain is reported (text comes in through props)', () => {
    for (const specifier of ['@ritm/i18n', '@ritm/backend', '@ritm/device', '@ritm/shared/result']) {
      const found = details(plus({ 'packages/ui-native/src/x.tsx': `import '${specifier}';` }));
      expect(found, specifier).toHaveLength(1);
      expect(found[0]).toMatch(/^layer: .*@ritm\/ui-native imports only itself and @ritm\/tokens/);
    }
  });

  test('N: @ritm/ui-native importing expo-router or the backend SDK is reported', () => {
    for (const specifier of ['expo-router', '@supabase/supabase-js', 'react-dom']) {
      const found = details(plus({ 'packages/ui-native/src/x.tsx': `import '${specifier}';` }));
      expect(found, specifier).toHaveLength(1);
      expect(found[0]).toMatch(/package not allowed in package/);
    }
  });

  test('P: @ritm/ui-native may import react, react-native, the safe-area library and @ritm/tokens', () => {
    expect(
      checkBoundaries(
        plus({
          'packages/ui-native/src/x.tsx':
            "import { useMemo } from 'react';\nimport { Text } from 'react-native';\nimport { useSafeAreaInsets } from 'react-native-safe-area-context';\nimport '@ritm/tokens';",
        }),
      ),
    ).toEqual([]);
  });

  test('N: @ritm/tokens imports nothing, not even the kernel', () => {
    expect(details(plus({ 'packages/tokens/src/x.ts': "import '@ritm/shared/result';" }))).toHaveLength(1);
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
  test('N: @ritm/backend and @ritm/device outside apps/mobile/src/platform are lint errors', async () => {
    for (const file of ['apps/mobile/app/x-fixture.tsx', 'apps/mobile/src/x-fixture.ts']) {
      for (const pkg of ['@ritm/backend', '@ritm/device']) {
        const found = await messages(`import '${pkg}';`, file);
        expect(found, `${file} ${pkg}`).toHaveLength(1);
        expect(found[0]?.message).toContain(
          'EN-5: @ritm/backend and @ritm/device are imported only from apps/mobile/src/platform.',
        );
      }
    }
  });

  test('P: control: the same imports in src/platform are allowed', async () => {
    expect(
      await messages("import '@ritm/backend';\nimport '@ritm/device';", 'apps/mobile/src/platform/x-fixture.ts'),
    ).toEqual([]);
  });

  test('N: apps/web, the backend SDK and a domain sub-path are refused everywhere in apps/mobile', async () => {
    for (const file of ['apps/mobile/app/x-fixture.tsx', 'apps/mobile/src/platform/x-fixture.ts']) {
      for (const specifier of ['../../../apps/web/src/main.tsx', '@supabase/supabase-js', '@ritm/domain-food/model']) {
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

  test('N: @ritm/ui-native importing @ritm/i18n or the backend is a lint error; control: @ritm/tokens is allowed', async () => {
    for (const pkg of ['@ritm/i18n', '@ritm/backend']) {
      const found = await messages(`import '${pkg}';`, 'packages/ui-native/src/x-fixture.ts');
      expect(found.map((m) => m.message)).toEqual([
        expect.stringContaining('@ritm/ui-native imports only itself and @ritm/tokens'),
      ]);
    }
    expect(await messages("import '@ritm/tokens';", 'packages/ui-native/src/x-fixture.ts')).toEqual([]);
  });
});

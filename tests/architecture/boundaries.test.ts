// T-174 (EN-1..EN-3, EN-6, EN-7) and T-175 (EN-4): the domain matrix, public-index-only imports, the pure model, the
// acyclic graph and docs = code, checked on the source text (ADR-022, QG-03). Each rule is first proven on a
// synthetic violation, so a broken check cannot pass silently; then the real tree must have no violation.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { DOMAIN_MATRIX } from '../../eslint.config.js';
import {
  checkBoundaries,
  checkCycles,
  checkDeclaredImports,
  checkDocs,
  checkPackageGraph,
  docsMatrix,
  MATRIX,
} from './rules.ts';
import { readManifests, preparedWorkspaceTree, specifiers, type Manifest, type SourceTree } from './source.ts';

// EN-1..EN-7 read the web app and every package (ADR-032, Task 704).
const tree = preparedWorkspaceTree();
const domainsDoc = readFileSync('docs/flow-04/domains.md', 'utf8');
const rules = (violations: Array<{ rule: string }>) => violations.map((v) => v.rule);

// Synthetic trees: a minimal valid layout plus one violation each. Since Task 704b a domain is the package
// `@reps/domain-<d>` (model/, data/) plus its screens under apps/web/src/domains/<d>/ui, composed by the web index.
const base: SourceTree = {
  'packages/shared/src/result.ts': 'export type R = 1;',
  'packages/shared/src/time.ts': "import type { R } from './result.ts';",
  'packages/i18n/src/index.ts': "import '@reps/shared/result';",
  'packages/device/src/index.ts': "import '@reps/shared/result';",
  'packages/backend/src/index.ts': "export * from './backend.ts';",
  'packages/backend/src/backend.ts':
    "import '@reps/shared/result';\nimport '@reps/device';\nconst sdk = () => import('@supabase/supabase-js');",
  'apps/web/src/ui-kit/Button.tsx': "import { useId } from 'react';\nimport { t } from '@reps/i18n';",
  'packages/domain-strength/src/index.ts': "export * from './model/index.ts';",
  'packages/domain-strength/src/model/index.ts': "export * from './sets.ts';",
  'packages/domain-strength/src/model/sets.ts': "import type { R } from '@reps/shared/result';",
  'packages/domain-strength/src/data/index.ts': "import { callFunction } from '@reps/backend';",
  'apps/web/src/domains/strength/index.ts': "export * from '@reps/domain-strength';",
  'apps/web/src/domains/strength/ui/Own.tsx': "import { x } from '@reps/domain-strength/model';",
  'apps/web/src/domains/coaching/index.ts': "export * from './ui/Panel.tsx';",
  'apps/web/src/domains/coaching/ui/Panel.tsx':
    "import { useId } from 'react';\nimport { x } from '../../strength/index.ts';\nimport { y } from '@reps/domain-strength';",
  'apps/web/src/app/App.tsx': "import '../domains/coaching/index.ts';",
  'apps/web/src/main.tsx': "import './app/App.tsx';",
};
const plus = (files: SourceTree): SourceTree => ({ ...base, ...files });

describe('T-174 domain boundaries on the source', () => {
  test('T-174 the synthetic valid tree passes every rule', () => {
    expect(checkBoundaries(base)).toEqual([]);
    expect(checkCycles(base)).toEqual([]);
  });

  test('T-174 EN-1/EN-2 a domain outside its V1 edges fails (strength → food)', () => {
    const bad = plus({
      'apps/web/src/domains/food/index.ts': '',
      'apps/web/src/domains/strength/ui/S.tsx': "import '../../food/index.ts';",
    });
    expect(rules(checkBoundaries(bad))).toContain('EN-1/EN-2');
    // The same edge between the packages, and from a screen to another domain's package root.
    const pkg = plus({
      'packages/domain-food/src/index.ts': '',
      'packages/domain-strength/src/data/S.ts': "import '@reps/domain-food';",
      'apps/web/src/domains/strength/ui/T.tsx': "import '@reps/domain-food';",
    });
    expect(rules(checkBoundaries(pkg)).filter((r) => r === 'EN-1/EN-2')).toHaveLength(2);
  });

  test('T-174 EN-2 dynamic and re-export specifiers are read too', () => {
    const bad = plus({
      'apps/web/src/domains/food/index.ts': '',
      'apps/web/src/domains/strength/ui/A.tsx': "const m = () => import('../../food/index.ts');",
      'apps/web/src/domains/strength/ui/B.ts': "export { x } from '../../food/index.ts';",
    });
    expect(rules(checkBoundaries(bad)).filter((r) => r === 'EN-1/EN-2')).toHaveLength(2);
  });

  // Audit P3-12: a shared or composing file must not carry a forbidden domain into a mobile domain folder.
  test('T-174 EN-1/EN-2 a mobile domain folder reaching a forbidden domain through shared files fails', () => {
    const bad = plus({
      'packages/domain-food/src/index.ts': '',
      'apps/mobile/src/features/dashboard/View.tsx': "import '@reps/domain-food';",
      'apps/mobile/src/features/shared.ts': "import './dashboard/View.tsx';",
      'apps/mobile/src/features/strength/Screen.tsx': "import '../shared.ts';",
    });
    expect(rules(checkBoundaries(bad))).toEqual(['EN-1/EN-2']);
  });

  test('T-174 EN-3 a deep import into another domain fails', () => {
    const bad = plus({ 'apps/web/src/domains/coaching/ui/Deep.tsx': "import '@reps/domain-strength/model';" });
    expect(rules(checkBoundaries(bad))).toContain('EN-3');
    const fromApp = plus({ 'apps/web/src/app/Deep.tsx': "import '@reps/domain-strength/model';" });
    expect(rules(checkBoundaries(fromApp))).toContain('EN-3');
    const fromPackage = plus({ 'packages/domain-coaching/src/data/Deep.ts': "import '@reps/domain-strength/data';" });
    expect(rules(checkBoundaries(fromPackage))).toContain('EN-3');
  });

  test('T-174 layers: platform, the packages and the UI kit never import a domain or the app', () => {
    for (const bad of [
      plus({ 'apps/web/src/platform/x.ts': "import '../domains/strength/index.ts';" }),
      plus({ 'packages/shared/src/x.ts': "import '../../../apps/web/src/domains/strength/index.ts';" }),
      plus({ 'packages/i18n/src/x.ts': "import '../../../apps/web/src/app/App.tsx';" }),
      plus({ 'packages/backend/src/x.ts': "import '../../../apps/web/src/ui-kit/Button.tsx';" }),
      plus({ 'apps/web/src/ui-kit/x.tsx': "import '../domains/strength/index.ts';" }),
      plus({ 'apps/web/src/domains/strength/ui/x.tsx': "import '../../../app/App.tsx';" }),
      plus({ 'packages/domain-strength/src/data/x.ts': "import '../../../../apps/web/src/app/App.tsx';" }),
      plus({ 'packages/domain-strength/src/data/y.ts': "import '../../../../apps/web/src/ui-kit/Button.tsx';" }),
      plus({ 'packages/domain-strength/src/ui/z.tsx': '' }),
      plus({ 'apps/web/src/platform/x.ts': "import '@reps/domain-strength';" }),
      plus({ 'apps/web/src/ui-kit/x.tsx': "import '@reps/domain-strength';" }),
    ]) {
      expect(rules(checkBoundaries(bad))).toContain('layer');
    }
  });

  test('T-174 layers: a package imports only the packages ADR-032 lets it, and only the backend one the SDK', () => {
    for (const bad of [
      plus({ 'packages/shared/src/x.ts': "import '@reps/i18n';" }),
      plus({ 'packages/i18n/src/x.ts': "import '@reps/backend';" }),
      plus({ 'packages/device/src/x.ts': "import '@reps/backend';" }),
      plus({ 'packages/shared/src/x.ts': "import { useState } from 'react';" }),
      plus({ 'packages/device/src/x.ts': "import { createClient } from '@supabase/supabase-js';" }),
      plus({ 'packages/backend/src/x.ts': "import { useState } from 'react';" }),
      plus({ 'apps/web/src/ui-kit/x.tsx': "import { callFunction } from '@reps/backend';" }),
      plus({ 'packages/domain-strength/src/data/x.ts': "import { useState } from 'react';" }),
      plus({ 'packages/domain-strength/src/data/y.ts': "import { createClient } from '@supabase/supabase-js';" }),
      plus({ 'packages/domain-strength/src/data/z.ts': "import '@reps/i18n';" }),
    ]) {
      expect(checkBoundaries(bad), Object.values(bad).at(-1)).not.toEqual([]);
    }
  });

  test('T-174 QG-03/QG-23 no utils folder and no unknown domain folder', () => {
    expect(rules(checkBoundaries(plus({ 'packages/shared/src/utils/x.ts': '' })))).toContain('QG-03');
    expect(rules(checkBoundaries(plus({ 'apps/web/src/domains/commerce/index.ts': '' })))).toContain('QG-23');
    expect(rules(checkBoundaries(plus({ 'packages/domain-commerce/src/index.ts': '' })))).toContain('QG-23');
  });

  test('T-174 EN-6 a file cycle and a matrix cycle are found', () => {
    const bad = plus({
      'packages/shared/src/a.ts': "import './b.ts';",
      'packages/shared/src/b.ts': "import './a.ts';",
    });
    expect(rules(checkCycles(bad))).toContain('EN-6');
    expect(rules(checkCycles(base, { ...MATRIX, strength: ['coaching'] }))).toContain('EN-6');
  });

  test('T-174 EN-7 a matrix that differs from domains.md, or an edge that is no domain edge, fails', () => {
    expect(rules(checkDocs(domainsDoc, { ...MATRIX, transfer: [] }))).toContain('EN-7');
    expect(rules(checkDocs(domainsDoc, { ...MATRIX, identity: ['food'] }))).toContain('EN-7');
    // Audit P3-02: a row that lost a column separator reads its forbidden list as allowed.
    const merged = domainsDoc.replace(/^(\| food \|.*) \| ([^|]*\|)$/m, '$1 $2');
    expect(merged).not.toBe(domainsDoc);
    expect(rules(checkDocs(merged))).toContain('EN-7');
  });

  test('T-174 EN-7 domains.md V1 edges equal the code matrix and each is a domain edge', () => {
    const { v1, domainEdges } = docsMatrix(domainsDoc);
    expect(Object.keys(domainEdges)).toHaveLength(13);
    const sorted = (m: Record<string, readonly string[]>) =>
      Object.fromEntries(Object.entries(m).map(([k, v]) => [k, [...v].sort()]));
    expect(sorted(v1)).toEqual(sorted(MATRIX));
    expect(checkDocs(domainsDoc)).toEqual([]);
  });

  test('T-174 EN-1 the ESLint domain matrix equals the code matrix', () => {
    expect(DOMAIN_MATRIX).toEqual(MATRIX);
  });

  test('T-174 a side-effect import is a statement; the word "import" inside a string is not one', () => {
    expect(specifiers("import './a.css';\nimport '../b.ts'")).toEqual([
      { specifier: './a.css', typeOnly: false },
      { specifier: '../b.ts', typeOnly: false },
    ]);
    expect(specifiers("const k = { 'account.import': 'Importă' };\nconst h = href('/cont/import');")).toEqual([]);
  });

  test('T-174 the real tree has no boundary violation and no import cycle', () => {
    expect(checkBoundaries(tree)).toEqual([]);
    expect(checkCycles(tree)).toEqual([]);
  });
});

describe('T-175 pure model (EN-4)', () => {
  test('T-175 model files fail on React, the UI kit, the backend SDK, device storage or a non-kernel file', () => {
    const model = 'packages/domain-strength/src/model/a.ts';
    const cases: SourceTree[] = [
      { [model]: "import { useState } from 'react';" },
      { [model]: "import '../../../../apps/web/src/ui-kit/Button.tsx';" },
      { [model]: "import { createClient } from '@supabase/supabase-js';" },
      { [model]: "import Dexie from 'dexie';" },
      { [model]: "import '@reps/i18n';" },
      { [model]: "import '@reps/backend';" },
      { [model]: "import '@reps/device';" },
      { [model]: "import '../data/index.ts';" },
      { [model]: "import '../../../../apps/web/src/platform/setup.ts';" },
      { 'packages/domain-coaching/src/model/a.ts': "import { x } from '@reps/domain-strength';" },
      { 'packages/domain-coaching/src/model/b.ts': "import type { x } from '@reps/domain-strength/model';" },
    ];
    for (const files of cases) expect(rules(checkBoundaries(plus(files))), Object.values(files)[0]).toContain('EN-4');
  });

  test('T-175 model files may import kernel files and other domains’ root types', () => {
    const ok = plus({
      'packages/domain-coaching/src/model/a.ts':
        "import type { x } from '@reps/domain-strength';\nimport { ok } from '@reps/shared/result';",
    });
    expect(checkBoundaries(ok)).toEqual([]);
  });

  test('T-175 the real tree: every model file is pure', () => {
    expect(checkBoundaries(tree).filter((v) => v.rule === 'EN-4')).toEqual([]);
  });
});

// Task 704b: the package graph IS the domain matrix. This is enforcement of the changed layout (ADR-032, EN-1, EN-7),
// not a new feature test: package.json dependencies are read as edges, beside the import graph above.
describe('T-174 domain package graph (Task 704b)', () => {
  const manifest = (deps: Record<string, string>): Manifest => ({
    dependencies: deps,
    exports: { '.': './src/index.ts', './model': './src/model/index.ts', './data': './src/data/index.ts' },
  });
  const ws = 'workspace:*';
  const good = (): Record<string, Manifest> => {
    const out: Record<string, Manifest> = {};
    const all = Object.fromEntries(Object.keys(MATRIX).map((d) => [`@reps/domain-${d}`, ws]));
    out['apps/web/package.json'] = { dependencies: all };
    out['package.json'] = { devDependencies: all };
    for (const [d, edges] of Object.entries(MATRIX)) {
      out[`packages/domain-${d}/package.json`] = manifest({
        '@reps/shared': ws,
        ...Object.fromEntries(edges.map((e) => [`@reps/domain-${e}`, ws])),
      });
    }
    return out;
  };

  test('T-174 a package graph equal to the matrix passes', () => {
    expect(checkPackageGraph(good(), {})).toEqual([]);
  });

  test('T-174 an extra, a missing or a non-workspace dependency fails', () => {
    const extra = good();
    extra['packages/domain-food/package.json'] = manifest({ '@reps/shared': ws, '@reps/domain-strength': ws });
    expect(rules(checkPackageGraph(extra, {}))).toContain('EN-1/EN-2');
    const missing = good();
    missing['packages/domain-coaching/package.json'] = manifest({ '@reps/shared': ws, '@reps/domain-food': ws });
    expect(rules(checkPackageGraph(missing, {}))).toContain('EN-1/EN-2');
    const third = good();
    third['packages/domain-food/package.json'] = manifest({ '@reps/shared': ws, react: '19.3.1' });
    expect(checkPackageGraph(third, {}).length).toBeGreaterThan(0);
    const notConsumed = good();
    notConsumed['apps/web/package.json'] = { dependencies: {} };
    expect(checkPackageGraph(notConsumed, {}).length).toBeGreaterThan(0);
  });

  test('T-174 an import of a domain package its manifest does not declare fails', () => {
    const tree = plus({ 'packages/domain-food/src/data/x.ts': "import '@reps/domain-strength';" });
    expect(rules(checkPackageGraph(good(), tree))).toContain('EN-1/EN-2');
  });

  test('T-174 the real package graph equals the domain matrix and the real packages import only what they declare', () => {
    expect(checkPackageGraph(readManifests(), tree)).toEqual([]);
  });
});

// Task 717: every `@reps/*` import in a package's or app's source is declared in its own package.json, and every
// `@reps/*` dependency is imported. This task IS a check, so its test is written now (D-729 defers only feature tests).
describe('T-174 per-package dependency declarations (Task 717)', () => {
  const ws = 'workspace:*';
  const m = (name: string, deps: Record<string, string>): Manifest => ({ name, dependencies: deps });
  const sample = (): Record<string, Manifest> => ({
    'package.json': {},
    'apps/web/package.json': m('@reps/web', { '@reps/shared': ws }),
    'packages/i18n/package.json': m('@reps/i18n', { '@reps/shared': ws }),
  });
  const src: SourceTree = {
    'apps/web/src/a.ts': "import '@reps/shared/result';",
    'packages/i18n/src/index.ts': "export * from '@reps/shared/result';",
  };

  test('T-174 declarations that match the imports pass', () => {
    expect(checkDeclaredImports(sample(), src)).toEqual([]);
  });

  test('T-174 an undeclared @reps import fails, naming file and line', () => {
    const bad = { ...src, 'packages/i18n/src/x.ts': "const a = 1;\nimport '@reps/backend';" };
    const found = checkDeclaredImports(sample(), bad);
    expect(rules(found)).toContain('EN-1/EN-2');
    expect(found[0]?.detail).toContain('packages/i18n/src/x.ts:2');
    expect(found[0]?.detail).toContain('@reps/backend');
  });

  test('T-174 a declared but never imported @reps dependency fails', () => {
    const extra = sample();
    extra['apps/web/package.json'] = m('@reps/web', { '@reps/shared': ws, '@reps/device': ws });
    const found = checkDeclaredImports(extra, src);
    expect(found.map((v) => v.detail).join()).toContain('declares @reps/device');
  });

  test('T-174 a non-workspace range fails', () => {
    const bad = sample();
    bad['apps/web/package.json'] = m('@reps/web', { '@reps/shared': '1.0.0' });
    expect(checkDeclaredImports(bad, src).length).toBeGreaterThan(0);
  });

  test('T-174 the real workspace declares exactly what it imports', () => {
    expect(checkDeclaredImports(readManifests(), tree)).toEqual([]);
  });
});

// Task 886 (ADR-041): @reps/app-core imports itself, shared, i18n, domain package roots, and backend types only.
describe('T-174 the app-core layer (Task 886)', () => {
  const core: SourceTree = {
    'packages/app-core/src/food.ts': '',
    'packages/tokens/src/native.ts': '',
    'packages/ui-native/src/index.ts': '',
    'packages/i18n/src/index.ts': "import '@reps/shared/result';",
  };
  const file = (text: string) => plus({ ...core, 'packages/app-core/src/x.ts': text });

  test('its allowed imports pass, and both apps may use it', () => {
    const good = plus({
      ...core,
      'packages/app-core/src/x.ts': [
        "import './food.ts';",
        "import type { R } from '@reps/shared/result';",
        "import { t } from '@reps/i18n';",
        "import { y } from '@reps/domain-strength';",
        "import type { CommandError } from '@reps/backend';",
      ].join('\n'),
      'apps/web/src/app/A.ts': "import '../../../../packages/app-core/src/food.ts';",
      'apps/mobile/src/features/a.ts': "import '../../../../packages/app-core/src/food.ts';",
    });
    expect(checkBoundaries(good)).toEqual([]);
  });

  test.each([
    ['a value import of the backend', "import { callFunction } from '@reps/backend';"],
    ['the device port', "import '@reps/device';"],
    ['the design tokens', "import '@reps/tokens';"],
    ['the native kit', "import '@reps/ui-native';"],
    ['the web app', "import '../../../apps/web/src/app/App.tsx';"],
    ['the web kit', "import '../../../apps/web/src/ui-kit/Button.tsx';"],
    ['React', "import { useState } from 'react';"],
    ['the backend SDK', "import { createClient } from '@supabase/supabase-js';"],
    ['a value re-export of the backend', "export * from '@reps/backend';"],
  ])('%s fails', (_name, text) => {
    expect(rules(checkBoundaries(file(text)))).toContain('layer');
  });

  test('a deep import into a domain package fails, and no domain or kernel package imports app-core', () => {
    expect(rules(checkBoundaries(file("import '@reps/domain-strength/model';")))).toContain('EN-3');
    for (const [from, path] of [
      ['packages/domain-strength/src/data/y.ts', '../../../app-core/src/food.ts'],
      ['packages/shared/src/y.ts', '../../app-core/src/food.ts'],
    ] as const) {
      expect(rules(checkBoundaries(plus({ ...core, [from]: `import '${path}';` }))), from).toContain('layer');
    }
  });

  // domains.md (revision 2026-12-24): "No domain, `shared` or `i18n` imports it; both apps may."
  test.each([
    ['i18n', 'packages/i18n/src/y.ts'],
    ['shared', 'packages/shared/src/y.ts'],
    ['the backend package', 'packages/backend/src/y.ts'],
    ['the device package', 'packages/device/src/y.ts'],
    ['a domain package', 'packages/domain-strength/src/data/y.ts'],
  ])('%s importing app-core by its name fails', (_name, from) => {
    const found = checkBoundaries(plus({ ...core, [from]: "import '@reps/app-core/food';" }));
    expect(rules(found)).toContain('layer');
    expect(rules(found)).not.toContain('resolve');
  });

  test('the real app-core package depends on no app, UI kit or device package', () => {
    const deps = Object.keys(readManifests()['packages/app-core/package.json']?.dependencies ?? {});
    for (const name of ['@reps/device', '@reps/ui-native', '@reps/tokens', '@reps/web', 'react']) {
      expect(deps).not.toContain(name);
    }
  });
});

// Task 402: the social domain has no TypeScript edge, in or out, and its table prefix is registered.
describe('T-174 the social domain (Task 402)', () => {
  const social: SourceTree = {
    'packages/domain-social/src/index.ts': "export * from './model/index.ts';",
    'packages/domain-social/src/model/index.ts': '',
    'packages/domain-food/src/index.ts': '',
    'packages/domain-consent/src/index.ts': '',
  };
  const others = ['identity', 'measurement', 'consent', 'food', 'strength', 'coaching', 'transfer'];

  test('(1) the matrix row is empty and no row names social', () => {
    expect(MATRIX.social).toEqual([]);
    expect(Object.values(MATRIX).flat()).not.toContain('social');
    expect(checkBoundaries(plus(social))).toEqual([]);
  });

  test.each(others)('(4) an edge from social to %s fails', (other) => {
    const bad = plus({
      ...social,
      [`packages/domain-${other}/src/index.ts`]: '',
      'packages/domain-social/src/data/x.ts': `import '@reps/domain-${other}';`,
    });
    expect(rules(checkBoundaries(bad))).toContain('EN-1/EN-2');
  });

  test('(4) no domain, not even a composing one, reaches social', () => {
    for (const from of ['coaching', 'transfer', 'food']) {
      const bad = plus({ ...social, [`packages/domain-${from}/src/data/x.ts`]: "import '@reps/domain-social';" });
      expect(rules(checkBoundaries(bad)), from).toContain('EN-1/EN-2');
    }
  });

  test('(2)(3) the real manifest has no domain dependency and domains.md registers the social_ prefix', () => {
    const deps = Object.keys(readManifests()['packages/domain-social/package.json']?.dependencies ?? {});
    expect(deps.filter((d) => d.startsWith('@reps/domain-'))).toEqual([]);
    expect(docsMatrix(domainsDoc)).toBeDefined();
    expect(domainsDoc).toMatch(/\| social \|.*table prefix `social_`/);
  });
});

// Task 498 (ADR-057): the discovery domain has no TypeScript edge, in or out, and its table prefix is registered.
describe('T-174 the discovery domain (Task 498)', () => {
  const discovery: SourceTree = {
    'packages/domain-discovery/src/index.ts': "export * from './model/index.ts';",
    'packages/domain-discovery/src/model/index.ts': '',
  };
  const others = ['identity', 'measurement', 'consent', 'food', 'strength', 'coaching', 'transfer', 'social'];

  test('the matrix row is empty and no row names discovery', () => {
    expect(MATRIX.discovery).toEqual([]);
    expect(Object.values(MATRIX).flat()).not.toContain('discovery');
    expect(checkBoundaries(plus(discovery))).toEqual([]);
  });

  test.each(others)('an edge between discovery and %s fails in both directions', (other) => {
    const out = plus({
      ...discovery,
      [`packages/domain-${other}/src/index.ts`]: '',
      'packages/domain-discovery/src/data/x.ts': `import '@reps/domain-${other}';`,
    });
    expect(rules(checkBoundaries(out))).toContain('EN-1/EN-2');
    const back = plus({ ...discovery, [`packages/domain-${other}/src/data/x.ts`]: "import '@reps/domain-discovery';" });
    expect(rules(checkBoundaries(back))).toContain('EN-1/EN-2');
  });

  test('the real manifest has no domain dependency and domains.md registers the discovery_ prefix', () => {
    const deps = Object.keys(readManifests()['packages/domain-discovery/package.json']?.dependencies ?? {});
    expect(deps.filter((d) => d.startsWith('@reps/domain-'))).toEqual([]);
    expect(domainsDoc).toMatch(/\| discovery \|.*table prefix `discovery_`/);
  });
});

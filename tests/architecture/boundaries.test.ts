// T-174 (EN-1..EN-3, EN-6, EN-7) and T-175 (EN-4): the domain matrix, public-index-only imports, the pure model, the
// acyclic graph and docs = code, checked on the source text (ADR-022, QG-03). Each rule is first proven on a
// synthetic violation, so a broken check cannot pass silently; then the real tree must have no violation.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { DOMAIN_MATRIX } from '../../eslint.config.js';
import { checkBoundaries, checkCycles, checkDocs, docsMatrix, MATRIX } from './rules.ts';
import { readWorkspaceTree, specifiers, type SourceTree } from './source.ts';

// EN-1..EN-7 read the web app and every package (ADR-032, Task 704).
const tree = readWorkspaceTree();
const domainsDoc = readFileSync('docs/flow-04/domains.md', 'utf8');
const rules = (violations: Array<{ rule: string }>) => violations.map((v) => v.rule);

// Synthetic trees: a minimal valid layout plus one violation each.
const base: SourceTree = {
  'packages/shared/src/result.ts': 'export type R = 1;',
  'packages/shared/src/time.ts': "import type { R } from './result.ts';",
  'packages/i18n/src/index.ts': "import '@ritm/shared/result';",
  'packages/device/src/index.ts': "import '@ritm/shared/result';",
  'packages/backend/src/backend.ts':
    "import '@ritm/shared/result';\nimport '@ritm/device';\nconst sdk = () => import('@supabase/supabase-js');",
  'apps/web/src/ui-kit/Button.tsx': "import { useId } from 'react';\nimport { t } from '@ritm/i18n';",
  'apps/web/src/domains/strength/index.ts': "export * from './model/sets.ts';",
  'apps/web/src/domains/strength/model/sets.ts': "import type { R } from '@ritm/shared/result';",
  'apps/web/src/domains/coaching/index.ts': "export * from './ui/Panel.tsx';",
  'apps/web/src/domains/coaching/ui/Panel.tsx':
    "import { useId } from 'react';\nimport { x } from '../../strength/index.ts';",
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
  });

  test('T-174 EN-2 dynamic and re-export specifiers are read too', () => {
    const bad = plus({
      'apps/web/src/domains/food/index.ts': '',
      'apps/web/src/domains/strength/ui/A.tsx': "const m = () => import('../../food/index.ts');",
      'apps/web/src/domains/strength/ui/B.ts': "export { x } from '../../food/index.ts';",
    });
    expect(rules(checkBoundaries(bad)).filter((r) => r === 'EN-1/EN-2')).toHaveLength(2);
  });

  test('T-174 EN-3 a deep import into another domain fails', () => {
    const bad = plus({ 'apps/web/src/domains/coaching/ui/Deep.tsx': "import '../../strength/model/sets.ts';" });
    expect(rules(checkBoundaries(bad))).toContain('EN-3');
    const fromApp = plus({ 'apps/web/src/app/Deep.tsx': "import '../domains/strength/model/sets.ts';" });
    expect(rules(checkBoundaries(fromApp))).toContain('EN-3');
  });

  test('T-174 layers: platform, the packages and the UI kit never import a domain or the app', () => {
    for (const bad of [
      plus({ 'apps/web/src/platform/x.ts': "import '../domains/strength/index.ts';" }),
      plus({ 'packages/shared/src/x.ts': "import '../../../apps/web/src/domains/strength/index.ts';" }),
      plus({ 'packages/i18n/src/x.ts': "import '../../../apps/web/src/app/App.tsx';" }),
      plus({ 'packages/backend/src/x.ts': "import '../../../apps/web/src/ui-kit/Button.tsx';" }),
      plus({ 'apps/web/src/ui-kit/x.tsx': "import '../domains/strength/index.ts';" }),
      plus({ 'apps/web/src/domains/strength/ui/x.tsx': "import '../../../app/App.tsx';" }),
    ]) {
      expect(rules(checkBoundaries(bad))).toContain('layer');
    }
  });

  test('T-174 layers: a package imports only the packages ADR-032 lets it, and only the backend one the SDK', () => {
    for (const bad of [
      plus({ 'packages/shared/src/x.ts': "import '@ritm/i18n';" }),
      plus({ 'packages/i18n/src/x.ts': "import '@ritm/backend';" }),
      plus({ 'packages/device/src/x.ts': "import '@ritm/backend';" }),
      plus({ 'packages/shared/src/x.ts': "import { useState } from 'react';" }),
      plus({ 'packages/device/src/x.ts': "import { createClient } from '@supabase/supabase-js';" }),
      plus({ 'packages/backend/src/x.ts': "import { useState } from 'react';" }),
      plus({ 'apps/web/src/ui-kit/x.tsx': "import { callFunction } from '@ritm/backend';" }),
    ]) {
      expect(checkBoundaries(bad), Object.values(bad).at(-1)).not.toEqual([]);
    }
  });

  test('T-174 QG-03/QG-23 no utils folder and no unknown domain folder', () => {
    expect(rules(checkBoundaries(plus({ 'packages/shared/src/utils/x.ts': '' })))).toContain('QG-03');
    expect(rules(checkBoundaries(plus({ 'apps/web/src/domains/commerce/index.ts': '' })))).toContain('QG-23');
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
  });

  test('T-174 EN-7 domains.md V1 edges equal the code matrix and each is a domain edge', () => {
    const { v1, domainEdges } = docsMatrix(domainsDoc);
    expect(Object.keys(domainEdges)).toHaveLength(9);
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
    const cases: SourceTree[] = [
      { 'apps/web/src/domains/strength/model/a.ts': "import { useState } from 'react';" },
      { 'apps/web/src/domains/strength/model/a.ts': "import '../../../ui-kit/Button.tsx';" },
      { 'apps/web/src/domains/strength/model/a.ts': "import { createClient } from '@supabase/supabase-js';" },
      { 'apps/web/src/domains/strength/model/a.ts': "import Dexie from 'dexie';" },
      { 'apps/web/src/domains/strength/model/a.ts': "import '@ritm/i18n';" },
      { 'apps/web/src/domains/strength/model/a.ts': "import '@ritm/backend';" },
      { 'apps/web/src/domains/strength/model/a.ts': "import '../../../platform/setup.ts';" },
      { 'apps/web/src/domains/coaching/model/a.ts': "import { x } from '../../strength/index.ts';" },
    ];
    for (const files of cases) expect(rules(checkBoundaries(plus(files))), Object.values(files)[0]).toContain('EN-4');
  });

  test('T-175 model files may import kernel files and other domains’ index types', () => {
    const ok = plus({
      'apps/web/src/domains/coaching/model/a.ts':
        "import type { x } from '../../strength/index.ts';\nimport { ok } from '@ritm/shared/result';",
    });
    expect(checkBoundaries(ok)).toEqual([]);
  });

  test('T-175 the real tree: every model file is pure', () => {
    expect(checkBoundaries(tree).filter((v) => v.rule === 'EN-4')).toEqual([]);
  });
});

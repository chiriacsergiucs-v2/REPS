// Task 402 (social has no edge), Task 498 (discovery has no edge) and Task 886 (@reps/app-core edges), each proven on a synthetic violation.
import { describe, expect, test } from 'vitest';
import { checkBoundaries } from './rules.ts';
import type { SourceTree } from './source.ts';

const base: SourceTree = {
  'packages/backend/src/index.ts': 'export type Send = 1;',
  'packages/domain-food/src/index.ts': 'export type F = 1;',
};
const found = (path: string, text: string) => checkBoundaries({ ...base, [path]: text });

describe('Task 402 social', () => {
  test('an import from social into another domain is reported', () => {
    const violations = found('packages/domain-social/src/data/index.ts', "import { F } from '@reps/domain-food';");
    expect(violations.map((v) => v.rule)).toContain('EN-1/EN-2');
  });
});

describe('Task 498 discovery', () => {
  test('an import from discovery into another domain is reported', () => {
    const violations = found('packages/domain-discovery/src/data/index.ts', "import { F } from '@reps/domain-food';");
    expect(violations.map((v) => v.rule)).toContain('EN-1/EN-2');
  });
});

describe('Task 886 app-core', () => {
  const core = 'packages/app-core/src/index.ts';

  test('a value import of the backend is reported', () => {
    expect(found(core, "import { Send } from '@reps/backend';").map((v) => v.rule)).toContain('layer');
  });

  test('a backend type import and a domain package root are allowed', () => {
    expect(found(core, "import type { Send } from '@reps/backend';\nimport { F } from '@reps/domain-food';")).toEqual(
      [],
    );
  });
});

// T-218: the CI path-filter matcher classifies docs-only and code changes correctly (QG-01, D-608).
import { execFileSync } from 'node:child_process';
import { describe, expect, test } from 'vitest';

const MATCHER = 'scripts/ci/docs-only-matcher.sh';
const run = (lines: string[]): string =>
  execFileSync('bash', [MATCHER], { input: lines.join('\n'), encoding: 'utf8' }).trim();

describe('T-218 docs-only matcher', () => {
  test.each([
    ['a stage artifact', ['M\tdocs/flow-07/operating-model.md']],
    ['a generated docs file', ['M\tdocs/flow-08/dashboard.html']],
    ['a goal report', ['A\tgoals/reports/run.md']],
    ['markdown anywhere', ['M\tREADME.md', 'A\t.github/pull_request_template.md', 'M\t.claude/skills/build/SKILL.md']],
    ['a path with spaces', ['M\tdocs/notes with spaces.md']],
    ['the plan dashboard README', ['M\tdocs/research/dashboard/README.md']],
  ])('P: %s is docs-only', (_label, lines) => {
    expect(run(lines)).toBe('true');
  });

  test.each([
    ['source code', ['M\tapps/web/src/main.tsx']],
    ['docs plus code', ['M\tdocs/flow-01/stage-report.md', 'M\tpackage.json']],
    ['the lockfile', ['M\tpnpm-lock.yaml']],
    ['a workflow', ['M\t.github/workflows/ci.yml']],
    ['the matcher itself', ['M\tscripts/ci/docs-only-matcher.sh']],
    ['a docs script', ['M\tscripts/check-docs.mjs']],
    ['the plan dashboard app (code under docs/)', ['M\tdocs/research/dashboard/app/src/App.tsx']],
    ['the plan dashboard data script', ['M\tdocs/research/dashboard/build-data.mjs']],
    ['a markdown-like name', ['M\tsrc/readme.mdx']],
    ['a deleted doc', ['D\tdocs/old.md']],
    ['a renamed doc', ['R100\tdocs/a.md\tdocs/b.md']],
    ['a copied doc', ['C075\tdocs/a.md\tdocs/c.md']],
    ['a type change', ['T\tdocs/a.md']],
    ['a line without a status', ['docs/a.md']],
    ['empty input', []],
  ])('N: %s forces the full run', (_label, lines) => {
    expect(run(lines)).toBe('false');
  });

  test('N: 300 or more changed files force the full run', () => {
    const many = Array.from({ length: 300 }, (_, i) => `M\tdocs/file-${i}.md`);
    expect(run(many.slice(0, 299))).toBe('true');
    expect(run(many)).toBe('false');
  });
});

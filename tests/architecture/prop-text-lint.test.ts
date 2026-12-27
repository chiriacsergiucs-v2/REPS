// Audit P3-13 (QG-07): the lint selector for text literals in props. Each fixture is linted with the repository's real
// ESLint configuration as a file of the web app; the controls prove the rule does not refuse everything.
import { ESLint } from 'eslint';
import { describe, expect, test } from 'vitest';

const eslint = new ESLint({ cwd: process.cwd() });

async function propText(attribute: string) {
  const code = `export const A = (p: { x: boolean; y: string }) => <div ${attribute} data-y={p.y} data-x={p.x} />;`;
  const [result] = await eslint.lintText(code, { filePath: 'apps/web/src/app/x-prop-text-fixture.tsx' });
  // A fixture that does not parse would pass a control vacuously.
  expect(result?.messages.filter((m) => m.fatal)).toEqual([]);
  return (result?.messages ?? []).filter((m) => m.ruleId === 'no-restricted-syntax' && /QG-07/.test(m.message));
}

describe('QG-07 lint: no text literal in a prop', () => {
  test.each([
    'label="Salvează"',
    'title="Salvează acum"',
    'placeholder="Caută"',
    'aria-label="Închide"',
    'confirmLabel="Da"',
    'emptyText="Nimic"',
    "title={'Salvează'}",
    "title={p.x ? 'Da' : p.y}",
    "title={p.y || 'Fără nume'}",
  ])('%s is a lint error', async (attribute) => {
    expect(await propText(attribute)).not.toEqual([]);
  });

  test.each(['title={p.y}', 'title="legal.data.title"', 'label="★"', 'className="Salvează"', 'labelId="zz-id"'])(
    'control: %s is allowed',
    async (attribute) => {
      expect(await propText(attribute)).toEqual([]);
    },
  );
});

// Audit batch B021 (P3-13, QG-07): the repository's own ESLint configuration refuses a text literal in a prop that
// carries text (label=, title=, accessibilityLabel=, …). Each fixture is linted as a file of the web app, the mobile
// app or the React Native kit; controls prove that message keys, icons and non-text props stay allowed.
import { ESLint } from 'eslint';
import { describe, expect, test } from 'vitest';

const eslint = new ESLint({ cwd: process.cwd() });
const WEB = 'apps/web/src/app/x-text-prop-fixture.tsx';
const FILES = [
  WEB,
  'apps/mobile/src/features/food/x-text-prop-fixture.tsx',
  'packages/ui-native/src/x-text-fixture.tsx',
];

async function propMessages(attribute: string, file = WEB): Promise<string[]> {
  const code = `export const A = (p: { on: boolean; s?: string }) => <Field ${attribute} />;`;
  const [result] = await eslint.lintText(code, { filePath: file });
  // A fixture that does not parse would pass the controls vacuously.
  expect(result?.messages.filter((m) => m.fatal)).toEqual([]);
  return (result?.messages ?? [])
    .filter((m) => m.ruleId === 'no-restricted-syntax' && /no text literal in a prop/.test(m.message))
    .map((m) => m.message);
}

describe('P3-13 lint bans text literals in text props', () => {
  const refused = [
    'label="Salvează"',
    'title="Jurnal"',
    'placeholder="Caută"',
    'alt="Poza"',
    'aria-label="Închide"',
    'accessibilityLabel="Închide"',
    'confirmLabel="Da"',
    "label={p.on ? 'Da' : undefined}",
    "title={p.s ?? 'Fără nume'}",
  ];
  test.each(refused)('%s is a lint error', async (attribute) => {
    expect((await propMessages(attribute)).length).toBeGreaterThan(0);
  });

  test.each(FILES)('the rule covers %s', async (file) => {
    expect(await propMessages('label="Salvează"', file)).toHaveLength(1);
  });

  test.each(['label="legal.data.title"', 'label="★"', 'className="card mare"', 'testID="Buton"', 'label={p.s}'])(
    'control: %s is allowed',
    async (attribute) => {
      expect(await propMessages(attribute)).toEqual([]);
    },
  );
});

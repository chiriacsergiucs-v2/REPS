// T-182 lint half (TH-022, TH-023, ADR-021; WP-071): the repository's own ESLint configuration refuses every raw HTML
// API in client code, so user text can only reach the page as React text. Each fixture is linted as if it were a file
// in src/ (the real config, no override); a negative control proves the rule is not simply refusing everything.
import { ESLint } from 'eslint';
import { describe, expect, test } from 'vitest';

const eslint = new ESLint({ cwd: process.cwd() });

async function rawHtmlMessages(code: string, file = 'apps/web/src/app/x-raw-html-fixture.tsx'): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: file });
  // A fixture that does not parse would pass the control vacuously.
  expect(result?.messages.filter((m) => m.fatal)).toEqual([]);
  return (result?.messages ?? [])
    .filter((m) => m.ruleId === 'no-restricted-syntax' && /raw html/i.test(m.message))
    .map((m) => m.message);
}

const FIXTURES: Record<string, string> = {
  dangerouslySetInnerHTML: 'export const A = (p: { s: string }) => <div dangerouslySetInnerHTML={{ __html: p.s }} />;',
  innerHTML: 'export function a(e: HTMLElement, s: string): void { e.innerHTML = s; }',
  outerHTML: 'export function a(e: HTMLElement, s: string): void { e.outerHTML = s; }',
  insertAdjacentHTML: "export function a(e: HTMLElement, s: string): void { e.insertAdjacentHTML('beforeend', s); }",
  createContextualFragment:
    'export function a(s: string): DocumentFragment { return document.createRange().createContextualFragment(s); }',
  'document.write': 'export function a(s: string): void { document.write(s); }',
  'document.writeln': 'export function a(s: string): void { document.writeln(s); }',
  parseFromString: "export function a(s: string): Document { return new DOMParser().parseFromString(s, 'text/html'); }",
};

describe('T-182 lint bans raw HTML APIs', () => {
  for (const [api, code] of Object.entries(FIXTURES)) {
    test(`T-182 ${api} in src/ is a lint error`, async () => {
      expect(await rawHtmlMessages(code)).toHaveLength(1);
    });
  }

  test('T-182 the ban also covers apps/web/src/platform/backend and the domain folders', async () => {
    const code = FIXTURES.innerHTML ?? '';
    expect(await rawHtmlMessages(code, 'apps/web/src/platform/backend/x-raw-html-fixture.ts')).toHaveLength(1);
    expect(await rawHtmlMessages(code, 'apps/web/src/domains/coaching/ui/x-raw-html-fixture.ts')).toHaveLength(1);
  });

  test('T-182 control: text through textContent and React children is allowed', async () => {
    const code = [
      'export function a(e: HTMLElement, s: string): void { e.textContent = s; }',
      'export const B = (p: { s: string }) => <p>{p.s}</p>;',
    ].join('\n');
    expect(await rawHtmlMessages(code)).toEqual([]);
  });
});

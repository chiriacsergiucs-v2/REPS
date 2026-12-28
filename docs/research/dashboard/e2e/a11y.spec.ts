// In-browser axe-core scan of the plan dashboard (Task 552): every view, contrast included, which the jsdom scan
// (tests/ui/dashboard/accesslint-all-views.test.tsx) cannot check. Rules as in the product (tests/find-it/axe-rules.ts).
import { expect, test, type Page } from '@playwright/test';
import axe from 'axe-core';
import { AXE_EXTRA_RULES, AXE_TAGS, describeViolations } from '../../../../tests/find-it/axe-rules.ts';

// Every route of app/src/App.tsx, each tab, and one record of every kind.
const ROUTES = [
  '#/',
  '#/etapa/mvp',
  '#/epic/1',
  '#/sarcina/44',
  '#/sarcina/66',
  '#/intrebari',
  '#/intrebari?etapa=v1&tip=decision',
  '#/intrebari?etapa=pilot&tip=risk&stare=answered',
  '#/intrebare/12',
  '#/legal',
  '#/legal/1',
  '#/export',
  '#/harta',
  '#/harta?vedere=lista',
  '#/harta?etapa=mvp&f=193&gata=1',
  '#/WP-044',
  '#/competitori',
  '#/competitori?tab=features',
  '#/competitori?tab=raw',
  '#/competitori?tab=raw&q=zzzz-no-such-row',
  '#/CAT-001',
  '#/RAW-SRL-001',
  '#/linie/1',
  '#/capitol/1',
  '#/nope',
];

async function ready(page: Page): Promise<void> {
  await expect(page.getByRole('main')).not.toBeEmpty();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
}

async function violations(page: Page): Promise<string[]> {
  if (!(await page.evaluate(() => 'axe' in window))) await page.addScriptTag({ content: axe.source });
  const found = await page.evaluate(
    async ({ tags, extra }) => {
      // Collapsed sections are part of the view: open them so their content is scanned.
      for (const details of document.querySelectorAll('details')) details.open = true;
      const engine = (window as unknown as { axe: typeof axe }).axe;
      const result = await engine.run(document, {
        runOnly: { type: 'tag', values: tags },
        rules: Object.fromEntries(extra.map((id) => [id, { enabled: true }])),
        resultTypes: ['violations'],
      });
      return result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => ({ target: n.target })) }));
    },
    { tags: [...AXE_TAGS], extra: [...AXE_EXTRA_RULES] },
  );
  return describeViolations(found);
}

// The theme follows the system until the viewer picks one. Reduced motion stops the view fade, which would otherwise
// be measured as low contrast.
for (const colorScheme of ['dark', 'light'] as const) {
  for (const width of [390, 1280]) {
    test.describe(`${colorScheme}, ${width}px`, () => {
      test.use({ colorScheme, viewport: { width, height: 900 }, contextOptions: { reducedMotion: 'reduce' } });

      test('no axe-core violation in any view', async ({ page }) => {
        test.setTimeout(180_000);
        const found: Record<string, string[]> = {};
        for (const route of ROUTES) {
          await page.goto('about:blank');
          await page.goto(`./${route}`);
          await ready(page);
          const list = await violations(page);
          if (list.length) found[route] = list;
        }
        expect(found).toEqual({});
      });

      test('no axe-core violation with search results, in English, and when the data cannot load', async ({ page }) => {
        await page.goto('./#/');
        await ready(page);
        const search = page.getByRole('combobox');
        await search.fill('task 4');
        await expect(page.getByRole('option').first()).toBeVisible();
        expect(await violations(page)).toEqual([]);
        await search.fill('zzzz-no-such-record');
        await expect(page.getByRole('option')).toHaveCount(1);
        expect(await violations(page)).toEqual([]);
        await search.press('Escape');
        await page.getByRole('button', { name: 'Switch to English' }).click();
        await expect(page.locator('html')).toHaveAttribute('lang', 'en');
        expect(await violations(page)).toEqual([]);
        await page.route('**/planning.json', (request) => request.abort());
        await page.reload();
        await expect(page.getByRole('combobox')).toHaveCount(0);
        await expect(page.locator('code')).toBeVisible();
        expect(await violations(page)).toEqual([]);
      });
    });
  }
}

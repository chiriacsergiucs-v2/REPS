// Task 815 (D-729 gap row): in a real browser the page background equals `--surface-100` in each of the four themes
// (light or dark, glass or solid; chosen on the device, ADR-031) and the light and dark backgrounds differ.
import { expect, test } from '@playwright/test';
import { pageBackground, TRANSPARENT } from './support/theme.ts';

test('815 the page background equals the token in each theme and light differs from dark', async ({ browser }) => {
  const seen: Record<string, string> = {};
  for (const mode of ['light', 'dark']) {
    for (const surface of ['glass', 'solid']) {
      const context = await browser.newContext();
      await context.addInitScript(
        (value) => localStorage.setItem('reps-appearance', value),
        JSON.stringify({ mode, surface }),
      );
      const page = await context.newPage();
      await page.goto('');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
      await expect(page.locator('html')).toHaveAttribute('data-surface', surface);
      const background = await pageBackground(page);
      expect(background.token, `${mode} ${surface}`).not.toBe(TRANSPARENT);
      expect(background.actual, `${mode} ${surface}`).toBe(background.token);
      seen[`${mode} ${surface}`] = background.actual;
      await context.close();
    }
  }
  expect(seen['light glass']).not.toBe(seen['dark glass']);
  expect(seen['light solid']).not.toBe(seen['dark solid']);
});

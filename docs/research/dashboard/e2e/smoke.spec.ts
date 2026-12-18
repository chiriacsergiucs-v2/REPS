import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

for (const width of [390, 1280]) {
  test(`standalone plan dashboard at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('./#/');
    await expect(page.getByRole('heading', { name: 'Etape', level: 1 })).toBeVisible();
    for (const name of ['MVP', 'Pilot', 'V1', 'V2'])
      await expect(page.getByRole('main').getByRole('link', { name, exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Switch to English' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    const nav = page.getByRole('navigation', { name: 'Sections' });
    for (const name of ['Questions', 'Legal', 'Competitors', 'Export', 'Milestones']) {
      const link = nav.getByRole('link', { name, exact: true });
      await link.click();
      await expect(link).toHaveAttribute('aria-current', 'page');
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
    }
    expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(width);
    const before = await page.locator('html').getAttribute('data-theme');
    await page.getByRole('button', { name: /^Theme:/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', before === 'dark' ? 'light' : 'dark');
  });
}

test('a task page lists what it needs and an answer is exported as a file', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('./#/sarcina/66');
  await expect(page.getByRole('heading', { level: 1, name: /^Sarcina 66 · / })).toBeVisible();
  await expect(page.getByRole('note')).toContainText('Legal 35');
  await page.goto('./#/intrebari');
  await page.getByRole('textbox', { name: 'Răspunsul tău la întrebarea 6', exact: true }).fill('No prompt.');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page
      .getByRole('button', { name: /^Exportă \(1 / })
      .first()
      .click(),
  ]);
  const file = JSON.parse(readFileSync(await download.path(), 'utf8')) as { kind: string; answers: unknown[] };
  expect(file.kind).toBe('reps-planning-export');
  expect(file.answers).toEqual([{ question: 6, answer: 'No prompt.' }]);
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(390);
});

import { expect, test } from '@playwright/test';

for (const width of [390, 1280]) {
  test(`standalone plan dashboard at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('./#/');
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Spațiu de lucru', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Switch to English' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    const nav = page.getByRole('navigation', { name: 'Sections' });
    for (const name of ['Competitors', 'Proposals', 'Roadmap', 'Decisions', 'Trust', 'Workspace', 'Home']) {
      const link = nav.getByRole('link', { name, exact: true });
      await link.click();
      await expect(link).toHaveAttribute('aria-current', 'page');
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
    }
    await page.goto('./#/workspace');
    await expect(page.getByRole('heading', { name: 'Workspace', level: 1 })).toBeVisible();
    expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(width);
    const before = await page.locator('html').getAttribute('data-theme');
    await page.getByRole('button', { name: /^Theme:/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', before === 'dark' ? 'light' : 'dark');
  });
}

test('published plan and normalized source snapshot share the same source revision', async ({ request }) => {
  const plan = await request.get('./data/plan.json');
  const workspace = await request.get('./data/workspace.json');
  expect(plan.ok()).toBe(true);
  expect(workspace.ok()).toBe(true);
  const p = (await plan.json()) as { meta: { head: string } };
  const s = (await workspace.json()) as { revision: string; items: unknown[]; queue: unknown[] };
  expect(s.revision).toMatch(/^[a-f0-9]{40}$/);
  expect(s.revision.startsWith(p.meta.head)).toBe(true);
  expect(s.items.length).toBeGreaterThan(0);
  expect(s.queue.length).toBeGreaterThan(0);
});

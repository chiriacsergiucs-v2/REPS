// Task 894 (D-729 gap row) on the production build at the tablet widths 768 and 820 px. Signed out, every route in
// light and dark has an h1, no horizontal page scroll (T-195), no target under 24 × 24 CSS px (T-196) and no axe-core
// violation (T-191; the engine is injected, so the context needs `bypassCSP`); e2e/layout.spec.ts and e2e/a11y.spec.ts
// cover 390 and 1280 px. The shell's notice starts and ends where the main column's content does, signed out and, with
// the local stack, signed in. e2e/tablet-width.spec.ts has every route signed in at these widths.
import { expect, test, type Page } from '@playwright/test';
import { ROUTE_PATHS } from './support/routes.ts';
import { screenProblems } from './support/screen-checks.ts';
import { freshEmail, MAILPIT, NEEDS_STACK, signIn } from './support/stack.ts';

const WIDTHS = [768, 820] as const;

test('894 every route signed out at 768 and 820 px: h1, no horizontal scroll, targets and axe within the gates', async ({
  browser,
}) => {
  test.setTimeout(480_000);
  const context = await browser.newContext({
    baseURL: test.info().project.use.baseURL ?? '',
    bypassCSP: true,
    viewport: { width: 768, height: 1024 },
  });
  const page = await context.newPage();
  const problems: string[] = [];
  for (const path of ROUTE_PATHS) {
    await page.goto(path.replace(/^\//, ''));
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await expect(page.getByText('Se încarcă…', { exact: true }), path).toHaveCount(0);
    problems.push(...(await screenProblems(page, path, WIDTHS)));
  }
  await context.close();
  expect(problems).toEqual([]);
});

/** The offline notice's edges against the content box of the main column, at both widths. */
async function expectNoticeAsWideAsContent(page: Page): Promise<void> {
  await page.context().setOffline(true);
  const notice = page.getByRole('status').filter({ hasText: 'Fără conexiune' });
  await expect(notice).toBeVisible();
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 1024 });
    const content = await page.locator('#main').evaluate((main) => {
      const box = main.getBoundingClientRect();
      const style = getComputedStyle(main);
      return {
        left: box.left + Number.parseFloat(style.paddingLeft),
        right: box.right - Number.parseFloat(style.paddingRight),
      };
    });
    const box = await notice.boundingBox();
    expect(box, `${width} px`).not.toBeNull();
    expect(Math.abs((box?.x ?? 0) - content.left), `left edge at ${width} px`).toBeLessThanOrEqual(1);
    expect(
      Math.abs((box?.x ?? 0) + (box?.width ?? 0) - content.right),
      `right edge at ${width} px`,
    ).toBeLessThanOrEqual(1);
  }
  await page.context().setOffline(false);
}

test('894 signed out at 768 and 820 px: the offline notice is as wide as the content', async ({ page }) => {
  await page.goto('');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expectNoticeAsWideAsContent(page);
});

test('894 signed in at 768 and 820 px: the offline notice is as wide as the content', async ({ page }) => {
  test.skip(!MAILPIT, NEEDS_STACK);
  await signIn(page, freshEmail('banner'));
  await expectNoticeAsWideAsContent(page);
});

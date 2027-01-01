// Task 920 (D-729 gap rows): the design lab, a second build under <base>design/, in a real browser: it renders under its
// content security policy with no violation, error or other origin, fits 320, 390 and 1280 px, the service worker does
// not answer it with the app shell, and the account screen's link loads it (that last one needs the local stack).
import { expect, test, type Page } from '@playwright/test';
import { overflow } from './support/a11y.ts';
import { freshEmail, MAILPIT, NEEDS_STACK, signIn } from './support/stack.ts';

/** Collects policy violations, page errors, console errors and requests to other origins from now on. */
async function watch(page: Page, origin: string): Promise<string[]> {
  const problems: string[] = [];
  await page.exposeFunction('repsViolation', (text: string) => problems.push(text));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const report = (window as unknown as { repsViolation: (text: string) => void }).repsViolation;
      report(`CSP ${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (/^https?:$/.test(url.protocol) && url.origin !== origin) problems.push(`request ${url.origin}`);
  });
  return problems;
}

const title = 'reps. Generator de design';

test('920 the design lab renders under its policy at 320, 390 and 1280 px with nothing blocked', async ({
  page,
  baseURL,
}) => {
  const problems = await watch(page, new URL(baseURL ?? '').origin);
  await page.goto('design/');
  await expect(page).toHaveTitle(title);
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute(
    'content',
    /script-src 'self'/,
  );
  await expect(page.locator('[data-demo]').first()).toBeVisible();
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0);
  }
  // The preview's colours come from styles set by script: the policy must not have dropped them.
  const styled = await page
    .locator('[data-demo]')
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(styled).not.toBe('rgba(0, 0, 0, 0)');
  expect(problems).toEqual([]);
});

test('920 with the service worker in control, design/ is still the lab and not the app shell', async ({ page }) => {
  await page.goto('');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  const response = await page.goto('design/');
  expect(response?.fromServiceWorker()).toBe(false);
  await expect(page).toHaveTitle(title);
  await expect(page.locator('[data-demo]').first()).toBeVisible();
});

test('920 signed in, not an admin: the account screen has no design lab link', async ({ page }) => {
  test.skip(!MAILPIT, NEEDS_STACK);
  await signIn(page, freshEmail('e2e-design'));
  await page.goto('cont');
  await expect(page.locator('a[href$="/cont/export"]')).toBeVisible();
  await expect(page.locator('a[href$="/design/"]')).toHaveCount(0);
});

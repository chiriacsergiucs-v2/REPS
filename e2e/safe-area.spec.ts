// Task 892 (D-729 gap row): with an emulated notch (`env(safe-area-inset-*)` set through the DevTools protocol) the
// body is padded by the insets and the page content stays inside the safe area.
import { expect, test } from '@playwright/test';
import { freshEmail, MAILPIT, NEEDS_STACK, signIn } from './support/stack.ts';

const INSETS = { top: 47, right: 44, bottom: 34, left: 44 };
const SIZE = { width: 390, height: 844 };

test('892 at an emulated notch the page content stays inside the safe area', async ({ page }) => {
  await page.setViewportSize(SIZE);
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setSafeAreaInsetsOverride', { insets: INSETS });
  await page.goto('');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const found = await page.evaluate(() => {
    const style = getComputedStyle(document.body);
    const boxes = [...document.querySelectorAll('h1, p, label, input, button, a[href]')]
      .map((el) => el.getBoundingClientRect())
      .filter((box) => box.width > 1 && box.height > 1 && box.bottom > 0);
    return {
      padding: [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft],
      count: boxes.length,
      top: Math.min(...boxes.map((b) => b.top)),
      right: Math.max(...boxes.map((b) => b.right)),
      left: Math.min(...boxes.map((b) => b.left)),
    };
  });
  expect(found.padding).toEqual(['47px', '44px', '34px', '44px']);
  expect(found.count).toBeGreaterThan(3);
  expect(found.top).toBeGreaterThanOrEqual(INSETS.top);
  expect(found.left).toBeGreaterThanOrEqual(INSETS.left);
  expect(found.right).toBeLessThanOrEqual(SIZE.width - INSETS.right);
});

test('892 signed in: the bottom bar, the top bar and a sheet clear the emulated insets', async ({ page }) => {
  test.skip(!MAILPIT, NEEDS_STACK);
  await page.setViewportSize(SIZE);
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setSafeAreaInsetsOverride', { insets: INSETS });
  await signIn(page, freshEmail('safe-area'));

  const boxes = (selector: string) =>
    page.locator(selector).evaluateAll((elements) =>
      elements
        .map((el) => el.getBoundingClientRect())
        .filter((box) => box.width > 1 && box.height > 1)
        .map(({ top, right, bottom, left }) => ({ top, right, bottom, left })),
    );
  const inside = async (selector: string) => {
    const found = await boxes(selector);
    expect(found.length, selector).toBeGreaterThan(0);
    for (const box of found) {
      expect(box.top, selector).toBeGreaterThanOrEqual(INSETS.top);
      expect(box.left, selector).toBeGreaterThanOrEqual(INSETS.left);
      expect(box.right, selector).toBeLessThanOrEqual(SIZE.width - INSETS.right);
      expect(box.bottom, selector).toBeLessThanOrEqual(SIZE.height - INSETS.bottom);
    }
  };

  await inside('nav a, nav button');
  await inside('header a, header button');
  await page.getByRole('button', { name: 'Personalizează', exact: true }).click();
  await page.getByRole('button', { name: 'Adaugă un widget' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  // The sheet slides in: its buttons are measured once it has settled.
  await expect(async () => inside('dialog button')).toPass();
});

// Task 892 (D-729 gap row): with an emulated notch (`env(safe-area-inset-*)` set through the DevTools protocol) the
// body is padded by the insets and the page content stays inside the safe area.
import { expect, test } from '@playwright/test';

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

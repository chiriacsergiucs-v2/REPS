// Task 480 (D-729 gap row, "layout at 320, 390 and 1280 CSS px") on the production build against the local stack: a new
// account meets the six-step setup wizard, each step fits the three widths in light and dark with no target under
// 24 × 24 CSS px and no axe-core violation, and after "Sari peste" a reload does not show it again.
import { expect, test } from '@playwright/test';
import { dialogProblems } from './support/screen-checks.ts';
import { freshEmail, MAILPIT, NEEDS_STACK, signIn, walkthrough, walkthroughMarked } from './support/stack.ts';

test.skip(!MAILPIT, NEEDS_STACK);
test.use({ bypassCSP: true });

test('480 the walkthrough fits 320, 390 and 1280 px and is shown once', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, freshEmail('e2e-walk'), 'keep');
  const sheet = walkthrough(page);
  const problems: string[] = [];
  for (let step = 1; step <= 6; step += 1) {
    await expect(sheet).toContainText(`Pasul ${step} din 6`);
    problems.push(...(await dialogProblems(page, sheet, `step ${step}`, [320, 390, 1280])));
    if (step < 6) await sheet.getByRole('button', { name: step === 1 ? 'Începe' : 'Continuă' }).click();
  }
  expect(problems).toEqual([]);
  await sheet.getByRole('button', { name: 'Înapoi' }).click();
  const marked = walkthroughMarked(page);
  await sheet.getByRole('button', { name: 'Sari peste' }).click();
  await marked;
  await expect(sheet).toHaveCount(0);
  const read = page.waitForResponse((r) => r.url().includes('onboarding') && r.ok());
  await page.reload();
  await read;
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await expect(sheet).toHaveCount(0);
});

// Audit 2026-12-24 P5-01 (D-729 gap row) on the production build against the local stack: a date step keeps the focus
// on the pressed control (food day and calendar month), and a date typed on the keyboard, one segment at a time, moves
// the day only on Enter or when the field is left. A real browser is needed for the native date input.
import { expect, test } from '@playwright/test';
import { freshEmail, MAILPIT, NEEDS_STACK, signIn } from './support/stack.ts';

test.skip(!MAILPIT, NEEDS_STACK);
// The segment order of the native date field follows the locale: month, day, year.
test.use({ locale: 'en-US', viewport: { width: 390, height: 844 } });

test('P5-01 day and month steps keep focus; a typed date commits on Enter or blur', async ({ page }) => {
  await signIn(page, freshEmail('e2e-dates'));
  await page.goto('mancare/2026-03-10');

  const previous = page.getByRole('button', { name: 'Ziua anterioară' });
  await previous.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/mancare\/2026-03-09$/);
  await expect(previous).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/mancare\/2026-03-08$/);
  await expect(previous).toBeFocused();

  const field = page.locator('input.stepper__pick');
  await field.focus();
  await page.keyboard.type('04152026');
  await expect(field).toHaveValue('2026-04-15');
  await expect(page).toHaveURL(/\/mancare\/2026-03-08$/);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/mancare\/2026-04-15$/);
  await expect(field).toHaveValue('2026-04-15');

  await page.locator('h1').focus();
  await field.focus();
  await page.keyboard.type('05202026');
  await expect(page).toHaveURL(/\/mancare\/2026-04-15$/);
  await field.blur();
  await expect(page).toHaveURL(/\/mancare\/2026-05-20$/);

  await page.goto('antrenamente/calendar');
  const month = page.getByRole('button', { name: 'Luna anterioară' });
  await month.focus();
  const shown = page.locator('.stepper__value');
  const before = await shown.textContent();
  await page.keyboard.press('Enter');
  await expect(shown).not.toHaveText(before ?? '');
  await expect(month).toBeFocused();
});

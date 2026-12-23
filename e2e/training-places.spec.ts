// Task 294 (SCR-110, D-729 gap row) on the production build against the local stack: a place is added, gets and loses an
// equipment tag, stays chosen after a reload, and the screen fits 320 px (T-191, T-195, T-196).
import { expect, test } from '@playwright/test';
import { screenProblems } from './support/screen-checks.ts';
import { freshEmail, MAILPIT, NEEDS_STACK, signIn } from './support/stack.ts';

test.skip(!MAILPIT, NEEDS_STACK);
test.use({ bypassCSP: true });

test('294 a training place is added, tagged and kept as the choice of this device', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, freshEmail('e2e-places'));
  await page.goto('antrenamente');
  await page.getByRole('link', { name: 'Locuri de antrenament' }).click();
  await expect(page.getByText('Încă nu ai locuri de antrenament.')).toBeVisible();

  const save = async (opener: string, field: string, text: string) => {
    await page.getByRole('button', { name: opener }).click();
    const dialog = page.getByRole('dialog', { name: opener });
    await dialog.getByRole('textbox', { name: field }).fill(text);
    await dialog.getByRole('button', { name: 'Salvează' }).click();
    await expect(dialog).toBeHidden();
  };
  await save('Adaugă un loc', 'Numele locului', 'Sala mare');
  const place = page.getByRole('button', { name: /^Sala mare / });
  await expect(place).toHaveAttribute('aria-pressed', 'true');
  await save('Adaugă o etichetă', 'Eticheta', 'Bancă');
  const remove = page.getByRole('button', { name: 'Elimină eticheta: bancă' });
  await expect(remove).toBeVisible();
  expect(await screenProblems(page, 'places', [320, 390, 1280])).toEqual([]);

  await page.reload();
  await expect(place).toHaveAttribute('aria-pressed', 'true');
  await remove.click();
  await expect(page.getByText('Locul nu are încă etichete.')).toBeVisible();
});

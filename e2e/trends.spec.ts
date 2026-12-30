// Task 133 (SCR-098, D-729 gap row) on the production build against the local stack: the food day links to the trends,
// five logged days draw them with a text alternative, and the screen fits 320 px (T-191, T-195, T-196).
import { expect, test } from '@playwright/test';
import { screenProblems } from './support/screen-checks.ts';
import { choose, freshEmail, MAILPIT, NEEDS_STACK, signIn } from './support/stack.ts';

test.skip(!MAILPIT, NEEDS_STACK);
test.use({ bypassCSP: true });

test('133 five logged days are shown as trends, with a table of the same numbers', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, freshEmail('e2e-trends'));
  // Last week's days make the weekly recall sheet due on a later load (F-121), depending on today's weekday: close it.
  const recall = page.getByRole('dialog', { name: 'Privire înapoi' });
  await page.addLocatorHandler(recall, async () => {
    await recall.getByRole('button', { name: 'Închide' }).last().click();
  });
  await page.goto('mancare');
  await expect(page).toHaveURL(/\/REPS\/mancare\/\d{4}-\d{2}-\d{2}$/);
  const today = page.url().slice(-10);

  for (let back = 4; back >= 0; back -= 1) {
    const day = new Date(Date.parse(`${today}T12:00:00Z`) - back * 86_400_000).toISOString().slice(0, 10);
    await page.goto(`mancare/${day}`);
    await page.getByRole('button', { name: 'Adaugă mâncare' }).click();
    await page.getByRole('link', { name: 'Introdu valorile de pe etichetă' }).click();
    await page.getByRole('textbox', { name: 'Valoarea energetică de pe etichetă' }).fill('60');
    await choose(page, 'Unitate', 'kcal');
    await choose(page, 'La ce se referă valoarea de pe etichetă', 'la 100 g');
    await page.getByRole('textbox', { name: 'Porția mâncată' }).fill('150');
    await page.getByRole('button', { name: 'Adaugă în jurnal' }).click();
    await expect(page.getByText('Energie înregistrată 90 kcal', { exact: false })).toBeVisible();
  }

  await page.getByRole('link', { name: 'Tendințe pe termen lung' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tendințe' })).toBeVisible();
  await page.getByRole('button', { name: 'Ultimele 7 zile' }).click();
  await expect(page.getByText('5 din 7 zile')).toBeVisible();
  const energy = page.getByRole('region', { name: 'Energie zilnică medie', exact: true });
  await expect(energy.getByRole('img', { name: /^Grafic: / })).toBeVisible();
  await energy.getByText('Vezi valorile ca tabel').click();
  await expect(energy.getByRole('table').getByRole('row')).toHaveCount(6);
  expect(await screenProblems(page, 'trends', [320, 390, 1280])).toEqual([]);
});

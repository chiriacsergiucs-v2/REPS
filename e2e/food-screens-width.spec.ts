// Tasks 141 (SCR-072 Personal foods), 315 (SCR-090 Meal ideas) and 204 (meal and time) D-729 gap rows: the signed-in
// screens with data in them at 320 and 390 px, light and dark (T-191, T-195), against the local stack.
import { expect, test } from '@playwright/test';
import { screenProblems } from './support/screen-checks.ts';
import { choose, freshEmail, MAILPIT, NEEDS_STACK, signIn } from './support/stack.ts';

test.use({ bypassCSP: true, viewport: { width: 390, height: 844 } });
test.skip(!MAILPIT, NEEDS_STACK);

const WIDTHS = [320, 390] as const;

test('141 SCR-072 with a food in the list: no horizontal scroll, no axe violation', async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, freshEmail('g141'));
  await page.goto('mancare/alimente-proprii');
  await expect(page.getByRole('heading', { level: 1, name: 'Alimente proprii' })).toBeVisible();
  await expect(page.getByText('Nu ai niciun aliment propriu încă')).toBeVisible();
  const problems = await screenProblems(page, 'empty', WIDTHS);
  await page
    .getByRole('textbox', { name: 'Nume' })
    .fill('Iaurt de casă cu o denumire foarte lungă și fără prescurtări');
  await choose(page, 'Cantitate de referință', 'la 100 g');
  await page.getByRole('textbox', { name: 'Energie' }).fill('60');
  await choose(page, 'Unitate', 'kcal');
  await page.getByRole('button', { name: 'Salvează alimentul' }).click();
  await expect(page.getByText('Alimentul a fost salvat.')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Iaurt de casă' })).toBeVisible();
  problems.push(...(await screenProblems(page, 'populated', WIDTHS)));
  expect(problems).toEqual([]);
});

test('315 SCR-090 without and with a day goal: no horizontal scroll, no axe violation', async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, freshEmail('g315'));
  await page.goto('mancare/idei');
  await expect(page.getByRole('heading', { level: 1, name: 'Idei de mese' })).toBeVisible();
  await expect(page.getByText('Stabilește un obiectiv de energie', { exact: false })).toBeVisible();
  const problems = await screenProblems(page, 'no goal', WIDTHS);
  await page.goto('mancare/obiective');
  await page.getByText('Schimbă obiectivul').click();
  await page.locator('#goal-energy').fill('2000');
  await choose(page, 'Unitate', 'kcal');
  await page.getByRole('button', { name: 'Salvează obiectivul' }).click();
  await expect(page.getByText('Obiectivul a fost salvat.')).toBeVisible();
  await page.goto('mancare/idei');
  await expect(page.getByRole('heading', { level: 2, name: 'Rămas în ziua aleasă' })).toBeVisible();
  problems.push(...(await screenProblems(page, 'with goal', WIDTHS)));
  expect(problems).toEqual([]);
});

test('204 meal and time on the entry form, the meal groups and the move panel: no horizontal scroll, no axe violation', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await signIn(page, freshEmail('g204'));
  await page.goto('mancare');
  await page.getByRole('button', { name: 'Adaugă mâncare' }).click();
  await page.getByRole('link', { name: 'Introdu valorile de pe etichetă' }).click();
  const meals = page.getByRole('radiogroup', { name: 'Masa', exact: true });
  await expect(meals).toBeVisible();
  await expect(page.getByLabel('Ora (opțional)')).toBeVisible();
  const problems = await screenProblems(page, 'entry form', WIDTHS);
  await page.getByRole('textbox', { name: 'Denumire (opțional)' }).fill('Iaurt natural');
  await page.getByRole('textbox', { name: 'Valoarea energetică de pe etichetă' }).fill('60');
  await choose(page, 'Unitate', 'kcal');
  await choose(page, 'La ce se referă valoarea de pe etichetă', 'la 100 g');
  await page.getByRole('textbox', { name: 'Porția mâncată' }).fill('150');
  // The first radio is "Fără masă"; the second is the first seeded meal.
  await meals.locator('label').nth(1).click();
  await page.getByLabel('Ora (opțional)').fill('08:30');
  await page.getByRole('button', { name: 'Adaugă la Mic dejun' }).click();
  await expect(page).toHaveURL(/\/REPS\/mancare\/\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByRole('link', { name: /Iaurt natural/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Adaugă la / }).first()).toBeVisible();
  problems.push(...(await screenProblems(page, 'day with meal groups', WIDTHS)));
  await page
    .getByRole('button', { name: /Iaurt natural/ })
    .first()
    .click();
  await page.getByRole('menuitem', { name: 'Mută la altă masă' }).click();
  await expect(page.getByRole('group', { name: 'Mută Iaurt natural la altă masă' })).toBeVisible();
  // Opening the panel scrolls the page: measured from the top, so no control sits half under the sticky top bar.
  await page.evaluate(() => window.scrollTo(0, 0));
  problems.push(...(await screenProblems(page, 'move panel', WIDTHS)));
  expect(problems).toEqual([]);
});

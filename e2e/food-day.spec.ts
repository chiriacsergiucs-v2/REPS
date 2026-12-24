// Food journey on the production build against the local stack (WP-031..WP-035; ui-tests.md B2): sign in by emailed
// code, add a label entry and an energy-only entry, and find both on SCR-011 with the per-unit total at 390 px. The
// server computes E (D-408) and the day totals come from the owner-only view (C-FO-06). Needs the stack's public
// settings, as e2e/sign-in.spec.ts; without a stack the journey is skipped, with the reason in the report.
// REPS_SHOT_DIR, when set, receives screenshots of the screens (evidence for a package report; nothing is compared).
import { smallTargets } from './support/a11y.ts';
import { expect, test, type Page } from '@playwright/test';
import { choose, MAILPIT, signIn } from './support/stack.ts';

const SHOTS = process.env.REPS_SHOT_DIR ?? '';

test.skip(!MAILPIT, 'needs the local stack: run through scripts/with-local-stack.mjs (CI S5)');

async function shot(page: Page, name: string): Promise<void> {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/food-${name}.png`, fullPage: true, animations: 'disabled' });
}

test('T-045 T-060 T-126 a label entry and an energy-only entry show on the day with "Energie înregistrată" at 390 px', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 800 });
  await signIn(page, `e2e-food-${Date.now().toString(36)}@example.test`);

  await page.goto('mancare');
  await expect(page).toHaveURL(/\/REPS\/mancare\/\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByText('Nicio intrare')).toBeVisible();
  const day = page.url();

  // SCR-012: 60 kcal per 100 g × 150 g = 90 kcal (TV-001).
  await page.getByRole('button', { name: 'Adaugă mâncare' }).click();
  await page.getByRole('link', { name: 'Introdu valorile de pe etichetă' }).click();
  await page.getByRole('textbox', { name: 'Denumire (opțional)' }).fill('Iaurt natural');
  await page.getByRole('textbox', { name: 'Valoarea energetică de pe etichetă' }).fill('60');
  await choose(page, 'Unitate', 'kcal');
  await choose(page, 'La ce se referă valoarea de pe etichetă', 'la 100 g');
  await page.getByRole('textbox', { name: 'Porția mâncată' }).fill('150');
  await expect(page.getByRole('status', { name: 'Energia porției' })).toHaveText('90 kcal');
  await shot(page, 'label-entry');
  await page.getByRole('button', { name: 'Adaugă în jurnal' }).click();
  await expect(page).toHaveURL(day);
  await expect(page.getByText('Energie înregistrată 90 kcal · 1 intrare · ziua poate fi incompletă')).toBeVisible();

  // SCR-013: 500 kcal for the whole portion.
  await page.getByRole('button', { name: 'Adaugă mâncare' }).click();
  await page.getByRole('link', { name: 'Doar energie' }).click();
  await page.getByRole('textbox', { name: 'Energie' }).fill('500');
  await choose(page, 'Unitate', 'kcal');
  await page.getByRole('checkbox', { name: 'Valoarea este pentru toată porția pe care am mâncat-o' }).check();
  await page.getByRole('button', { name: 'Adaugă în jurnal' }).click();
  await expect(page).toHaveURL(day);
  await expect(page.getByText('Energie înregistrată 590 kcal · 2 intrări · ziua poate fi incompletă')).toBeVisible();
  await expect(page.getByText('doar energie')).toBeVisible();
  await shot(page, 'day');

  // SCR-014: no nutrient was entered, so each is "necunoscut" (BR-008).
  await page.getByRole('link', { name: /Iaurt natural/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Iaurt natural' })).toBeVisible();
  await expect(page.getByText('necunoscut')).toHaveCount(3);
  await shot(page, 'entry');

  // The weekly recall (F-121): none while last week was empty; a week later today's entries make it open.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.clock.setFixedTime(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await page.goto('jurnal');
  const recall = page.getByRole('dialog').filter({ hasText: 'Vezi săptămâna' });
  await expect(recall).toBeVisible();
  expect(await smallTargets(page), 'weekly recall targets').toEqual([]);
  await recall.getByRole('button', { name: 'Închide' }).first().click();
  await expect(recall).toBeHidden();
  // A screen title takes focus after navigation and shows no ring.
  await expect(page.locator('h1')).toHaveCSS('outline-style', 'none');
  expect(errors).toEqual([]);
});

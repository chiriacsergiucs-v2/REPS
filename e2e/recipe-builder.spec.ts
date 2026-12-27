// Task 144 (D-729 gap row, "recipe builder acceptance 4 and round trip") and Task 418 on the production build against the
// local stack: a recipe is made from an own food, typed lines and the dictation fallback, saved, reopened with the same
// values, changed by keyboard only, and the builder fits 320, 390 and 1280 px in light and dark.
import { expect, test } from '@playwright/test';
import { activate, tabTo } from './support/a11y.ts';
import { screenProblems } from './support/screen-checks.ts';
import { choose, freshEmail, MAILPIT, NEEDS_STACK, signIn } from './support/stack.ts';

test.skip(!MAILPIT, NEEDS_STACK);
test.use({ bypassCSP: true });

test('144 418 a recipe round trip, the empty errors, dictation without a recogniser and keyboard editing', async ({
  page,
}) => {
  test.setTimeout(180_000);
  // A browser with no speech recogniser: the control explains it and the field stays usable.
  await page.addInitScript(() => {
    for (const name of ['SpeechRecognition', 'webkitSpeechRecognition'])
      Object.defineProperty(window, name, { value: undefined, configurable: true });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, freshEmail('e2e-recipe'));
  await page.goto('mancare/alimente-proprii');
  await page.getByRole('textbox', { name: 'Nume' }).fill('Orez');
  await choose(page, 'Cantitate de referință', 'la 100 g');
  await page.getByRole('textbox', { name: 'Energie' }).fill('350');
  await choose(page, 'Unitate', 'kcal');
  await page.getByRole('button', { name: 'Salvează alimentul' }).click();
  await expect(page.getByText('Alimentul a fost salvat.')).toBeVisible();

  await page.goto('mancare/alimente-proprii?reteta=noua');
  await expect(page.getByRole('heading', { level: 1, name: 'Rețetă nouă' })).toBeVisible();
  const save = page.getByRole('button', { name: 'Salvează rețeta' });
  await save.click();
  await expect(page.getByText('Adaugă cel puțin un ingredient.')).toBeVisible();
  await expect(page.getByText('Introdu o greutate mai mare decât 0.')).toBeVisible();

  await page.getByRole('button', { name: 'Dictează un ingredient' }).click();
  await expect(
    page.getByText('Dictarea în română nu este disponibilă în acest browser.', { exact: false }),
  ).toBeVisible();
  await page.getByRole('textbox', { name: 'Numele rețetei' }).fill('Orez fiert');
  await page.getByRole('textbox', { name: 'Scrie sau lipește ingrediente' }).fill('200 g orez');
  await page.getByRole('button', { name: 'Propune rândurile' }).click();
  await page.getByRole('button', { name: /^Confirmă/ }).click();
  await page.getByRole('textbox', { name: 'Greutatea preparatului gătit' }).fill('500');
  await page.getByRole('textbox', { name: 'Număr de porții (opțional)' }).fill('2');
  // From the top: scrolled, the skip link parked above the viewport overlaps a row button in axe's geometry.
  await page.evaluate(() => window.scrollTo(0, 0));
  expect(await screenProblems(page, 'builder', [320, 390, 1280])).toEqual([]);
  await page.setViewportSize({ width: 1280, height: 800 });
  await save.click();

  const link = page.getByRole('link', { name: 'Orez fiert' });
  await expect(link).toBeVisible();
  const id = ((await link.getAttribute('href')) ?? '').split('/').pop() ?? '';
  await page.goto(`mancare/alimente-proprii?reteta=${id}`);
  await expect(page.getByRole('textbox', { name: 'Numele rețetei' })).toHaveValue('Orez fiert');
  await expect(page.getByRole('textbox', { name: 'Greutatea preparatului gătit' })).toHaveValue('500');
  await expect(page.getByRole('textbox', { name: 'Număr de porții (opțional)' })).toHaveValue('2');
  const line = page.getByRole('listitem').filter({ hasText: 'Orez' });
  await expect(line).toContainText('200 g');

  const weight = page.getByRole('textbox', { name: 'Greutatea preparatului gătit' });
  await tabTo(page, weight);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('600');
  await activate(page, save);
  // Editing returns to the recipe's own screen.
  await expect(page).toHaveURL(new RegExp(`/mancare/reteta/${id}$`));
  await page.goto(`mancare/alimente-proprii?reteta=${id}`);
  await expect(weight).toHaveValue('600');
});

// Accessibility on the production build (WP-072; QG-16, WCAG 2.2 AA, D-605; ui-tests.md §4):
// - T-196 (SC 2.5.8): every interactive element on every route is at least 24 × 24 CSS px, signed out at 390 and
//   1280 px here, and signed in on every route in e2e/layout.spec.ts.
// - T-192: keyboard-only completion of the first food save, the first set, invitation acceptance and revocation, with
//   the focus ring checked after every Tab (A-05, A-07). Needs the local stack (M-mail); without it these are skipped.
// - A-11 (UI-D29): at 390 px with 200 % text every navigation label is fully visible.
// - T-191 (A-01): the axe-core rules-engine scan (WCAG 2.0-2.2 A and AA, contrast included) of every route in the light
//   and the dark theme at 390 and 1280 px, signed out here and signed in with the local stack. The engine is a dev-only
//   test tool (MPL-2.0, owner decision 2026-12-10, scripts/check-licences.mjs); jsdom runs the same rules after every
//   find-it test (tests/find-it/setup.tsx).
import { expect, test, type Page } from '@playwright/test';
import {
  activate,
  axeViolations,
  chooseByKeyboard,
  clippedNavLabels,
  giveConsentByKeyboard,
  MAILPIT,
  signInByKeyboard,
  smallTargets,
  tabTo,
  typeInto,
} from './support/a11y.ts';
import { ROUTE_PATHS } from './support/routes.ts';

/** T-191: scans every route in both themes at both widths and lists each violation with where it was found. */
async function scanAll(page: Page): Promise<string[]> {
  const found: string[] = [];
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    for (const width of [390, 1280] as const) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of ROUTE_PATHS) {
        await page.goto(path.replace(/^\//, ''));
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
        for (const violation of await axeViolations(page)) found.push(`${path} ${width} px ${theme}: ${violation}`);
      }
    }
  }
  return found;
}

test.describe('T-191 rules-engine scan', () => {
  test.use({ bypassCSP: true });

  test('T-191 every route signed out, light and dark, 390 and 1280 px: no axe-core violation', async ({ page }) => {
    test.setTimeout(240_000);
    expect(await scanAll(page)).toEqual([]);
  });

  test.describe('signed in (local stack)', () => {
    test.skip(!MAILPIT, 'needs the local stack: run through scripts/with-local-stack.mjs (CI S5)');

    test('T-191 every route signed in, light and dark, 390 and 1280 px: no axe-core violation', async ({ page }) => {
      test.setTimeout(480_000);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('');
      await signInByKeyboard(page, `axe-${Date.now().toString(36)}@example.test`);
      await giveConsentByKeyboard(page);
      await expect(page).toHaveURL(/\/REPS\/jurnal$/);
      expect(await scanAll(page)).toEqual([]);
    });
  });
});

for (const width of [390, 1280] as const) {
  test(`T-196 every route signed out at ${width} px: no pointer target under 24 × 24 px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const found: string[] = [];
    for (const path of ROUTE_PATHS) {
      await page.goto(path.replace(/^\//, ''));
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      for (const small of await smallTargets(page)) found.push(`${path}: ${small}`);
    }
    expect(found).toEqual([]);
  });
}

/** The weekly recall a new account meets on the journal, closed with the keyboard only. */
async function closeRecallByKeyboard(page: Page): Promise<void> {
  const recall = page.getByRole('dialog').filter({ hasText: 'Vezi săptămâna' });
  await expect(recall).toBeVisible();
  await activate(page, recall.getByRole('button', { name: 'Închide' }).first());
  await expect(recall).toBeHidden();
}

test.describe('keyboard only (local stack)', () => {
  test.skip(!MAILPIT, 'needs the local stack: run through scripts/with-local-stack.mjs (CI S5)');

  test('T-192 AC-F014-01 the first food save with the keyboard only, focus always visible', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('');
    await signInByKeyboard(page, `kbd-food-${Date.now().toString(36)}@example.test`);
    await giveConsentByKeyboard(page);
    await expect(page).toHaveURL(/\/REPS\/jurnal$/);
    await closeRecallByKeyboard(page);
    await activate(page, page.getByRole('button', { name: 'Adaugă mâncare' }));
    await activate(page, page.getByRole('link', { name: 'Introdu valorile de pe etichetă' }));
    await typeInto(page, page.getByRole('textbox', { name: 'Valoarea energetică de pe etichetă' }), '60');
    await chooseByKeyboard(page, page.getByRole('radiogroup', { name: 'Unitate', exact: true }), 'kcal');
    await chooseByKeyboard(
      page,
      page.getByRole('radiogroup', { name: 'La ce se referă valoarea de pe etichetă' }),
      'la 100 g',
    );
    await typeInto(page, page.getByRole('textbox', { name: 'Porția mâncată' }), '150');
    await expect(page.getByRole('status', { name: 'Energia porției' })).toHaveText('90 kcal');
    await activate(page, page.getByRole('button', { name: 'Adaugă în jurnal' }));
    await expect(page.getByText('Energie înregistrată 90 kcal · 1 intrare · acoperire neconfirmată')).toBeVisible();
  });

  test('T-192 AC-F018-02 the first set with the keyboard only, focus always visible', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('');
    await signInByKeyboard(page, `kbd-set-${Date.now().toString(36)}@example.test`);
    await giveConsentByKeyboard(page);
    await expect(page).toHaveURL(/\/REPS\/jurnal$/);
    await closeRecallByKeyboard(page);
    await activate(page, page.getByRole('button', { name: 'Începe antrenamentul' }));
    await expect(page).toHaveURL(/\/REPS\/antrenamente\/activ$/);
    await activate(page, page.getByRole('button', { name: 'Adaugă exercițiu' }));
    const picker = page.getByRole('dialog', { name: 'Alege exercițiul' });
    await typeInto(page, picker.getByRole('textbox', { name: 'Caută sau scrie un nume' }), 'Ramat cu bara');
    await activate(page, picker.getByRole('button', { name: 'Creează „Ramat cu bara”' }));
    await expect(page.getByRole('heading', { level: 2, name: 'Ramat cu bara' })).toBeVisible();
    await typeInto(page, page.getByRole('textbox', { name: 'Greutate' }), '37,5');
    await chooseByKeyboard(page, page.getByRole('radiogroup', { name: 'Unitate', exact: true }), 'kg');
    await typeInto(page, page.getByRole('textbox', { name: 'Repetări' }), '8');
    await activate(page, page.getByRole('button', { name: 'Salvează setul' }));
    await expect(page.getByText('37,5 kg × 8').first()).toBeVisible();
  });

  test('T-192 AC-F020-01 AC-F021-01 invitation acceptance and revocation with the keyboard only', async ({
    browser,
  }) => {
    const run = Date.now().toString(36);
    const viewport = { width: 390, height: 844 };
    const trainer = await (await browser.newContext({ viewport })).newPage();
    const client = await (await browser.newContext({ viewport })).newPage();

    // Trainer (setup, keyboard too): create the invitation and read its link.
    await trainer.goto('');
    await signInByKeyboard(trainer, `kbd-trainer-${run}@example.test`);
    await giveConsentByKeyboard(trainer);
    await expect(trainer).toHaveURL(/\/REPS\/jurnal$/);
    await closeRecallByKeyboard(trainer);
    await trainer.goto('conexiuni');
    await activate(trainer, trainer.getByRole('link', { name: 'Invită un client' }));
    await typeInto(trainer, trainer.getByLabel('Numele tău, așa cum îl vede clientul'), 'Alex');
    await typeInto(trainer, trainer.getByLabel('Etichetă privată pentru client'), 'Ana');
    await activate(trainer, trainer.getByRole('button', { name: 'Creează invitația' }));
    const linkField = trainer.getByLabel('Link de invitație');
    await expect(linkField).toBeVisible();
    const link = await linkField.inputValue();

    // Client: open the link, sign in, tick workouts with Space, accept with Enter.
    await client.goto(link);
    await signInByKeyboard(client, `kbd-client-${run}@example.test`);
    await expect(client.getByRole('heading', { level: 1, name: 'Invitație de la Alex' })).toBeVisible();
    const workouts = client.getByRole('checkbox', { name: 'Partajez antrenamentele' });
    await tabTo(client, workouts);
    await client.keyboard.press('Space');
    await expect(workouts).toBeChecked();
    await activate(client, client.getByRole('button', { name: 'Accept invitația' }));
    await giveConsentByKeyboard(client);
    await expect(client).toHaveURL(/\/REPS\/jurnal$/);
    await closeRecallByKeyboard(client);

    // Client: revoke workouts on SCR-033 and confirm in the dialog, keyboard only.
    await client.goto('conexiuni');
    await activate(client, client.getByRole('link', { name: /Alex/ }));
    await expect(client.getByRole('heading', { level: 1, name: 'Partajare cu Alex' })).toBeVisible();
    const row = client.getByRole('group', { name: 'Antrenamente' });
    await expect(row).toContainText('Partajat');
    await activate(client, row.getByRole('button', { name: 'Retrage accesul' }));
    const dialog = client.getByRole('alertdialog');
    await expect(dialog).toContainText('Alex nu va mai vedea antrenamentele tale.');
    await activate(client, dialog.getByRole('button', { name: 'Retrage accesul' }));
    await expect(row.getByRole('button', { name: 'Partajează' })).toBeVisible();
    await expect(row).toContainText('Nepartajat');
  });

  test('A-11 UI-D29 at 390 px with 200 % text every navigation label is fully visible', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('');
    await signInByKeyboard(page, `kbd-text-${Date.now().toString(36)}@example.test`);
    await giveConsentByKeyboard(page);
    await expect(page).toHaveURL(/\/REPS\/jurnal$/);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    await expect(page.getByRole('navigation').getByRole('link')).toHaveCount(4);
    expect(await clippedNavLabels(page)).toEqual([]);
  });
});

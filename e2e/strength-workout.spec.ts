// Strength journey on the production build against the local stack (WP-040..WP-043; ui-tests.md B2): sign in by
// emailed code, start a workout, create an exercise, log a set, survive a reload (F-019 draft on the device), finish,
// and find the confirmed session in the history and the calendar at 390 px. Needs the stack's public settings, as
// e2e/sign-in.spec.ts; without a stack the journey is skipped, with the reason in the report.
// RITM_SHOT_DIR, when set, receives screenshots of the screens (evidence for a package report; nothing is compared).
import { expect, test, type Page } from '@playwright/test';

const MAILPIT = process.env.RITM_MAILPIT_URL ?? '';
const SHOTS = process.env.RITM_SHOT_DIR ?? '';

test.skip(!MAILPIT, 'needs the local stack: run through scripts/with-local-stack.mjs (CI S5)');

async function codeFor(email: string): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const found = (await (
      await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)
    ).json()) as { messages: { ID: string }[] };
    const id = found.messages[0]?.ID;
    if (id) {
      const message = (await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json()) as { Text: string };
      const code = /\b(\d{6,10})\b/.exec(message.Text)?.[1];
      if (code) return code;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error('no code email arrived in the mail catcher');
}

async function signIn(page: Page, email: string): Promise<void> {
  await page.goto('');
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByRole('button', { name: 'Trimite codul' }).click();
  await page.getByLabel('Codul primit pe e-mail').fill(await codeFor(email));
  await page.getByRole('button', { name: 'Intră în cont' }).click();
  // SCR-057: a new account gives consent before the first journal use (WP-065).
  await expect(page.getByRole('heading', { level: 1, name: 'Acord pentru datele de sănătate' })).toBeVisible();
  await page.getByRole('button', { name: 'Sunt de acord' }).click();
  await expect(page).toHaveURL(/\/RitM\/jurnal$/);
}

async function shot(page: Page, name: string): Promise<void> {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/strength-${name}.png`, fullPage: true, animations: 'disabled' });
}

test('T-030 T-077 log a set, reload, finish and find the session at 390 px', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 800 });
  await signIn(page, `e2e-strength-${Date.now().toString(36)}@example.test`);

  await page.goto('antrenamente');
  await expect(page.getByText('Niciun antrenament încheiat încă.')).toBeVisible();
  await shot(page, 'workouts-empty');
  await page.getByRole('button', { name: 'Începe antrenamentul' }).click();
  await expect(page).toHaveURL(/\/RitM\/antrenamente\/activ$/);

  // SCR-024: a new account creates its first exercise from the typed name (T-030).
  await page.getByRole('button', { name: 'Adaugă exercițiu' }).click();
  const picker = page.getByRole('dialog', { name: 'Alege exercițiul' });
  await picker.getByRole('textbox', { name: 'Caută sau scrie un nume' }).fill('Ramat cu bara');
  await picker.getByRole('button', { name: 'Creează „Ramat cu bara”' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Ramat cu bara' })).toBeVisible();

  // SCR-021: 37,5 kg × 8 is saved on the device before it shows.
  await page.getByRole('textbox', { name: 'Greutate' }).fill('37,5');
  await page.getByRole('radiogroup', { name: 'Unitate' }).getByText('kg', { exact: true }).click();
  await page.getByRole('textbox', { name: 'Repetări' }).fill('8');
  await page.getByRole('button', { name: 'Salvează setul' }).click();
  await expect(page.getByText('37,5 kg × 8').first()).toBeVisible();
  await shot(page, 'active-set-saved');

  // F-019: a reload keeps the draft with its set (T-077 in a persistent context: the same page reloads).
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Antrenament în desfășurare' })).toBeVisible();
  await expect(page.getByText('37,5 kg × 8')).toHaveCount(1);

  await page.getByRole('button', { name: 'Încheie antrenamentul' }).click();
  await expect(page).toHaveURL(/\/RitM\/antrenamente\/sesiune\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1, name: /^Antrenament din / })).toBeVisible();
  await expect(page.getByText('37,5 kg × 8')).toBeVisible();
  await shot(page, 'session-finished');

  await page.goto('antrenamente');
  await expect(page.getByRole('link', { name: /Ramat cu bara · 1 set/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Începe antrenamentul' })).toBeVisible();
  await shot(page, 'workouts-history');

  await page.getByRole('link', { name: 'Calendar' }).first().click();
  await expect(page).toHaveURL(/\/RitM\/antrenamente\/calendar\/\d{4}-\d{2}$/);
  await expect(page.getByRole('button', { name: /: 1 antrenament$/ })).toBeVisible();
  await shot(page, 'calendar');
  expect(errors).toEqual([]);
});

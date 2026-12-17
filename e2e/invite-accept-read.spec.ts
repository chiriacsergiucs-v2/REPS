// Trainer read journey on the production build against the local stack (WP-059; ui-tests.md B3): two accounts at
// 390 px, signed in by emailed code (M-mail). The trainer invites; the client accepts with workouts ticked and logs a
// workout; the trainer opens the client page and the session (T-083). With the client page open, the client revokes
// workouts; on the next look the trainer's section shows the denied line and no session row (T-241, AC-F090-08). After
// the trainer refreshes, the trainer's own view shows workouts as not shared and still no row (T-095, AC-F021-01).
// Needs a build made with the stack's public settings and RITM_MAILPIT_URL (scripts/with-local-stack.mjs, CI S5);
// without a stack it is skipped. T-010 covers the database's empty list and denied direct read after revocation.
import { expect, test, type Page } from '@playwright/test';
import { giveConsent } from './support/stack.ts';

const MAILPIT = process.env.RITM_MAILPIT_URL ?? '';

test.skip(!MAILPIT, 'needs the local stack: run through scripts/with-local-stack.mjs (CI S5)');

async function codeFor(email: string): Promise<string> {
  for (let attempt = 0; attempt < 75; attempt += 1) {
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

async function signInHere(page: Page, email: string): Promise<void> {
  await expect(page.getByRole('heading', { level: 1, name: 'Intră în cont sau creează unul' })).toBeVisible();
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByRole('button', { name: 'Trimite codul' }).click();
  await expect(page.getByText(`Am trimis un e-mail la ${email}.`, { exact: false })).toBeVisible();
  await page.getByLabel('Codul primit pe e-mail').fill(await codeFor(email));
  await page.getByRole('button', { name: 'Intră în cont' }).click();
}

test('T-083 T-241 T-095 invite, accept with workouts, the trainer reads them; a revocation removes them, at 390 px', async ({
  browser,
}) => {
  const run = Date.now().toString(36);
  const trainerEmail = `trainer-read-${run}@example.test`;
  const clientEmail = `client-read-${run}@example.test`;
  const viewport = { width: 390, height: 844 };
  const trainer = await (await browser.newContext({ viewport })).newPage();
  const client = await (await browser.newContext({ viewport })).newPage();

  // Trainer: invite.
  await trainer.goto('');
  await signInHere(trainer, trainerEmail);
  await giveConsent(trainer);
  await expect(trainer).toHaveURL(/\/REPS\/jurnal$/);
  await trainer.goto('conexiuni/invita');
  await trainer.getByLabel('Numele tău, așa cum îl vede clientul').fill('Alex');
  await trainer.getByLabel('Etichetă privată pentru client').fill('Ana – luni/joi');
  await trainer.getByRole('button', { name: 'Creează invitația' }).click();
  const link = await trainer.getByLabel('Link de invitație').inputValue();

  // Client: accept with workouts ticked, then log one workout.
  await client.goto(link);
  await signInHere(client, clientEmail);
  await client.getByRole('checkbox', { name: 'Partajez antrenamentele' }).check();
  await client.getByRole('button', { name: 'Accept invitația' }).click();
  await giveConsent(client);
  await expect(client).toHaveURL(/\/REPS\/jurnal$/);
  await client.goto('antrenamente');
  await client.getByRole('button', { name: 'Începe antrenamentul' }).click();
  await client.getByRole('button', { name: 'Adaugă exercițiu' }).click();
  const picker = client.getByRole('dialog', { name: 'Alege exercițiul' });
  await picker.getByRole('textbox', { name: 'Caută sau scrie un nume' }).fill('Ramat cu haltera');
  await picker.getByRole('button', { name: 'Creează „Ramat cu haltera”' }).click();
  await client.getByRole('textbox', { name: 'Greutate' }).fill('30');
  await client.getByRole('radiogroup', { name: 'Unitate' }).getByText('kg', { exact: true }).click();
  await client.getByRole('textbox', { name: 'Repetări' }).fill('8');
  await client.getByRole('button', { name: 'Salvează setul' }).click();
  await client.getByRole('button', { name: 'Încheie antrenamentul' }).click();
  await expect(client.getByRole('heading', { level: 1, name: /^Antrenament din / })).toBeVisible();

  // Trainer: the client page lists the session (date and exercise, no count); the session reads 30 kg × 8 (T-083).
  await trainer.goto('conexiuni');
  await trainer.getByRole('link', { name: /Ana – luni\/joi/ }).click();
  await expect(trainer.getByRole('heading', { level: 1, name: 'Ana – luni/joi' })).toBeVisible();
  await expect(trainer.getByText(clientEmail)).toBeVisible();
  const row = trainer.getByRole('link', { name: /Ramat cu haltera/ });
  await expect(row).toBeVisible();
  await expect(trainer.getByText(/\d+ (set|seturi|de seturi)/)).toHaveCount(0);
  await row.click();
  await expect(trainer.getByText('30 kg × 8')).toBeVisible();
  await expect(trainer.getByRole('button', { name: 'Editează setul' })).toHaveCount(0);
  await trainer.goBack();
  await expect(row).toBeVisible();

  // Client: revoke workouts.
  await client.goto('conexiuni');
  await client.getByRole('link', { name: /Alex/ }).click();
  const workoutsRow = client.getByRole('group', { name: 'Antrenamente' });
  await workoutsRow.getByRole('button', { name: 'Retrage accesul' }).click();
  await client.getByRole('alertdialog').getByRole('button', { name: 'Retrage accesul' }).click();
  await expect(workoutsRow).toContainText('Nepartajat');

  // Trainer, page still open: the next look (focus refetch) shows the denied line and no row (T-241, UIAC-SCR042-03).
  await trainer.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(trainer.getByText('Nu mai ai acces la aceste date.')).toBeVisible();
  await expect(trainer.getByRole('link', { name: /Ramat cu haltera/ })).toHaveCount(0);

  // Trainer refreshes (T-095): the trainer's own view of the client shows the category as not shared, with no row.
  await trainer.reload();
  await expect(trainer.getByRole('heading', { level: 1, name: 'Ana – luni/joi' })).toBeVisible();
  await expect(trainer.getByText('Antrenamentele nu sunt partajate.')).toBeVisible();
  await expect(trainer.getByRole('link', { name: /Ramat cu haltera/ })).toHaveCount(0);
});

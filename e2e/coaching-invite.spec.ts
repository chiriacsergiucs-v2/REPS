// Coaching invitation journey on the production build against the local stack (WP-050, WP-058, WP-051; ui-tests.md
// B3, UIJ-02): two accounts at 390 px, signed in by emailed code (M-mail). The trainer creates an invitation; the client
// opens the fragment link signed out, signs in, sees both categories unticked and accepts; the client then shares
// workouts and revokes them. T-004 (the link returns to the invitation after sign-in), T-225 (the token never in the
// address after load, nor in `next`), T-096 (confirmed state after each change). Needs a build made with the stack's
// public settings and REPS_MAILPIT_URL (scripts/with-local-stack.mjs, CI S5); without a stack it is skipped.
// REPS_SHOTS, when set, is a directory for the screenshots of each step.
import { expect, test, type Page } from '@playwright/test';
import { dismissRecall } from './support/screen-checks.ts';
import { giveConsent, MAILPIT, signInHere } from './support/stack.ts';

const SHOTS = process.env.REPS_SHOTS ?? '';

test.skip(!MAILPIT, 'needs the local stack: run through scripts/with-local-stack.mjs (CI S5)');

async function shot(page: Page, name: string): Promise<void> {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/coaching-${name}.png`, fullPage: true });
}

test('T-004 T-225 T-096 a trainer invites, the client accepts with nothing ticked, shares workouts and revokes, at 390 px', async ({
  browser,
}) => {
  const run = Date.now().toString(36);
  const trainerEmail = `trainer-${run}@example.test`;
  const clientEmail = `client-${run}@example.test`;
  const viewport = { width: 390, height: 844 };
  const trainer = await (await browser.newContext({ viewport })).newPage();
  const client = await (await browser.newContext({ viewport })).newPage();
  const clientUrls: string[] = [];
  client.on('request', (r) => clientUrls.push(r.url()));
  client.on('framenavigated', (f) => clientUrls.push(f.url()));

  // Trainer: sign in, create the invitation (asked for a display name, since the account has none).
  await trainer.goto('');
  await signInHere(trainer, trainerEmail);
  await giveConsent(trainer);
  await expect(trainer).toHaveURL(/\/REPS\/jurnal$/);
  await dismissRecall(trainer);
  await trainer.goto('conexiuni');
  await expect(trainer.getByRole('heading', { level: 1, name: 'Conexiuni' })).toBeVisible();
  await trainer.getByRole('link', { name: 'Invită un client' }).click();
  await trainer.getByLabel('Numele tău, așa cum îl vede clientul').fill('Alex');
  await trainer.getByLabel('Etichetă privată pentru client').fill('Ana – luni/joi');
  await trainer.getByRole('button', { name: 'Creează invitația' }).click();
  const linkField = trainer.getByLabel('Link de invitație');
  await expect(linkField).toBeVisible();
  const link = await linkField.inputValue();
  expect(link).toMatch(/\/REPS\/invitatie#[A-Za-z0-9_-]{43}$/);
  const token = link.split('#')[1] ?? '';
  expect(await trainer.getByLabel('Cod', { exact: true }).inputValue()).toMatch(/^[0-9A-Z]{5}-[0-9A-Z]{5}$/);
  expect(await trainer.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await shot(trainer, '1-trainer-invitation-created');

  // Client: open the link signed out; the address drops the token and sign-in carries next=/invitatie only.
  await client.goto(link);
  await expect(client).toHaveURL(/\/REPS\/autentificare\?next=%2Finvitatie$/);
  await shot(client, '2-client-signin-from-link');
  await signInHere(client, clientEmail);
  await expect(client.getByRole('heading', { level: 1, name: 'Invitație de la Alex' })).toBeVisible();
  await expect(client.getByText(`Alex · ${trainerEmail}`)).toBeVisible();
  await expect(client).toHaveURL(/\/REPS\/invitatie$/);
  const workouts = client.getByRole('checkbox', { name: 'Partajez antrenamentele' });
  const food = client.getByRole('checkbox', { name: 'Partajez jurnalul de mâncare' });
  await expect(workouts).not.toBeChecked();
  await expect(food).not.toBeChecked();
  await shot(client, '3-client-invitation-unticked');
  await client.getByRole('button', { name: 'Accept invitația' }).click();
  await giveConsent(client);
  await expect(client).toHaveURL(/\/REPS\/jurnal$/);
  await dismissRecall(client);

  // Client: the connection exists with nothing shared; share workouts, then revoke them.
  await client.goto('conexiuni');
  const row = client.getByRole('link', { name: /Alex/ });
  await expect(row).toContainText('Nimic partajat');
  await shot(client, '4-client-connections-nothing-shared');
  await row.click();
  await expect(client.getByRole('heading', { level: 1, name: 'Partajare cu Alex' })).toBeVisible();
  const workoutsRow = client.getByRole('group', { name: 'Antrenamente' });
  await expect(workoutsRow).toContainText('Nepartajat');
  await workoutsRow.getByRole('button', { name: 'Partajează' }).click();
  await expect(client.getByRole('alertdialog')).toContainText('Alex va vedea antrenamentele tale.');
  await client.getByRole('alertdialog').getByRole('button', { name: 'Partajează' }).click();
  await expect(workoutsRow).toContainText('Partajat');
  await expect(workoutsRow.getByRole('button', { name: 'Retrage accesul' })).toBeVisible();
  await shot(client, '5-client-workouts-shared');
  await workoutsRow.getByRole('button', { name: 'Retrage accesul' }).click();
  await expect(client.getByRole('alertdialog')).toContainText('Alex nu va mai vedea antrenamentele tale.');
  await client.getByRole('alertdialog').getByRole('button', { name: 'Retrage accesul' }).click();
  await expect(workoutsRow.getByRole('button', { name: 'Partajează' })).toBeVisible();
  await expect(workoutsRow).toContainText('Nepartajat');
  const history = client.getByRole('listitem');
  await expect(history.filter({ hasText: /Antrenamente: Partajat$/ })).toHaveCount(1);
  await expect(history.filter({ hasText: /Antrenamente: Nepartajat$/ })).toHaveCount(2);
  await shot(client, '6-client-workouts-revoked');

  // Trainer: the client is listed under "Clienții mei" with the private label and nothing shared now.
  await trainer.goto('conexiuni');
  await expect(trainer.getByRole('heading', { level: 2, name: 'Clienții mei' })).toBeVisible();
  await expect(trainer.getByRole('link', { name: /Ana – luni\/joi/ })).toBeVisible();
  await expect(trainer.getByText(`${clientEmail} · Nimic partajat`)).toBeVisible();
  await shot(trainer, '7-trainer-connections');

  // T-225: apart from opening the link itself, no request URL or address carries the token.
  expect(clientUrls.filter((u) => u !== link && u.includes(token))).toEqual([]);
});

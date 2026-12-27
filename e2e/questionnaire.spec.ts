// Task 461 (D-729 gap row, "layout at 320, 390 and 1280 CSS px") on the production build against the local stack: a
// trainer and a client connect, the client shares workouts, the trainer defines a questionnaire and the client answers
// the due prompt. The trainer's page, the prompt and the answer dialog fit the three widths in light and dark.
import { expect, test } from '@playwright/test';
import { dialogProblems, screenProblems } from './support/screen-checks.ts';
import { freshEmail, giveConsent, MAILPIT, NEEDS_STACK, signInHere } from './support/stack.ts';

test.skip(!MAILPIT, NEEDS_STACK);

const WIDTHS = [320, 390, 1280] as const;

test('461 a questionnaire is defined, answered and gone, and fits 320, 390 and 1280 px', async ({ browser }) => {
  test.setTimeout(240_000);
  const options = {
    baseURL: test.info().project.use.baseURL ?? '',
    bypassCSP: true,
    viewport: { width: 390, height: 844 },
  };
  const trainerContext = await browser.newContext(options);
  const clientContext = await browser.newContext(options);
  const trainer = await trainerContext.newPage();
  const client = await clientContext.newPage();

  await trainer.goto('');
  await signInHere(trainer, freshEmail('e2e-q-trainer'));
  await giveConsent(trainer);
  await expect(trainer).toHaveURL(/\/REPS\/jurnal$/);
  await trainer.goto('conexiuni');
  await trainer.getByRole('link', { name: 'Invită un client' }).click();
  await trainer.getByLabel('Numele tău, așa cum îl vede clientul').fill('Alex');
  await trainer.getByLabel('Etichetă privată pentru client').fill('Ana');
  await trainer.getByRole('button', { name: 'Creează invitația' }).click();
  const link = await trainer.getByLabel('Link de invitație').inputValue();

  await client.goto(link);
  await signInHere(client, freshEmail('e2e-q-client'));
  await client.getByRole('button', { name: 'Accept invitația' }).click();
  await giveConsent(client);
  await expect(client).toHaveURL(/\/REPS\/jurnal$/);
  await client.goto('conexiuni');
  await client.getByRole('link', { name: /Alex/ }).click();
  await client.getByRole('group', { name: 'Antrenamente' }).getByRole('button', { name: 'Partajează' }).click();
  await client.getByRole('alertdialog').getByRole('button', { name: 'Partajează' }).click();
  await expect(client.getByRole('alertdialog')).toHaveCount(0);

  await trainer.goto('conexiuni');
  await trainer.getByRole('link', { name: /Ana/ }).click();
  await trainer.getByRole('button', { name: 'Creează chestionarul' }).click();
  const editor = trainer.getByRole('dialog');
  await editor.getByRole('textbox', { name: 'Întrebări' }).fill('Cum ai dormit?');
  await editor.getByRole('button', { name: 'Salvează' }).click();
  await expect(editor).toHaveCount(0);
  await expect(trainer.getByRole('listitem').filter({ hasText: 'Cum ai dormit?' })).toBeVisible();
  const problems = await screenProblems(trainer, 'trainer', WIDTHS);

  await client.goto('jurnal');
  await expect(client.getByText('Ai un chestionar de completat de la Alex.')).toBeVisible();
  problems.push(...(await screenProblems(client, 'prompt', WIDTHS)));
  await client.getByRole('button', { name: 'Răspunde', exact: true }).click();
  const answer = client.getByRole('dialog');
  await answer.getByRole('textbox', { name: 'Cum ai dormit?' }).fill('Bine');
  problems.push(...(await dialogProblems(client, answer, 'answer', WIDTHS)));
  await answer.getByRole('button', { name: 'Trimite răspunsurile' }).click();
  await expect(client.getByText('Răspunsurile au fost salvate.')).toBeVisible();
  await expect(client.getByText('Ai un chestionar de completat de la Alex.')).toHaveCount(0);
  await client.reload();
  await expect(client.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await client.waitForLoadState('networkidle');
  await expect(client.getByText('Ai un chestionar de completat de la Alex.')).toHaveCount(0);
  expect(problems).toEqual([]);
  await trainerContext.close();
  await clientContext.close();
});

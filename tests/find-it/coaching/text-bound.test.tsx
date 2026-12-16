// Text bound of 2,000 characters (OPEN-401; Tasks 124, 126, 127; T-173, T-236) at 390 and 1280 px with the in-memory
// coaching fake: SCR-043 Save over the bound and a server `too_long` answer, SCR-022 client comment composer with its
// bound and audience line, and no comment control on a draft (SCR-021).
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { newDraft } from '../../../apps/web/src/domains/strength/index.ts';
import { t } from '../../../apps/web/src/platform/i18n/index.ts';
import type { Uuid } from '../../../apps/web/src/shared/ids.ts';
import { err } from '../../../apps/web/src/shared/result.ts';
import type { IanaZone, Instant } from '../../../apps/web/src/shared/time.ts';
import { fakeCoaching } from '../fakes/coaching.ts';
import { ALEX, connection, fakeConsent } from '../fakes/consent.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT, WIDTHS, type Width } from '../setup.tsx';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';
import { clientRoute, renderTrainer, resetCoaching, trainerWorld } from './coaching-render.tsx';

afterEach(async () => {
  await resetStrength();
  await resetCoaching();
});

const TOO_LONG = t('coach.textTooLong', { max: '2.000' });
const OVER = 'a'.repeat(2001);

describe.each(WIDTHS)('SCR-043 text bound at %i px', (width) => {
  test('Task 124 over 2,000 characters Save is aria-disabled with the bound message and sends nothing', async () => {
    expect(TOO_LONG).toBe('Textul poate avea cel mult 2.000 de caractere.');
    const world = trainerWorld();
    const { user } = renderTrainer(world, { route: clientRoute(world), width });
    await user.click(await screen.findByRole('button', { name: t('prep.pin') }));
    const dialog = await screen.findByRole('dialog', { name: t('prep.heading') });
    const box = within(dialog).getByLabelText(t('prep.text'));
    await user.click(box);
    await user.paste(OVER);
    const save = within(dialog).getByRole('button', { name: t('action.save') });
    expect(save.getAttribute('aria-disabled')).toBe('true');
    expect(within(dialog).getByText(TOO_LONG)).toBeTruthy();
    await user.click(save);
    expect(world.coaching.calls.filter((c) => c.name === 'savePreparationNote')).toHaveLength(0);
    // One character fewer is exactly the bound: Save is allowed again.
    await user.type(box, '{Backspace}');
    expect(within(dialog).queryByText(TOO_LONG)).toBeNull();
    expect(save.getAttribute('aria-disabled')).not.toBe('true');
  });

  test('Task 124 a server too_long answer shows the same message and keeps the text', async () => {
    const world = trainerWorld();
    world.coaching.savePreparationNote = async () => err({ kind: 'invalid', field: 'body', code: 'too_long' });
    const { user } = renderTrainer(world, { route: clientRoute(world), width });
    await user.click(await screen.findByRole('button', { name: t('prep.pin') }));
    const dialog = await screen.findByRole('dialog', { name: t('prep.heading') });
    await user.type(within(dialog).getByLabelText(t('prep.text')), 'Genunchi stâng sensibil');
    await user.click(within(dialog).getByRole('button', { name: t('action.save') }));
    const alert = await within(dialog).findByRole('alert');
    expect(alert.textContent).toBe(TOO_LONG);
    expect((within(dialog).getByLabelText(t('prep.text')) as HTMLTextAreaElement).value).toBe(
      'Genunchi stâng sensibil',
    );
  });
});

function openSession(width: Width, options: { trainers: string[] }) {
  const strength = fakeStrength();
  const row = strength.seedExercise('Ramat cu haltera');
  const session = strength.seedSession({
    date: '2026-12-08',
    sets: [{ exercise: row, load: '30', unit: 'kg', reps: 10 }],
  });
  const consent = fakeConsent({ me: CLIENT.id });
  for (const name of options.trainers) {
    consent.connections.push(
      connection(CLIENT.id, { trainerName: name, trainerEmail: `${name.toLowerCase()}@exemplu.ro` }),
    );
  }
  const coaching = fakeCoaching({ me: CLIENT.id, role: 'client' });
  const rendered = renderStrength({
    route: `/antrenamente/sesiune/${session.id}`,
    width,
    strength,
    data: { consent, coaching },
  });
  return { ...rendered, coaching };
}

describe.each(WIDTHS)('SCR-022 comment composer at %i px', (width) => {
  test('T-236 the compose box names the trainer through aria-describedby, before Save', async () => {
    const { user } = openSession(width, { trainers: [ALEX.name] });
    await user.click(await screen.findByRole('button', { name: t('comment.add') }));
    const line = t('comment.visibleTo', { trainers: ALEX.name });
    // The compose box is described by the audience line (D-327).
    expect(screen.getByRole('textbox', { name: t('comment.label'), description: line })).toBeTruthy();
    const save = screen.getByRole('button', { name: t('comment.save') });
    const hint = screen.getByText(line);
    expect(hint.compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('T-236 with no trainer sharing, the line says "Vizibil doar pentru tine"', async () => {
    const { user } = openSession(width, { trainers: [] });
    await user.click(await screen.findByRole('button', { name: t('comment.add') }));
    expect(screen.getByRole('textbox', { name: t('comment.label'), description: t('comment.onlyYou') })).toBeTruthy();
  });

  test('Task 126 over the bound Save is aria-disabled with the bound message and adds nothing; at the bound it sends', async () => {
    const { user, coaching } = openSession(width, { trainers: [ALEX.name] });
    await user.click(await screen.findByRole('button', { name: t('comment.add') }));
    const box = screen.getByLabelText(t('comment.label'));
    await user.click(box);
    await user.paste(OVER);
    const save = screen.getByRole('button', { name: t('comment.save') });
    expect(save.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText(TOO_LONG)).toBeTruthy();
    await user.click(save);
    expect(coaching.calls.filter((c) => c.name === 'addSessionComment')).toHaveLength(0);
    await user.type(box, '{Backspace}');
    expect(screen.queryByText(TOO_LONG)).toBeNull();
    await user.click(save);
    await waitFor(() => expect(coaching.calls.filter((c) => c.name === 'addSessionComment')).toHaveLength(1));
  });

  test('Task 126 a server too_long answer shows the bound message', async () => {
    const { user, coaching } = openSession(width, { trainers: [] });
    coaching.addSessionComment = async () => err({ kind: 'invalid', field: 'body', code: 'too_long' });
    await user.click(await screen.findByRole('button', { name: t('comment.add') }));
    await user.type(screen.getByLabelText(t('comment.label')), 'Un comentariu');
    await user.click(screen.getByRole('button', { name: t('comment.save') }));
    expect((await screen.findByRole('alert')).textContent).toBe(TOO_LONG);
  });
});

describe.each(WIDTHS)('SCR-021 draft at %i px', (width) => {
  test('T-173 a draft workout has no comment control', async () => {
    const strength = fakeStrength();
    strength.seedExercise('Ramat cu haltera');
    const consent = fakeConsent({ me: CLIENT.id });
    consent.connections.push(connection(CLIENT.id));
    const coaching = fakeCoaching({ me: CLIENT.id, role: 'client' });
    strength.draft = newDraft({
      accountId: CLIENT.id,
      sessionId: 'eeeeeeee-0000-4000-8000-000000000001' as Uuid,
      now: '2026-12-08T08:00:00.000Z' as Instant,
      zone: 'Europe/Bucharest' as IanaZone,
    });
    renderStrength({ route: '/antrenamente/activ', width, strength, data: { consent, coaching } });
    expect(await screen.findByRole('button', { name: t('active.addExercise') })).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('comment.add') })).toBeNull();
    expect(screen.queryByLabelText(t('comment.label'))).toBeNull();
    expect(screen.queryByRole('heading', { name: t('session.comments') })).toBeNull();
  });
});

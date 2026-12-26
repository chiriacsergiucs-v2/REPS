// Audit batch B010 on SCR-022: focus after the view swaps of a saved session (P5-25), a restore that failed (P1-29),
// the edit-save message inside its dialog (P1-30) and the date saved on blur (P5-22).
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { err } from '@reps/shared/result';
import { fakeStrength } from '../fakes/strength.ts';
import { rowName } from '../../row-name.ts';
import { WIDTHS, type Width } from '../setup.tsx';
import { renderStrength, resetStrength } from './strength-render.tsx';

afterEach(async () => {
  vi.restoreAllMocks();
  await resetStrength();
});

const TITLE = () => t('session.title', { date: '7 dec. 2026' });
const focused = () => document.activeElement;

async function open(width: Width, reps: number[] = [8, 10]) {
  const strength = fakeStrength();
  const row = strength.seedExercise('Ramat cu bara');
  const session = strength.seedSession({
    date: '2026-12-07',
    sets: reps.map((n) => ({ exercise: row, load: '30', unit: 'kg' as const, reps: n })),
  });
  const revise = vi.spyOn(strength, 'reviseSession');
  const { user } = renderStrength({ route: `/antrenamente/sesiune/${session.id}`, width, strength });
  await screen.findByRole('heading', { level: 1, name: TITLE() });
  return { strength, session, revise, user };
}

type User = Awaited<ReturnType<typeof open>>['user'];

async function deleteSession(user: User) {
  await user.click(screen.getByRole('button', { name: t('session.delete') }));
  await user.click(await screen.findByRole('button', { name: t('action.delete') }));
  return screen.findByRole('heading', { level: 1, name: t('session.deleted') });
}

describe.each(WIDTHS)('SCR-022 focus at %i px', (width) => {
  test('deleting the session focuses the new heading; Undo focuses the session heading', async () => {
    const { user } = await open(width);
    const gone = await deleteSession(user);
    await waitFor(() => expect(focused()).toBe(gone));
    await user.click(screen.getByRole('button', { name: t('action.undoDelete') }));
    const back = await screen.findByRole('heading', { level: 1, name: TITLE() });
    await waitFor(() => expect(focused()).toBe(back));
  });

  test('deleting a set takes its row, and focus does not fall to the body', async () => {
    const { user } = await open(width);
    await user.click(screen.getAllByRole('button', { name: rowName('active.deleteSet') })[0] as HTMLElement);
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: t('action.delete') }));
    await waitFor(() => expect(screen.getAllByRole('button', { name: rowName('active.deleteSet') })).toHaveLength(1));
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull();
      expect(focused()).not.toBe(document.body);
    });
  });

  test('P1-29 a failed restore says why and keeps the Undo, which works when pressed again', async () => {
    const { strength, session, user } = await open(width);
    await deleteSession(user);
    vi.spyOn(strength, 'setSessionDeleted').mockImplementationOnce(async () => err({ kind: 'offline' }));
    await user.click(screen.getByRole('button', { name: t('action.undoDelete') }));
    expect((await screen.findByRole('alert')).textContent).toContain(t('error.offlineWrite'));
    expect(strength.sessions.get(session.id)?.deletedAt).not.toBeNull();
    await user.click(screen.getByRole('button', { name: t('action.undoDelete') }));
    expect(await screen.findByRole('heading', { level: 1, name: TITLE() })).toBeTruthy();
    expect(strength.sessions.get(session.id)?.deletedAt).toBeNull();
  });

  test('P1-30 a failed set save shows its message inside the dialog, which stays open', async () => {
    const { revise, user } = await open(width);
    revise.mockImplementationOnce(async () => err({ kind: 'offline' }));
    await user.click(screen.getAllByRole('button', { name: rowName('active.editSet') })[0] as HTMLElement);
    const dialog = await screen.findByRole('dialog', { name: t('active.editSet') });
    await user.click(within(dialog).getByRole('button', { name: t('action.saveChanges') }));
    await waitFor(() => expect(within(dialog).getByRole('alert').textContent).toContain(t('error.offlineWrite')));
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  test('P5-22 typing a date saves nothing until the field is left, then saves once', async () => {
    const { strength, session, revise } = await open(width);
    const date = screen.getByLabelText(t('active.date'));
    fireEvent.focus(date);
    for (const step of ['0002-12-05', '0020-12-05', '0202-12-05', '2026-12-05']) {
      fireEvent.change(date, { target: { value: step } });
    }
    expect(revise).not.toHaveBeenCalled();
    fireEvent.blur(date);
    await waitFor(() => expect(strength.sessions.get(session.id)?.sessionDate).toBe('2026-12-05'));
    expect(revise).toHaveBeenCalledTimes(1);
  });
});

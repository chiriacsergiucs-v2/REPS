// Audit batch B010 on SCR-022: a failed session restore says why and keeps the Undo (P1-29), a failed set edit says so
// inside its dialog (P1-30), and a typed date is saved only when the field loses focus (P5-22).
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import type { OperationId } from '@reps/shared/ids';
import { err } from '@reps/shared/result';
import { fakeStrength } from '../fakes/strength.ts';
import { renderStrength, resetStrength } from './strength-render.tsx';
import { rowName } from '../../row-name.ts';
import '../modules/strength.ts';

afterEach(resetStrength);

function open() {
  const strength = fakeStrength();
  const exercise = strength.seedExercise('Ramat cu bara');
  const session = strength.seedSession({ date: '2026-12-07', sets: [{ exercise, load: '30', unit: 'kg', reps: 8 }] });
  const view = renderStrength({ route: `/antrenamente/sesiune/${session.id}`, strength });
  return { strength, session, ...view };
}
const title = () => screen.findByRole('heading', { level: 1, name: t('session.title', { date: '7 dec. 2026' }) });

describe('SCR-022 failures', () => {
  test('a restore the server did not take shows the error and offers the same Undo again', async () => {
    const { strength, session, user } = open();
    await title();
    await user.click(screen.getByRole('button', { name: t('session.delete') }));
    await user.click(await screen.findByRole('button', { name: t('action.delete') }));
    await screen.findByRole('heading', { level: 1, name: t('session.deleted') });
    const real = strength.setSessionDeleted.bind(strength);
    const ids: OperationId[] = [];
    strength.setSessionDeleted = async (input, opts) => {
      ids.push(opts.operationId);
      return ids.length === 1 ? err({ kind: 'offline' }) : real(input, opts);
    };

    await user.click(await screen.findByRole('button', { name: t('action.undoDelete') }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.offlineWrite'));
    await user.click(await screen.findByRole('button', { name: t('action.undoDelete') }));

    await title();
    expect(ids).toHaveLength(2);
    expect(strength.sessions.get(session.id)?.deletedAt).toBeNull();
  });

  test('a failed set edit shows its message inside the dialog', async () => {
    const { strength, user } = open();
    await title();
    strength.reviseSession = async () => err({ kind: 'offline' });
    await user.click(screen.getByRole('button', { name: rowName('active.editSet') }));
    const dialog = await screen.findByRole('dialog', { name: t('active.editSet') });
    const reps = within(dialog).getByRole('textbox', { name: t('set.reps') });
    await user.clear(reps);
    await user.type(reps, '9');
    await user.click(within(dialog).getByRole('button', { name: t('action.saveChanges') }));
    expect((await within(dialog).findByRole('alert')).textContent).toBe(t('error.offlineWrite'));
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    reps.focus();
    await user.keyboard('{Escape}');
    await user.click(await screen.findByRole('button', { name: t('dialog.discard.confirm') }));
  });

  test('nothing is saved while the date is being typed; leaving the field saves the last value once', async () => {
    const { strength, session, user } = open();
    await title();
    const real = strength.reviseSession.bind(strength);
    const dates: string[] = [];
    strength.reviseSession = async (input, opts) => {
      dates.push(input.sessionDate);
      return real(input, opts);
    };
    const field = screen.getByLabelText(t('active.date'));
    field.focus();
    for (const value of ['0002-12-05', '0020-12-05', '2026-12-05']) fireEvent.change(field, { target: { value } });
    expect(dates).toEqual([]);

    await user.tab();

    await waitFor(() => expect(strength.sessions.get(session.id)?.sessionDate).toBe('2026-12-05'));
    expect(dates).toEqual(['2026-12-05']);
  });
});

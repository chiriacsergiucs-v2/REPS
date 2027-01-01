// SCR-021: the screen never writes its own, older copy of the draft over what another tab or window stored (BR-019,
// D-426). The other tab is played by changing the stored draft behind the open screen.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { href } from '../../../apps/web/src/app/router.tsx';
import { addSet, newDraft } from '../../../apps/web/src/domains/strength/index.ts';
import { t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { IanaZone, Instant } from '@reps/shared/time';
import { fakeStrength, type FakeStrength } from '../fakes/strength.ts';
import { CLIENT, WIDTHS } from '../setup.tsx';
import { appPath, renderStrength, resetStrength } from './strength-render.tsx';
import { rowName } from '../../row-name.ts';
import '../modules/strength.ts';

afterEach(resetStrength);

const uuid = (n: number) => `eeeeeeee-0000-4000-8000-00000000000${n}` as Uuid;

function world() {
  const strength = fakeStrength();
  const exercise = strength.seedExercise('Ramat cu bara');
  const addStored = (n: number, load: string) => {
    strength.draft = addSet(strength.draft as NonNullable<FakeStrength['draft']>, {
      id: uuid(n),
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      loadValue: load as Decimal,
      loadUnit: 'kg',
      reps: 8,
      savedAt: '2026-12-08T08:05:00.000Z' as Instant,
    });
  };
  strength.draft = newDraft({
    accountId: CLIENT.id,
    sessionId: uuid(1),
    now: '2026-12-08T08:00:00.000Z' as Instant,
    zone: 'Europe/Bucharest' as IanaZone,
  });
  addStored(2, '30');
  return { strength, addStored };
}
const loads = (strength: FakeStrength) => strength.draft?.sets.map((s) => s.loadValue);

describe.each(WIDTHS)('a screen left behind by another tab at %i px', (width) => {
  const open = async (strength: FakeStrength) => {
    const view = renderStrength({ route: '/antrenamente/activ', width, strength });
    await screen.findByText(t('active.resumed'));
    return view;
  };

  test('a delete in the stale screen keeps the set the other tab saved', async () => {
    const { strength, addStored } = world();
    const { user } = await open(strength);
    addStored(3, '40');
    await user.click(screen.getByRole('button', { name: rowName('active.deleteSet') }));
    await waitFor(() => expect(loads(strength)).toEqual(['40']));
  });

  test('a rename confirmed after a later set keeps that set, under the new name', async () => {
    const { strength, addStored } = world();
    const { user } = await open(strength);
    await user.click(screen.getByRole('button', { name: t('exercise.menu', { exercise: 'Ramat cu bara' }) }));
    await user.click(await screen.findByRole('menuitem', { name: t('exercise.rename') }));
    const dialog = await screen.findByRole('dialog', { name: t('rename.title') });
    addStored(3, '40');
    const field = within(dialog).getByRole('textbox', { name: t('rename.label') });
    await user.clear(field);
    await user.type(field, 'Ramat aplecat');
    await user.click(within(dialog).getByRole('button', { name: t('action.save') }));
    await waitFor(() =>
      expect(strength.draft?.sets.map((s) => [s.loadValue, s.exerciseName])).toEqual([
        ['30', 'Ramat aplecat'],
        ['40', 'Ramat aplecat'],
      ]),
    );
  });

  test('nothing is written over a draft that was replaced', async () => {
    const { strength } = world();
    const { user } = await open(strength);
    const other = newDraft({
      accountId: CLIENT.id,
      sessionId: uuid(9),
      now: '2026-12-08T09:00:00.000Z' as Instant,
      zone: 'Europe/Bucharest' as IanaZone,
    });
    strength.draft = other;
    await user.click(screen.getByRole('button', { name: rowName('active.deleteSet') }));
    await waitFor(() => expect(appPath()).toBe(href('/antrenamente')));
    expect(strength.draft).toEqual(other);
  });

  const discardHere = async (user: Awaited<ReturnType<typeof open>>['user']) => {
    await user.click(screen.getByRole('button', { name: t('active.discard') }));
    const dialog = await screen.findByRole('alertdialog', { name: t('active.discard') });
    await user.click(within(dialog).getByRole('button', { name: t('active.discard') }));
  };

  test('a discard in the stale screen keeps the new workout the other tab started', async () => {
    const { strength } = world();
    const { user } = await open(strength);
    const other = newDraft({
      accountId: CLIENT.id,
      sessionId: uuid(9),
      now: '2026-12-08T09:00:00.000Z' as Instant,
      zone: 'Europe/Bucharest' as IanaZone,
    });
    strength.draft = other;
    await discardHere(user);
    await waitFor(() => expect(appPath()).toBe(href('/antrenamente')));
    expect(strength.draft).toEqual(other);
  });

  test('a discard in the stale screen keeps the finish the other tab sent without an answer', async () => {
    const { strength } = world();
    const { user } = await open(strength);
    const sent = {
      ...(strength.draft as NonNullable<FakeStrength['draft']>),
      status: 'unconfirmed' as const,
      finishOperationId: uuid(7) as string as NonNullable<NonNullable<FakeStrength['draft']>['finishOperationId']>,
    };
    strength.draft = sent;
    await discardHere(user);
    expect(await screen.findByText(t('active.unconfirmedNoDiscard'))).toBeTruthy();
    expect(screen.getByRole('button', { name: t('action.retry') })).toBeTruthy();
    expect(strength.draft).toEqual(sent);
  });
});

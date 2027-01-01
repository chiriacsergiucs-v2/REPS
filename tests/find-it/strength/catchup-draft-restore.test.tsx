// Audit batch B003, web: the draft is stored as unconfirmed while a finish is sent; a late prefill never fills another
// exercise or typed fields; a refused set focuses the first invalid field; Undo of a confirmed set delete restores the
// set's position, group, warm-up, effort and exclusion flag.
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { addSet, newDraft, type PerformedSet } from '../../../apps/web/src/domains/strength/index.ts';
import { t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { IanaZone, Instant } from '@reps/shared/time';
import { fakeStrength, type FakeStrength } from '../fakes/strength.ts';
import { CLIENT } from '../setup.tsx';
import { renderStrength, resetStrength } from './strength-render.tsx';
import { rowName } from '../../row-name.ts';
import '../modules/strength.ts';

afterEach(async () => {
  await resetStrength();
});

const NAMES = ['Genuflexiuni', 'Ramat cu bara'];

function startDraft(strength: FakeStrength) {
  let draft = newDraft({
    accountId: CLIENT.id,
    sessionId: 'eeeeeeee-0000-4000-8000-000000000001' as Uuid,
    now: '2026-12-08T08:00:00.000Z' as Instant,
    zone: 'Europe/Bucharest' as IanaZone,
  });
  const exercises = NAMES.map((name) => strength.seedExercise(name));
  exercises.forEach((exercise, i) => {
    draft = addSet(draft, {
      id: `eeeeeeee-0000-4000-8000-00000000010${i}` as Uuid,
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      loadValue: '80' as Decimal,
      loadUnit: 'kg',
      reps: 5,
      savedAt: '2026-12-08T08:05:00.000Z' as Instant,
    });
  });
  strength.draft = draft;
  return exercises;
}

const open = (strength: FakeStrength) => renderStrength({ route: '/antrenamente/activ', strength });
const addSetFor = (exercise: string) =>
  screen.findByRole('button', { name: t('a11y.itemAction', { action: t('active.addSet'), item: exercise }) });
const field = (key: 'set.load' | 'set.reps') => screen.getByRole('textbox', { name: t(key) }) as HTMLInputElement;

describe('SCR-021 while a finish is sent', () => {
  test('the stored draft is already unconfirmed when the send starts, and a reload from it opens frozen', async () => {
    const strength = fakeStrength();
    startDraft(strength);
    let atSend: FakeStrength['draft'] = null;
    const calls = strength.finishCalls;
    const push = calls.push.bind(calls);
    // The server call records itself first: what the device holds at that moment is what a reload would find.
    calls.push = (...sent) => {
      atSend = structuredClone(strength.draft);
      return push(...sent);
    };
    const first = open(strength);
    await first.user.click(await screen.findByRole('button', { name: t('active.finish') }));
    await waitFor(() => expect(strength.finishCalls).toHaveLength(1));
    expect(atSend).toMatchObject({ status: 'unconfirmed', finishOperationId: strength.finishCalls[0]?.operationId });

    await screen.findByRole('heading', { level: 1, name: t('session.title', { date: '8 dec. 2026' }) });
    cleanup();
    await new Promise((resolve) => setTimeout(resolve, 30));
    strength.draft = atSend;
    open(strength);
    expect(await screen.findByText(t('active.unconfirmedReadOnly'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('active.addExercise') })).toBeNull();
    expect(screen.queryByRole('button', { name: rowName('active.deleteSet') })).toBeNull();
    expect(screen.getByRole('button', { name: t('action.retry') })).toBeTruthy();
  });
});

describe('SCR-021 late prefill and refused set', () => {
  /** A prefill that answers when the test says so. */
  function heldPrefill(strength: FakeStrength) {
    const answers = new Map<Uuid, () => void>();
    strength.resumePrefill = (exerciseId) =>
      new Promise((resolve) =>
        answers.set(exerciseId, () =>
          resolve({ loadValue: '99' as Decimal, loadUnit: 'kg', reps: 9, from: { kind: 'this_session' } } as never),
        ),
      );
    return answers;
  }

  test('a late answer for the exercise chosen before fills nothing', async () => {
    const strength = fakeStrength();
    const [squat] = startDraft(strength);
    const answers = heldPrefill(strength);
    const { user } = open(strength);
    await user.click(await addSetFor('Genuflexiuni'));
    await user.click(await addSetFor('Ramat cu bara'));
    await act(async () => answers.get((squat as { id: Uuid }).id)?.());
    expect(field('set.load').value).toBe('');
    expect(field('set.reps').value).toBe('');
  });

  test('an answer that arrives after typing leaves the typed value', async () => {
    const strength = fakeStrength();
    const [squat] = startDraft(strength);
    const answers = heldPrefill(strength);
    const { user } = open(strength);
    await user.click(await addSetFor('Genuflexiuni'));
    await user.type(field('set.load'), '42');
    await act(async () => answers.get((squat as { id: Uuid }).id)?.());
    expect(field('set.load').value).toBe('42');
    expect(field('set.reps').value).toBe('');
  });

  test('a refused set focuses the first invalid field and stores nothing', async () => {
    const strength = fakeStrength();
    startDraft(strength);
    strength.resumePrefill = async () => null;
    const { user } = open(strength);
    await user.click(await addSetFor('Genuflexiuni'));
    await user.type(field('set.load'), '50');
    await user.click(screen.getByRole('radio', { name: 'kg' }));
    await user.click(screen.getByRole('button', { name: t('active.saveSet') }));
    await waitFor(() => expect(document.activeElement).toBe(field('set.reps')));
    expect(strength.draft?.sets).toHaveLength(2);
  });
});

describe('SCR-022 Undo of a set delete', () => {
  test('the set is sent back at its position with group, warm-up, effort and exclusion flag', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    const session = strength.seedSession({
      date: '2026-12-07',
      sets: [
        { exercise: row, load: '20', unit: 'kg', reps: 8 },
        { exercise: row, load: '30', unit: 'kg', reps: 9 },
        { exercise: row, load: '40', unit: 'kg', reps: 10 },
      ],
    });
    const middle = strength.sessions.get(session.id)?.sets[1] as PerformedSet;
    Object.assign(middle, {
      groupId: 'cccccccc-0000-4000-8000-000000000001',
      isWarmup: true,
      effort: 7,
      excludedFromComparison: true,
    });
    const sent: unknown[][] = [];
    const revise = strength.reviseSession;
    strength.reviseSession = (input, options) => {
      sent.push(input.sets);
      return revise(input, options);
    };
    const { user } = renderStrength({ route: `/antrenamente/sesiune/${session.id}`, strength });
    await user.click((await screen.findAllByRole('button', { name: rowName('active.deleteSet') }))[1] as HTMLElement);
    const confirm = await screen.findByRole('alertdialog', { name: t('active.deleteSet') });
    expect(sent).toEqual([]);
    await user.click(within(confirm).getByRole('button', { name: t('action.delete') }));
    await user.click(await screen.findByRole('button', { name: t('action.undoDelete') }));
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]?.[1]).toMatchObject({
      id: middle.id,
      position: 2,
      loadValue: '30',
      reps: 9,
      groupId: 'cccccccc-0000-4000-8000-000000000001',
      isWarmup: true,
      effort: 7,
      excludedFromComparison: true,
    });
    expect(sent[1]).toHaveLength(3);
  });
});

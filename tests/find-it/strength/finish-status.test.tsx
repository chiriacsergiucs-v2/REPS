// Row 98 (Task 247, F-059; T-191, T-194): the finish state on SCR-020 and SCR-021 is announced as pending, then as
// confirmed. F-059 is selected (owner, 2027-01-01); each case sets its constant, the last one to off. The build-level
// presence is tests/build/strength-selected.test.ts.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { addSet, newDraft } from '../../../apps/web/src/domains/strength/index.ts';
import { tFinishStatus } from '@reps/i18n/w2strength';
import { t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { IanaZone, Instant } from '@reps/shared/time';
import { fakeStrength, type FakeStrength } from '../fakes/strength.ts';
import { CLIENT, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength } from './strength-render.tsx';
import '../modules/strength.ts';

afterEach(async () => {
  await resetStrength();
  vi.unstubAllGlobals();
});

function startDraft(strength: FakeStrength, unconfirmed = false) {
  const exercise = strength.seedExercise('Ramat cu bara');
  const draft = addSet(
    newDraft({
      accountId: CLIENT.id,
      sessionId: 'eeeeeeee-0000-4000-8000-000000000001' as Uuid,
      now: '2026-12-08T08:00:00.000Z' as Instant,
      zone: 'Europe/Bucharest' as IanaZone,
    }),
    {
      id: 'eeeeeeee-0000-4000-8000-000000000002' as Uuid,
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      loadValue: '30' as Decimal,
      loadUnit: 'kg',
      reps: 8,
      savedAt: '2026-12-08T08:05:00.000Z' as Instant,
    },
  );
  strength.draft = unconfirmed
    ? ({ ...draft, status: 'unconfirmed', finishOperationId: draft.sessionId } as unknown as typeof draft)
    : draft;
}

const statuses = () => screen.getAllByRole('status').map((s) => s.textContent);
const PENDING = () => tFinishStatus('strength.finish.pending.waiting');
const CONFIRMED = () => tFinishStatus('strength.finish.pending.confirmed');

describe.each(WIDTHS)('finish state at %i px', (width) => {
  test('SCR-021: pending while the finish is unanswered and after a lost answer; confirmed on SCR-022', async () => {
    vi.stubGlobal('__FEATURE_F_059__', true);
    const strength = fakeStrength();
    startDraft(strength);
    strength.finishFault = 'unconfirmed';
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    const finish = await screen.findByRole('button', { name: t('active.finish') });
    expect(statuses()).not.toContain(PENDING());
    await user.click(finish);
    await waitFor(() => expect(statuses()).toContain(PENDING()));
    expect(statuses()).not.toContain(CONFIRMED());
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(CONFIRMED())).toBeTruthy();
    expect(screen.queryByText(PENDING())).toBeNull();
  });

  test('SCR-020: an unconfirmed finish retried at launch goes from pending to confirmed', async () => {
    vi.stubGlobal('__FEATURE_F_059__', true);
    const strength = fakeStrength();
    startDraft(strength, true);
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const finish = strength.finishDraft.bind(strength);
    strength.finishDraft = async (...args) => {
      await held;
      return finish(...args);
    };
    renderStrength({ route: '/antrenamente', width, strength });
    await waitFor(() => expect(statuses()).toContain(PENDING()));
    release();
    await waitFor(() => expect(statuses()).toContain(CONFIRMED()));
    expect(statuses()).not.toContain(PENDING());
  });

  test('with F-059 off a lost answer shows neither text', async () => {
    vi.stubGlobal('__FEATURE_F_059__', false);
    const strength = fakeStrength();
    startDraft(strength);
    strength.finishFault = 'unconfirmed';
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('active.finish') }));
    await screen.findByRole('button', { name: t('action.retry') });
    expect(screen.queryByText(PENDING())).toBeNull();
    expect(screen.queryByText(CONFIRMED())).toBeNull();
  });
});

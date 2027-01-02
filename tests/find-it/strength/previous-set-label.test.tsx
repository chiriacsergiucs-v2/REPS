// Row 122 (Task 201, F-057; T-191, T-194..T-198, T-216), web half: the labelled previous set of the set row on SCR-021.
// F-057 is not selected, so each case turns its constant on; the read is replaced at the strength data index.
import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { newDraft } from '../../../apps/web/src/domains/strength/index.ts';
import { t } from '@reps/i18n';
import { tPreviousSet } from '@reps/i18n/w4strength';
import { err, ok } from '@reps/shared/result';
import type { Uuid } from '@reps/shared/ids';
import type { IanaZone, Instant } from '@reps/shared/time';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT, expectHeadingOutline, WIDTHS, type Width } from '../setup.tsx';
import { renderStrength, resetStrength } from './strength-render.tsx';
import '../modules/strength.ts';

const read = vi.hoisted(() => vi.fn());
vi.mock('@reps/domain-strength/data', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  readPreviousSet: read,
}));

beforeEach(() => read.mockReset());
afterEach(async () => {
  await resetStrength();
  vi.unstubAllGlobals();
});

const previous = (fromOtherRoutine = false) =>
  ok({
    sessionId: 'cccccccc-0000-4000-8000-000000000001' as Uuid,
    sessionDate: '2026-12-01',
    loadValue: '37.5',
    loadUnit: 'kg',
    reps: 8,
    fromOtherRoutine,
  });

async function chooseExercise(width: Width, theme: 'light' | 'dark' = 'light') {
  vi.stubGlobal('__FEATURE_F_057__', true);
  const strength = fakeStrength();
  strength.seedExercise('Ramat cu bara');
  strength.draft = newDraft({
    accountId: CLIENT.id,
    sessionId: 'eeeeeeee-0000-4000-8000-000000000001' as Uuid,
    now: '2026-12-08T08:00:00.000Z' as Instant,
    zone: 'Europe/Bucharest' as IanaZone,
  });
  const { user } = renderStrength({ route: '/antrenamente/activ', width, theme, strength });
  await pick(user);
  return screen.getByRole('region', { name: t('active.setForm', { exercise: 'Ramat cu bara' }) });
}

async function pick(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: t('active.addExercise') }));
  const dialog = await screen.findByRole('dialog', { name: t('picker.title') });
  await user.click(within(dialog).getByRole('button', { name: 'Ramat cu bara' }));
}

/** The label sits in the exercise's header, before the set fields. */
const expectAbove = (label: HTMLElement, form: HTMLElement): void => {
  expect(label.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
};

describe.each(WIDTHS)('previous set label at %i px', (width) => {
  test.each(['light', 'dark'] as const)('%s: the set and its ro-RO date show above the set fields', async (theme) => {
    read.mockResolvedValue(previous());
    const form = await chooseExercise(width, theme);
    const text = tPreviousSet('strength.previousSet.unnamed', { date: '1 dec.', set: '37,5 kg × 8' });
    expectAbove(await screen.findByText(text), form);
    expect(read).toHaveBeenCalledWith(expect.any(String), null);
    expectHeadingOutline();
  });

  test('a set from another routine is marked as such', async () => {
    read.mockResolvedValue(previous(true));
    const form = await chooseExercise(width);
    const text = tPreviousSet('strength.previousSet.otherRoutine', { date: '1 dec.', set: '37,5 kg × 8' });
    expectAbove(await screen.findByText(text), form);
  });

  test.each([
    ['no previous set', ok(null)],
    ['a failed read', err({ kind: 'offline' })],
  ])('%s shows nothing, never a zero', async (_name, answer) => {
    read.mockResolvedValue(answer);
    await chooseExercise(width);
    await vi.waitFor(() => expect(read).toHaveBeenCalled());
    expect(screen.queryByText(/Setul anterior/)).toBeNull();
  });
});

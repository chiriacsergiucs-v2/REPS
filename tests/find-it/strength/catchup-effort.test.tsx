// Task 243 (F-050 perceived effort), web half: the control on a set row of the active workout. F-050 is not in the
// default test build, so each case turns its constant on and the "off" case leaves it off (T-201).
import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { addSet, newDraft } from '../../../apps/web/src/domains/strength/index.ts';
import { t } from '@reps/i18n';
import { tRunD } from '@reps/i18n/run-d';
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

function startDraft(strength: FakeStrength) {
  const squat = strength.seedExercise('Genuflexiuni');
  const draft = newDraft({
    accountId: CLIENT.id,
    sessionId: 'eeeeeeee-0000-4000-8000-000000000001' as Uuid,
    now: '2026-12-08T08:00:00.000Z' as Instant,
    zone: 'Europe/Bucharest' as IanaZone,
  });
  strength.draft = addSet(draft, {
    id: 'eeeeeeee-0000-4000-8000-000000000100' as Uuid,
    exerciseId: squat.id,
    exerciseName: squat.name,
    loadValue: '80' as Decimal,
    loadUnit: 'kg',
    reps: 5,
    savedAt: '2026-12-08T08:05:00.000Z' as Instant,
  });
}

/** The row button is named "{state}: setul …". */
const named = (state: string): RegExp => new RegExp(`^${state.replace(/[()]/g, '\\$&')}: `);
const UNRATED = () => tRunD('strength.effort.unrated');
const rated = (value: string) => tRunD('strength.effort.rated', { value });

async function rate(user: UserEvent, state: string, text: string) {
  await user.click(await screen.findByRole('button', { name: named(state) }));
  const dialog = await screen.findByRole('dialog', { name: tRunD('strength.effort.title') });
  const field = within(dialog).getByRole('textbox', { name: tRunD('strength.effort.field') });
  await user.clear(field);
  if (text) await user.type(field, text);
  await user.click(within(dialog).getByRole('button', { name: t('action.save') }));
}

/** The closed dialog takes its history entry back before the next one opens. */
async function closed() {
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await new Promise((resolve) => setTimeout(resolve, 30));
}

describe.each(WIDTHS)('Task 243 F-050 effort at %i px', (width) => {
  test('an unrated set says so and is not 0; rating stores the number and clearing removes it', async () => {
    vi.stubGlobal('__FEATURE_F_050__', true);
    const strength = fakeStrength();
    startDraft(strength);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    expect((await screen.findByRole('button', { name: named(UNRATED()) })).textContent).toBe(UNRATED());
    expect(screen.queryByText(rated('0'))).toBeNull();
    expect(strength.draft?.sets[0]?.effort).toBeUndefined();

    await rate(user, UNRATED(), '8');
    await closed();
    expect(screen.getByRole('button', { name: named(rated('8')) })).toBeTruthy();
    expect(strength.draft?.sets[0]?.effort).toBe(8);

    await rate(user, rated('8'), '');
    await closed();
    expect(screen.getByRole('button', { name: named(UNRATED()) })).toBeTruthy();
    expect(strength.draft?.sets[0]).not.toHaveProperty('effort');
  });

  test.each([
    ['11', 'strength.effort.outOfRange'],
    ['0', 'strength.effort.outOfRange'],
    ['7,5', 'strength.effort.notInteger'],
  ] as const)('%s shows its message and stores nothing', async (text, key) => {
    vi.stubGlobal('__FEATURE_F_050__', true);
    const strength = fakeStrength();
    startDraft(strength);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await rate(user, UNRATED(), text);
    const dialog = screen.getByRole('dialog', { name: tRunD('strength.effort.title') });
    expect(within(dialog).getByText(tRunD(key))).toBeTruthy();
    expect(strength.draft?.sets[0]?.effort).toBeUndefined();
  });

  test('T-201 with F-050 off no effort control or text is on the set row', async () => {
    vi.stubGlobal('__FEATURE_F_050__', false);
    const strength = fakeStrength();
    startDraft(strength);
    renderStrength({ route: '/antrenamente/activ', width, strength });
    expect(await screen.findByText('80 kg × 5')).toBeTruthy();
    expect(screen.queryByRole('button', { name: named(UNRATED()) })).toBeNull();
    expect(screen.queryByText(UNRATED())).toBeNull();
  });
});

describe('Task 243 F-050 effort in workout history', () => {
  function seed() {
    const strength = fakeStrength();
    const squat = strength.seedExercise('Genuflexiuni');
    const set = { exercise: squat, load: '80', unit: 'kg' as const, reps: 5 };
    const session = strength.seedSession({ date: '2026-12-01', sets: [set, set] });
    Object.assign(strength.sessions.get(session.id)?.sets[0] ?? {}, { effort: 8 });
    return { strength, routes: [`/antrenamente/sesiune/${session.id}`, `/antrenamente/exercitiu/${squat.id}`] };
  }

  test.each([0, 1])('history screen %i shows each set’s rating; unrated is not 0', async (screenIndex) => {
    vi.stubGlobal('__FEATURE_F_050__', true);
    const { strength, routes } = seed();
    renderStrength({ route: routes[screenIndex] as string, strength });
    expect(await screen.findByText(rated('8'))).toBeTruthy();
    expect(screen.getByText(UNRATED())).toBeTruthy();
    expect(screen.queryByText(rated('0'))).toBeNull();
  });

  test.each([0, 1])('T-201 with F-050 off history screen %i shows no rating', async (screenIndex) => {
    vi.stubGlobal('__FEATURE_F_050__', false);
    const { strength, routes } = seed();
    renderStrength({ route: routes[screenIndex] as string, strength });
    expect((await screen.findAllByText(/80 kg × 5/)).length).toBeGreaterThan(0);
    expect(screen.queryByText(rated('8'))).toBeNull();
    expect(screen.queryByText(UNRATED())).toBeNull();
  });
});

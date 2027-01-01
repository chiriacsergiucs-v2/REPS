// SCR-021 Active workout with SCR-024 picker, SCR-025 plates, SCR-026 rest timer, SCR-027 reminder and SCR-028 rename
// (screens.md; ui-tests.md §3) at 390 and 1280 px with the in-memory strength fake. Covers the component tests of
// WP-040..WP-043 and WP-046..WP-048 (T-030, T-033, T-036, T-066 label, T-068, T-137, T-138, T-147, T-148, T-153) and the
// finish states: confirmed, unconfirmed with Retry on the same operation id (D-426, BR-019), offline (D-317).
import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, test } from 'vitest';
import { href } from '../../../apps/web/src/app/router.tsx';
import { addSet, newDraft, type Exercise } from '../../../apps/web/src/domains/strength/index.ts';
import { t } from '@reps/i18n';
import { tFinishStatus } from '@reps/i18n/w2strength';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { IanaZone, Instant } from '@reps/shared/time';
import { fakeIdentity, GOOD_CODE } from '../fakes/identity.ts';
import { fakeStrength, type FakeStrength } from '../fakes/strength.ts';
import { CLIENT, expectHeadingOutline, WIDTHS } from '../setup.tsx';
import { appPath, renderStrength, resetStrength, setOnline } from './strength-render.tsx';
import { rowName } from '../../row-name.ts';
import '../modules/strength.ts';
import '../modules/food.ts';
import '../modules/home.ts';
import '../modules/identity.ts';

afterEach(async () => {
  setOnline(true);
  Reflect.deleteProperty(navigator, 'wakeLock');
  Reflect.deleteProperty(document, 'visibilityState');
  await resetStrength();
});

/** A Screen Wake Lock stand-in that counts requests and releases; `refuse` makes every request fail. */
function fakeWakeLock(options: { refuse?: boolean } = {}) {
  const log = { requested: 0, released: 0, drop: () => {} };
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true,
    value: {
      request: async () => {
        log.requested += 1;
        if (options.refuse) throw new DOMException('refused', 'NotAllowedError');
        return {
          release: async () => void (log.released += 1),
          addEventListener: (_type: string, listener: () => void) => {
            log.drop = listener;
          },
        };
      },
    },
  });
  return log;
}

function setVisibility(state: 'hidden' | 'visible') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  document.dispatchEvent(new Event('visibilitychange'));
}

/** A 90 s countdown that started `agoSeconds` before the fixed test clock (2026-12-08 10:00:00Z). */
function withRun(strength: FakeStrength, exerciseId: Uuid, agoSeconds: number) {
  if (!strength.draft) return;
  const started = new Date(Date.parse('2026-12-08T10:00:00.000Z') - agoSeconds * 1000).toISOString();
  strength.draft = {
    ...strength.draft,
    restTimerRun: { exerciseId, startedAt: started as Instant, durationSeconds: 90 },
  };
}

function startDraft(strength: FakeStrength, sets: { exercise: Exercise; load: string; reps: number }[] = []) {
  let draft = newDraft({
    accountId: CLIENT.id,
    sessionId: 'eeeeeeee-0000-4000-8000-000000000001' as Uuid,
    now: '2026-12-08T08:00:00.000Z' as Instant,
    zone: 'Europe/Bucharest' as IanaZone,
  });
  sets.forEach((s, i) => {
    draft = addSet(draft, {
      id: `eeeeeeee-0000-4000-8000-00000000010${i}` as Uuid,
      exerciseId: s.exercise.id,
      exerciseName: s.exercise.name,
      loadValue: s.load as Decimal,
      loadUnit: 'kg',
      reps: s.reps,
      savedAt: '2026-12-08T08:05:00.000Z' as Instant,
    });
  });
  strength.draft = draft;
}

async function pick(user: UserEvent, name: string) {
  await user.click(await screen.findByRole('button', { name: t('active.addExercise') }));
  const dialog = await screen.findByRole('dialog', { name: t('picker.title') });
  await user.type(within(dialog).getByRole('textbox', { name: t('picker.search') }), name);
  const existing = within(dialog).queryByRole('button', { name });
  await user.click(existing ?? within(dialog).getByRole('button', { name: t('picker.create', { name }) }));
}

async function logSet(user: UserEvent, load: string, reps: string) {
  const loadField = await screen.findByRole('textbox', { name: t('set.load') });
  await user.clear(loadField);
  await user.type(loadField, load);
  await user.click(screen.getByRole('radio', { name: 'kg' }));
  const repsField = screen.getByRole('textbox', { name: t('set.reps') });
  await user.clear(repsField);
  await user.type(repsField, reps);
  await user.click(screen.getByRole('button', { name: t('active.saveSet') }));
}

describe.each(WIDTHS)('SCR-021 at %i px', (width) => {
  test('UIAC-SCR024-01 T-030 a new account creates "Ramat cu bara" from the typed name and it is selected', async () => {
    const strength = fakeStrength();
    startDraft(strength);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('active.addExercise') }));
    expect(await screen.findByText(t('picker.empty'))).toBeTruthy();
    await pick(user, 'Ramat cu bara');
    expect(await screen.findByRole('heading', { level: 2, name: 'Ramat cu bara' })).toBeTruthy();
    expect(strength.exercises.map((e) => e.name)).toEqual(['Ramat cu bara']);
    expectHeadingOutline();
  });

  test('UIAC-SCR024-02 T-033 no create for an empty name after trimming; an existing name is offered, not created', async () => {
    const strength = fakeStrength();
    strength.seedExercise('Genuflexiuni');
    startDraft(strength);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('active.addExercise') }));
    const dialog = await screen.findByRole('dialog', { name: t('picker.title') });
    await user.type(within(dialog).getByRole('textbox', { name: t('picker.search') }), '   ');
    expect(within(dialog).queryByRole('button', { name: /Creează/ })).toBeNull();
    await user.clear(within(dialog).getByRole('textbox', { name: t('picker.search') }));
    await user.type(within(dialog).getByRole('textbox', { name: t('picker.search') }), ' genuflexiuni ');
    expect(within(dialog).getByText(t('picker.exists', { name: 'Genuflexiuni' }))).toBeTruthy();
    expect(within(dialog).queryByRole('button', { name: /Creează/ })).toBeNull();
  });

  test('T-082 a saved set "37,5 kg × 8" is on the device before it shows, with its exact value', async () => {
    const strength = fakeStrength();
    startDraft(strength);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await pick(user, 'Ramat cu bara');
    await logSet(user, '37,5', '8');
    expect(await screen.findByText(t('set.summary', { load: '37,5', unit: 'kg', reps: '8' }))).toBeTruthy();
    expect(strength.draft?.sets.map((s) => [s.loadValue, s.loadUnit, s.reps])).toEqual([['37.5', 'kg', 8]]);
  });

  test('G-112 the "Set 1 salvat" toast hides on the next action; "Renunță la antrenament" takes that tap', async () => {
    const strength = fakeStrength();
    startDraft(strength);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await pick(user, 'Ramat cu bara');
    await logSet(user, '30', '10');
    const saved = t('active.setSavedAnnounce', {
      n: '1',
      summary: t('set.summary', { load: '30', unit: 'kg', reps: '10' }),
    });
    expect(await screen.findByText(saved)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('active.discard') }));
    expect(await screen.findByText(t('active.discardConfirm'))).toBeTruthy();
    expect(screen.queryByText(saved)).toBeNull();
  });

  test('UIAC-SCR021-02 T-035 reps 0 and a negative load are refused with their messages; no set row appears', async () => {
    const strength = fakeStrength();
    startDraft(strength);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await pick(user, 'Ramat cu bara');
    await logSet(user, '-5', '0');
    expect(await screen.findByText(t('active.loadNotNegative'))).toBeTruthy();
    expect(screen.getByText(t('active.repsMin'))).toBeTruthy();
    expect(strength.draft?.sets).toHaveLength(0);
    expect(screen.queryByRole('button', { name: rowName('active.editSet') })).toBeNull();
  });

  test('UIAC-SCR021-01 T-066 TV-016 the last set of 7 Dec prefills 30 kg × 8 with "din 7 dec."; UIAC-SCR021-09 T-068 leaving adds no set', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    strength.seedSession({ date: '2026-12-07', sets: [{ exercise: row, load: '30', unit: 'kg', reps: 8 }] });
    startDraft(strength);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await pick(user, 'Ramat cu bara');
    const load = await screen.findByRole('textbox', { name: t('set.load') });
    await waitFor(() => expect((load as HTMLInputElement).value).toBe('30'));
    expect((screen.getByRole('textbox', { name: t('set.reps') }) as HTMLInputElement).value).toBe('8');
    expect(screen.getByText(t('active.prefillFrom', { date: '7 dec.' }))).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'kg' })).toHaveProperty('checked', true);
    await user.click(screen.getByRole('link', { name: t('nav.food') }));
    await waitFor(() => expect(appPath()).not.toBe(href('/antrenamente/activ')));
    expect(strength.draft?.sets).toHaveLength(0);
  });

  test('UIAC-SCR021-03 T-036 with no saved set "Încheie antrenamentul" is aria-disabled and discard is enabled', async () => {
    const strength = fakeStrength();
    startDraft(strength);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    const finish = await screen.findByRole('button', { name: t('active.finish') });
    expect(finish.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByRole('button', { name: t('active.discard') }).getAttribute('aria-disabled')).toBeNull();
    await user.click(finish);
    expect(screen.getByText(t('active.finishNeedsSet'))).toBeTruthy();
    expect(strength.finishCalls).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: t('active.discard') }));
    expect(await screen.findByText(t('active.discardConfirm'))).toBeTruthy();
    await user.click(screen.getAllByRole('button', { name: t('active.discard') }).at(-1) as HTMLElement);
    await waitFor(() => expect(appPath()).toBe(href('/antrenamente')));
    expect(strength.draft).toBeNull();
  });

  test('UIAC-SCR021-11 no "Comentariu" control; finishing confirms the session, clears the draft and opens it', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [{ exercise: row, load: '30', reps: 8 }]);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    const finish = await screen.findByRole('button', { name: t('active.finish') });
    expect(screen.queryByRole('button', { name: /Comentariu/ })).toBeNull();
    expect(screen.queryByRole('textbox', { name: /Comentariu/ })).toBeNull();
    await user.click(finish);
    expect(
      await screen.findByRole('heading', { level: 1, name: t('session.title', { date: '8 dec. 2026' }) }),
    ).toBeTruthy();
    expect(strength.draft).toBeNull();
    expect(strength.sessions.size).toBe(1);
  });

  test('G-113 the finish toast "Antrenament salvat" shows on SCR-022 after the replace navigation', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [{ exercise: row, load: '30', reps: 8 }]);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('active.finish') }));
    expect(
      await screen.findByRole('heading', { level: 1, name: t('session.title', { date: '8 dec. 2026' }) }),
    ).toBeTruthy();
    // The toast is in the polite CMP-015 region (screens.md SCR-021: navigate with `replace`, then the toast).
    // F-059 is on (owner, 2027-01-01): the toast says the finish was confirmed.
    expect(
      screen.queryByText(tFinishStatus('strength.finish.pending.confirmed'))?.closest('[role="status"]'),
    ).toBeTruthy();
  });

  test('UIAC-SCR021-10 T-021 D-426 a lost answer freezes the draft; Retry resends the same id and payload; one session', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [{ exercise: row, load: '30', reps: 8 }]);
    strength.finishFault = 'lose_answer';
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('active.finish') }));
    expect(await screen.findByText(t('active.unconfirmedReadOnly'))).toBeTruthy();
    expect(strength.draft?.status).toBe('unconfirmed');
    for (const gone of [
      'active.saveSet',
      'active.addExercise',
      'active.editSet',
      'active.deleteSet',
      'active.discard',
    ] as const) {
      expect(screen.queryByRole('button', { name: rowName(gone) })).toBeNull();
    }
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(
      await screen.findByRole('heading', { level: 1, name: t('session.title', { date: '8 dec. 2026' }) }),
    ).toBeTruthy();
    const [first, second] = strength.finishCalls;
    expect(second?.operationId).toBe(first?.operationId);
    // elapsedMs is sent beside the compared input (the server excludes it from the operation receipt).
    expect({ ...second?.payload, elapsedMs: 0 }).toEqual({ ...first?.payload, elapsedMs: 0 });
    expect(strength.sessions.size).toBe(1);
    expect(strength.draft).toBeNull();
  });

  test('T-220 SM-3 rows 18-19 D-486 a finish answered unauthenticated opens sign-in with the expired banner and keeps the frozen draft; after sign-in Retry resends the same id', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [{ exercise: row, load: '30', reps: 8 }]);
    strength.finishFault = 'unauthenticated';
    const identity = fakeIdentity({
      stored: { accountId: CLIENT.id, email: CLIENT.email, expiresAt: '2027-01-07T10:00:00.000Z' as Instant },
      accounts: { [CLIENT.email]: CLIENT.id },
    });
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength, data: { identity } });
    await user.click(await screen.findByRole('button', { name: t('active.finish') }));
    // SM-3 row 18: the sign-in prompt is SCR-001 with the expired-session banner; the draft and its finish id stay.
    expect(await screen.findByRole('heading', { level: 1, name: t('auth.title') })).toBeTruthy();
    expect(screen.getByText(t('auth.expired'))).toBeTruthy();
    expect(appPath()).toBe(`/autentificare?next=${encodeURIComponent('/antrenamente/activ')}`);
    const first = strength.finishCalls[0];
    expect([strength.draft?.status, strength.draft?.finishOperationId]).toEqual(['unconfirmed', first?.operationId]);
    // SM-3 row 19: the same account signs in again; SCR-021 opens the frozen draft and Retry sends the same id.
    await user.type(screen.getByLabelText(t('auth.email.label')), CLIENT.email);
    await user.click(screen.getByRole('button', { name: t('auth.sendCode') }));
    await screen.findByText(t('auth.codeSent', { email: CLIENT.email }));
    await user.type(screen.getByLabelText(t('auth.code.label')), GOOD_CODE);
    await user.click(screen.getByRole('button', { name: t('auth.verify') }));
    expect(await screen.findByText(t('active.unconfirmedReadOnly'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('active.discard') })).toBeNull();
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(
      await screen.findByRole('heading', { level: 1, name: t('session.title', { date: '8 dec. 2026' }) }),
    ).toBeTruthy();
    expect(strength.finishCalls.map((c) => c.operationId)).toEqual([first?.operationId, first?.operationId]);
    expect({ ...strength.finishCalls[1]?.payload, elapsedMs: 0 }).toEqual({ ...first?.payload, elapsedMs: 0 });
    expect(strength.sessions.size).toBe(1);
    expect(strength.draft).toBeNull();
  });

  test('T-220 SM-3 row 20 D-486 after the expiry a different account signs in: the frozen draft is not shown and stays on the device', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [{ exercise: row, load: '30', reps: 8 }]);
    strength.finishFault = 'unauthenticated';
    const other = 'dan@example.test';
    const identity = fakeIdentity({
      stored: { accountId: CLIENT.id, email: CLIENT.email, expiresAt: '2027-01-07T10:00:00.000Z' as Instant },
      accounts: { [CLIENT.email]: CLIENT.id, [other]: '5c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e5f' as typeof CLIENT.id },
    });
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength, data: { identity } });
    await user.click(await screen.findByRole('button', { name: t('active.finish') }));
    expect(await screen.findByText(t('auth.expired'))).toBeTruthy();
    const first = strength.finishCalls[0];
    await user.type(screen.getByLabelText(t('auth.email.label')), other);
    await user.click(screen.getByRole('button', { name: t('auth.sendCode') }));
    await screen.findByText(t('auth.codeSent', { email: other }));
    await user.type(screen.getByLabelText(t('auth.code.label')), GOOD_CODE);
    await user.click(screen.getByRole('button', { name: t('auth.verify') }));
    await waitFor(() => expect(screen.queryByText(t('auth.expired'))).toBeNull());
    expect(screen.queryByText(t('active.unconfirmedReadOnly'))).toBeNull();
    expect(screen.queryByText('30 kg × 8')).toBeNull();
    expect(strength.finishCalls).toHaveLength(1);
    expect([strength.draft?.accountId, strength.draft?.status, strength.draft?.finishOperationId]).toEqual([
      CLIENT.id,
      'unconfirmed',
      first?.operationId,
    ]);
  });

  test('UIAC-SCR021-07 D-317 offline finish keeps the draft on the device and sends nothing', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [{ exercise: row, load: '30', reps: 8 }]);
    setOnline(false);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('active.finish') }));
    expect(await screen.findByText(t('active.offlineFinish'))).toBeTruthy();
    expect(strength.finishCalls).toHaveLength(0);
    expect(strength.draft?.status).toBe('in_progress');
    expect(strength.draft?.sets).toHaveLength(1);
  });

  test('UIAC-SCR021-04 (screen half) a recovered draft says "reluat" and lists "30 kg × 8", "30 kg × 10" in order', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [
      { exercise: row, load: '30', reps: 8 },
      { exercise: row, load: '30', reps: 10 },
    ]);
    renderStrength({ route: '/antrenamente/activ', width, strength });
    expect(await screen.findByText(t('active.resumed'))).toBeTruthy();
    const rows = screen.getAllByText(/^30 kg × \d+$/).map((el) => el.textContent);
    expect(rows).toEqual(['30 kg × 8', '30 kg × 10']);
  });

  test('UIAC-SCR021-04 (launch half) a fresh launch at / with a draft opens SCR-021 without a tap (UI-D23, RV3-008)', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [
      { exercise: row, load: '30', reps: 8 },
      { exercise: row, load: '30', reps: 10 },
    ]);
    renderStrength({ route: '/', width, strength });
    expect(await screen.findByText(t('active.resumed'))).toBeTruthy();
    expect(appPath()).toBe(href('/antrenamente/activ'));
    const rows = screen.getAllByText(/^30 kg × \d+$/).map((el) => el.textContent);
    expect(rows).toEqual(['30 kg × 8', '30 kg × 10']);
  });

  test('a launch at / with no draft opens the journal (RT-01)', async () => {
    renderStrength({ route: '/', width, strength: fakeStrength() });
    expect(await screen.findByRole('heading', { level: 1, name: t('journal.title') })).toBeTruthy();
    expect(appPath()).toBe(href('/jurnal'));
  });

  test('UIAC-SCR021-06 T-140 a 90 s countdown started 60 s ago shows 00:30 (computed from its start)', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [{ exercise: row, load: '30', reps: 8 }]);
    if (strength.draft) {
      strength.draft = {
        ...strength.draft,
        restTimerRun: { exerciseId: row.id, startedAt: '2026-12-08T09:59:00.000Z' as Instant, durationSeconds: 90 },
      };
    }
    renderStrength({ route: '/antrenamente/activ', width, strength });
    const timer = await screen.findByRole('timer');
    expect(timer.textContent).toContain(t('timer.running', { time: '00:30' }));
  });

  test('T-137 with no timer setting, saving a set starts no countdown', async () => {
    const strength = fakeStrength();
    startDraft(strength);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await pick(user, 'Ramat cu bara');
    await logSet(user, '30', '8');
    await screen.findByText(t('set.summary', { load: '30', unit: 'kg', reps: '8' }));
    expect(screen.queryByRole('timer')).toBeNull();
  });

  test('UIAC-SCR021-05 T-138 a 90 s timer starts on a new set, not on an edit', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    strength.timerList = [{ exerciseId: row.id, enabled: true, durationSeconds: 90, revision: 1 }];
    startDraft(strength, [{ exercise: row, load: '30', reps: 8 }]);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: rowName('active.editSet') }));
    const edit = await screen.findByRole('dialog', { name: t('active.editSet') });
    await user.clear(within(edit).getByRole('textbox', { name: t('set.reps') }));
    await user.type(within(edit).getByRole('textbox', { name: t('set.reps') }), '9');
    await user.click(within(edit).getByRole('button', { name: t('action.saveChanges') }));
    await screen.findByText(t('set.summary', { load: '30', unit: 'kg', reps: '9' }));
    expect(screen.queryByRole('timer')).toBeNull();
    await user.click(screen.getByRole('button', { name: rowName('active.addSet') }));
    await logSet(user, '30', '10');
    const timer = await screen.findByRole('timer');
    expect(timer.textContent).toContain(t('timer.running', { time: '01:30' }));
  });

  test('AC-F048-03 T-138 a new set while a countdown runs restarts it from the full duration', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    strength.timerList = [{ exerciseId: row.id, enabled: true, durationSeconds: 90, revision: 1 }];
    startDraft(strength, [{ exercise: row, load: '30', reps: 8 }]);
    withRun(strength, row.id, 60);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    expect((await screen.findByRole('timer')).textContent).toContain(t('timer.running', { time: '00:30' }));
    await user.click(screen.getByRole('button', { name: rowName('active.addSet') }));
    await logSet(user, '30', '9');
    await waitFor(() => expect(screen.getByRole('timer').textContent).toContain(t('timer.running', { time: '01:30' })));
  });

  test('AC-F048-03 T-138 Stop ends the countdown and clears it from the draft', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [{ exercise: row, load: '30', reps: 8 }]);
    withRun(strength, row.id, 60);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await screen.findByRole('timer');
    await user.click(screen.getByRole('button', { name: t('timer.stop') }));
    await waitFor(() => expect(screen.queryByRole('timer')).toBeNull());
    expect(strength.draft?.restTimerRun).toBeNull();
  });

  test('UIAC-SCR026-01 T-138 the person adjusts the duration: 1 min 45 s is saved as 105 s', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [{ exercise: row, load: '30', reps: 8 }]);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('exercise.menu', { exercise: 'Ramat cu bara' }) }));
    await user.click(await screen.findByRole('menuitem', { name: t('exercise.restTimer') }));
    const dialog = await screen.findByRole('dialog', { name: t('timer.title', { exercise: 'Ramat cu bara' }) });
    await user.click(within(dialog).getByRole('checkbox', { name: t('timer.enable') }));
    await user.type(within(dialog).getByRole('textbox', { name: t('timer.minutes') }), '1');
    await user.type(within(dialog).getByRole('textbox', { name: t('timer.seconds') }), '45');
    await user.click(within(dialog).getByRole('button', { name: t('action.save') }));
    await waitFor(() => expect(strength.timerList[0]?.durationSeconds).toBe(105));
    expect(strength.timerList[0]?.enabled).toBe(true);
  });

  test('AC-F048-05 T-246 a running countdown holds the screen awake; Stop releases the lock', async () => {
    const lock = fakeWakeLock();
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [{ exercise: row, load: '30', reps: 8 }]);
    withRun(strength, row.id, 60);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await screen.findByRole('timer');
    await waitFor(() => expect(lock.requested).toBe(1));
    expect(lock.released).toBe(0);
    await user.click(screen.getByRole('button', { name: t('timer.stop') }));
    await waitFor(() => expect(lock.released).toBe(1));
    expect(lock.requested).toBe(1);
  });

  test('AC-F048-05 T-246 the lock is released while the page is hidden and requested again on return', async () => {
    const lock = fakeWakeLock();
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [{ exercise: row, load: '30', reps: 8 }]);
    withRun(strength, row.id, 60);
    renderStrength({ route: '/antrenamente/activ', width, strength });
    await waitFor(() => expect(lock.requested).toBe(1));
    setVisibility('hidden');
    await waitFor(() => expect(lock.released).toBe(1));
    setVisibility('visible');
    await waitFor(() => expect(lock.requested).toBe(2));
  });

  test('AC-F048-05 T-246 an ended countdown holds no lock', async () => {
    const lock = fakeWakeLock();
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [{ exercise: row, load: '30', reps: 8 }]);
    withRun(strength, row.id, 200);
    renderStrength({ route: '/antrenamente/activ', width, strength });
    expect((await screen.findByRole('timer')).textContent).toContain(t('timer.done'));
    expect(lock.requested).toBe(0);
  });

  test('AC-F048-05 T-246 a refused lock leaves the countdown correct (00:30 after 60 s of 90)', async () => {
    const lock = fakeWakeLock({ refuse: true });
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [{ exercise: row, load: '30', reps: 8 }]);
    withRun(strength, row.id, 60);
    renderStrength({ route: '/antrenamente/activ', width, strength });
    expect((await screen.findByRole('timer')).textContent).toContain(t('timer.running', { time: '00:30' }));
    await waitFor(() => expect(lock.requested).toBe(1));
    expect(screen.getByRole('timer').textContent).toContain(t('timer.running', { time: '00:30' }));
  });

  test('AC-F048-05 T-246 the lock is released when the countdown runs out within the session', async () => {
    const lock = fakeWakeLock();
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [{ exercise: row, load: '30', reps: 8 }]);
    withRun(strength, row.id, 88);
    const origin = Date.now();
    const clock = () => new Date(Date.parse('2026-12-08T10:00:00.000Z') + (Date.now() - origin)).toISOString();
    renderStrength({ route: '/antrenamente/activ', width, strength, clock });
    await waitFor(() => expect(lock.requested).toBe(1));
    expect(lock.released).toBe(0);
    await waitFor(() => expect(lock.released).toBe(1), { timeout: 5000 });
    expect(lock.requested).toBe(1);
  });

  test('AC-F048-05 T-246 a lock the platform dropped is requested again when the page returns', async () => {
    const lock = fakeWakeLock();
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [{ exercise: row, load: '30', reps: 8 }]);
    withRun(strength, row.id, 60);
    renderStrength({ route: '/antrenamente/activ', width, strength });
    await waitFor(() => expect(lock.requested).toBe(1));
    lock.drop();
    setVisibility('hidden');
    setVisibility('visible');
    await waitFor(() => expect(lock.requested).toBe(2));
  });

  test('UIAC-SCR026-01 UIAC-SCR026-02 the timer dialog starts unticked and empty, and refuses 0 min 0 s', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [{ exercise: row, load: '30', reps: 8 }]);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('exercise.menu', { exercise: 'Ramat cu bara' }) }));
    await user.click(await screen.findByRole('menuitem', { name: t('exercise.restTimer') }));
    const dialog = await screen.findByRole('dialog', { name: t('timer.title', { exercise: 'Ramat cu bara' }) });
    expect((within(dialog).getByRole('textbox', { name: t('timer.minutes') }) as HTMLInputElement).value).toBe('');
    expect((within(dialog).getByRole('textbox', { name: t('timer.seconds') }) as HTMLInputElement).value).toBe('');
    expect(within(dialog).getByRole('checkbox', { name: t('timer.enable') })).toHaveProperty('checked', false);
    await user.type(within(dialog).getByRole('textbox', { name: t('timer.minutes') }), '0');
    await user.type(within(dialog).getByRole('textbox', { name: t('timer.seconds') }), '0');
    await user.click(within(dialog).getByRole('checkbox', { name: t('timer.enable') }));
    await user.click(within(dialog).getByRole('button', { name: t('action.save') }));
    expect(await within(dialog).findByText(t('timer.durationInvalid'))).toBeTruthy();
    expect(strength.timerList).toHaveLength(0);
  });

  test('UIAC-SCR021-08 T-153 adding bench press shows "Memento: …" and "Doar tu vezi asta." above the set fields', async () => {
    const strength = fakeStrength();
    const bench = strength.seedExercise('Împins cu bara');
    strength.reminderList = [{ exerciseId: bench.id, body: 'Coate la 45°', revision: 1, deletedAt: null }];
    startDraft(strength, [{ exercise: bench, load: '60', reps: 5 }]);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    expect(await screen.findByText(t('reminder.cue', { text: 'Coate la 45°' }))).toBeTruthy();
    expect(screen.getByText(t('reminder.private'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: rowName('active.addSet') }));
    const cue = screen.getByText(t('reminder.cue', { text: 'Coate la 45°' }));
    const load = await screen.findByRole('textbox', { name: t('set.load') });
    expect(cue.compareDocumentPosition(load) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('UIAC-SCR027-01 UIAC-SCR027-02 the dialog says "Doar tu vezi asta."; empty text sends nothing; a cue is saved', async () => {
    const strength = fakeStrength();
    const bench = strength.seedExercise('Împins cu bara');
    startDraft(strength, [{ exercise: bench, load: '60', reps: 5 }]);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('exercise.menu', { exercise: 'Împins cu bara' }) }));
    await user.click(await screen.findByRole('menuitem', { name: t('exercise.reminder') }));
    const dialog = await screen.findByRole('dialog', { name: t('reminder.title', { exercise: 'Împins cu bara' }) });
    expect(within(dialog).getByText(t('reminder.private'))).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: t('action.save') }));
    expect(strength.reminderList).toHaveLength(0);
    await user.type(within(dialog).getByRole('textbox', { name: t('reminder.text') }), 'Omoplații strânși');
    await user.click(within(dialog).getByRole('button', { name: t('action.save') }));
    expect(await screen.findByText(t('reminder.cue', { text: 'Omoplații strânși' }))).toBeTruthy();
  });

  test('UIAC-SCR028-01 T-032 a rename refuses a taken name; an older session then shows the new name and the same rows', async () => {
    const strength = fakeStrength();
    strength.seedExercise('Genuflexiuni');
    const row = strength.seedExercise('Ramat cu bara');
    const older = strength.seedSession({
      date: '2026-12-01',
      sets: [{ exercise: row, load: '25', unit: 'kg', reps: 8 }],
    });
    startDraft(strength, [{ exercise: row, load: '30', reps: 8 }]);
    const { user, unmount } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('exercise.menu', { exercise: 'Ramat cu bara' }) }));
    await user.click(await screen.findByRole('menuitem', { name: t('exercise.rename') }));
    const dialog = await screen.findByRole('dialog', { name: t('rename.title') });
    expect(within(dialog).getByText(t('rename.history'))).toBeTruthy();
    const field = within(dialog).getByRole('textbox', { name: t('rename.label') });
    await user.clear(field);
    await user.type(field, 'genuflexiuni');
    await user.click(within(dialog).getByRole('button', { name: t('action.save') }));
    expect(await within(dialog).findByText(t('rename.duplicate'))).toBeTruthy();
    await user.clear(field);
    await user.type(field, 'Ramat aplecat');
    await user.click(within(dialog).getByRole('button', { name: t('action.save') }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Ramat aplecat' })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog', { name: t('rename.title') })).toBeNull());
    await new Promise((resolve) => setTimeout(resolve, 50)); // the dialog's history entry is popped
    unmount();
    renderStrength({ route: `/antrenamente/sesiune/${older.id}`, width, strength });
    expect(await screen.findByRole('heading', { level: 2, name: 'Ramat aplecat' })).toBeTruthy();
    expect(screen.getByText('25 kg × 8')).toBeTruthy();
  });

  test('UIAC-SCR025-03 UIAC-SCR025-04 T-148 T-147 saved inputs prefill, no result before confirming; the set field still reads 30', async () => {
    const strength = fakeStrength();
    strength.saved = {
      unit: 'kg',
      barMass: '20' as Decimal,
      collarsCounted: true,
      collarMass: '2.5' as Decimal,
      platePairs: [{ mass: '5' as Decimal, pairs: 1 }],
      revision: 1,
    };
    startDraft(strength);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await pick(user, 'Genuflexiuni');
    await user.type(await screen.findByRole('textbox', { name: t('set.load') }), '30');
    await user.click(screen.getByRole('button', { name: t('active.plates') }));
    const dialog = await screen.findByRole('dialog', { name: t('plates.title') });
    expect((within(dialog).getByRole('textbox', { name: t('plates.bar') }) as HTMLInputElement).value).toBe('20');
    expect(within(dialog).queryByText(t('plates.result', { plates: '5 kg' }))).toBeNull();
    const target = within(dialog).getByRole('textbox', { name: t('plates.target') });
    await user.clear(target);
    await user.type(target, '35');
    await user.click(within(dialog).getByRole('button', { name: t('plates.calculate') }));
    // UIAC-SCR025-01 TV-017
    expect(await within(dialog).findByText(t('plates.result', { plates: '5 kg' }))).toBeTruthy();
    expect(within(dialog).getByText(t('plates.notWritten'))).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: t('action.close') }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: t('plates.title') })).toBeNull());
    expect((screen.getByRole('textbox', { name: t('set.load') }) as HTMLInputElement).value).toBe('30');
    expect(strength.draft?.sets).toHaveLength(0);
  });

  test('UIAC-SCR025-02 T-143 TV-019 "Nu se poate forma" and "Cele mai apropiate: 35 kg sau 40 kg"', async () => {
    const strength = fakeStrength();
    strength.saved = {
      unit: 'kg',
      barMass: '20' as Decimal,
      collarsCounted: false,
      collarMass: null,
      platePairs: [
        { mass: '5' as Decimal, pairs: 2 },
        { mass: '2.5' as Decimal, pairs: 1 },
      ],
      revision: 1,
    };
    startDraft(strength);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await pick(user, 'Genuflexiuni');
    await user.type(await screen.findByRole('textbox', { name: t('set.load') }), '36');
    await user.click(screen.getByRole('button', { name: t('active.plates') }));
    const dialog = await screen.findByRole('dialog', { name: t('plates.title') });
    await user.click(within(dialog).getByRole('button', { name: t('plates.calculate') }));
    expect(await within(dialog).findByText(t('plates.infeasible'))).toBeTruthy();
    expect(within(dialog).getByText(t('plates.nearest', { below: '35 kg', above: '40 kg' }))).toBeTruthy();
  });

  test('AC-F051-03 T-145 a target below the bar and collars says so; a target equal to them says "bar only"', async () => {
    const strength = fakeStrength();
    strength.saved = {
      unit: 'kg',
      barMass: '20' as Decimal,
      collarsCounted: true,
      collarMass: '2.5' as Decimal,
      platePairs: [{ mass: '5' as Decimal, pairs: 1 }],
      revision: 1,
    };
    startDraft(strength);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await pick(user, 'Genuflexiuni');
    await user.type(await screen.findByRole('textbox', { name: t('set.load') }), '22');
    await user.click(screen.getByRole('button', { name: t('active.plates') }));
    const dialog = await screen.findByRole('dialog', { name: t('plates.title') });
    await user.click(within(dialog).getByRole('button', { name: t('plates.calculate') }));
    expect(await within(dialog).findByText(t('plates.belowBar'))).toBeTruthy();
    const target = within(dialog).getByRole('textbox', { name: t('plates.target') });
    await user.clear(target);
    await user.type(target, '25');
    await user.click(within(dialog).getByRole('button', { name: t('plates.calculate') }));
    expect(await within(dialog).findByText(t('plates.barOnly'))).toBeTruthy();
  });

  test('D-331 the calculator offers no default bar or plate set', async () => {
    const strength = fakeStrength();
    startDraft(strength);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await pick(user, 'Genuflexiuni');
    await user.click(await screen.findByRole('button', { name: t('active.plates') }));
    const dialog = await screen.findByRole('dialog', { name: t('plates.title') });
    expect((within(dialog).getByRole('textbox', { name: t('plates.bar') }) as HTMLInputElement).value).toBe('');
    expect(within(dialog).queryByRole('textbox', { name: t('plates.pairMass') })).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: t('plates.calculate') }));
    expect(await within(dialog).findByText(t('plates.barRequired'))).toBeTruthy();
  });
});

// ADR-062 review fixes (Task 1048): the header holds the running time and the finish button.
describe('SCR-021 workout header', () => {
  const open = (strength: FakeStrength) => renderStrength({ route: '/antrenamente/activ', width: 390, strength });

  test('a workout longer than an hour shows hours', async () => {
    const strength = fakeStrength();
    startDraft(strength, [{ exercise: strength.seedExercise('Ramat cu bara'), load: '30', reps: 8 }]);
    open(strength);
    expect(await screen.findByText(t('active.elapsed', { time: '2:00:00' }))).toBeTruthy();
  });

  test('an unconfirmed finish shows no running time', async () => {
    const strength = fakeStrength();
    startDraft(strength, [{ exercise: strength.seedExercise('Ramat cu bara'), load: '30', reps: 8 }]);
    if (strength.draft) strength.draft = { ...strength.draft, status: 'unconfirmed' };
    open(strength);
    expect(await screen.findByText(t('active.unconfirmedReadOnly'))).toBeTruthy();
    expect(screen.queryByText(/^Durată/)).toBeNull();
  });

  test('a finish that fails says so in the action bar, next to the button', async () => {
    const strength = fakeStrength();
    startDraft(strength, [{ exercise: strength.seedExercise('Ramat cu bara'), load: '30', reps: 8 }]);
    setOnline(false);
    const { user } = open(strength);
    await user.click(await screen.findByRole('button', { name: t('active.finish') }));
    const message = await screen.findByText(t('active.offlineFinish'));
    const bar = message.closest('.strength__bar') as HTMLElement;
    expect(within(bar).getByRole('button', { name: t('active.finish') })).toBeTruthy();
  });

  test('set numbers are drawn only on the active workout, not on history or session lists', async () => {
    const strength = fakeStrength();
    startDraft(strength, [{ exercise: strength.seedExercise('Ramat cu bara'), load: '30', reps: 8 }]);
    open(strength);
    await screen.findByRole('heading', { name: 'Ramat cu bara' });
    expect(screen.getAllByRole('list').some((list) => list.classList.contains('strength__sets--numbered'))).toBe(true);
    const { readFileSync } = await import('node:fs');
    const css = readFileSync('apps/web/src/domains/strength/ui/strength.css', 'utf8');
    const counting = [...css.matchAll(/([^{}]+)\{[^{}]*counter[^{}]*\}/g)].map((m) => m[1]?.trim() ?? '');
    expect(counting.length).toBeGreaterThan(0);
    expect(counting.filter((selector) => !selector.includes('strength__sets--numbered'))).toEqual([]);
  });
});

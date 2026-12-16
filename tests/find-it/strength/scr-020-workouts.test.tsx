// SCR-020 Workouts and SCR-029 Resume or discard (screens.md; ui-tests.md §3) at 390 and 1280 px with the in-memory
// strength fake: start, continue, the unconfirmed card, history, an unreadable draft (T-080) and the one-draft rule
// (T-037, D-315), and the import offer (UIAC-SCR020-03, F-023).
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { href } from '../../../apps/web/src/app/router.tsx';
import { addSet, newDraft } from '../../../apps/web/src/domains/strength/index.ts';
import { t } from '../../../apps/web/src/platform/i18n/index.ts';
import type { Decimal } from '../../../apps/web/src/shared/decimal.ts';
import type { Uuid } from '../../../apps/web/src/shared/ids.ts';
import { err } from '../../../apps/web/src/shared/result.ts';
import type { IanaZone, Instant } from '../../../apps/web/src/shared/time.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { fakeTransfer } from '../fakes/transfer.ts';
import { CLIENT, expectHeadingOutline, WIDTHS } from '../setup.tsx';
import { resetTransfer } from '../transfer/transfer-render.tsx';
import { appPath, renderStrength, resetStrength, setOnline } from './strength-render.tsx';

afterEach(async () => {
  setOnline(true);
  await resetStrength();
});

const draftOf = (status: 'in_progress' | 'unconfirmed' = 'in_progress') => {
  const draft = newDraft({
    accountId: CLIENT.id,
    sessionId: 'dddddddd-0000-4000-8000-000000000001' as Uuid,
    now: '2026-12-08T08:00:00.000Z' as Instant,
    zone: 'Europe/Bucharest' as IanaZone,
  });
  const withSet = addSet(draft, {
    id: 'dddddddd-0000-4000-8000-000000000002' as Uuid,
    exerciseId: 'dddddddd-0000-4000-8000-000000000003' as Uuid,
    exerciseName: 'Ramat cu bara',
    loadValue: '30' as Decimal,
    loadUnit: 'kg',
    reps: 8,
    savedAt: '2026-12-08T08:05:00.000Z' as Instant,
  });
  return {
    ...withSet,
    status,
    finishOperationId: status === 'unconfirmed' ? withSet.sessionId : null,
  } as typeof withSet;
};

describe.each(WIDTHS)('SCR-020 at %i px', (width) => {
  test('"Începe antrenamentul" starts a draft and opens the active workout', async () => {
    const strength = fakeStrength();
    const { user } = renderStrength({ route: '/antrenamente', width, strength });
    expect(await screen.findByText(t('workouts.empty'))).toBeTruthy();
    expectHeadingOutline();
    await user.click(screen.getByRole('button', { name: t('journal.startWorkout') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('active.title') })).toBeTruthy();
    expect(appPath()).toBe(href('/antrenamente/activ'));
    expect(strength.draft?.sessionDate).toBe('2026-12-08');
  });

  test('UIAC-SCR020-01 T-078 a recovered draft offers "Continuă antrenamentul" and is not listed in history', async () => {
    const strength = fakeStrength();
    strength.draft = draftOf();
    renderStrength({ route: '/antrenamente', width, strength });
    expect(await screen.findByRole('link', { name: t('journal.resumeWorkout') })).toBeTruthy();
    expect(await screen.findByText(t('workouts.empty'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('journal.startWorkout') })).toBeNull();
  });

  test('UIAC-SCR020-05 an unconfirmed finish shows its card; "Începe antrenamentul" is absent', async () => {
    const strength = fakeStrength();
    strength.draft = draftOf('unconfirmed');
    strength.finishFault = 'unconfirmed'; // the launch retry gets no answer either
    renderStrength({ route: '/antrenamente', width, strength });
    expect(await screen.findByText(t('workouts.unconfirmedCard'))).toBeTruthy();
    expect(screen.getByText(t('workouts.unconfirmedStartBlocked'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('journal.startWorkout') })).toBeNull();
  });

  test('UIAC-SCR020-02 T-021 an unconfirmed finish is retried once at launch with the same operation id; one session', async () => {
    const strength = fakeStrength();
    const frozen = draftOf('unconfirmed');
    strength.draft = frozen;
    renderStrength({ route: '/antrenamente', width, strength });
    expect(await screen.findByRole('button', { name: t('journal.startWorkout') })).toBeTruthy();
    expect(strength.finishCalls.map((c) => c.operationId)).toEqual([frozen.finishOperationId]);
    expect(strength.sessions.size).toBe(1);
    expect(await screen.findAllByRole('link', { name: /1 set/ })).toHaveLength(1);
    expect(strength.draft).toBeNull();
  });

  test('T-220 SM-3 row 18 D-486 a launch retry answered unauthenticated opens sign-in and keeps the frozen draft', async () => {
    const strength = fakeStrength();
    const frozen = draftOf('unconfirmed');
    strength.draft = frozen;
    strength.finishFault = 'unauthenticated';
    renderStrength({ route: '/antrenamente', width, strength });
    expect(await screen.findByText(t('auth.expired'))).toBeTruthy();
    expect(strength.finishCalls.map((c) => c.operationId)).toEqual([frozen.finishOperationId]);
    expect([strength.draft?.status, strength.draft?.finishOperationId]).toEqual([
      'unconfirmed',
      frozen.finishOperationId,
    ]);
  });

  test('UIAC-SCR020-04 T-079 with no draft on the device, "Continuă antrenamentul" is not shown', async () => {
    renderStrength({ route: '/antrenamente', width, strength: fakeStrength() });
    expect(await screen.findByRole('button', { name: t('journal.startWorkout') })).toBeTruthy();
    expect(screen.queryByRole('link', { name: t('journal.resumeWorkout') })).toBeNull();
  });

  test('T-080 an unreadable draft shows "Antrenamentul nu a putut fi restaurat." and is kept', async () => {
    const strength = fakeStrength();
    const kept = draftOf();
    strength.draft = kept;
    strength.loadDraft = async () => err({ kind: 'unreadable', raw: { broken: true } });
    renderStrength({ route: '/antrenamente', width, strength });
    expect(await screen.findByText(t('workouts.draftUnreadable'))).toBeTruthy();
    expect(strength.draft).toBe(kept);
  });

  test('History lists confirmed sessions newest first with their set count', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    strength.seedSession({
      date: '2026-12-07',
      sets: [
        { exercise: row, load: '30', unit: 'kg', reps: 8 },
        { exercise: row, load: '30', unit: 'kg', reps: 10 },
      ],
    });
    strength.seedSession({ date: '2026-12-05', sets: [{ exercise: row, load: '25', unit: 'kg', reps: 8 }] });
    renderStrength({ route: '/antrenamente', width, strength });
    const links = await screen.findAllByRole('link', { name: /Ramat cu bara/ });
    expect(links).toHaveLength(2);
    expect(links[0]?.textContent).toContain('7 dec.');
    expect(links[0]?.textContent).toContain('2 seturi');
    expect(links[1]?.textContent).toContain('1 set');
  });

  test('UIAC-SCR029-01 T-037 starting while another draft exists asks to continue or discard first', async () => {
    const strength = fakeStrength();
    const { user } = renderStrength({ route: '/antrenamente', width, strength });
    const start = await screen.findByRole('button', { name: t('journal.startWorkout') });
    strength.draft = draftOf(); // another tab started one
    await user.click(start);
    expect(await screen.findByRole('heading', { name: t('resume.title') })).toBeTruthy();
    expect(screen.getByText(t('resume.body'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('journal.resumeWorkout') }));
    await waitFor(() => expect(appPath()).toBe(href('/antrenamente/activ')));
  });
});

const withSession = () => {
  const strength = fakeStrength();
  const squat = strength.seedExercise('Genuflexiuni');
  strength.seedSession({ date: '2026-12-07', sets: [{ exercise: squat, load: '60', unit: 'kg', reps: 5 }] });
  return strength;
};

// UIAC-SCR020-03 (F-023): the import offer, with the transfer fake (moved from tests/find-it/transfer, G-077).
describe.each(WIDTHS)('SCR-020 import offer at %i px', (width) => {
  afterEach(async () => {
    vi.restoreAllMocks();
    await resetTransfer();
  });

  test('UIAC-SCR020-03 the offer is found with one confirmed session and opens the import wizard', async () => {
    const { user } = renderStrength({
      route: '/antrenamente',
      width,
      strength: withSession(),
      data: { transfer: fakeTransfer() },
    });
    const offer = await screen.findByRole('link', { name: t('workouts.importOffer') });
    await user.click(offer);
    expect(await screen.findByRole('heading', { level: 1, name: t('import.title') })).toBeTruthy();
    expect(screen.getByText(t('import.step', { n: '1' }))).toBeTruthy();
  });

  test('UIAC-SCR020-03 after "Nu acum" the offer is not shown again on this device', async () => {
    const strength = withSession();
    const { user } = renderStrength({ route: '/antrenamente', width, strength });
    await screen.findByRole('link', { name: t('workouts.importOffer') });
    await user.click(screen.getByRole('button', { name: t('workouts.importDismiss') }));
    expect(screen.queryByRole('link', { name: t('workouts.importOffer') })).toBeNull();
    expect(document.activeElement?.textContent).toBe(t('workouts.history'));
    // A relaunch on the same device: the harness would clear storage for a fresh device, so keep it this once.
    cleanup();
    vi.spyOn(Storage.prototype, 'clear').mockImplementation(() => undefined);
    renderStrength({ route: '/antrenamente', width, strength });
    expect(await screen.findByRole('heading', { level: 2, name: t('workouts.history') })).toBeTruthy();
    expect(await screen.findByText(/Genuflexiuni/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: t('workouts.importOffer') })).toBeNull();
  });

  test('no offer when there is no confirmed session yet', async () => {
    renderStrength({ route: '/antrenamente', width, strength: fakeStrength() });
    expect(await screen.findByText(t('workouts.empty'))).toBeTruthy();
    expect(screen.queryByRole('link', { name: t('workouts.importOffer') })).toBeNull();
  });
});

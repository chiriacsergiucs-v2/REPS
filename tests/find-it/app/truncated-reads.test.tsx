// Row 49 (Task 783), web half: a read cut at the server's row limit says the list is too long on each screen that has a
// read error state, never the generic error and never a partial list. The error kind itself is
// tests/platform/backend-read-limits.test.ts.
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { err, ok } from '@reps/shared/result';
import { clientRoute, renderTrainer, resetCoaching, sessionOn, trainerWorld } from '../coaching/coaching-render.tsx';
import { fakeConsent } from '../fakes/consent.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { fakeTransfer } from '../fakes/transfer.ts';
import { CLIENT, renderApp } from '../setup.tsx';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';
import {
  chooseFile,
  chooseFormat,
  continueButton,
  csvFile,
  mapColumns,
  resetTransfer,
} from '../transfer/transfer-render.tsx';
import '../modules/all.ts';
import '../modules/strength.ts';
import '../modules/coaching.ts';

const series = vi.hoisted(() => ({ getDailySeries: vi.fn(), getNutrientSeries: vi.fn() }));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  foodSeriesReads: series,
}));

const truncated = async () => err({ kind: 'truncated' as const });

beforeEach(() => {
  series.getDailySeries.mockReset().mockImplementation(truncated);
  series.getNutrientSeries.mockReset().mockImplementation(truncated);
});
afterEach(async () => {
  await resetStrength();
  await resetCoaching();
  await resetTransfer();
});

/** Each cut-read alert on the screen, by its text; the generic error must be nowhere. */
async function expectCut(count = 1, key: 'state.truncated' | 'state.truncatedPeriod' = 'state.truncated') {
  const found = await screen.findAllByText(t(key));
  expect(found).toHaveLength(count);
  expect(screen.queryByText(t('error.generic'))).toBeNull();
}

describe('truncated reads say so', () => {
  test.each([
    ['/mancare/raport', 'food.report.show'],
    ['/mancare/analiza', 'food.analysis.show'],
  ] as const)('food report %s', async (route, show) => {
    const { user } = renderApp({ route, account: CLIENT });
    await user.click(await screen.findByRole('button', { name: t(show) }));
    await expectCut(1, 'state.truncatedPeriod');
  });

  test('the connections list and the pending invitations', async () => {
    const consent = fakeConsent();
    consent.listMyConnections = truncated;
    consent.listPendingInvitations = truncated;
    renderApp({ route: '/conexiuni', account: CLIENT, data: { consent } });
    await expectCut(2);
  });

  test('the pending invitations screen', async () => {
    const consent = fakeConsent();
    consent.listPendingInvitations = truncated;
    renderApp({ route: '/conexiuni/invitatii', account: CLIENT, data: { consent } });
    await expectCut();
  });

  test('the calendar', async () => {
    const strength = fakeStrength();
    strength.calendarDays = truncated;
    renderStrength({ route: '/antrenamente/calendar/2026-12', strength });
    await expectCut();
    expect(screen.queryByRole('table')).toBeNull();
  });

  test('the reassign screen', async () => {
    const strength = fakeStrength();
    const exercise = strength.seedExercise('Ramat cu bara');
    strength.listExerciseSessions = truncated;
    renderStrength({ route: `/antrenamente/exercitiu/${exercise.id}/muta-seturi`, strength });
    await expectCut();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  test('the import exercise step, with its blocked continue', async () => {
    const transfer = fakeTransfer();
    transfer.listExercises = truncated;
    const { user } = renderApp({ route: '/cont/import', account: CLIENT, data: { transfer } });
    await chooseFile(user, csvFile('12.11.2026;Fandări;20;kg;10\n'));
    await chooseFormat(user, {
      delimiter: t('import.delimiter.semicolon'),
      dateOrder: t('import.date.dmy'),
      decimal: t('import.decimal.comma'),
    });
    await user.click(continueButton());
    await mapColumns(user, { date: 1, exercise: 2, load: 3, unit: 4, reps: 5 });
    await user.click(continueButton());
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText(t('state.truncated'))).toBeTruthy();
    expect(continueButton().getAttribute('aria-disabled')).toBe('true');
  });

  test('the admin settings', async () => {
    const identity = fakeIdentity();
    identity.isAdmin = async () => ok(true);
    identity.getAppSettings = truncated;
    renderApp({ route: '/admin', account: CLIENT, data: { identity } });
    await expectCut();
  });

  test("the client page's session list and preparation note", async () => {
    const world = trainerWorld();
    world.reads.strength.listClientSessions = truncated;
    world.coaching.getPreparationNote = truncated;
    renderTrainer(world, { route: clientRoute(world) });
    await expectCut(2);
  });

  test("the client session's notes and comments panels", async () => {
    const world = trainerWorld();
    world.coaching.listSessionNotes = truncated;
    world.coaching.listSessionComments = truncated;
    renderTrainer(world, { route: `${clientRoute(world)}/sesiune/${sessionOn(world, '2026-12-08').id}` });
    await expectCut(2);
  });
});

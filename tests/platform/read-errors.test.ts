// Task 790 (Question 836): every domain read answers `unconfirmed` for a database error, and readError passes the other
// faults through. The backend door is faked; readError itself is the real one.
import { describe, expect, test, vi } from 'vitest';

const SQL = { kind: 'sql_error', sqlstate: 'XX000' };
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: vi.fn(async () => ({ ok: false, error: { kind: 'sql_error', sqlstate: 'XX000' } })),
  callFunction: vi.fn(async () => ({ kind: 'sql_error', sqlstate: 'XX000' })),
}));

const { readError } = await import('@reps/backend');
const { consentData } = await import('@reps/domain-consent/data');
const { coachingData } = await import('@reps/domain-coaching');
const { coachingWeekTags } = await import('../../packages/domain-coaching/src/data/week-tags.ts');
const { foodSettings } = await import('../../packages/domain-food/src/data/settings.ts');
const { foodSeriesReads } = await import('../../packages/domain-food/src/data/series.ts');
const { foodWeekReads } = await import('../../packages/domain-food/src/data/week.ts');
const { foodTrainerReads } = await import('../../packages/domain-food/src/data/trainer.ts');
const { foodData } = await import('../../packages/domain-food/src/data/index.ts');
const { identityData } = await import('../../packages/domain-identity/src/data/index.ts');
const { strengthTrainerReads } = await import('../../packages/domain-strength/src/data/trainer.ts');
const { strengthWeekReads } = await import('../../packages/domain-strength/src/data/week.ts');
const { transferData } = await import('../../packages/domain-transfer/src/data/index.ts');
const { activityData } = await import('../../packages/domain-transfer/src/data/activities.ts');
const { transferUndo } = await import('../../packages/domain-transfer/src/data/undo.ts');

const ID = 'aa000000-0000-4000-8000-000000000001' as never;
const DATE = '2026-12-07' as never;

describe('readError', () => {
  test('maps sql_error to unconfirmed and passes the other faults unchanged', () => {
    expect(readError(SQL as never)).toEqual({ kind: 'unconfirmed' });
    for (const kind of ['truncated', 'offline', 'unconfirmed', 'unauthenticated'] as const) {
      expect(readError({ kind })).toEqual({ kind });
    }
  });
});

const reads: [string, () => Promise<unknown>][] = [
  ['consent pending invitations', () => consentData.listPendingInvitations()],
  ['consent connections', () => consentData.listMyConnections()],
  ['consent preview', () => consentData.previewInvitation({ token: 't' })],
  ['coaching notes', () => coachingData.listSessionNotes({ sessionId: ID })],
  ['coaching week tags', () => coachingWeekTags.listWeekTags(DATE)],
  ['food settings', () => foodSettings.getSettings({ accountId: ID })],
  ['food daily series', () => foodSeriesReads.getDailySeries(DATE, DATE)],
  ['food nutrient series', () => foodSeriesReads.getNutrientSeries(DATE, DATE)],
  ['food week', () => foodWeekReads.getWeekTotals(DATE)],
  ['food trainer day', () => foodTrainerReads.getClientFoodDay({ clientId: ID, date: DATE })],
  ['food trainer goals', () => foodTrainerReads.getClientGoals({ clientId: ID })],
  ['food goals', () => foodData.getGoals()],
  ['identity profile', () => identityData.getMyProfile()],
  ['identity consents', () => identityData.getHealthConsents()],
  ['identity settings', () => identityData.getAppSettings()],
  ['identity admin', () => identityData.isAdmin()],
  ['identity layout', () => identityData.getDashboardLayout({ surface: 'journal' as never })],
  ['identity recall', () => identityData.getRecallState()],
  ['strength trainer sessions', () => strengthTrainerReads.listClientSessions(ID)],
  ['strength trainer previous', () => strengthTrainerReads.listPreviousSessions(ID)],
  ['strength trainer session', () => strengthTrainerReads.getClientSession(ID)],
  ['strength week', () => strengthWeekReads.getWeekSummary(DATE)],
  ['transfer candidates', () => transferData.getImportCandidates({ fingerprints: [], dates: [] })],
  ['transfer workout export', () => transferData.exportWorkouts()],
  ['transfer food export', () => transferData.exportFood(DATE, DATE)],
  ['transfer activities', () => activityData.listActivities()],
  ['transfer preferences', () => activityData.listPreferences()],
  ['transfer undo preview', () => transferUndo.previewUndo([ID])],
];

describe('a database error reads as unconfirmed', () => {
  test.each(reads)('%s', async (_name, read) => {
    expect(await read()).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
  });
});

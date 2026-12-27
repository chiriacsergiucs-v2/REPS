// planning/test-gaps.md: audit P3-07 (the preferred activity source keeps its operation id while the answer is unknown),
// through the real pending runner, and P1-32 (a stale preparation note save with no current cue keeps the typed text).
import { clearPendingStore, setUuidSource } from '@reps/backend';
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() },
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), replace: jest.fn() }),
  Redirect: () => null,
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: () => undefined,
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
const mockPorts: Record<string, jest.Mock> = {};
jest.mock('@reps/domain-transfer', () => ({
  ...jest.requireActual('@reps/domain-transfer'),
  activityData: new Proxy({}, { get: (_t, name: string) => (mockPorts[name] ??= jest.fn()) }),
  transferData: {
    purgeImportRecordsExcept: jest.fn(async () => undefined),
    readSentImport: jest.fn(async () => ({ ok: true, value: null })),
  },
}));
jest.mock('@reps/domain-coaching', () => ({
  ...jest.requireActual('@reps/domain-coaching'),
  coachingData: new Proxy({}, { get: (_t, name: string) => (mockPorts[name] ??= jest.fn()) }),
}));

import { PreparationNote } from '../../src/features/coaching/prep-note.tsx';
import { ActivitySourceScreen } from '../../src/features/transfer/activity-source-screen.tsx';

const REL = '44444444-4444-4444-8444-444444444444' as never;
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
let ids = 0;

beforeEach(() => {
  jest.clearAllMocks();
  clearPendingStore();
  ids = 0;
  setUuidSource(() => `00000000-0000-4000-8000-00000000000${(ids += 1)}`);
});

it('preferred source: the same id after an unconfirmed answer, a new one after a definitive one', async () => {
  const activity = (id: string, source: string) => ({
    id,
    source,
    kind: 'run',
    startedAt: '2026-12-01T08:00:00.000Z',
    durationSeconds: 600,
    distanceM: null,
    energyKcal: null,
  });
  mockPorts.listActivities = jest.fn(async () => ok([activity('a1', 'garmin'), activity('a2', 'polar_electro')]));
  mockPorts.listPreferences = jest.fn(async () => ok([]));
  mockPorts.setPreference = jest
    .fn()
    .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
    .mockResolvedValue(err({ kind: 'consent_required' }));
  await open(<ActivitySourceScreen />);
  for (let n = 1; n <= 3; n++) {
    await fireEvent.press(await screen.findByRole('radio', { name: 'Polar' }));
    await waitFor(() => expect(mockPorts.setPreference).toHaveBeenCalledTimes(n));
    expect(await screen.findByText(t('activitySource.source.failed'))).toBeTruthy();
  }
  const [first, second, third] = mockPorts.setPreference.mock.calls.map((c) => c[1].operationId);
  expect(second).toBe(first);
  expect(third).not.toBe(first);
});

it('preparation note: a stale save with no current cue keeps the text and saves from revision 0', async () => {
  mockPorts.getPreparationNote = jest.fn(async () => ok(null));
  mockPorts.savePreparationNote = jest
    .fn()
    .mockResolvedValueOnce(err({ kind: 'stale_revision', current: null }))
    .mockResolvedValue(ok({ body: 'Textul meu', hidden: false, revision: 1 }));
  await open(<PreparationNote accountId={ACCOUNT_ID} relationshipId={REL} />);
  await press(t('prep.pin'));
  await fireEvent.changeText(screen.getByLabelText(t('prep.text')), 'Textul meu');
  await press(t('action.save'));
  await waitFor(() => expect(screen.container.queryAll((n) => n.props.accessibilityRole === 'alert')).toHaveLength(1));
  expect(screen.getByDisplayValue('Textul meu')).toBeTruthy();
  expect(screen.queryByText(t('conflict.current'))).toBeNull();
  await press(t('action.save'));
  await waitFor(() => expect(mockPorts.savePreparationNote).toHaveBeenCalledTimes(2));
  const calls = mockPorts.savePreparationNote.mock.calls;
  expect(calls[1]?.[0].baseRevision).toBe(0);
  expect(calls[1]?.[1].operationId).not.toBe(calls[0]?.[1].operationId);
});

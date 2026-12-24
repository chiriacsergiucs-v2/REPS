// A failed read on a dashboard widget is an error with Retry, never an empty state or an empty form (F-098, AC-F098-06).
import { t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import { fireEvent, screen } from '@testing-library/react-native';
import { err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    router: { back: jest.fn(), push: jest.fn() },
    useRouter: () => ({ push: jest.fn() }),
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => ({
  transferData: {
    purgeImportRecordsExcept: jest.fn(async () => undefined),
    readSentImport: jest.fn(async () => ({ ok: true, value: null })),
    discardImportDraft: jest.fn(async () => undefined),
    discardSentImport: jest.fn(async () => undefined),
  },
  clearImportSession: jest.fn(),
}));
const mockStrength = { equipment: jest.fn() };
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: new Proxy({}, { get: (_t, name: string) => (mockStrength as Record<string, unknown>)[name] }),
}));
const mockCoaching = { listUnreadNotes: jest.fn(), listSessionNotes: jest.fn() };
jest.mock('@reps/domain-coaching', () => ({
  ...jest.requireActual('@reps/domain-coaching'),
  coachingData: new Proxy({}, { get: (_t, name: string) => (mockCoaching as Record<string, unknown>)[name] }),
}));

import { MORE_HOME_VIEWS } from '../../src/features/dashboard/views-more.tsx';

const open = async (type: string) => {
  const view = MORE_HOME_VIEWS[type];
  await renderInSession(
    <>{view?.render({ id: 'w', type, size: 'M', config: {} })}</>,
    fakeIdentity({ restoreSession: async () => ok(session) }),
  );
};

beforeEach(() => jest.clearAllMocks());

describe('dashboard widgets with a failed read', () => {
  it('recent notes: one session failing is an error, never "no notes"', async () => {
    mockCoaching.listUnreadNotes.mockResolvedValue(ok([{ sessionId: 's1' }]));
    mockCoaching.listSessionNotes.mockResolvedValue(err({ kind: 'offline' }));
    await open('recent_trainer_notes');
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(screen.queryByText(tWidgets('widgets.notes.empty'))).toBeNull();
  });
  it('plate shortcut: no empty form after a failed equipment read; Retry opens it', async () => {
    mockStrength.equipment.mockResolvedValueOnce(err({ kind: 'offline' })).mockResolvedValue(ok(null));
    await open('plate_shortcut');
    await fireEvent.press(await screen.findByRole('button', { name: tWidgets('widgets.plates.action') }));
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(screen.queryByLabelText(t('plates.bar'))).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByLabelText(t('plates.bar'))).toBeTruthy();
  });
});

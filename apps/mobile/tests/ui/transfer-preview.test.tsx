// Task 715 part C (D-729 catch-up for Task 709): the import wizard's preview step.
// The transfer data port is a fake.
import { t } from '@ritm/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ACCOUNT_ID, OP_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

let mockOnline = true;
const mockParams: { relationshipId?: string } = { relationshipId: '44444444-4444-4444-8444-444444444444' };
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
  return {
    router,
    useRouter: () => router,
    useLocalSearchParams: () => mockParams,
    Redirect: ({ href }: { href: string }) => {
      const { Text } = jest.requireActual('react-native');
      return <Text>{`redirect:${href}`}</Text>;
    },
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline }));
jest.mock('../../src/platform/commands.ts', () => ({
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/platform/features.ts', () => ({
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  newUuid: () => '99999999-9999-4999-8999-999999999999',
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
const mockTransfer: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
jest.mock('@ritm/domain-transfer', () => ({
  ...jest.requireActual('@ritm/domain-transfer'),
  transferData: new Proxy({}, { get: (_t, name: string) => (mockTransfer[name] ??= jest.fn(mockOffline)) }),
}));

import { adoptAccount, resetWizard, rowsOf, updateWizard, wizardState } from '@ritm/domain-transfer';
import { router as mockRouter } from 'expo-router';
import { PreviewScreen } from '../../src/features/transfer/preview-screen.tsx';

const CSV = 'Data;Exercitiu;Greutate;Rep;Unitate\n10.12.2026;Genuflexiuni;100;5;kg\n11.12.2026;Împins;60;8;kg\n';
const FORMAT = { delimiter: 'semicolon', dateOrder: 'dmy', decimalMark: 'point', headerRow: true };
const MAPPED = {
  date: 0,
  exercise: 1,
  load: 2,
  reps: 3,
  unitSource: 'column',
  unitColumn: 4,
  unitFixed: null,
  setOrder: null,
  session: null,
};
const EX = '88888888-8888-4888-8888-888888888888';

const seed = (extra: Record<string, unknown> = {}) => {
  adoptAccount(ACCOUNT_ID);
  updateWizard({
    file: { name: 'x.csv', text: CSV, fingerprint: 'f'.repeat(64) },
    format: FORMAT,
    mapping: MAPPED,
    loadReading: { kind: 'total', bar: '', collars: '' },
    links: { Genuflexiuni: { kind: 'existing', exerciseId: EX }, Împins: { kind: 'new' } },
    ...extra,
  } as never);
};
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const summary = {
  batchId: 'b1',
  rowCount: 2,
  importedCount: 2,
  duplicateCount: 0,
  possibleDuplicateSkippedCount: 0,
  unresolvedCount: 0,
  sessionIds: ['a', 'b'],
  unresolvedLabels: [],
};

beforeEach(async () => {
  // An earlier test's unmounted screen drops the wizard state one tick later: let that happen before seeding.
  await new Promise((resolve) => setTimeout(resolve, 5));
  jest.clearAllMocks();
  for (const key of Object.keys(mockTransfer)) mockTransfer[key]?.mockImplementation(mockOffline);
  mockOnline = true;
  resetWizard();
  mockTransfer.getImportCandidates = jest.fn(async () => ok({ importedFingerprints: [], loggedOn: [] }));
  mockTransfer.saveImportDraft = jest.fn(async () => ok(undefined));
  mockTransfer.readImportDraft = jest.fn(async () => ok(null));
  mockTransfer.discardImportDraft = jest.fn(async () => ok(undefined));
});

describe('PreviewScreen', () => {
  it('goes back to the file step when the mapping is not ready', async () => {
    adoptAccount(ACCOUNT_ID);
    await open(<PreviewScreen />);
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledTimes(1));
  });
  it('shows every row with its original cells, its interpretation and its status, and the counts', async () => {
    seed();
    await open(<PreviewScreen />);
    expect(
      await screen.findByText(t('import.counts', { ready: '2', confirm: '0', dup: '0', possible: '0' })),
    ).toBeTruthy();
    expect(screen.getByText('10.12.2026 | Genuflexiuni | 100 | 5 | kg')).toBeTruthy();
    expect(screen.getAllByText(t('import.status.ready')).length).toBeGreaterThan(0);
  });
  it('marks a row already imported as a duplicate and counts only the ready ones', async () => {
    seed();
    mockTransfer.getImportCandidates = jest.fn(async () => {
      const rows = rowsOf(wizardState()) ?? [];
      return ok({ importedFingerprints: [rows[0]?.fingerprint ?? ''], loggedOn: [] });
    });
    await open(<PreviewScreen />);
    expect(
      await screen.findByText(t('import.counts', { ready: '1', confirm: '0', dup: '1', possible: '0' })),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: t('import.importN', { n: '1' }).split(' | ')[0] as string }),
    ).toBeTruthy();
  });
  it('imports the ready rows with one operation id and goes to the result', async () => {
    seed();
    mockTransfer.importWorkouts = jest.fn(async () => ok(summary));
    await open(<PreviewScreen />);
    await screen.findByText(/Gata: 2/);
    await fireEvent.press(screen.getByRole('button', { name: /Importă 2/ }));
    await waitFor(() =>
      expect(mockTransfer.importWorkouts).toHaveBeenCalledWith(
        expect.objectContaining({ fileFingerprint: 'f'.repeat(64) }),
        { operationId: OP_ID, accountId: ACCOUNT_ID },
      ),
    );
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledTimes(1));
    expect(wizardState().result).toEqual(summary);
  });
  it('says the outcome is unknown after an unconfirmed answer, and retries with the same operation id', async () => {
    seed();
    mockTransfer.importWorkouts = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok(summary));
    await open(<PreviewScreen />);
    await screen.findByText(/Gata: 2/);
    await fireEvent.press(screen.getByRole('button', { name: /Importă 2/ }));
    expect(await screen.findByText(t('import.unconfirmed'))).toBeTruthy();
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(mockTransfer.importWorkouts).toHaveBeenCalledTimes(2));
    expect(mockTransfer.importWorkouts.mock.calls[0]?.[1]).toEqual(mockTransfer.importWorkouts.mock.calls[1]?.[1]);
    expect(mockTransfer.importWorkouts.mock.calls[0]?.[0]).toEqual(mockTransfer.importWorkouts.mock.calls[1]?.[0]);
  });
  it.each([
    ['invalid', 'import.rejected'],
    ['consent_required', 'consent.required'],
  ] as const)('shows the typed refusal %s and stores nothing', async (kind, key) => {
    seed();
    mockTransfer.importWorkouts = jest.fn(async () => err({ kind }));
    await open(<PreviewScreen />);
    await screen.findByText(/Gata: 2/);
    await fireEvent.press(screen.getByRole('button', { name: /Importă 2/ }));
    expect(await screen.findByText(t(key))).toBeTruthy();
    expect(wizardState().pending).toBeNull();
  });
  it('blocks the import while offline and says it needs a connection', async () => {
    mockOnline = false;
    seed();
    mockTransfer.importWorkouts = jest.fn();
    await open(<PreviewScreen />);
    expect((await screen.findAllByText(t('import.needsOnline'))).length).toBeGreaterThan(0);
    expect(mockTransfer.importWorkouts).not.toHaveBeenCalled();
  });
  it('offers a retry when the candidates cannot be read', async () => {
    seed();
    mockTransfer.getImportCandidates = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'offline' }))
      .mockResolvedValue(ok({ importedFingerprints: [], loggedOn: [] }));
    await open(<PreviewScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(/Gata: 2/)).toBeTruthy();
  });
  it('filters the rows by status', async () => {
    seed();
    mockTransfer.getImportCandidates = jest.fn(async () => {
      const rows = rowsOf(wizardState()) ?? [];
      return ok({ importedFingerprints: [rows[0]?.fingerprint ?? ''], loggedOn: [] });
    });
    await open(<PreviewScreen />);
    await screen.findByText(/Duplicate: 1/);
    await fireEvent.press(screen.getByRole('radio', { name: t('import.status.duplicate') }));
    await waitFor(() => expect(screen.queryByText('11.12.2026 | Împins | 60 | 8 | kg')).toBeNull());
    expect(screen.getByText('10.12.2026 | Genuflexiuni | 100 | 5 | kg')).toBeTruthy();
  });
});

// Task 709 (D-729 catch-up): the import preview on the phone. Parity of one CSV with the web's find-it test
// (tests/find-it/transfer/scr-053-parity.test.tsx, the same text and the same expected counts, statuses and payload), the
// retry after `unconfirmed`, and the row dialog's date through DateField (Question 763). The transfer data port is a fake.
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ACCOUNT_ID, OP_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';
import { pickDate } from './date-picker.ts';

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
    useNavigation: () => ({ dispatch: jest.fn() }),
    usePreventRemove: () => undefined,
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
const mockTransfer: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
jest.mock('@reps/domain-transfer', () => ({
  ...jest.requireActual('@reps/domain-transfer'),
  transferData: new Proxy({}, { get: (_t, name: string) => (mockTransfer[name] ??= jest.fn(mockOffline)) }),
}));

import type { ImportBatchPayload } from '@reps/domain-transfer';
import { adoptAccount, resetWizard, updateWizard, wizardState } from '@reps/domain-transfer';
import { PreviewScreen } from '../../src/features/transfer/preview-screen.tsx';

// The web's SCR-053 text: date;exercise;load;unit;reps, day first, decimal comma, no header row.
const CSV = '03/04/2026;Genuflexiuni;60;kg;5\n04/04/2026;Genuflexiuni;62,5;kg;5\n';
const FORMAT = { delimiter: 'semicolon', dateOrder: 'dmy', decimalMark: 'comma', headerRow: false };
const MAPPED = {
  date: 0,
  exercise: 1,
  load: 2,
  reps: 4,
  unitSource: 'column',
  unitColumn: 3,
  unitFixed: null,
  setOrder: null,
  session: null,
};
const EX = '88888888-8888-4888-8888-888888888888';

const seed = ({ text, ...extra }: Record<string, unknown> = {}) => {
  adoptAccount(ACCOUNT_ID);
  updateWizard({
    file: { name: 'x.csv', text: (text as string | undefined) ?? CSV, fingerprint: 'f'.repeat(64) },
    format: FORMAT,
    mapping: MAPPED,
    loadReading: { kind: 'total', bar: '', collars: '' },
    links: { Genuflexiuni: { kind: 'existing', exerciseId: EX } },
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

/** What the web's find-it test expects for the same text: one session per date, sets in file order, kept as recorded. */
const CANONICAL_SETS = [
  { date: '2026-04-03', load: '60', unit: 'kg', reps: 5 },
  { date: '2026-04-04', load: '62.5', unit: 'kg', reps: 5 },
];

describe('Task 709 import preview parity with the web', () => {
  it('T-194 the same CSV gives the same counts, statuses and importWorkouts payload as the web', async () => {
    seed();
    mockTransfer.importWorkouts = jest.fn(async () => ok(summary));
    await open(<PreviewScreen />);
    expect(
      await screen.findByText(t('import.counts', { ready: '2', confirm: '0', dup: '0', possible: '0' })),
    ).toBeTruthy();
    // Two rows with "Gata" plus the same word as the filter's option.
    expect(screen.getAllByText(t('import.status.ready'))).toHaveLength(3);
    expect(screen.getByText('03/04/2026 | Genuflexiuni | 60 | kg | 5')).toBeTruthy();
    expect(screen.getByText(/3 apr\. 2026/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /Importă 2/ }));
    await waitFor(() => expect(mockTransfer.importWorkouts).toHaveBeenCalledTimes(1));
    const [payload, options] = mockTransfer.importWorkouts.mock.calls[0] as [ImportBatchPayload, unknown];
    expect(options).toEqual({ operationId: OP_ID, accountId: ACCOUNT_ID });
    expect(payload.newExercises).toEqual([]);
    expect(
      payload.sessions.map((s) => ({
        date: s.sessionDate,
        sets: s.sets.map((x) => ({
          exercise: x.exerciseRef,
          position: x.position,
          load: x.loadValue,
          unit: x.loadUnit,
          reps: x.reps,
          excluded: x.excludedFromComparison,
        })),
      })),
    ).toEqual(
      CANONICAL_SETS.map((s) => ({
        date: s.date,
        sets: [{ exercise: EX, position: 1, load: s.load, unit: s.unit, reps: s.reps, excluded: true }],
      })),
    );
    expect(payload.rows.map((r) => [r.rowNumber, r.outcome])).toEqual([
      [1, 'imported'],
      [2, 'imported'],
    ]);
  });

  it('T-195 a retry after unconfirmed resends the same operation id and the same payload', async () => {
    seed();
    mockTransfer.importWorkouts = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok(summary));
    await open(<PreviewScreen />);
    await screen.findByText(/Gata: 2/);
    await fireEvent.press(screen.getByRole('button', { name: /Importă 2/ }));
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(mockTransfer.importWorkouts).toHaveBeenCalledTimes(2));
    const [first, second] = mockTransfer.importWorkouts.mock.calls;
    expect(second?.[1]).toEqual({ operationId: OP_ID, accountId: ACCOUNT_ID });
    expect(second?.[1]).toEqual(first?.[1]);
    expect(second?.[0]).toEqual(first?.[0]);
    expect((first?.[0] as { sessions: unknown[] }).sessions).toHaveLength(2);
  });
});

describe('Task 709 row dialog date through DateField (Question 763)', () => {
  const BAD_DATE = 'ieri;Genuflexiuni;60;kg;5\n';

  const openRowDialog = async () => {
    seed({ text: BAD_DATE });
    await open(<PreviewScreen />);
    expect(
      await screen.findByText(t('import.counts', { ready: '0', confirm: '1', dup: '0', possible: '0' })),
    ).toBeTruthy();
    await fireEvent.press(
      screen.getByRole('button', {
        name: t('a11y.itemAction', { action: t('import.confirmRow'), item: t('import.row', { n: '1' }) }),
      }),
    );
    expect(await screen.findByText(t('import.row', { n: '1' }))).toBeTruthy();
  };

  it('T-194 a row with an unreadable date shows the pick prompt and, once confirmed, import.dateRequired', async () => {
    await openRowDialog();
    const field = screen.getByRole('button', { name: t('import.field.date') });
    expect(field.props.accessibilityValue).toEqual({ text: t('date.pick') });
    expect(screen.queryByText(t('import.dateRequired'))).toBeNull();
    // The unit is set so only the date is missing; confirming shows its error and fixes nothing.
    await fireEvent.press(screen.getByRole('radio', { name: 'kg' }));
    await fireEvent.press(screen.getAllByRole('button', { name: t('import.confirmRow') }).at(-1) as never);
    expect(await screen.findByText(t('import.dateRequired'))).toBeTruthy();
    expect(screen.getByText(t('import.row', { n: '1' }))).toBeTruthy();
    expect(screen.getByText(t('import.counts', { ready: '0', confirm: '1', dup: '0', possible: '0' }))).toBeTruthy();
  });

  it('T-195 a picked date, chosen in the sheet that opens over the row dialog, is the row fix date', async () => {
    await openRowDialog();
    await fireEvent.press(screen.getByRole('radio', { name: 'kg' }));
    await pickDate(t('import.field.date'), '2026-04-03');
    // The dialog is still open under the sheet and now shows the chosen date in ro-RO, with no date error.
    expect(screen.getByText(t('import.row', { n: '1' }))).toBeTruthy();
    expect(screen.getByRole('button', { name: t('import.field.date') }).props.accessibilityValue).toEqual({
      text: '3 aprilie 2026',
    });
    expect(screen.queryByText(t('import.dateRequired'))).toBeNull();
    await fireEvent.press(screen.getAllByRole('button', { name: t('import.confirmRow') }).at(-1) as never);
    expect(
      await screen.findByText(t('import.counts', { ready: '1', confirm: '0', dup: '0', possible: '0' })),
    ).toBeTruthy();
    expect(wizardState().fixes[1]).toMatchObject({ date: '2026-04-03', unit: 'kg', load: '60', reps: 5 });
  });
});

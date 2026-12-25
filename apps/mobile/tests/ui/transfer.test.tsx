// Task 715 part C (D-729 catch-up for Task 709): the CSV export and the import wizard's file and result steps.
// The transfer data port is a fake.
import { t, tJournal } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { pickDate } from './date-picker.ts';
import { err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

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
const mockFiles = { pickCsvFile: jest.fn(), shareCsvFile: jest.fn() };
jest.mock('../../src/platform/files.ts', () => ({
  pickCsvFile: (...args: unknown[]) => mockFiles.pickCsvFile(...args),
  shareCsvFile: (...args: unknown[]) => mockFiles.shareCsvFile(...args),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
const mockTransfer: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
jest.mock('@reps/domain-transfer', () => ({
  ...jest.requireActual('@reps/domain-transfer'),
  transferData: new Proxy({}, { get: (_t, name: string) => (mockTransfer[name] ??= jest.fn(mockOffline)) }),
}));

import { resetWizard, updateWizard } from '@reps/domain-transfer';
import { router as mockRouter } from 'expo-router';
import { ExportScreen } from '../../src/features/transfer/export-screen.tsx';
import { FileScreen } from '../../src/features/transfer/file-screen.tsx';
import { ResultScreen } from '../../src/features/transfer/result-screen.tsx';
import { tFood } from '@reps/i18n';

const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const row = {
  sessionId: 'w1',
  workoutDate: '2026-12-10',
  exercise: 'Genuflexiuni',
  setOrder: 1,
  load: '100',
  unit: 'kg',
  reps: 5,
};

beforeEach(() => {
  jest.clearAllMocks();
  // The wizard store is reset only by a deferred timer after the last screen unmounts; start every test from a clean
  // state as the other transfer suites do, so one test's unreadable file cannot reach the next.
  resetWizard();
  for (const key of Object.keys(mockTransfer)) mockTransfer[key]?.mockImplementation(mockOffline);
  mockOnline = true;
  mockFiles.pickCsvFile.mockResolvedValue(null);
  mockFiles.shareCsvFile.mockResolvedValue(true);
  mockTransfer.exportWorkouts = jest.fn(async () => ok([row]));
  mockTransfer.exportFood = jest.fn(async () => ok({ entries: [], totals: [] }));
  mockTransfer.readImportDraft = jest.fn(async () => ok(null));
  mockTransfer.saveImportDraft = jest.fn(async () => ok(undefined));
  mockTransfer.discardImportDraft = jest.fn(async () => ok(undefined));
  mockTransfer.discardSentImport = jest.fn(async () => ok(undefined));
  mockTransfer.readSentImport = jest.fn(async () => ok(null));
});

describe('ExportScreen', () => {
  it('hands the workouts CSV to the share sheet as a .csv file named by formatExportCsv (Task 740)', async () => {
    await open(<ExportScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('export.send') }));
    await waitFor(() => expect(mockFiles.shareCsvFile).toHaveBeenCalledTimes(1));
    const file = mockFiles.shareCsvFile.mock.calls[0]?.[0] as { fileName: string; text: string };
    expect(file.fileName).toMatch(/^reps-antrenamente-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(file.text).toContain('Genuflexiuni');
    expect(file.text).toContain(t('export.col.exercise'));
  });
  it('says there is nothing to export when there are no sessions, and offers no button', async () => {
    mockTransfer.exportWorkouts = jest.fn(async () => ok([]));
    await open(<ExportScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('export.send') }));
    expect(await screen.findByText(t('export.none'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('export.send') })).toBeNull();
  });
  it('disables the export while offline and says it needs a connection', async () => {
    mockOnline = false;
    await open(<ExportScreen />);
    expect((await screen.findAllByText(t('export.needsOnline'))).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: t('export.send') })).toBeDisabled();
  });
  it('shows an error when the rows cannot be read or the share sheet fails', async () => {
    mockTransfer.exportWorkouts = jest.fn(async () => err({ kind: 'offline' }));
    await open(<ExportScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('export.send') }));
    expect(await screen.findByText(t('export.failed'))).toBeTruthy();
  });
  it('says nothing was shared when the share sheet cannot open', async () => {
    mockFiles.shareCsvFile.mockResolvedValue(false);
    await open(<ExportScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('export.send') }));
    expect(await screen.findByText(t('export.failed'))).toBeTruthy();
  });
});

describe('food export section', () => {
  const range = async (from: string, to: string) => {
    await pickDate(tFood('exportFood.from'), from);
    await pickDate(tFood('exportFood.to'), to);
  };
  it('asks for both dates and refuses an end before the start', async () => {
    await open(<ExportScreen />);
    expect(await screen.findByText(tFood('exportFood.rangeRequired'))).toBeTruthy();
    await range('2026-12-10', '2026-12-01');
    expect(await screen.findByText(tFood('exportFood.rangeInvalid'))).toBeTruthy();
    expect(screen.getByRole('button', { name: tFood('exportFood.download') })).toBeDisabled();
  });
  it('says there are no entries in an empty range and shares nothing', async () => {
    await open(<ExportScreen />);
    await range('2026-12-01', '2026-12-10');
    await fireEvent.press(screen.getByRole('button', { name: tFood('exportFood.download') }));
    expect(await screen.findByText(tFood('exportFood.none'))).toBeTruthy();
    expect(mockTransfer.exportFood).toHaveBeenCalledWith('2026-12-01', '2026-12-10');
    expect(mockFiles.shareCsvFile).not.toHaveBeenCalled();
  });
  it('hands the food CSV to the share sheet as a .csv file named by formatFoodExportCsv (Task 740)', async () => {
    const entry = {
      id: 'e1',
      journalDate: '2026-12-05',
      foodName: 'Ovăz',
      labelEnergyValue: '380',
      basis: 'per_100',
      portionQuantity: null,
      portionMeasure: null,
      energyValue: '190',
      energyUnit: 'kcal',
      proteinPerBasis: null,
      fatPerBasis: null,
      carbohydratePerBasis: null,
    };
    mockTransfer.exportFood = jest.fn(async () => ok({ entries: [entry], totals: [] }));
    await open(<ExportScreen />);
    await range('2026-12-01', '2026-12-10');
    await fireEvent.press(screen.getByRole('button', { name: tFood('exportFood.download') }));
    await waitFor(() => expect(mockFiles.shareCsvFile).toHaveBeenCalledTimes(1));
    const file = mockFiles.shareCsvFile.mock.calls[0]?.[0] as { fileName: string; text: string };
    expect(file.fileName).toMatch(/^reps-mancare-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(file.text).toContain('Ovăz');
  });
  it('shows an error when the food export cannot be read', async () => {
    mockTransfer.exportFood = jest.fn(async () => err({ kind: 'offline' }));
    await open(<ExportScreen />);
    await range('2026-12-01', '2026-12-10');
    await fireEvent.press(screen.getByRole('button', { name: tFood('exportFood.download') }));
    expect(await screen.findByText(t('export.failed'))).toBeTruthy();
  });
});

describe('consent and the export screen (Task 906)', () => {
  it('offers both exports without consent, reads no sessions first, and both download', async () => {
    // fakeIdentity holds no consent record; a journal read would answer empty (ADR-044).
    mockTransfer.listSessions = jest.fn(async () => ok([]));
    mockTransfer.exportFood = jest.fn(async () => ok({ entries: [{ journalDate: '2026-12-05' }], totals: [] }));
    await open(<ExportScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('export.send') }));
    await waitFor(() => expect(mockFiles.shareCsvFile).toHaveBeenCalledTimes(1));
    await pickDate(tFood('exportFood.from'), '2026-12-01');
    await pickDate(tFood('exportFood.to'), '2026-12-10');
    await fireEvent.press(screen.getByRole('button', { name: tFood('exportFood.download') }));
    await waitFor(() => expect(mockFiles.shareCsvFile).toHaveBeenCalledTimes(2));
    expect(mockTransfer.listSessions).not.toHaveBeenCalled();
  });
});

describe('journal export section (Task 908)', () => {
  const journal = (rows: unknown[]) => ({ tables: { food_entries: rows, workouts: [] } });
  const download = async () =>
    fireEvent.press(await screen.findByRole('button', { name: tJournal('exportJournal.download') }));

  it('hands the whole journal to the share sheet as a dated .json file', async () => {
    const found = journal([{ id: 'e1', energy: '190.5' }]);
    mockTransfer.exportJournal = jest.fn(async () => ok(found));
    await open(<ExportScreen />);
    await download();
    await waitFor(() => expect(mockFiles.shareCsvFile).toHaveBeenCalledTimes(1));
    const file = mockFiles.shareCsvFile.mock.calls[0]?.[0] as { fileName: string; text: string };
    expect(file.fileName).toMatch(/^reps-jurnal-\d{4}-\d{2}-\d{2}\.json$/);
    expect(JSON.parse(file.text)).toEqual(found);
  });
  it('says there is nothing to export for an empty journal and shares nothing', async () => {
    mockTransfer.exportJournal = jest.fn(async () => ok(journal([])));
    await open(<ExportScreen />);
    await download();
    expect(await screen.findByText(tJournal('exportJournal.none'))).toBeTruthy();
    expect(mockFiles.shareCsvFile).not.toHaveBeenCalled();
  });
  it('is disabled while offline', async () => {
    mockOnline = false;
    await open(<ExportScreen />);
    expect(await screen.findByRole('button', { name: tJournal('exportJournal.download') })).toBeDisabled();
  });
  it('shows an error when the journal cannot be read, and shares nothing', async () => {
    await open(<ExportScreen />);
    await download();
    expect(await screen.findByText(t('export.failed'))).toBeTruthy();
    expect(mockFiles.shareCsvFile).not.toHaveBeenCalled();
  });
});

describe('FileScreen', () => {
  const csv = 'data;exercitiu;greutate;repetari\n10.12.2026;Genuflexiuni;100;5\n';
  const paste = async (text: string) => {
    await fireEvent.changeText(await screen.findByLabelText(t('import.paste.label')), text);
    await fireEvent.press(screen.getByRole('button', { name: t('import.paste.use') }));
  };
  it('disables Use text while nothing is pasted', async () => {
    await open(<FileScreen />);
    expect(await screen.findByRole('button', { name: t('import.paste.use') })).toBeDisabled();
  });
  it('takes pasted text as the file and shows the format choices', async () => {
    await open(<FileScreen />);
    await paste(csv);
    expect(await screen.findByText(t('import.paste.name'))).toBeTruthy();
    expect(screen.getByText(t('import.delimiter'))).toBeTruthy();
  });
  it('blocks Continue until every format choice is confirmed, then continues to the columns', async () => {
    await open(<FileScreen />);
    await paste(csv);
    expect(await screen.findByText(t('import.formatHint'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: t('import.delimiter.semicolon') }));
    await fireEvent.press(screen.getByRole('radio', { name: t('import.date.dmy') }));
    await fireEvent.press(screen.getByRole('radio', { name: t('import.decimal.point') }));
    await waitFor(() => expect(screen.queryByText(t('import.formatHint'))).toBeNull());
    await fireEvent.press(screen.getByRole('button', { name: t('action.continue') }));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
  });
  it('takes a picked CSV file by its own name and shows the format choices (Task 740)', async () => {
    mockFiles.pickCsvFile.mockResolvedValue({ name: 'antrenamente.csv', bytes: new TextEncoder().encode(csv) });
    await open(<FileScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('import.chooseFile') }));
    expect(await screen.findByText('antrenamente.csv')).toBeTruthy();
    expect(screen.getByText(t('import.delimiter'))).toBeTruthy();
  });
  it('says the file cannot be read when the picked file cannot be read (Task 740)', async () => {
    mockFiles.pickCsvFile.mockResolvedValue('unreadable');
    await open(<FileScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('import.chooseFile') }));
    expect(await screen.findByText(t('import.unreadable'))).toBeTruthy();
  });
  it('keeps the step as it was when the picker is cancelled (Task 740)', async () => {
    await open(<FileScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('import.chooseFile') }));
    await waitFor(() => expect(mockFiles.pickCsvFile).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(t('import.delimiter'))).toBeNull();
    expect(screen.queryByText(t('import.unreadable'))).toBeNull();
  });
  it('says the file cannot be read for text that is not CSV-decodable', async () => {
    await open(<FileScreen />);
    await paste('\u0000\u0000\u0000');
    expect(await screen.findByText(t('import.unreadable'))).toBeTruthy();
  });
});

describe('ResultScreen', () => {
  it('goes back to the file step when there is no result', async () => {
    await open(<ResultScreen />);
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledTimes(1));
  });
  it('shows the counts of this sessions import and opens the workouts', async () => {
    await open(<ResultScreen />);
    updateWizard({
      result: {
        rowCount: 10,
        importedCount: 8,
        duplicateCount: 1,
        sessionIds: ['a', 'b'],
        unresolvedLabels: ['Banca'],
      },
    } as never);
    expect(await screen.findByText(t('import.doneSummary', { sets: '8', sessions: '2' }))).toBeTruthy();
    expect(screen.getByText(t('import.notImported', { n: '2' }))).toBeTruthy();
    expect(screen.getByText(t('import.dupSkipped', { n: '1' }))).toBeTruthy();
    expect(screen.getByText(t('import.unlinkedLabels', { labels: 'Banca' }))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('import.seeWorkouts') }));
    expect(mockRouter.replace).toHaveBeenCalled();
  });
});

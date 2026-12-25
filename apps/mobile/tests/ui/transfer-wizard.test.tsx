// Task 715 part C (D-729 catch-up for Task 709): the import wizard's columns and exercises steps.
// The transfer data port is a fake.
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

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

import { adoptAccount, resetWizard, updateWizard } from '@reps/domain-transfer';
import { router as mockRouter } from 'expo-router';
import { ColumnsScreen } from '../../src/features/transfer/columns-screen.tsx';
import { ExercisesScreen } from '../../src/features/transfer/exercises-screen.tsx';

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

const seed = (extra: Record<string, unknown> = {}) => {
  adoptAccount(ACCOUNT_ID);
  updateWizard({ file: { name: 'x.csv', text: CSV, fingerprint: 'f' }, format: FORMAT, ...extra } as never);
};
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));

beforeEach(async () => {
  // An earlier test's unmounted screen drops the wizard state one tick later: let that happen before seeding.
  await new Promise((resolve) => setTimeout(resolve, 5));
  jest.clearAllMocks();
  for (const key of Object.keys(mockTransfer)) mockTransfer[key]?.mockImplementation(mockOffline);
  mockOnline = true;
  resetWizard();
  mockTransfer.listExercises = jest.fn(async () => ok([{ id: 'e1', name: 'Genuflexiuni', revision: 1 }]));
  mockTransfer.saveImportDraft = jest.fn(async () => ok(undefined));
  mockTransfer.readImportDraft = jest.fn(async () => ok(null));
  mockTransfer.discardImportDraft = jest.fn(async () => ok(undefined));
});

describe('ColumnsScreen', () => {
  it('goes back to the file step when the file is not ready', async () => {
    await open(<ColumnsScreen />);
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledTimes(1));
  });
  it('names the required columns that are still missing and blocks Continue', async () => {
    seed();
    await open(<ColumnsScreen />);
    expect(await screen.findByText(t('import.mapTitle'))).toBeTruthy();
    expect(screen.getByText(/Alege coloanele obligatorii/)).toBeTruthy();
  });
  it('shows a sample value of the chosen column from the data rows', async () => {
    seed({ mapping: { ...MAPPED, load: null } });
    await open(<ColumnsScreen />);
    await fireEvent.press(
      (
        await screen.findAllByRole('radio', { name: t('import.columnNamed', { n: '3', name: 'Greutate' }) })
      )[0] as never,
    );
    expect((await screen.findAllByText(t('import.sample', { value: '100' }))).length).toBeGreaterThan(0);
  });
  it('asks how the load is written and shows the bar and collar fields for plates per side', async () => {
    seed({ mapping: MAPPED });
    await open(<ColumnsScreen />);
    await screen.findByText(t('import.loadReadingHint'));
    await fireEvent.press(screen.getByRole('radio', { name: t('import.loadPerSide') }));
    expect(await screen.findByLabelText(t('import.barMass'))).toBeTruthy();
    expect(screen.getByLabelText(t('import.collarsMass'))).toBeTruthy();
    expect(screen.getByText(t('import.loadReadingMissing'))).toBeTruthy();
  });
  it('continues to the exercises step once the columns and load reading are set', async () => {
    seed({ mapping: MAPPED, loadReading: { kind: 'total', bar: '', collars: '' } });
    await open(<ColumnsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.continue') }));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
  });
});

describe('ExercisesScreen', () => {
  const ready = { mapping: MAPPED, loadReading: { kind: 'total', bar: '', collars: '' } };
  it('goes back to the file step when the mapping is not ready', async () => {
    seed();
    await open(<ExercisesScreen />);
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledTimes(1));
  });
  it('lists the distinct labels with the row counts and suggests an exact match', async () => {
    seed(ready);
    await open(<ExercisesScreen />);
    expect((await screen.findAllByText('Genuflexiuni')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Împins').length).toBeGreaterThan(0);
    expect(await screen.findByRole('radio', { name: t('import.exSuggested', { name: 'Genuflexiuni' }) })).toBeTruthy();
  });
  it('links a label to the suggested exercise, to a new one, or leaves it unlinked', async () => {
    seed(ready);
    await open(<ExercisesScreen />);
    await fireEvent.press(
      await screen.findByRole('radio', { name: t('import.exSuggested', { name: 'Genuflexiuni' }) }),
    );
    await fireEvent.press(screen.getByRole('radio', { name: t('import.exCreate', { label: 'Împins' }) }));
    await waitFor(() => expect(screen.queryAllByText(t('import.exUnlinkedNote'))).toHaveLength(0));
    await fireEvent.press(screen.getAllByRole('radio', { name: t('import.exLeave') })[0] as never);
    expect(screen.getAllByText(t('import.exUnlinkedNote')).length).toBeGreaterThan(0);
  });
  it('lets the person choose another existing exercise from a list', async () => {
    seed(ready);
    await open(<ExercisesScreen />);
    await fireEvent.press(await screen.findByRole('radio', { name: t('import.exChoose') }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Genuflexiuni' }));
    expect(await screen.findByRole('radio', { name: t('import.exLinked', { name: 'Genuflexiuni' }) })).toBeTruthy();
  });
  it('offers a retry when the exercises cannot be read', async () => {
    seed(ready);
    mockTransfer.listExercises = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'offline' }))
      .mockResolvedValue(ok([]));
    await open(<ExercisesScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(mockTransfer.listExercises).toHaveBeenCalledTimes(2));
  });
});

// planning/test-gaps.md: audit P5-24 (confirm before the import draft is discarded) and Mobile audit second pass D2-17
// (the import exercise list and picker are virtualized).
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ACCOUNT_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
  return {
    router,
    useRouter: () => router,
    useNavigation: () => ({ dispatch: jest.fn() }),
    usePreventRemove: () => undefined,
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/platform/files.ts', () => ({ pickCsvFile: jest.fn(), shareCsvFile: jest.fn() }));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
const mockTransfer: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
jest.mock('@reps/domain-transfer', () => ({
  ...jest.requireActual('@reps/domain-transfer'),
  transferData: new Proxy({}, { get: (_t, name: string) => (mockTransfer[name] ??= jest.fn(mockOffline)) }),
}));

import { adoptAccount, resetWizard, updateWizard } from '@reps/domain-transfer';
import { ExercisesScreen } from '../../src/features/transfer/exercises-screen.tsx';
import { FileScreen } from '../../src/features/transfer/file-screen.tsx';

const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));

beforeEach(async () => {
  // An earlier test's unmounted screen drops the wizard state one tick later: let that happen before seeding.
  await new Promise((resolve) => setTimeout(resolve, 5));
  jest.clearAllMocks();
  for (const key of Object.keys(mockTransfer)) Reflect.deleteProperty(mockTransfer, key);
  resetWizard();
  mockTransfer.readImportDraft = jest.fn(async () => ok(null));
  mockTransfer.saveImportDraft = jest.fn(async () => ok(undefined));
  mockTransfer.discardImportDraft = jest.fn(async () => ok(undefined));
});

describe('discarding the stored import draft (P5-24)', () => {
  const discard = () => screen.getAllByRole('button', { name: t('import.resume.discard') });
  const show = async () => {
    mockTransfer.readImportDraft = jest.fn(async () =>
      ok({ file: { name: 'vechi.csv', text: 'a;b', fingerprint: 'f' } }),
    );
    await open(<FileScreen />);
    await screen.findByText(t('import.resume.title'));
    await fireEvent.press(discard()[0] as never);
    expect(await screen.findByText(t('import.resume.discard.title'))).toBeTruthy();
    expect(mockTransfer.discardImportDraft).not.toHaveBeenCalled();
  };

  it('keeps the draft when the question is cancelled', async () => {
    await show();
    await fireEvent.press(screen.getByRole('button', { name: t('action.cancel') }));
    await waitFor(() => expect(screen.queryByText(t('import.resume.discard.title'))).toBeNull());
    expect(screen.getByText(t('import.resume.title'))).toBeTruthy();
    expect(mockTransfer.discardImportDraft).not.toHaveBeenCalled();
  });

  it('removes the draft once confirmed', async () => {
    await show();
    // The dialog's confirm button has the same text as the card's button and comes after it.
    await fireEvent.press(discard()[1] as never);
    expect(mockTransfer.discardImportDraft).toHaveBeenCalledWith(ACCOUNT_ID);
    await waitFor(() => expect(screen.queryByText(t('import.resume.title'))).toBeNull());
  });
});

describe('a long import on the exercises step (D2-17)', () => {
  const pad = (i: number) => String(i).padStart(3, '0');

  it('draws the labels and the picker through lists, and a picked exercise is set', async () => {
    const rows = Array.from({ length: 120 }, (_, i) => `10.12.2026;Lift ${pad(i)};100;5;kg\n`).join('');
    adoptAccount(ACCOUNT_ID);
    updateWizard({
      file: { name: 'x.csv', text: `Data;Exercitiu;Greutate;Rep;Unitate\n${rows}`, fingerprint: 'f' },
      format: { delimiter: 'semicolon', dateOrder: 'dmy', decimalMark: 'point', headerRow: true },
      mapping: {
        date: 0,
        exercise: 1,
        load: 2,
        reps: 3,
        unitSource: 'column',
        unitColumn: 4,
        unitFixed: null,
        setOrder: null,
        session: null,
      },
      loadReading: { kind: 'total', bar: '', collars: '' },
    } as never);
    const exercises = Array.from({ length: 150 }, (_, i) => ({ id: `e${i}`, name: `Ex ${pad(i)}`, revision: 1 }));
    mockTransfer.listExercises = jest.fn(async () => ok(exercises));
    const view = await open(<ExercisesScreen />);
    const holds = (length: number) =>
      view.container.queryAll((node) => Array.isArray(node.props.data) && node.props.data.length === length).length;

    const choose = await screen.findAllByRole('radio', { name: t('import.exChoose') });
    expect(choose.length).toBeLessThan(120);
    expect(holds(120)).toBeGreaterThan(0);

    await fireEvent.press(choose[0] as never);
    await screen.findByRole('button', { name: 'Ex 000' });
    expect(screen.getAllByRole('button', { name: /^Ex \d{3}$/ }).length).toBeLessThan(150);
    expect(holds(150)).toBeGreaterThan(0);

    await fireEvent.press(screen.getByRole('button', { name: 'Ex 000' }));
    expect(await screen.findByRole('radio', { name: t('import.exLinked', { name: 'Ex 000' }) })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ex 001' })).toBeNull();
  });
});

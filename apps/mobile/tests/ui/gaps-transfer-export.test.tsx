// planning/test-gaps.md, Mobile audit second pass (export hook, export reset on date change, an export run dropped on a
// date change). The picker copy and the removal of exported files are in ../transfer/catchup-app-files.test.tsx.
import { t, tFood } from '@reps/i18n';
import { act, fireEvent, renderHook, screen, waitFor } from '@testing-library/react-native';
import { pickDate } from './date-picker.ts';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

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
const mockShare = jest.fn();
jest.mock('../../src/platform/files.ts', () => ({
  pickCsvFile: jest.fn(),
  shareCsvFile: (...args: unknown[]) => mockShare(...args),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
const mockTransfer: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
jest.mock('@reps/domain-transfer', () => ({
  ...jest.requireActual('@reps/domain-transfer'),
  transferData: new Proxy({}, { get: (_t, name: string) => (mockTransfer[name] ??= jest.fn(mockOffline)) }),
}));

import { ExportScreen } from '../../src/features/transfer/export-screen.tsx';
import { useExport } from '../../src/features/transfer/use-export.tsx';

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
const open = () => renderInSession(<ExportScreen />, fakeIdentity({ restoreSession: async () => ok(session) }));
const range = async () => {
  await pickDate(tFood('exportFood.from'), '2026-12-01');
  await pickDate(tFood('exportFood.to'), '2026-12-10');
};
const send = () => fireEvent.press(screen.getByRole('button', { name: t('export.sendFood') }));

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockTransfer)) Reflect.deleteProperty(mockTransfer, key);
  mockShare.mockResolvedValue(true);
});

describe('the food export and a date change', () => {
  it.each(['exportFood.from', 'exportFood.to'] as const)('%s drops the "no entries" answer', async (label) => {
    mockTransfer.exportFood = jest.fn(async () => ok({ entries: [], totals: [] }));
    await open();
    await screen.findByRole('button', { name: t('export.sendFood') });
    await range();
    await send();
    expect(await screen.findByText(tFood('exportFood.none'))).toBeTruthy();
    await pickDate(tFood(label), '2026-12-05');
    expect(screen.queryByText(tFood('exportFood.none'))).toBeNull();
  });

  it('shares nothing for an export started on the old range', async () => {
    let answer: (value: unknown) => void = () => undefined;
    mockTransfer.exportFood = jest.fn(() => new Promise((resolve) => (answer = resolve)));
    await open();
    await screen.findByRole('button', { name: t('export.sendFood') });
    await range();
    await send();
    expect(await screen.findByText(t('export.preparing'))).toBeTruthy();
    await pickDate(tFood('exportFood.to'), '2026-12-09');
    expect(screen.queryByText(t('export.preparing'))).toBeNull();
    await act(async () => answer(ok({ entries: [entry], totals: [] })));
    expect(mockShare).not.toHaveBeenCalled();
    expect(screen.queryByText(t('export.failed'))).toBeNull();
  });
});

describe('useExport', () => {
  it('reports nothing for a run reset while its file was being shared', async () => {
    let shared: (value: boolean) => void = () => undefined;
    const share = jest.fn(() => new Promise<boolean>((resolve) => (shared = resolve)));
    const { result } = await renderHook(() => useExport(share));
    await act(async () => {
      void result.current.send(async () => ({ fileName: 'a.csv', text: 'a' }));
    });
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(result.current.state).toBe('preparing');
    await act(async () => result.current.reset());
    await act(async () => shared(false));
    expect(result.current.state).toBe('idle');
  });
});

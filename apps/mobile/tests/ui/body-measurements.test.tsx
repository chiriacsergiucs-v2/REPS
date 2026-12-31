// The native measurement list (Task 357, F-141): a kind shows 30 rows and more on request.
import { t } from '@reps/i18n';
import { tBody } from '@reps/i18n/body';
import { fireEvent, screen } from '@testing-library/react-native';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
  return {
    router,
    useRouter: () => router,
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
const mockList = jest.fn();
jest.mock('@reps/domain-body', () => ({
  ...jest.requireActual('@reps/domain-body'),
  bodyData: { listMeasurements: (...args: unknown[]) => mockList(...args) },
}));

import { MeasurementListScreen } from '../../src/features/body/MeasurementListScreen.tsx';

const rows = Array.from({ length: 65 }, (_, i) => ({
  id: `m${i}`,
  clientId: session.accountId,
  kind: 'waist',
  value: '80',
  unit: 'cm',
  journalDate: '2026-12-01',
  entryZone: 'Europe/Bucharest',
  deletedAt: null,
  revision: 1,
}));
const edits = () => screen.queryAllByRole('button', { name: /^Modifică: / });
const more = () =>
  screen.queryByRole('button', {
    name: t('a11y.itemAction', { action: tBody('body.measure.more'), item: tBody('body.kind.waist') }),
  });

it('a kind shows 30 rows, then more on request', async () => {
  mockList.mockResolvedValue(ok(rows));
  await renderInSession(<MeasurementListScreen />, fakeIdentity({ restoreSession: async () => ok(session) }));
  await screen.findByText(tBody('body.kind.waist'));
  expect(edits()).toHaveLength(30);
  await fireEvent.press(more() as never);
  expect(edits()).toHaveLength(60);
  await fireEvent.press(more() as never);
  expect(edits()).toHaveLength(65);
  expect(more()).toBeNull();
});

// Audit batch B005 (P5-09): the phone's nutrition report introduction names no browser.
import { t } from '@reps/i18n';
import { screen } from '@testing-library/react-native';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';
import { resetFakes } from './catchup-food-mocks.ts';

jest.mock('expo-router', () => jest.requireActual('./catchup-food-mocks.ts').expoRouter());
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
jest.mock('@reps/domain-food', () =>
  jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food')),
);

import { NutritionReportScreen } from '../../src/features/food/NutritionReportScreen.tsx';

beforeEach(() => resetFakes());

it('introduces the report without the browser wording', async () => {
  await renderInSession(<NutritionReportScreen />, fakeIdentity({ restoreSession: async () => ok(session) }));
  expect(await screen.findByText(t('food.report.introApp'))).toBeTruthy();
  expect(screen.queryByText(t('food.report.intro'))).toBeNull();
  expect(screen.queryByText(/browser/i)).toBeNull();
});

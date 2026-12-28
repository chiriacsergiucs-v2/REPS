// planning/test-gaps.md Tasks 257 and 270, phone: the Nutri-Score badge, and no verification with F-105 off.
import { t } from '@reps/i18n';
import { tRunC } from '@reps/i18n/run-c';
import { fireEvent, screen } from '@testing-library/react-native';
import { ports, resetFakes, state } from './catchup-food-mocks.ts';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockCatalog: Record<string, jest.Mock> = {};
const mockFavourites: Record<string, jest.Mock> = {};
let mockFontScale = 1;

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 800, scale: 2, fontScale: mockFontScale }),
}));
jest.mock('expo-router', () => jest.requireActual('./catchup-food-mocks.ts').expoRouter());
jest.mock('../../src/platform/network.ts', () => {
  const { state } = jest.requireActual('./catchup-food-mocks.ts');
  return { useOnline: () => state.online, isOnline: () => state.online };
});
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('../../src/features/feature-constants.ts', () => ({
  ...jest.requireActual('../../src/features/feature-constants.ts'),
  FEATURE_F_105: false,
}));
jest.mock('@reps/domain-transfer', () => jest.requireActual('./catchup-strength-mocks.tsx').transfer());
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food')),
  catalogReads: new Proxy({}, { get: (_target, name: string) => mockCatalog[name] }),
  foodFavourites: new Proxy({}, { get: (_target, name: string) => mockFavourites[name] }),
}));

import { CatalogSearchScreen } from '../../src/features/food/CatalogSearchScreen.tsx';

const product = {
  id: 'e1',
  name: 'Lapte bun',
  brand: null,
  source: 'manual',
  verification: 'verified',
  nutriscoreGrade: 'b',
  category: null,
  basis: 'per_100_g',
  energyKcalPer100g: '60',
  proteinPer100g: '3.5',
  fatPer100g: null,
  carbohydratePer100g: '0',
};

beforeEach(() => {
  resetFakes();
  mockCatalog.searchCatalog = jest.fn(async () => ok([product]));
  mockFavourites.listFavourites = jest.fn(async () => ok([]));
});

it('shows the Nutri-Score grade, and with F-105 off neither the filter nor the badge', async () => {
  await renderInSession(
    <CatalogSearchScreen date={null} mealSlotId={null} />,
    fakeIdentity({ restoreSession: async () => ok(session) }),
  );
  await fireEvent.changeText(await screen.findByLabelText(t('food.catalog.search.label')), 'lapte');
  await fireEvent.press(await screen.findByRole('button', { name: t('food.catalog.search.submit') }));
  const grade = tRunC('food.nutriscore.grade', { grade: 'B' });
  expect(await screen.findByRole('button', { name: new RegExp(`^Lapte bun.*${grade}`) })).toBeTruthy();
  expect(screen.queryByRole('checkbox', { name: t('food.catalog.verifiedOnly') })).toBeNull();
  expect(screen.queryByRole('button', { name: new RegExp(t('food.catalog.verified')) })).toBeNull();
});

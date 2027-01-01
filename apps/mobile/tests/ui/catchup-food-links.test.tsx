// D-729 catch-up for Task 896: the day view's links and the food routes follow their feature constants, and the native
// constants equal the web's ENABLED_FEATURES.
import { t, type MessageKey } from '@reps/i18n';
import { tStory } from '@reps/i18n/w2food';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@reps/ui-native';
import { DAY, resetFakes, state } from './catchup-food-mocks.ts';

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
const mockOff = new Set<string>();
jest.mock('../../src/features/feature-constants.ts', () => {
  const actual = jest.requireActual('../../src/features/feature-constants.ts');
  const flags = {};
  for (const name of Object.keys(actual)) {
    Object.defineProperty(flags, name, { enumerable: true, get: () => (mockOff.has(name) ? false : actual[name]) });
  }
  return flags;
});
// The routes are read for which screen they open, not for the screen's content.
jest.mock('../../src/features/food/AnalysisScreen.tsx', () => ({
  AnalysisScreen: jest.requireActual('./catchup-food-mocks.ts').stubScreen,
}));
jest.mock('../../src/features/food/MealIdeasScreen.tsx', () => ({
  MealIdeasScreen: jest.requireActual('./catchup-food-mocks.ts').stubScreen,
}));
jest.mock('../../src/features/food/NutritionReportScreen.tsx', () => ({
  NutritionReportScreen: jest.requireActual('./catchup-food-mocks.ts').stubScreen,
}));
jest.mock('../../src/features/food/PersonalFoodsScreen.tsx', () => ({
  PersonalFoodsScreen: jest.requireActual('./catchup-food-mocks.ts').stubScreen,
}));
jest.mock('../../src/features/food/RoutineScreen.tsx', () => ({
  RoutineScreen: jest.requireActual('./catchup-food-mocks.ts').stubScreen,
}));
jest.mock('../../src/features/food/SavedMealScreen.tsx', () => ({
  SavedMealScreen: jest.requireActual('./catchup-food-mocks.ts').stubScreen,
}));

import { router } from 'expo-router';
import AnalysisRoute from '../../app/(app)/food/analysis.tsx';
import IdeasRoute from '../../app/(app)/food/ideas.tsx';
import MealsRoute from '../../app/(app)/food/meals.tsx';
import PersonalRoute from '../../app/(app)/food/personal-foods.tsx';
import ReportRoute from '../../app/(app)/food/report.tsx';
import RoutinesRoute from '../../app/(app)/food/routines.tsx';
import ShareRoute from '../../app/(app)/food/share.tsx';
import { MoreLinks } from '../../src/features/food/MoreLinks.tsx';

type Case = {
  link: MessageKey;
  path: string;
  Route: () => React.ReactNode;
  /** The constants any one of which closes the link and its route. */
  needs: string[];
};
const CASES: Case[] = [
  { link: 'food.savedMeal.saveAction', path: '/food/meals', Route: MealsRoute, needs: ['FEATURE_F_017'] },
  { link: 'food.ideas.link', path: '/food/ideas', Route: IdeasRoute, needs: ['FEATURE_F_117', 'FEATURE_F_017'] },
  { link: 'food.personal.title', path: '/food/personal-foods', Route: PersonalRoute, needs: ['FEATURE_F_099'] },
  { link: 'food.report.title', path: '/food/report', Route: ReportRoute, needs: ['FEATURE_F_017'] },
  { link: 'food.analysis.title', path: '/food/analysis', Route: AnalysisRoute, needs: ['FEATURE_F_094'] },
];
const show = (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);
const links = () => show(<MoreLinks date={DAY as never} />);
const linkTo = (key: MessageKey) => screen.queryByRole('button', { name: t(key) });

beforeEach(() => {
  resetFakes();
  mockOff.clear();
  state.params = {};
});

describe.each(CASES)('$path', ({ link, path, Route, needs }) => {
  it('is linked from the day view and opens its screen while on', async () => {
    await links();
    await fireEvent.press(screen.getByRole('button', { name: t(link) }));
    expect(JSON.stringify(jest.mocked(router.push).mock.calls)).toContain(path);
    await show(<Route />);
    expect(screen.getByText('screen')).toBeTruthy();
  });
  it.each(needs)('has no link and redirects to the day while %s is off', async (name) => {
    mockOff.add(name);
    await links();
    expect(linkTo(link)).toBeNull();
    await show(<Route />);
    expect(screen.getByText('redirect:/food')).toBeTruthy();
  });
});

describe('the share picture (Task 909)', () => {
  const share = () => screen.queryByRole('button', { name: tStory('food.story.open') });
  it('is linked from the day view with the day', async () => {
    await links();
    await fireEvent.press(share() as never);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/food/share', params: { date: DAY } });
  });
  it.each(['FEATURE_F_137', 'FEATURE_F_017'])('has no link and redirects to the day while %s is off', async (name) => {
    mockOff.add(name);
    await links();
    expect(share()).toBeNull();
    await show(<ShareRoute />);
    expect(screen.getByText('redirect:/food')).toBeTruthy();
  });
});

describe('ideas need a goal or a target feature', () => {
  it('closes only when both F-093 and F-095 are off', async () => {
    mockOff.add('FEATURE_F_093');
    await links();
    expect(linkTo('food.ideas.link')).toBeTruthy();
    mockOff.add('FEATURE_F_095');
    await links();
    expect(linkTo('food.ideas.link')).toBeNull();
    await show(<IdeasRoute />);
    expect(screen.getByText('redirect:/food')).toBeTruthy();
  });
});

describe('routine items with F-031 off', () => {
  afterEach(() => mockOff.clear());
  it('has no link and the route redirects', async () => {
    mockOff.add('FEATURE_F_031');
    await links();
    expect(linkTo('food.routine.title')).toBeNull();
    await show(<RoutinesRoute />);
    expect(screen.getByText('redirect:/food')).toBeTruthy();
  });
});

describe('native feature constants', () => {
  it('equal the web build ENABLED_FEATURES', () => {
    const web = jest.requireActual('../../../web/src/app/features.ts') as { ENABLED_FEATURES: string[] };
    const native = Object.entries(
      jest.requireActual('../../src/features/feature-constants.ts') as Record<string, boolean>,
    );
    expect(native.length).toBeGreaterThan(0);
    for (const [name, value] of native) {
      const id = name.replace('FEATURE_F_', 'F-');
      expect([id, value]).toEqual([id, web.ENABLED_FEATURES.includes(id)]);
    }
  });
});

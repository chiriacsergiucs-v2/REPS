// planning/test-gaps.md: Mobile audit second pass (day change spoken, second offline water delete, quiet section
// loaders), P5-99 (favourite state, per-meal buttons), P5-58 (plural forms) and P6-20 (personal foods list).
import { measuresText } from '@reps/app-core/activity';
import { shortDate, t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { tSlot } from '@reps/i18n/w4food';
import { addDays, civilDateAt, deviceZone, type CivilDate, type Instant } from '@reps/shared/time';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { SLOTS, foodDay, foodEntry, ports, resetFakes, state } from './catchup-food-mocks.ts';
import { ACCOUNT_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockFavourites: Record<string, jest.Mock> = {};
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
jest.mock('../../src/platform/journal.ts', () => ({
  pendingKey: (...parts: string[]) => parts.join(':'),
  newId: () => '99999999-9999-4999-8999-999999999999',
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) =>
    run('22222222-2222-4222-8222-222222222222'),
}));
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food')),
  foodFavourites: new Proxy({}, { get: (_target, name: string) => mockFavourites[name] }),
  foodMealTargets: { getMealTargets: async () => ({ ok: true, value: [] }) },
}));

import { FoodDayScreen } from '../../src/features/food/DayScreen.tsx';
import { FavouriteStar } from '../../src/features/food/FavouriteStar.tsx';
import { PersonalFoodsScreen } from '../../src/features/food/PersonalFoodsScreen.tsx';
import { WaterSection } from '../../src/features/food/WaterSection.tsx';
import { ConsentSection } from '../../src/features/identity/ConsentSection.tsx';
import { LoadingLine } from '../../src/features/ui.tsx';

const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
const spoken = (text: string) => announce.mock.calls.filter((call) => call[0] === text).length;
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const today = civilDateAt(new Date().toISOString() as Instant, deviceZone());

beforeEach(() => {
  resetFakes();
  ports.foodData.getGoals = jest.fn(async () => ok([]));
  ports.foodData.getFoodDay = jest.fn(async () => ok(foodDay([])));
  ports.foodData.getNutrientTargets = jest.fn(async () => ok([]));
  ports.foodData.getWaterDay = jest.fn(async () => ok({ date: today, entries: [], totalMl: 0 }));
  ports.foodMealSlots.listMealSlots = jest.fn(async () => ok(SLOTS));
});

describe('a day change on the food day', () => {
  it('speaks the new date once', async () => {
    function Shown() {
      const [date, setDate] = useState<CivilDate | null>(null);
      return <FoodDayScreen date={date} onDate={setDate} />;
    }
    await open(<Shown />);
    await fireEvent.press(await screen.findByRole('button', { name: t('date.prevDay') }));
    const shown = shortDate(addDays(today, -1), today);
    expect(await screen.findByText(shown)).toBeTruthy();
    await waitFor(() => expect(spoken(shown)).toBe(1));
  });
});

describe('a water delete refused offline', () => {
  it('speaks the refusal once for each press, the second one included', async () => {
    state.online = false;
    const entry = { id: 'w1', amountMl: 250, revision: 1, journalDate: today };
    ports.foodData.getWaterDay = jest.fn(async () => ok({ date: today, entries: [entry], totalMl: 250 }));
    await open(<WaterSection date={today} accountId={ACCOUNT_ID} onChanged={jest.fn()} />);
    const name = t('a11y.itemAction', { action: t('action.delete'), item: t('food.water.row', { ml: '250' }) });
    const remove = await screen.findByRole('button', { name });
    await fireEvent.press(remove);
    await waitFor(() => expect(spoken(t('error.offlineWrite'))).toBe(1));
    await fireEvent.press(remove);
    await waitFor(() => expect(spoken(t('error.offlineWrite'))).toBe(2));
    expect(ports.foodData.deleteWaterEntry).toBeUndefined();
  });
});

describe('a section loader', () => {
  it('is shown without being spoken', async () => {
    await renderInSession(
      <ConsentSection />,
      fakeIdentity({
        restoreSession: async () => ok(session),
        getHealthConsents: () => new Promise(() => undefined),
      }),
    );
    expect(await screen.findByRole('progressbar', { name: t('state.loading') })).toBeTruthy();
    expect(spoken(t('state.loading'))).toBe(0);
  });
  it('differs from a screen loader, which is spoken once', async () => {
    await open(<LoadingLine />);
    await screen.findByRole('progressbar', { name: t('state.loading') });
    expect(spoken(t('state.loading'))).toBe(1);
  });
});

describe('the favourite star (P5-99)', () => {
  it('reads as selected once the food is a favourite', async () => {
    mockFavourites.setFavourite = jest.fn(async () => ok({ on: true }));
    function Star() {
      const [on, setOn] = useState(false);
      return (
        <FavouriteStar
          accountId={ACCOUNT_ID}
          online
          reference={{ catalogProductId: 'p1' as never }}
          name="Iaurt"
          on={on}
          onChange={setOn}
        />
      );
    }
    await open(<Star />);
    const add = await screen.findByRole('button', { name: tFoodMarks('food.favourite.add', { name: 'Iaurt' }) });
    expect(add.props.accessibilityState).toMatchObject({ selected: false });
    await fireEvent.press(add);
    const remove = await screen.findByRole('button', { name: tFoodMarks('food.favourite.remove', { name: 'Iaurt' }) });
    expect(remove.props.accessibilityState).toMatchObject({ selected: true });
  });
});

describe('the meal blocks of the food day (P5-99)', () => {
  it('each meal block holds its own buttons', async () => {
    await open(<FoodDayScreen date={null} onDate={jest.fn()} />);
    for (const slot of SLOTS) {
      let block = await screen.findByRole('header', { name: slot.label });
      while (block.parent && within(block).queryAllByRole('button').length === 0) block = block.parent;
      const names = within(block)
        .getAllByRole('button')
        .map((b) => b.props.accessibilityLabel);
      expect(names).toEqual([
        t('food.catalog.search.forMeal', { slot: slot.label }),
        t('food.scan.forMeal', { slot: slot.label }),
        tSlot('food.entry.slot.add', { slot: slot.label }),
      ]);
    }
  });
});

describe('plural forms (P5-58)', () => {
  it.each([
    ['1', '1 porție'],
    ['5', '5 porții'],
    ['20', '20 de porții'],
  ])('a portion of %s servings reads "%s"', async (quantity, text) => {
    ports.foodData.getFoodDay = jest.fn(async () =>
      ok(foodDay([foodEntry({ portionQuantity: quantity, portionMeasure: 'serving' })])),
    );
    await open(<FoodDayScreen date={null} onDate={jest.fn()} />);
    expect(await screen.findByText(new RegExp(`(^|· )${text} ·`))).toBeTruthy();
  });
  it.each([
    [1, '1 pas'],
    [5, '5 pași'],
    [20, '20 de pași'],
  ])('%s steps read "%s"', (steps, text) => {
    expect(measuresText({ durationSeconds: null, distanceM: null, steps })).toBe(text);
  });
});

describe('a long list of personal foods (P6-20)', () => {
  it('draws a window of the rows, holds them all and keeps a typed value through a scroll', async () => {
    const foods = Array.from({ length: 200 }, (_, i) => ({
      id: `p${i}`,
      name: `Aliment ${String(i).padStart(3, '0')}`,
      basis: 'per_100_ml',
      energyUnit: 'kcal',
      energyValue: '50',
    }));
    ports.foodPersonalFoods.listPersonalFoods = jest.fn(async () => ok(foods));
    ports.foodServings.listServings = jest.fn(async () => ok([]));
    const view = await open(<PersonalFoodsScreen />);
    await screen.findByText('Aliment 000');
    const drawn = screen.getAllByText(/^Aliment \d{3}$/).length;
    expect(drawn).toBeLessThan(200);
    const [list] = view.container.queryAll((node) => Array.isArray(node.props.data) && node.props.data.length === 200);
    expect(list).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText(t('food.personal.name')), 'Fulgi');
    await fireEvent.scroll(list as never, {
      nativeEvent: {
        contentOffset: { x: 0, y: 2000 },
        contentSize: { width: 360, height: 8000 },
        layoutMeasurement: { width: 360, height: 800 },
      },
    });
    expect(screen.getByLabelText(t('food.personal.name'))).toHaveProp('value', 'Fulgi');
  });
});

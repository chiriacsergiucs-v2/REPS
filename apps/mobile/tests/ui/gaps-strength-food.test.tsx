// Test gaps (planning/test-gaps.md, Mobile audit second pass), food and shared parts: names per item (A2-2, A2-3),
// repeated refusals (A2-5), opening forms (A2-6), new totals (A2-7), range and loading states (A2-9), the day change
// (A2-10); and the fast form's screen-reader focus (P5-39).
import { t } from '@reps/i18n';
import { tAuditW4 } from '@reps/i18n/audit-w4';
import { tSlot } from '@reps/i18n/w4food';
import { civilDateAt, deviceZone, type CivilDate, type Instant } from '@reps/shared/time';
import { Loading, ThemeProvider } from '@reps/ui-native';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Platform } from 'react-native';
import { DAY, SLOTS, foodDay, foodEntry, ports, resetFakes, state } from './catchup-food-mocks.ts';
import { ACCOUNT_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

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
jest.mock('../../src/platform/journal.ts', () => ({
  pendingKey: (...parts: string[]) => parts.join(':'),
  newId: () => '99999999-9999-4999-8999-999999999999',
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) => run('op'),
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

import { AnalysisScreen } from '../../src/features/food/AnalysisScreen.tsx';
import { FoodDayScreen } from '../../src/features/food/DayScreen.tsx';
import { DayStepper } from '../../src/features/food/DayStepper.tsx';
import { FastingSection } from '../../src/features/food/FastingSection.tsx';
import { MealMovePanel } from '../../src/features/food/MealMovePanel.tsx';
import { NutritionReportScreen } from '../../src/features/food/NutritionReportScreen.tsx';
import { rangeText, useRangeLoad } from '../../src/features/food/range.tsx';
import { RoutineScreen } from '../../src/features/food/RoutineScreen.tsx';
import { ServingControls } from '../../src/features/food/ServingControls.tsx';
import { entryName, shortDate } from '../../src/features/food/shared.ts';
import { WaterSection } from '../../src/features/food/WaterSection.tsx';

const today = civilDateAt(new Date().toISOString() as Instant, deviceZone());
const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent');
const spoken = (text: string) => announce.mock.calls.filter((call) => call[0] === text).length;
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const press = async (name: string | RegExp) => fireEvent.press(await button(name));
const platform = Platform.OS;

beforeEach(() => {
  resetFakes();
  announce.mockClear();
  focus.mockClear();
});
afterEach(() => {
  Platform.OS = platform;
});

describe('a refusal repeated is spoken again (A2-5)', () => {
  it('for an invalid water amount', async () => {
    ports.foodData.getWaterDay = jest.fn(async () => ok({ entries: [], totalMl: 0 }));
    await open(<WaterSection date={today} accountId={ACCOUNT_ID} onChanged={jest.fn()} />);
    await press(t('food.water.add'));
    expect(await screen.findByText(t('food.water.invalid'))).toBeTruthy();
    const first = spoken(t('food.water.invalid'));
    await press(t('food.water.add'));
    expect(spoken(t('food.water.invalid'))).toBe(first + 1);
  });

  it('for an offline entry delete on the food day', async () => {
    state.online = false;
    ports.foodData.getFoodDay = jest.fn(async () => ok({ ...(foodDay() as object), date: today }));
    await open(<FoodDayScreen date={null} onDate={jest.fn()} />);
    const remove = async () => {
      await press(t('a11y.itemOptions', { item: 'Iaurt' }));
      await press(t('action.delete'));
    };
    await remove();
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    const first = spoken(t('error.offlineWrite'));
    await remove();
    expect(spoken(t('error.offlineWrite'))).toBe(first + 1);
  });
});

describe('water total (A2-7)', () => {
  it('speaks the added amount once', async () => {
    ports.foodData.getWaterDay = jest.fn(async () => ok({ entries: [], totalMl: 0 }));
    ports.foodData.saveWaterEntry = jest.fn(async () => ok({ id: 'w1', amountMl: 250, revision: 1 }));
    await open(<WaterSection date={today} accountId={ACCOUNT_ID} onChanged={jest.fn()} />);
    await press(t('food.water.quick', { ml: '250' }));
    const text = tAuditW4('a11y.waterAdded', { item: t('food.water.row', { ml: '250' }) });
    await waitFor(() => expect(spoken(text)).toBe(1));
  });
});

describe('fasts', () => {
  const fast = (id: string, day: string) => ({
    id,
    startedAt: `2026-12-${day}T18:00:00.000Z`,
    endedAt: `2026-12-${day}T23:00:00.000Z`,
    revision: 1,
  });
  beforeEach(() => {
    ports.foodData.getFasts = jest.fn(async () => ok([fast('f1', '08'), fast('f2', '09')]));
  });
  const edits = () => screen.findAllByRole('button', { name: new RegExp(`^${t('food.fasting.edit')}: `) });

  it('names each edit button by its own fast (A2-2)', async () => {
    await open(<FastingSection accountId={ACCOUNT_ID} />);
    const names = (await edits()).map((b) => String(b.props.accessibilityLabel));
    expect(names).toHaveLength(2);
    expect(new Set(names).size).toBe(2);
  });

  it('speaks the opening form and moves focus to it and back (A2-6, P5-39)', async () => {
    await open(<FastingSection accountId={ACCOUNT_ID} />);
    await fireEvent.press((await edits())[0] as never);
    expect(spoken(t('food.fasting.edit'))).toBe(1);
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
    await press(t('action.cancel'));
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(2));
    expect(focus.mock.calls[1]?.[0]).not.toBe(focus.mock.calls[0]?.[0]);
  });
});

describe('opening forms are spoken (A2-6)', () => {
  it('routine add and edit', async () => {
    const item = {
      id: 'r1',
      foodName: 'Ovăz',
      weekdays: [],
      active: true,
      labelEnergyValue: '380',
      energyUnit: 'kcal',
      basis: 'per_100_g',
      portionQuantity: '50',
    };
    ports.foodSuggestions.getRoutineSources = jest.fn(async () => ok({ items: [item] }));
    await open(<RoutineScreen itemId={null} />);
    await press(t('food.suggestions.edit', { name: 'Ovăz' }));
    expect(spoken(t('food.suggestions.edit', { name: 'Ovăz' }))).toBe(1);
    await press(t('food.form.discard'));
    await press(t('food.routine.add'));
    expect(spoken(t('food.routine.add'))).toBe(1);
  });

  it('the move-to-meal panel', async () => {
    const entry = foodEntry();
    await open(
      <MealMovePanel
        accountId={ACCOUNT_ID}
        online
        entry={entry}
        slots={SLOTS as never}
        onClose={jest.fn()}
        onStale={jest.fn()}
      />,
    );
    const heading = tSlot('food.entry.slot.moveName', { name: entryName(entry) });
    await waitFor(() => expect(spoken(heading)).toBe(1));
  });
});

describe('serving forms of two foods (A2-3)', () => {
  it('name their fields and save button by the food', async () => {
    const form = (id: string, name: string) => (
      <ServingControls
        food={{ id, name, basis: 'per_100_g' } as never}
        list={[]}
        accountId={ACCOUNT_ID}
        online
        onSaved={jest.fn()}
        renderLog={() => null}
      />
    );
    await open(
      <>
        {form('f1', 'Iaurt')}
        {form('f2', 'Orez')}
      </>,
    );
    for (const item of ['Iaurt', 'Orez']) {
      for (const action of [t('food.serving.name'), t('food.serving.grams')])
        expect(await screen.findByLabelText(t('a11y.itemAction', { action, item }))).toBeTruthy();
      expect(await button(t('a11y.itemAction', { action: t('food.serving.save'), item }))).toBeTruthy();
    }
  });
});

describe('the day change (A2-10)', () => {
  it('is spoken once on iOS, and not on mount', async () => {
    Platform.OS = 'ios';
    const at = (date: string) => (
      <ThemeProvider>
        <DayStepper date={date as CivilDate} today={'2026-12-10' as CivilDate} onChange={jest.fn()} />
      </ThemeProvider>
    );
    const view = await render(at('2026-12-10'));
    expect(announce).not.toHaveBeenCalled();
    await view.rerender(at('2026-12-09'));
    expect(announce.mock.calls).toEqual([[shortDate('2026-12-09' as CivilDate, '2026-12-10' as CivilDate)]]);
  });
});

describe('loading and result states (A2-9)', () => {
  it('a section load is spoken once, a quiet one never', async () => {
    const at = (announced: boolean) => (
      <ThemeProvider>
        <Loading label={t('state.loading')} announce={announced} />
      </ThemeProvider>
    );
    const view = await render(at(false));
    expect(announce).not.toHaveBeenCalled();
    await view.unmount();
    const loud = await render(at(true));
    await loud.rerender(at(true));
    expect(spoken(t('state.loading'))).toBe(1);
  });

  it('speaks the range of a ready result', async () => {
    const { result } = await renderHook(() =>
      useRangeLoad({
        initialFrom: DAY as CivilDate,
        initialTo: DAY as CivilDate,
        load: async () => ok([]),
        compose: () => ({ kind: 'ready' as const, value: 1 }),
      }),
    );
    await act(async () => result.current.show());
    expect(spoken(rangeText(DAY as CivilDate, DAY as CivilDate))).toBe(1);
  });

  it.each([
    ['report', () => <NutritionReportScreen />, t('food.report.show'), t('food.report.empty')],
    ['analysis', () => <AnalysisScreen />, t('food.analysis.show'), t('food.analysis.empty')],
  ])('speaks the empty %s once', async (_name, ui, show, empty) => {
    ports.foodSeriesReads.getDailySeries = jest.fn(async () => ok([]));
    ports.foodSeriesReads.getNutrientSeries = jest.fn(async () => ok([]));
    await open(ui());
    await press(show);
    await waitFor(() => expect(spoken(empty)).toBe(1));
  });
});

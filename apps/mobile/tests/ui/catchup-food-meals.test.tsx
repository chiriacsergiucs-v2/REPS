// D-729 catch-up for Tasks 204 and 231, native half: the meal picker on the entry detail, the meal labels and their rename
// form on the day view, the meal and time fields of the entry form, the move panel and the add-from-meal buttons.
import { t } from '@reps/i18n';
import { tMeals } from '@reps/i18n/w1food';
import { tSlot } from '@reps/i18n/w4food';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';
import {
  DAY,
  ENTRY_ID,
  SLOTS,
  deferred,
  focusAgain,
  foodDay,
  foodEntry,
  ports,
  resetFakes,
  state,
} from './catchup-food-mocks.ts';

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
jest.mock('../../src/features/journal-context.ts', () => {
  const actual = jest.requireActual('../../src/features/journal-context.ts');
  const { state } = jest.requireActual('./catchup-food-mocks.ts');
  return {
    ...actual,
    useJournalContext: () => {
      const context = actual.useJournalContext();
      return { ...context, zone: state.zone ?? context.zone };
    },
  };
});
import { router } from 'expo-router';
import FoodLabelRoute from '../../app/(app)/food/label.tsx';
import { dateFieldText, toPickerDate } from '../../src/features/DateField.tsx';
import { FoodDayScreen } from '../../src/features/food/DayScreen.tsx';
import { FoodEntryDetailScreen } from '../../src/features/food/EntryDetailScreen.tsx';
import { EntryDetailsFields } from '../../src/features/food/EntryDetailsFields.tsx';
import { FoodEntryScreen } from '../../src/features/food/EntryScreen.tsx';
import { loadedDays } from '../../src/features/food/loaded-days.ts';
import { MealSlotsSection } from '../../src/features/food/MealSlotsSection.tsx';

const food = ports.foodData;
const slots = ports.foodMealSlots;
const [breakfast, dinner] = SLOTS as [(typeof SLOTS)[number], (typeof SLOTS)[number]];
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const button = (name: string) => screen.findByRole('button', { name });
const press = async (name: string) => fireEvent.press(await button(name));
const pick = async (name: string) => fireEvent.press(await screen.findByRole('radio', { name }));
const inBreakfast = (over: Record<string, unknown> = {}) => foodEntry({ mealSlotId: breakfast.id, ...over });
const sent = (n = 0) =>
  food.reviseFoodEntry?.mock.calls[n]?.[0] as {
    entryId: string;
    baseRevision: number;
    input: Record<string, unknown>;
  };

beforeEach(() => {
  resetFakes();
  loadedDays.clear();
  food.getGoals = jest.fn(async () => ok([]));
  food.getFoodEntry = jest.fn(async () => ok(inBreakfast()));
  food.getFoodDay = jest.fn(async () => ok(foodDay([inBreakfast()])));
  food.getNutrientTargets = jest.fn(async () => ok([]));
  food.getWaterDay = jest.fn(async () => ok({ date: DAY, entries: [], totalMl: 0 }));
  food.reviseFoodEntry = jest.fn(async () => ok(foodEntry({ mealSlotId: dinner.id, revision: 3 })));
  food.saveFoodEntry = jest.fn(async () => ok(foodEntry()));
  slots.listMealSlots = jest.fn(async () => ok(SLOTS));
});

describe('meal picker on the entry detail (Task 231)', () => {
  const detail = () => <FoodEntryDetailScreen entryId={ENTRY_ID as never} />;
  const saveSlot = () => press(tSlot('food.meals.slotSave'));

  it('saves a picked meal once, changing only the meal', async () => {
    const answer = deferred<unknown>();
    food.reviseFoodEntry = jest.fn(() => answer.promise);
    await open(detail());
    await pick(dinner.label);
    await saveSlot();
    expect(screen.getByRole('radio', { name: dinner.label })).toBeDisabled();
    expect(screen.getByRole('button', { name: tSlot('food.meals.slotSave') })).toBeDisabled();
    await saveSlot();
    expect(food.reviseFoodEntry).toHaveBeenCalledTimes(1);
    expect(sent()).toMatchObject({
      entryId: ENTRY_ID,
      baseRevision: 2,
      input: {
        mealSlotId: dinner.id,
        labelEnergyValue: '80',
        portionQuantity: '150',
        energyUnit: 'kcal',
        journalDate: DAY,
      },
    });
    await act(async () => answer.resolve(ok(foodEntry({ mealSlotId: dinner.id, revision: 3 }))));
    expect(await screen.findByText(tSlot('food.meals.slotSaved'))).toBeTruthy();
  });
  it('writes nothing for the meal the entry already has', async () => {
    await open(detail());
    await pick(breakfast.label);
    await saveSlot();
    expect(food.reviseFoodEntry).not.toHaveBeenCalled();
  });
  it('sends nothing offline', async () => {
    state.online = false;
    await open(detail());
    await pick(dinner.label);
    await saveSlot();
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(food.reviseFoodEntry).not.toHaveBeenCalled();
  });
  it.each([
    ['stale', () => ({ kind: 'stale_revision', current: inBreakfast({ revision: 9 }) }), 'food.meals.slotStale'],
    ['unknown', () => ({ kind: 'invalid', field: 'mealSlotId', code: 'unknown' }), 'food.meals.slotUnknown'],
  ] as const)('says a %s meal in its own words', async (_name, error, key) => {
    food.reviseFoodEntry = jest.fn(async () => err(error()));
    await open(detail());
    await pick(dinner.label);
    await saveSlot();
    expect(await screen.findByText(tSlot(key))).toBeTruthy();
  });
  it('shows a failed slot read with a retry that reads again', async () => {
    slots.listMealSlots = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'invalid' }))
      .mockResolvedValue(ok(SLOTS));
    await open(detail());
    await press(t('action.retry'));
    expect(await screen.findByRole('radio', { name: dinner.label })).toBeTruthy();
  });
});

describe('meal labels and rename on the day view (Task 231)', () => {
  const dayView = () => <FoodDayScreen date={DAY as never} onDate={jest.fn()} />;
  const fieldName = (n: number) => tMeals('food.meals.renameField', { n: String(n) });

  it('shows the meal on its entry and the names of the meals, with the total unchanged', async () => {
    await open(dayView());
    expect(await screen.findByText(`${breakfast.label} · 150 g · 120 kcal`)).toBeTruthy();
    expect(screen.getByText(`${breakfast.label} · ${dinner.label}`)).toBeTruthy();
    expect(screen.getByText(t('food.day.total', { kcal: '120', entries: '1 intrare' }))).toBeTruthy();
  });
  it('saves at the revision the form opened with, even after the slots were read again', async () => {
    slots.saveMealSlots = jest.fn(async () => ok({ slots: SLOTS, revision: 5 }));
    await open(dayView());
    await press(tMeals('food.meals.rename'));
    await fireEvent.changeText(screen.getByLabelText(fieldName(1)), 'Dimineața');
    slots.listMealSlots?.mockResolvedValue(ok(SLOTS.map((s) => ({ ...s, revision: 8 }))));
    await focusAgain();
    await waitFor(() => expect(slots.listMealSlots).toHaveBeenCalledTimes(2));
    await press(tMeals('food.meals.renameSave'));
    await waitFor(() => expect(slots.saveMealSlots).toHaveBeenCalledTimes(1));
    expect(slots.saveMealSlots?.mock.calls[0]?.[0]).toEqual({
      slots: [
        { id: breakfast.id, label: 'Dimineața' },
        { id: dinner.id, label: dinner.label },
      ],
      baseRevision: 4,
    });
    expect(await screen.findByText(tMeals('food.meals.renameSaved'))).toBeTruthy();
  });
  it('sends nothing offline', async () => {
    state.online = false;
    slots.saveMealSlots = jest.fn();
    await open(dayView());
    await press(tMeals('food.meals.rename'));
    await press(tMeals('food.meals.renameSave'));
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(slots.saveMealSlots).not.toHaveBeenCalled();
  });
  it('shows the newer names after a stale rename', async () => {
    slots.saveMealSlots = jest.fn(async () =>
      err({ kind: 'stale_revision', current: [{ ...breakfast, label: 'Gustare', revision: 8 }] }),
    );
    await open(dayView());
    await press(tMeals('food.meals.rename'));
    await press(tMeals('food.meals.renameSave'));
    expect(await screen.findByText(tMeals('food.meals.renameStale'))).toBeTruthy();
    expect(screen.getByLabelText(fieldName(1))).toHaveProp('value', 'Gustare');
  });
  it('shows a failed slot read as a banner with a retry', async () => {
    slots.listMealSlots = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'invalid' }))
      .mockResolvedValue(ok(SLOTS));
    await open(<MealSlotsSection accountId={ACCOUNT_ID} online reloadKey={0} onSlots={jest.fn()} />);
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    await press(t('action.retry'));
    expect(await screen.findByText(`${breakfast.label} · ${dinner.label}`)).toBeTruthy();
  });
});

describe('move panel on the day view (Task 204)', () => {
  const dayView = () => <FoodDayScreen date={DAY as never} onDate={jest.fn()} />;
  const openMove = async () => {
    await open(dayView());
    await screen.findByText(`${breakfast.label} · ${dinner.label}`);
    await press(t('a11y.itemOptions', { item: 'Iaurt' }));
    await press(tSlot('food.entry.slot.moveName', { name: 'Iaurt' }));
  };
  const panelGone = () => expect(screen.queryByRole('button', { name: tSlot('food.meals.slotNone') })).toBeNull();

  it('moves the entry with one revision and reads the day again', async () => {
    await openMove();
    await press(dinner.label);
    await waitFor(() => expect(food.reviseFoodEntry).toHaveBeenCalledTimes(1));
    expect(sent()).toMatchObject({ baseRevision: 2, input: { mealSlotId: dinner.id, labelEnergyValue: '80' } });
    await waitFor(() => expect(food.getFoodDay).toHaveBeenCalledTimes(2));
    panelGone();
  });
  it('writes nothing for the same meal and closes', async () => {
    await openMove();
    await press(breakfast.label);
    expect(food.reviseFoodEntry).not.toHaveBeenCalled();
    panelGone();
  });
  it('sends nothing offline', async () => {
    state.online = false;
    await openMove();
    await press(dinner.label);
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(food.reviseFoodEntry).not.toHaveBeenCalled();
  });
  it('says the entry changed elsewhere and reads the day again', async () => {
    food.reviseFoodEntry = jest.fn(async () => err({ kind: 'stale_revision', current: inBreakfast() }));
    await openMove();
    await press(dinner.label);
    expect(await screen.findByText(tSlot('food.meals.slotStale'))).toBeTruthy();
    await waitFor(() => expect(food.getFoodDay).toHaveBeenCalledTimes(2));
  });
  it('adds from a meal button with that meal', async () => {
    await open(dayView());
    await press(tSlot('food.entry.slot.add', { slot: dinner.label }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/food/search', params: { date: DAY, meal: dinner.id } });
  });
});

describe('meal and time on the entry form (Task 204)', () => {
  const timeButton = () => button(tSlot('food.entry.time'));
  const pickTime = async (value: string) => {
    await fireEvent.press(await timeButton());
    const date = toPickerDate(value, 'time');
    await fireEvent(await screen.findByTestId('date-time-picker'), 'change', { type: 'set' }, date);
    await fireEvent.press(screen.getByRole('button', { name: t('datePicker.done') }));
  };
  const fillLabel = async () => {
    await fireEvent.changeText(await screen.findByLabelText(t('food.form.value')), '80');
    await pick(t('food.unit.kcal'));
    await pick(t('food.basis.per100g'));
    await pick(t('food.prep.asSold'));
    await fireEvent.changeText(screen.getByLabelText(t('food.form.portion')), '150');
  };
  const saved = () => food.saveFoodEntry?.mock.calls[0]?.[0] as Record<string, unknown>;
  beforeEach(() => {
    state.zone = 'Europe/Bucharest';
  });

  it('starts with the meal the add button named, and saves it with the picked time', async () => {
    state.params = { date: DAY, meal: dinner.id };
    state.params = { ...state.params, tab: 'manual' };
    await open(<FoodLabelRoute />);
    expect(await screen.findByRole('radio', { name: dinner.label })).toBeChecked();
    await fillLabel();
    await pickTime('07:45');
    await press(t('food.form.saveTo', { meal: dinner.label }));
    await waitFor(() => expect(food.saveFoodEntry).toHaveBeenCalled());
    expect(saved()).toMatchObject({ mealSlotId: dinner.id, eatenAt: '2026-12-10T05:45:00.000Z' });
  });
  it('sends no meal and no time when none was chosen, and Clear removes a chosen time', async () => {
    await open(<FoodEntryScreen mode="label" date={DAY as never} manual />);
    await fillLabel();
    await pickTime('07:45');
    await press(tSlot('food.entry.time.clear'));
    await press(t('food.form.save'));
    await waitFor(() => expect(food.saveFoodEntry).toHaveBeenCalled());
    expect(saved()).not.toHaveProperty('eatenAt');
    expect(saved()).not.toHaveProperty('mealSlotId');
  });
  it('refuses a time the clock skipped that day and sends nothing', async () => {
    await open(<FoodEntryScreen mode="label" date={'2027-03-28' as never} manual />);
    await fillLabel();
    await pickTime('03:30');
    await press(t('food.form.save'));
    expect(await screen.findByText(tSlot('food.entry.time.skipped'))).toBeTruthy();
    expect(food.saveFoodEntry).not.toHaveBeenCalled();
  });
  it('clears the saved time of an edited entry as null and leaves its meal alone', async () => {
    food.getFoodEntry = jest.fn(async () => ok(inBreakfast({ eatenAt: '2026-12-10T05:45:00.000Z' })));
    await open(<FoodEntryScreen mode="label" date={null} source={{ kind: 'edit', id: ENTRY_ID as never }} />);
    await press(tSlot('food.entry.time.clear'));
    await press(t('action.saveChanges'));
    await waitFor(() => expect(food.reviseFoodEntry).toHaveBeenCalled());
    expect(sent().input).toMatchObject({ eatenAt: null });
    expect(sent().input).not.toHaveProperty('mealSlotId');
  });
  it('shows a failed slot read with a retry, and the form still has its time field', async () => {
    slots.listMealSlots = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'invalid' }))
      .mockResolvedValue(ok(SLOTS));
    await open(
      <EntryDetailsFields
        accountId={ACCOUNT_ID}
        online
        value={{ mealSlotId: null, time: '' }}
        onChange={jest.fn()}
        disabled={false}
        timeError={undefined}
      />,
    );
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(await timeButton()).toBeTruthy();
    await press(t('action.retry'));
    expect(await screen.findByRole('radio', { name: breakfast.label })).toBeTruthy();
  });
});

describe('DateField time mode (Task 204)', () => {
  const androidOpen = DateTimePickerAndroid.open as jest.Mock;
  const os = Platform.OS;
  afterEach(() => {
    Platform.OS = os;
  });
  const fields = (onChange: jest.Mock) => (
    <EntryDetailsFields
      accountId={ACCOUNT_ID}
      online
      value={{ mealSlotId: null, time: '' }}
      onChange={onChange}
      disabled={false}
      timeError={undefined}
    />
  );
  it('keeps the wall-clock hour and minute and shows them as text', () => {
    const date = toPickerDate('07:45', 'time');
    expect([date?.getHours(), date?.getMinutes()]).toEqual([7, 45]);
    expect(dateFieldText('07:45', 'time')).toContain('07:45');
  });
  it('gives HH:MM from the Android time dialog, in 24 hours', async () => {
    Platform.OS = 'android';
    const onChange = jest.fn();
    await open(fields(onChange));
    await press(tSlot('food.entry.time'));
    const dialog = androidOpen.mock.calls[0]?.[0];
    expect(dialog).toMatchObject({ mode: 'time', is24Hour: true });
    await act(async () => dialog.onChange({ type: 'set' }, new Date(2026, 11, 10, 19, 5)));
    expect(onChange).toHaveBeenCalledWith({ mealSlotId: null, time: '19:05' });
  });
});

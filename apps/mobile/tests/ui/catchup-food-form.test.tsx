// D-729 catch-up, the food entry form: the leave guard (Audit L-25), the held-command cycle, the field messages per rule
// and the source read (Audit L-56, L-96).
import { t } from '@reps/i18n';
import { act, fireEvent, renderHook, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';
import { DAY, ENTRY_ID, deferred, foodEntry, navigation, ports, resetFakes, state } from './catchup-food-mocks.ts';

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
import { router } from 'expo-router';
import { FoodEntryScreen } from '../../src/features/food/EntryScreen.tsx';
import { emptyLabel, energyDraftOf, problemMessages } from '../../src/features/food/entry-form.ts';
import { useEntrySource } from '../../src/features/food/use-entry-source.ts';
import { useHeldCommand } from '../../src/features/food/use-held-command.ts';

const food = ports.foodData;
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const action = { type: 'GO_BACK' };
/** What Android back or the iOS swipe does: the navigator asks the guard. */
const hardwareBack = () => act(async () => state.guard?.callback({ repeat: () => navigation.dispatch(action) }));
const buttons = (alert: jest.SpyInstance) =>
  (alert.mock.calls.at(-1)?.[2] ?? []) as Array<{ text?: string; onPress?: () => void }>;
const press = (alert: jest.SpyInstance, text: string) =>
  act(async () =>
    buttons(alert)
      .find((b) => b.text === text)
      ?.onPress?.(),
  );
const fillEnergy = async () => {
  await fireEvent.changeText(await screen.findByLabelText(t('food.energy.value')), '300');
  await fireEvent.press(screen.getByRole('radio', { name: t('food.unit.kcal') }));
  await fireEvent.press(screen.getByRole('checkbox', { name: t('food.energy.confirm') }));
};
const save = () => fireEvent.press(screen.getByRole('button', { name: t('food.form.save') }));
const form = () => <FoodEntryScreen mode="energy" date={DAY as never} />;

let alert: jest.SpyInstance;
beforeEach(() => {
  resetFakes();
  ports.foodMealSlots.listMealSlots = jest.fn(async () => ok([]));
  food.saveFoodEntry = jest.fn(async () => ok(foodEntry()));
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

describe('leaving the entry form (Audit L-25)', () => {
  it('does not guard an untouched form', async () => {
    await open(form());
    await screen.findByLabelText(t('food.energy.value'));
    expect(state.guard?.active).toBe(false);
  });
  it('asks on back or swipe for a changed form, and goes where the person was going on discard', async () => {
    await open(form());
    await fireEvent.changeText(await screen.findByLabelText(t('food.energy.value')), '3');
    expect(state.guard?.active).toBe(true);
    await hardwareBack();
    expect(alert).toHaveBeenCalledWith(t('food.form.discard.title'), undefined, expect.any(Array));
    expect(navigation.dispatch).not.toHaveBeenCalled();
    await press(alert, t('food.form.discard'));
    expect(navigation.dispatch).toHaveBeenCalledWith(action);
    expect(state.guard?.active).toBe(false);
  });
  it('asks to stay or check the day while a save is unconfirmed, and checking the day leaves', async () => {
    food.saveFoodEntry = jest.fn(async () => err({ kind: 'unconfirmed' }));
    await open(form());
    await fillEnergy();
    await save();
    await screen.findByRole('button', { name: t('action.retry') });
    expect(state.guard?.active).toBe(true);
    await hardwareBack();
    expect(alert).toHaveBeenLastCalledWith(t('food.form.leaveUnconfirmed'), undefined, expect.any(Array));
    expect(router.navigate).not.toHaveBeenCalled();
    await press(alert, t('food.form.checkDay'));
    expect(router.navigate).toHaveBeenCalledWith({ pathname: '/food', params: { date: DAY } });
    expect(state.guard?.active).toBe(false);
  });
  it('leaves for the day after a confirmed save, with the guard off and no question', async () => {
    let guardAtNavigate: boolean | undefined;
    await open(form());
    jest.mocked(router.navigate).mockImplementation(() => {
      guardAtNavigate = state.guard?.active;
    });
    await fillEnergy();
    await save();
    await waitFor(() => expect(router.navigate).toHaveBeenCalled());
    expect(guardAtNavigate).toBe(false);
    expect(alert).not.toHaveBeenCalled();
  });
});

describe('one operation id per save on the entry form (Audit L-56)', () => {
  it('resends the same input under the same id on Retry, with the fields locked', async () => {
    food.saveFoodEntry = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok(foodEntry()));
    await open(form());
    await fillEnergy();
    await save();
    const retry = await screen.findByRole('button', { name: t('action.retry') });
    expect(screen.getByLabelText(t('food.energy.value'))).toHaveProp('editable', false);
    await fireEvent.press(retry);
    await waitFor(() => expect(food.saveFoodEntry).toHaveBeenCalledTimes(2));
    const [first, second] = food.saveFoodEntry.mock.calls;
    expect(second?.[0]).toEqual(first?.[0]);
    expect(second?.[1]).toEqual(first?.[1]);
  });
});

describe('useHeldCommand (Audit L-56)', () => {
  type Result = { ok: true; value: null } | { ok: false; error: { kind: string } };
  const onSaved = jest.fn();
  const setup = async (send: jest.Mock, key: string) =>
    renderHook(() =>
      useHeldCommand<string, { kind: string }>({
        key,
        send,
        failMessage: () => 'error.generic',
        savedKey: 'food.personal.saved',
        onSaved,
      }),
    );
  const operationId = (send: jest.Mock, n: number) => (send.mock.calls[n] as unknown[])[1];

  it('ignores a second submit while one is in flight', async () => {
    const answer = deferred<Result>();
    const send = jest.fn(() => answer.promise);
    const { result } = await setup(send, 'held-1');
    await act(async () => {
      result.current.submit(() => 'a');
      result.current.submit(() => 'a');
    });
    expect(send).toHaveBeenCalledTimes(1);
    await act(async () => answer.resolve({ ok: true, value: null }));
    expect(onSaved).toHaveBeenCalledTimes(1);
  });
  it('keeps the input and id while unconfirmed, then takes a new id for the next save', async () => {
    const send = jest
      .fn()
      .mockResolvedValueOnce({ ok: false, error: { kind: 'unconfirmed' } })
      .mockResolvedValue({ ok: true, value: null });
    const make = jest.fn(() => 'b');
    const { result } = await setup(send, 'held-2');
    await act(async () => result.current.submit(() => 'a'));
    expect(result.current.unconfirmed).toBe(true);
    await act(async () => result.current.submit(make));
    expect(make).not.toHaveBeenCalled();
    expect(send.mock.calls[1]?.[0]).toBe('a');
    expect(operationId(send, 1)).toBe(operationId(send, 0));
    expect(result.current.unconfirmed).toBe(false);
    await act(async () => result.current.submit(() => 'a'));
    expect(operationId(send, 2)).not.toBe(operationId(send, 0));
  });
  it('drops the held input on an unauthenticated answer', async () => {
    const send = jest.fn().mockResolvedValue({ ok: false, error: { kind: 'unauthenticated' } });
    const make = jest.fn(() => 'b');
    const { result } = await setup(send, 'held-3');
    await act(async () => result.current.submit(() => 'a'));
    await act(async () => result.current.submit(make));
    expect(make).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[1]?.[0]).toBe('b');
  });
  it('sends nothing when the form refuses the input', async () => {
    const send = jest.fn();
    const { result } = await setup(send, 'held-4');
    await act(async () => result.current.submit(() => null));
    expect(send).not.toHaveBeenCalled();
  });
});

describe('entry form field messages (Audit L-96)', () => {
  const valid = {
    ...emptyLabel(DAY, 'Europe/Bucharest'),
    labelEnergyValue: '80',
    energyUnit: 'kcal' as const,
    basis: 'per_100_g' as const,
    preparationState: 'as_sold' as const,
    portionQuantity: '150',
  };
  it('has no message for a valid draft', () => {
    expect(problemMessages(valid)).toEqual({});
  });
  it.each([
    [{ labelEnergyValue: 'x' }, 'labelEnergyValue', 'form.number'],
    [{ labelEnergyValue: '-1' }, 'labelEnergyValue', 'form.notNegative'],
    [{ energyUnit: null }, 'energyUnit', 'food.form.unitRequired'],
    [{ basis: null }, 'basis', 'food.form.basisRequired'],
    [{ portionQuantity: 'x' }, 'portionQuantity', 'form.number'],
    [{ portionQuantity: '0' }, 'portionQuantity', 'food.form.portionPositive'],
    [{ portionMeasure: 'mL' as const }, 'portionQuantity', 'food.form.needGrams'],
    [{ basis: 'per_100_ml' as const, portionMeasure: 'g' as const }, 'portionQuantity', 'food.form.needMl'],
    [{ basis: 'per_serving' as const, portionMeasure: 'g' as const }, 'portionQuantity', 'food.form.needServings'],
    [{ nutrients: { fibre: 'x' } }, 'fibre', 'food.nutrient.invalid'],
  ])('%o gives %s the message %s', (change, field, key) => {
    expect(problemMessages({ ...valid, ...change })).toMatchObject({ [field]: key });
  });
  it('asks for the whole-portion confirmation of an energy-only draft', () => {
    const draft = { ...energyDraftOf(foodEntry({ labelEnergyValue: '12.5' })), wholePortionConfirmed: false };
    expect(draft.labelEnergyValue).toBe('12,5');
    expect(problemMessages(draft)).toEqual({ wholePortionConfirmed: 'food.energy.confirmHint' });
  });
});

describe('useEntrySource (Audit L-96)', () => {
  beforeEach(() => {
    food.getFoodEntry = jest.fn(async () => ok(foodEntry()));
  });
  it('reads nothing without a source', async () => {
    const seed = jest.fn();
    const { result } = await renderHook(() => useEntrySource(null, ACCOUNT_ID, seed));
    expect(result.current[0]).toEqual({ kind: 'none' });
    expect(food.getFoodEntry).not.toHaveBeenCalled();
  });
  it('seeds the form once', async () => {
    const seed = jest.fn();
    const { result, rerender } = await renderHook(() => useEntrySource(ENTRY_ID as never, ACCOUNT_ID, seed));
    await waitFor(() => expect(result.current[0].kind).toBe('ready'));
    await rerender({});
    expect(seed).toHaveBeenCalledTimes(1);
    expect(food.getFoodEntry).toHaveBeenCalledTimes(1);
  });
  it.each([
    ['offline', true],
    ['not_found', false],
  ])('a %s read seeds nothing (offline: %s)', async (kind, offline) => {
    food.getFoodEntry = jest.fn(async () => err({ kind }));
    const seed = jest.fn();
    const { result } = await renderHook(() => useEntrySource(ENTRY_ID as never, ACCOUNT_ID, seed));
    await waitFor(() => expect(result.current[0]).toEqual({ kind: 'missing', offline }));
    expect(seed).not.toHaveBeenCalled();
  });
});

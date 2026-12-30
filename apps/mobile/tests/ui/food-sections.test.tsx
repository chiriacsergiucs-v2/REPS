// Task 715 part C (D-729 catch-up for Tasks 708 and 745): the water, fasting and targets sections of the food day. The food data port is a fake whose methods answer
// "offline" unless a test supplies them; the sections below the day (macros, targets, water, fasting) then stay quiet.
import { t } from '@reps/i18n';
import { instantsAt, type CivilDate } from '@reps/shared/time';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { deviceZone } from '../../src/features/journal-context.ts';
import { pickDate } from './date-picker.ts';
import { OP_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

let mockOnline = true;
jest.mock('expo-router', () => {
  const router = {
    push: jest.fn(),
    navigate: jest.fn(),
    setParams: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(() => true),
  };
  const { useEffect } = jest.requireActual('react');
  return {
    router,
    useRouter: () => router,
    useNavigation: () => ({ dispatch: jest.fn() }),
    usePreventRemove: jest.fn(),
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline }));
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
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) =>
    run('22222222-2222-4222-8222-222222222222'),
}));
const mockFood: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
// Every method of the port exists and answers offline until a test replaces it.
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('@reps/domain-food'),
  foodData: new Proxy({}, { get: (_target, name: string) => (mockFood[name] ??= jest.fn(mockOffline)) }),
}));

import { TARGET_NUTRIENTS } from '@reps/domain-food';
import { NUTRIENT_LABEL } from '../../src/features/food/shared.ts';
import { TargetsSection } from '../../src/features/food/TargetsSection.tsx';
import { FastingSection } from '../../src/features/food/FastingSection.tsx';
import { WaterSection } from '../../src/features/food/WaterSection.tsx';
import { ACCOUNT_ID } from './harness.tsx';

const DAY = '2026-12-10' as CivilDate;
const openWater = (onChanged = jest.fn()) =>
  renderInSession(
    <WaterSection date={DAY} accountId={ACCOUNT_ID} onChanged={onChanged} />,
    fakeIdentity({ restoreSession: async () => ok(session) }),
  );
const openFasting = () =>
  renderInSession(<FastingSection accountId={ACCOUNT_ID} />, fakeIdentity({ restoreSession: async () => ok(session) }));
const water = (over: Record<string, unknown> = {}) => ({ id: 'wa1', amountMl: 250, revision: 1, ...over });
const fast = (over: Record<string, unknown> = {}) => ({
  id: 'fa1',
  startedAt: '2026-12-10T18:00:00.000Z',
  endedAt: null,
  revision: 1,
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockFood)) mockFood[key]?.mockImplementation(mockOffline);
  mockOnline = true;
  mockFood.getWaterDay = jest.fn(async () => ok({ entries: [water()], totalMl: 250 }));
  mockFood.getFasts = jest.fn(async () => ok([]));
});

describe('WaterSection', () => {
  it('shows the day total and the entries', async () => {
    await openWater();
    expect(await screen.findByText(t('food.water.total', { ml: '250' }))).toBeTruthy();
    expect(screen.getByText(t('food.water.row', { ml: '250' }))).toBeTruthy();
  });
  it('says there is no water logged for an empty day', async () => {
    mockFood.getWaterDay = jest.fn(async () => ok({ entries: [], totalMl: 0 }));
    await openWater();
    expect(await screen.findByText(t('food.water.empty'))).toBeTruthy();
  });
  it('saves a quick amount and tells the day the total changed', async () => {
    mockFood.saveWaterEntry = jest.fn(async () => ok(water()));
    const onChanged = jest.fn();
    await openWater(onChanged);
    await fireEvent.press(await screen.findByRole('button', { name: t('food.water.quick', { ml: '250' }) }));
    await waitFor(() =>
      expect(mockFood.saveWaterEntry).toHaveBeenCalledWith(
        expect.objectContaining({ journalDate: DAY, amountMl: 250 }),
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
  });
  it('refuses a typed amount that is not a positive number and sends nothing', async () => {
    mockFood.saveWaterEntry = jest.fn();
    await openWater();
    await fireEvent.changeText(await screen.findByLabelText(t('food.water.amount')), '0');
    await fireEvent.press(screen.getByRole('button', { name: t('food.water.add') }));
    expect(await screen.findByText(t('food.water.invalid'))).toBeTruthy();
    expect(mockFood.saveWaterEntry).not.toHaveBeenCalled();
  });
  it('saves a typed amount', async () => {
    mockFood.saveWaterEntry = jest.fn(async () => ok(water({ amountMl: 330 })));
    await openWater();
    await fireEvent.changeText(await screen.findByLabelText(t('food.water.amount')), '330');
    await fireEvent.press(screen.getByRole('button', { name: t('food.water.add') }));
    await waitFor(() =>
      expect(mockFood.saveWaterEntry).toHaveBeenCalledWith(
        expect.objectContaining({ amountMl: 330 }),
        expect.anything(),
      ),
    );
  });
  it('does not send while offline', async () => {
    mockOnline = false;
    mockFood.saveWaterEntry = jest.fn();
    await openWater();
    await fireEvent.press(await screen.findByRole('button', { name: t('food.water.quick', { ml: '250' }) }));
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(mockFood.saveWaterEntry).not.toHaveBeenCalled();
  });
  it('asks before deleting an entry, deletes it with its revision and offers Undo', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockFood.deleteWaterEntry = jest
      .fn()
      .mockResolvedValueOnce(ok(water({ revision: 2 })))
      .mockResolvedValue(ok(water({ revision: 3 })));
    await openWater();
    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('action.delete')}: `) }));
    expect(mockFood.deleteWaterEntry).not.toHaveBeenCalled();
    alert.mock.calls[0]?.[2]?.find((b) => b.style === 'destructive')?.onPress?.();
    await waitFor(() =>
      expect(mockFood.deleteWaterEntry).toHaveBeenCalledWith(
        { entryId: 'wa1', baseRevision: 1, deleted: true },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    await fireEvent.press(await screen.findByRole('button', { name: t('action.undoDelete') }));
    await waitFor(() => expect(mockFood.deleteWaterEntry).toHaveBeenCalledTimes(2));
  });
});

describe('FastingSection', () => {
  it('a double press on start or end sends one fast command', async () => {
    let answer: (value: unknown) => void = () => undefined;
    const held = () => jest.fn(() => new Promise((resolve) => (answer = resolve)));
    const twice = async (name: string) => {
      await fireEvent.press(await screen.findByRole('button', { name }));
      await fireEvent.press(screen.getByRole('button', { name }));
    };
    mockFood.startFast = held();
    await openFasting();
    await twice(t('food.fasting.start'));
    expect(mockFood.startFast).toHaveBeenCalledTimes(1);
    mockFood.getFasts = jest.fn(async () => ok([fast()]));
    await act(async () => answer(ok(fast())));
    mockFood.endFast = held();
    await twice(t('food.fasting.end'));
    expect(mockFood.endFast).toHaveBeenCalledTimes(1);
    await act(async () => answer(ok(fast())));
  });

  it('offers to start a fast when none is open, and starts one', async () => {
    mockFood.startFast = jest.fn(async () => ok(fast()));
    await openFasting();
    await fireEvent.press(await screen.findByRole('button', { name: t('food.fasting.start') }));
    await waitFor(() =>
      expect(mockFood.startFast).toHaveBeenCalledWith(
        { startedAt: expect.any(String) },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
  });
  it('shows an open fast with its elapsed time and ends it', async () => {
    mockFood.getFasts = jest.fn(async () => ok([fast()]));
    mockFood.endFast = jest.fn(async () => ok(fast({ endedAt: '2026-12-11T10:00:00.000Z' })));
    await openFasting();
    await fireEvent.press(await screen.findByRole('button', { name: t('food.fasting.end') }));
    await waitFor(() =>
      expect(mockFood.endFast).toHaveBeenCalledWith(
        { fastId: 'fa1', endedAt: expect.any(String) },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    expect(screen.queryByRole('button', { name: t('food.fasting.start') })).toBeNull();
  });
  it('says there are no fasts yet', async () => {
    await openFasting();
    expect(await screen.findByText(t('food.fasting.empty'))).toBeTruthy();
  });
  it.each([
    ['already_open', 'food.fasting.alreadyOpen'],
    ['unconfirmed', 'food.form.unconfirmed'],
  ] as const)('shows the typed message of %s when starting', async (kind, key) => {
    mockFood.startFast = jest.fn(async () => err({ kind }));
    await openFasting();
    await fireEvent.press(await screen.findByRole('button', { name: t('food.fasting.start') }));
    expect(await screen.findByText(t(key))).toBeTruthy();
  });
  it('does not send while offline', async () => {
    mockOnline = false;
    mockFood.startFast = jest.fn();
    await openFasting();
    await fireEvent.press(await screen.findByRole('button', { name: t('food.fasting.start') }));
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(mockFood.startFast).not.toHaveBeenCalled();
  });
  it('revises the start time of an open fast with its revision', async () => {
    mockFood.getFasts = jest.fn(async () => ok([fast()]));
    mockFood.reviseFast = jest.fn(async () => ok(fast({ revision: 2 })));
    await openFasting();
    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('food.fasting.edit')}`) }));
    await fireEvent.press(screen.getByRole('button', { name: t('action.saveChanges') }));
    await waitFor(() =>
      expect(mockFood.reviseFast).toHaveBeenCalledWith(
        expect.objectContaining({ fastId: 'fa1', baseRevision: 1, endedAt: null }),
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
  });
  it('sends the start picked in the native date and time picker, read in the journal zone (Question 763)', async () => {
    mockFood.getFasts = jest.fn(async () => ok([fast()]));
    mockFood.reviseFast = jest.fn(async () => ok(fast({ revision: 2 })));
    await openFasting();
    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('food.fasting.edit')}`) }));
    await pickDate(t('food.fasting.startedAt'), '2026-12-10T17:30');
    await fireEvent.press(screen.getByRole('button', { name: t('action.saveChanges') }));
    const startedAt = instantsAt('2026-12-10' as CivilDate, '17:30', deviceZone())[0];
    await waitFor(() =>
      expect(mockFood.reviseFast).toHaveBeenCalledWith(
        expect.objectContaining({ fastId: 'fa1', startedAt, endedAt: null }),
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
  });
  it('lists finished fasts with a duration and lets one be edited', async () => {
    mockFood.getFasts = jest.fn(async () =>
      ok([fast({ id: 'fa0', startedAt: '2026-12-08T18:00:00.000Z', endedAt: '2026-12-09T10:00:00.000Z' })]),
    );
    await openFasting();
    expect(await screen.findByText(/16 h/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${t('food.fasting.edit')}`) }));
    expect(await screen.findByLabelText(t('food.fasting.endedAt'))).toBeTruthy();
  });
});

describe('TargetsSection', () => {
  const nutrient = TARGET_NUTRIENTS[0] as (typeof TARGET_NUTRIENTS)[number];
  const openTargets = () =>
    renderInSession(
      <TargetsSection accountId={ACCOUNT_ID} />,
      fakeIdentity({ restoreSession: async () => ok(session) }),
    );
  const fillTarget = async (amount: string) => {
    await fireEvent.press(await screen.findByRole('radio', { name: t(NUTRIENT_LABEL[nutrient]) }));
    await fireEvent.changeText(screen.getByLabelText(t('food.targets.amount')), amount);
  };
  beforeEach(() => {
    mockFood.getNutrientTargets = jest.fn(async () => ok([]));
  });
  it('says there are no targets yet', async () => {
    await openTargets();
    expect(await screen.findByText(t('food.targets.empty'))).toBeTruthy();
  });
  it('lists a target with its nutrient and weekday', async () => {
    mockFood.getNutrientTargets = jest.fn(async () =>
      ok([{ id: 'tg1', nutrient, amount: '120', unit: 'g', weekday: null, effectiveFrom: '2020-01-01', revision: 1 }]),
    );
    await openTargets();
    expect((await screen.findAllByText(new RegExp(`${t(NUTRIENT_LABEL[nutrient])}.*120`))).length).toBeGreaterThan(0);
  });
  it('refuses a target without a nutrient or amount and sends nothing', async () => {
    mockFood.saveNutrientTarget = jest.fn();
    await openTargets();
    await fireEvent.press(await screen.findByRole('button', { name: t('food.targets.add') }));
    expect(await screen.findByText(t('food.targets.invalid'))).toBeTruthy();
    expect(mockFood.saveNutrientTarget).not.toHaveBeenCalled();
  });
  it('saves a valid target and says it was saved', async () => {
    mockFood.saveNutrientTarget = jest.fn(async () => ok({}));
    await openTargets();
    await fillTarget('120');
    await fireEvent.press(screen.getByRole('button', { name: t('food.targets.add') }));
    await waitFor(() =>
      expect(mockFood.saveNutrientTarget).toHaveBeenCalledWith(
        expect.objectContaining({ nutrient, amount: '120' }),
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    expect(await screen.findByText(t('food.targets.saved'))).toBeTruthy();
  });
  it('sends the start date picked in the native date picker as effectiveFrom (Task 745, Question 763)', async () => {
    mockFood.saveNutrientTarget = jest.fn(async () => ok({}));
    await openTargets();
    await fillTarget('120');
    await pickDate(t('food.goals.from'), '2026-12-24');
    await fireEvent.press(screen.getByRole('button', { name: t('food.targets.add') }));
    await waitFor(() =>
      expect(mockFood.saveNutrientTarget).toHaveBeenCalledWith(
        expect.objectContaining({ nutrient, amount: '120', effectiveFrom: '2026-12-24' }),
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
  });
  it('keeps the previous start date when the picker is cancelled with Anulează (Task 745)', async () => {
    mockFood.saveNutrientTarget = jest.fn(async () => ok({}));
    await openTargets();
    await fillTarget('120');
    await pickDate(t('food.goals.from'), '2026-12-24');
    const [field] = await screen.findAllByRole('button', { name: t('food.goals.from') });
    if (!field) throw new Error('no start date field');
    await fireEvent.press(field);
    await fireEvent(await screen.findByTestId('date-time-picker'), 'change', { type: 'set' }, new Date(2026, 5, 1, 12));
    await fireEvent.press(screen.getByRole('button', { name: t('action.cancel') }));
    expect(screen.queryByTestId('date-time-picker')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: t('food.targets.add') }));
    await waitFor(() =>
      expect(mockFood.saveNutrientTarget).toHaveBeenCalledWith(
        expect.objectContaining({ effectiveFrom: '2026-12-24' }),
        expect.anything(),
      ),
    );
  });
  it('does not send while offline', async () => {
    mockOnline = false;
    mockFood.saveNutrientTarget = jest.fn();
    await openTargets();
    await fillTarget('120');
    await fireEvent.press(screen.getByRole('button', { name: t('food.targets.add') }));
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(mockFood.saveNutrientTarget).not.toHaveBeenCalled();
  });
  it('shows the typed message of a failed save', async () => {
    mockFood.saveNutrientTarget = jest.fn(async () => err({ kind: 'unconfirmed' }));
    await openTargets();
    await fillTarget('120');
    await fireEvent.press(screen.getByRole('button', { name: t('food.targets.add') }));
    expect(await screen.findByText(t('food.form.unconfirmed'))).toBeTruthy();
  });
});

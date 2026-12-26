// Audit batch B025 (P5-38): the current meal of an entry is marked as selected in the move panel and in the meal picker of
// the entry detail.
import { tSlot } from '@reps/i18n/w4food';
import { screen } from '@testing-library/react-native';
import { ACCOUNT_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';
import { SLOTS, foodEntry } from './catchup-food-mocks.ts';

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
jest.mock('@reps/domain-food', () => {
  const { SLOTS: slots } = jest.requireActual('./catchup-food-mocks.ts');
  return {
    ...jest.requireActual('@reps/domain-food'),
    foodMealSlots: { listMealSlots: async () => ({ ok: true, value: slots }) },
  };
});

import { MealMovePanel } from '../../src/features/food/MealMovePanel.tsx';
import { MealSlotPicker } from '../../src/features/food/MealSlotPicker.tsx';

const [breakfast, dinner] = SLOTS as [(typeof SLOTS)[number], (typeof SLOTS)[number]];
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const none = () => tSlot('food.meals.slotNone');

it.each([
  ['a meal', dinner.id, () => dinner.label],
  ['no meal', null, none],
])('move panel: marks only the current choice for an entry with %s', async (_name, mealSlotId, current) => {
  await open(
    <MealMovePanel
      accountId={ACCOUNT_ID}
      online
      entry={foodEntry({ mealSlotId })}
      slots={SLOTS as never}
      onClose={jest.fn()}
      onStale={jest.fn()}
    />,
  );
  for (const name of [breakfast.label, dinner.label, none()]) {
    const button = await screen.findByRole('button', { name });
    if (name === current()) expect(button).toBeSelected();
    else expect(button).not.toBeSelected();
  }
});

it('meal picker: the current meal of the entry is the selected radio', async () => {
  await open(
    <MealSlotPicker accountId={ACCOUNT_ID} online entry={foodEntry({ mealSlotId: dinner.id })} onEntry={jest.fn()} />,
  );
  const radio = async (name: string) => screen.findByRole('radio', { name });
  expect((await radio(dinner.label)).props.accessibilityState).toMatchObject({ selected: true, checked: true });
  for (const name of [breakfast.label, none()])
    expect((await radio(name)).props.accessibilityState).toMatchObject({ selected: false, checked: false });
});

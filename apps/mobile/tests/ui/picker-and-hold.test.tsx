// planning/test-gaps.md fc4 B2 and P5-46, phone: the food picker's cap and narrowing, and the import step that does not
// leave while the import is sending.
import { t } from '@reps/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';

const mockGuard: { on: boolean; leave: (event: { repeat: () => void }) => void } = {
  on: false,
  leave: () => undefined,
};
const mockDispatch = jest.fn();
let mockPhase = 'editing';
jest.mock('expo-router', () => ({
  useNavigation: () => ({ dispatch: mockDispatch }),
  usePreventRemove: (on: boolean, leave: typeof mockGuard.leave) => Object.assign(mockGuard, { on, leave }),
  useFocusEffect: () => undefined,
}));
jest.mock('@reps/domain-transfer', () => ({
  ...jest.requireActual('./catchup-strength-mocks.tsx').transfer(),
  wizardState: () => ({ phase: mockPhase }),
}));

import { FoodPicker } from '../../src/features/food/FoodPicker.tsx';
import { useHoldWhileSending } from '../../src/features/transfer/shared.tsx';

const options = Array.from({ length: 12 }, (_, i) => ({ value: `v${i}`, label: i === 11 ? 'Ţelină' : `Aliment ${i}` }));

it('draws the first eight and the chosen one, says how many more, and narrows ignoring diacritics', async () => {
  await render(<FoodPicker legend="Aliment" value="v11" options={options} onChange={() => undefined} />);
  expect(screen.getAllByRole('radio')).toHaveLength(9);
  expect(screen.getByText(t('food.picker.more', { shown: '8', total: '12' }))).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText(new RegExp(t('food.picker.search'))), 'telina');
  expect(screen.getAllByRole('radio')).toHaveLength(1);
});

function Step({ phase }: { phase: 'editing' | 'sending' }) {
  useHoldWhileSending(phase);
  return null;
}

it('holds Android back and the swipe while the import is sending', async () => {
  const view = await render(<Step phase="editing" />);
  expect(mockGuard.on).toBe(false);
  mockPhase = 'sending';
  await view.rerender(<Step phase="sending" />);
  expect(mockGuard.on).toBe(true);
  mockGuard.leave({ repeat: () => mockDispatch({ type: 'GO_BACK' }) });
  expect(mockDispatch).not.toHaveBeenCalled();
});

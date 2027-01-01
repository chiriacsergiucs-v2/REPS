// Audit A1-4 (ADR-049; C-FO-96, C-FO-97): after a withdrawal the phone offers the two deletions, each after its own
// question; each confirmed deletion is a new command; offline nothing is sent. Plus the search result line
// of the food picker, read out when it changes.
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { t } from '@reps/i18n';
import { mockPorts, open } from './run-mocks.ts';
import { newOperationId } from '../../src/platform/commands.ts';
import { state } from './catchup-food-mocks.ts';
import { err, ok } from './harness.tsx';
import { DeleteFoodData } from '../../src/features/food/DeleteFoodData.tsx';
import { FoodPicker } from '../../src/features/food/FoodPicker.tsx';

const button = (name: string) => screen.getByRole('button', { name });
const confirm = async (label: string) => {
  await fireEvent.press(button(label));
  await fireEvent.press(button(t('action.delete')));
};

describe('deleting the plans and the grocery list', () => {
  it('asks first, sends one command and says it is done', async () => {
    const send = jest.fn(async () => ok({}));
    mockPorts.foodPlans.deletePlans = send;
    await open(<DeleteFoodData />);
    await fireEvent.press(button(t('account.deletePlans')));
    expect(screen.getByText(t('account.deletePlans.body'))).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
    await fireEvent.press(button(t('action.delete')));
    expect(await screen.findByText(t('account.deletePlans.done'))).toBeTruthy();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('sends a new command for every confirmed dialog, also after an unanswered one', async () => {
    const send = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok({}));
    mockPorts.foodGrocery.deleteList = send;
    let n = 0;
    jest.mocked(newOperationId).mockImplementation(() => `op-${++n}` as never);
    await open(<DeleteFoodData />);
    await confirm(t('account.deleteList'));
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    await confirm(t('account.deleteList'));
    expect(await screen.findByText(t('account.deleteList.done'))).toBeTruthy();
    expect(send.mock.calls[1][0].operationId).not.toBe(send.mock.calls[0][0].operationId);
  });

  it('sends nothing while offline and says so', async () => {
    const send = jest.fn();
    mockPorts.foodPlans.deletePlans = send;
    state.online = false;
    await open(<DeleteFoodData />);
    await confirm(t('account.deletePlans'));
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
  });
});

describe('the food picker', () => {
  it('reads out that nothing matches, and nothing when it opens', async () => {
    const spoken = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    const options = [{ value: '1', label: 'Mere' }];
    await open(<FoodPicker legend="Aliment" value={null} options={options} onChange={() => undefined} />);
    expect(spoken).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText(new RegExp(t('food.picker.search'))), 'zzz');
    await waitFor(() => expect(spoken).toHaveBeenCalledWith(t('food.picker.none')));
  });
});

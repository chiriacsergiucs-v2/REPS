// Task 990, phone: the notice of a save refused at the launch resend shows until the person closes it.
import { t } from '@reps/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

const mockState = { held: true, listener: () => {} };
const mockDismiss = jest.fn(async () => {
  mockState.held = false;
  mockState.listener();
});
jest.mock('../../src/platform/refused-saves.ts', () => ({
  hasRefusedSaves: () => mockState.held,
  subscribeRefusedSaves: (listener: () => void) => {
    mockState.listener = listener;
    return () => undefined;
  },
  dismissRefusedSaves: () => mockDismiss(),
}));

import { RefusedSaves } from '../../src/features/RefusedSaves.tsx';

it('shows the refusal above the screens and closes it', async () => {
  await render(
    <RefusedSaves accountId={'a' as never}>
      <Text>ecran</Text>
    </RefusedSaves>,
  );
  expect(screen.getByText(t('save.refused'))).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: t('action.close') }));
  expect(mockDismiss).toHaveBeenCalled();
  expect(screen.queryByText(t('save.refused'))).toBeNull();
});

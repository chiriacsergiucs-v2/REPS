// An ended session leaves a dirty screen without the unsaved-input question (UI audit T12).
import { renderHook } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { strengthRoutes } from '../../src/features/routes.ts';
import { useConfirmLeave } from '../../src/features/use-confirm-leave.ts';

const mockDispatch = jest.fn();
let mockLeave: (event: { repeat: () => void }) => void = () => undefined;
jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), push: jest.fn(), navigate: jest.fn() },
  useNavigation: () => ({ dispatch: mockDispatch }),
  usePreventRemove: (_dirty: boolean, callback: typeof mockLeave) => {
    mockLeave = callback;
  },
}));

describe('useConfirmLeave', () => {
  it('asks while signed in and lets an ended session go', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderHook(() => useConfirmLeave(true));
    mockLeave({ repeat: () => mockDispatch('back') });
    expect(alert).toHaveBeenCalledTimes(1);
    expect(mockDispatch).not.toHaveBeenCalled();
    strengthRoutes.signIn();
    mockLeave({ repeat: () => mockDispatch('replace') });
    expect(alert).toHaveBeenCalledTimes(1);
    expect(mockDispatch).toHaveBeenCalledWith('replace');
  });
});

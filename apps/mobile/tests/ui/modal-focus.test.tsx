// Audit A3-4: the focus return of a closed sheet does not reach past the sheet opened right after it.
import { act, renderHook } from '@testing-library/react-native';
import { useModalFocus } from '@reps/ui-native';
import { AccessibilityInfo } from 'react-native';
import { notePress } from '../../../../packages/ui-native/src/modal-focus.ts';

const press = (name: string) => notePress({ currentTarget: name } as never);

describe('useModalFocus', () => {
  let focus: jest.SpyInstance;
  beforeEach(() => {
    jest.useFakeTimers();
    focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined);
  });
  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
    focus.mockRestore();
  });
  const wait = () => act(async () => void jest.advanceTimersByTime(500));
  const sheets = () =>
    renderHook(
      ({ first, second }: { first: boolean; second: boolean }) => {
        useModalFocus(first);
        useModalFocus(second);
      },
      { initialProps: { first: false, second: false } },
    );

  it('returns once, to the control that opened the first sheet', async () => {
    const { rerender } = await sheets();
    press('trigger');
    await rerender({ first: true, second: false });
    press('item in the sheet');
    await rerender({ first: false, second: true });
    await wait();
    expect(focus).not.toHaveBeenCalled();
    await rerender({ first: false, second: false });
    await wait();
    expect(focus.mock.calls).toEqual([['trigger', 'focus']]);
  });

  it('returns to a control pressed between the two', async () => {
    const { rerender } = await sheets();
    press('trigger');
    await rerender({ first: true, second: false });
    await rerender({ first: false, second: false });
    press('another control');
    await rerender({ first: false, second: true });
    await rerender({ first: false, second: false });
    await wait();
    expect(focus.mock.calls).toEqual([['another control', 'focus']]);
  });
});

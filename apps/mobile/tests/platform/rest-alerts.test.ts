// Question 762 (Tasks 746, 708): the rest timer's screen wake and rest-end haptic, with expo-keep-awake and expo-haptics
// mocked in tests/setup.ts. A refusal from either module is an expected platform answer: nothing throws or is logged.
import { renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';
import {
  cancelRestEndNotification,
  REST_END_HAPTIC_WINDOW_MS,
  REST_END_NOTIFICATION_ID,
  REST_TIMER_AWAKE_TAG,
  restEndHaptic,
  scheduleRestEndNotification,
  setRestAlert,
  useRestEndHaptic,
  useScreenAwake,
} from '../../src/platform/rest-alerts.ts';

const keepAwake = jest.requireMock<{ activateKeepAwakeAsync: jest.Mock; deactivateKeepAwake: jest.Mock }>(
  'expo-keep-awake',
);
const haptics = jest.requireMock<{ notificationAsync: jest.Mock }>('expo-haptics');
const notifications = jest.requireMock<{
  getPermissionsAsync: jest.Mock;
  requestPermissionsAsync: jest.Mock;
  scheduleNotificationAsync: jest.Mock;
  cancelScheduledNotificationAsync: jest.Mock;
}>('expo-notifications');
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('rest alerts', () => {
  let state: string;
  beforeEach(() => {
    jest.clearAllMocks();
    state = 'active';
    // The React Native jest preset leaves currentState a mock function; the hook reads the string the OS reports.
    Object.defineProperty(AppState, 'currentState', { configurable: true, get: () => state });
  });
  afterEach(() => jest.restoreAllMocks());

  it('holds the screen awake with its own tag while active and releases it when inactive or unmounted', async () => {
    const { rerender, unmount } = await renderHook(({ on }: { on: boolean }) => useScreenAwake(on), {
      initialProps: { on: false },
    });
    expect(keepAwake.activateKeepAwakeAsync).not.toHaveBeenCalled();
    await rerender({ on: true });
    expect(keepAwake.activateKeepAwakeAsync).toHaveBeenCalledWith(REST_TIMER_AWAKE_TAG);
    await rerender({ on: false });
    await flush();
    expect(keepAwake.deactivateKeepAwake).toHaveBeenCalledWith(REST_TIMER_AWAKE_TAG);
    await rerender({ on: true });
    await unmount();
    await flush();
    expect(keepAwake.deactivateKeepAwake).toHaveBeenCalledTimes(2);
  });

  it('swallows a refused keep-awake and release without a log', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    keepAwake.activateKeepAwakeAsync.mockRejectedValueOnce(new Error('no window'));
    keepAwake.deactivateKeepAwake.mockImplementationOnce(() => {
      throw new Error('not held');
    });
    const { unmount } = await renderHook(() => useScreenAwake(true));
    await unmount();
    await flush();
    expect(warn).not.toHaveBeenCalled();
  });

  it('gives one success haptic and answers false when the phone refuses', async () => {
    expect(await restEndHaptic()).toBe(true);
    expect(haptics.notificationAsync).toHaveBeenCalledWith('success');
    haptics.notificationAsync.mockRejectedValueOnce(new Error('no vibrator'));
    expect(await restEndHaptic()).toBe(false);
  });

  it('gives one haptic per end seen in the foreground within the window', async () => {
    const end = 1_000_000;
    const { rerender } = await renderHook(
      ({ ended, now }: { ended: number | null; now: number }) => useRestEndHaptic(ended, now),
      { initialProps: { ended: null as number | null, now: end - 1000 } },
    );
    expect(haptics.notificationAsync).not.toHaveBeenCalled();
    await rerender({ ended: end, now: end + 500 });
    await rerender({ ended: end, now: end + 1500 });
    expect(haptics.notificationAsync).toHaveBeenCalledTimes(1);
    await rerender({ ended: null, now: end + 2000 });
    await rerender({ ended: end + 60_000, now: end + 60_200 });
    expect(haptics.notificationAsync).toHaveBeenCalledTimes(2);
  });

  it('gives no haptic for an end first seen late or while the app is in the background', async () => {
    const end = 2_000_000;
    const { rerender } = await renderHook(
      ({ ended, now }: { ended: number | null; now: number }) => useRestEndHaptic(ended, now),
      { initialProps: { ended: end, now: end + REST_END_HAPTIC_WINDOW_MS + 1 } },
    );
    state = 'background';
    await rerender({ ended: end + 10_000, now: end + 10_100 });
    state = 'active';
    await rerender({ ended: end + 10_000, now: end + 10_200 });
    expect(haptics.notificationAsync).not.toHaveBeenCalled();
  });

  it('schedules one local alert at the end, asks only while it may and cancels after it', async () => {
    const end = Date.now() + 60_000;
    const scheduled = scheduleRestEndNotification(end);
    const cancelled = cancelRestEndNotification();
    expect(await scheduled).toBe(true);
    await cancelled;
    expect(notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        identifier: REST_END_NOTIFICATION_ID,
        trigger: expect.objectContaining({ date: end }),
      }),
    );
    expect(notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(REST_END_NOTIFICATION_ID);

    notifications.scheduleNotificationAsync.mockClear();
    notifications.getPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: false });
    expect(await scheduleRestEndNotification(end)).toBe(false);
    expect(notifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(await scheduleRestEndNotification(Date.now() - 1)).toBe(false);
    expect(notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('audit S34: switched off, no haptic is given and no notification is scheduled; on again, both work', async () => {
    await setRestAlert(false);
    expect(notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(REST_END_NOTIFICATION_ID);
    await renderHook(() => useRestEndHaptic(1_000, 1_000));
    expect(haptics.notificationAsync).not.toHaveBeenCalled();
    expect(await scheduleRestEndNotification(Date.now() + 60_000)).toBe(false);
    expect(notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    await setRestAlert(true);
    await renderHook(() => useRestEndHaptic(2_000, 2_000));
    expect(haptics.notificationAsync).toHaveBeenCalledTimes(1);
  });
});

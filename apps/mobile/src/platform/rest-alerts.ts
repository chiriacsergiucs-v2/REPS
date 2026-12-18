// The rest timer's native alerts while the app is in the foreground (F-048 Rest timer, AC-F048-05; Question 762, Tasks
// 746 and 708): the screen stays awake while the countdown runs (expo-keep-awake) and the phone gives one haptic at the
// rest end (expo-haptics). The web's useWakeLock is the model: a refusal or a missing native module is an expected
// platform answer, so nothing throws and nothing is logged (QG-05, QG-15); the countdown is computed from its start
// timestamp and stays right without either (AC-F048-04).
//
// NOT BUILT here: the alert in the background and on a locked phone (a local notification). expo-notifications links
// the Firebase Cloud Messaging SDK into every Android build (firebase-messaging with firebase-datatransport,
// firebase-installations and transport-backend-cct), so "no telemetry" cannot be shown from the repo; it is an open
// question to the owner, not a dependency added on a guess (Question 762 follow-up, Task 746).
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

/** One tag for the rest timer, so its release never ends another holder's keep-awake. */
export const REST_TIMER_AWAKE_TAG = 'reps-rest-timer';

/** A haptic is given only when the end is seen this soon after it happened (a late return to the app stays silent). */
export const REST_END_HAPTIC_WINDOW_MS = 3000;

/** Keeps the screen on while `active` is true; released when it turns false or the screen unmounts. */
export function useScreenAwake(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    activateKeepAwakeAsync(REST_TIMER_AWAKE_TAG).catch(() => undefined);
    return () => {
      // The OS may have dropped the flag already; releasing it again is not an error worth reporting.
      Promise.resolve()
        .then(() => deactivateKeepAwake(REST_TIMER_AWAKE_TAG))
        .catch(() => undefined);
    };
  }, [active]);
}

/** One success haptic; false when the phone has no haptics or refuses (no vibrator, haptics off). */
export async function restEndHaptic(): Promise<boolean> {
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    return true;
  } catch {
    return false;
  }
}

/**
 * One haptic when the rest ends while the app is in the foreground. `endedAt` is the end instant (epoch ms) once the
 * countdown is done, else null; `nowMs` is the screen's clock tick. Each end gives at most one haptic, and none when
 * the end is first seen later than REST_END_HAPTIC_WINDOW_MS after it (the app was in the background or reopened).
 */
export function useRestEndHaptic(endedAt: number | null, nowMs: number): void {
  const seen = useRef<number | null>(null);
  useEffect(() => {
    if (endedAt === null || seen.current === endedAt) return;
    seen.current = endedAt;
    if (AppState.currentState !== 'active') return;
    if (nowMs - endedAt > REST_END_HAPTIC_WINDOW_MS) return;
    void restEndHaptic();
  }, [endedAt, nowMs]);
}

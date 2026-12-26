// The rest timer's native alerts (F-048 Rest timer, AC-F048-05; Questions 762 and 771, Tasks 746 and 708). In the
// foreground: the screen stays awake while the countdown runs (expo-keep-awake) and the phone gives one haptic at the rest
// end (expo-haptics). In the background and on a locked phone: one LOCAL notification scheduled at the end instant
// (expo-notifications). Local only (owner decision, Question 771): no push token is ever asked for, no push API is called
// and Firebase auto-init is off in the Android manifest (app.config.ts). No handler is set, so the system shows nothing
// while the app is in the foreground. A refusal or a missing native module is an expected platform answer: nothing throws
// and nothing is logged (QG-05, QG-15); the countdown is computed from its start timestamp and stays right without any of
// it (AC-F048-04).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { t } from '@reps/i18n';
import { logUnexpected } from '@reps/shared/logger';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

/** One tag for the rest timer, so its release never ends another holder's keep-awake. */
export const REST_TIMER_AWAKE_TAG = 'reps-rest-timer';

/** A haptic is given only when the end is seen this soon after it happened (a late return to the app stays silent). */
export const REST_END_HAPTIC_WINDOW_MS = 3000;

// The person's on/off setting for the end-of-rest haptic and notification: on by default, kept on this device only.
export const REST_ALERT_KEY = 'reps.restAlert';
let alertOn = true;
const listeners = new Set<() => void>();

function apply(on: boolean): void {
  alertOn = on;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Read once at launch (setupPlatform). Never throws. */
export async function loadRestAlert(): Promise<void> {
  try {
    apply((await AsyncStorage.getItem(REST_ALERT_KEY)) !== 'off');
  } catch {
    logUnexpected({ source: 'platform.rest_alerts', code: 'storage_unavailable' });
    apply(true);
  }
}

/** Takes effect at once; switching off also removes the pending notification. */
export async function setRestAlert(on: boolean): Promise<void> {
  apply(on);
  // Written first, in call order: a quick off then on never leaves "off" stored.
  const stored = AsyncStorage.setItem(REST_ALERT_KEY, on ? 'on' : 'off').catch(() =>
    logUnexpected({ source: 'platform.rest_alerts', code: 'storage_unavailable' }),
  );
  if (!on) await cancelRestEndNotification();
  await stored;
}

export function useRestAlert(): boolean {
  return useSyncExternalStore(subscribe, () => alertOn);
}

/** Keeps the screen on while `active` is true; released when it turns false or the screen unmounts. */
export function useScreenAwake(active: boolean, tag: string = REST_TIMER_AWAKE_TAG): void {
  useEffect(() => {
    if (!active) return;
    activateKeepAwakeAsync(tag).catch(() => undefined);
    return () => {
      // The OS may have dropped the flag already; releasing it again is not an error worth reporting.
      Promise.resolve()
        .then(() => deactivateKeepAwake(tag))
        .catch(() => undefined);
    };
  }, [active, tag]);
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
    if (!alertOn) return;
    void restEndHaptic();
  }, [endedAt, nowMs]);
}

/** One identifier and one channel: a new rest replaces the scheduled alert, so at most one is ever pending. */
export const REST_END_NOTIFICATION_ID = 'reps-rest-end';
export const REST_END_CHANNEL_ID = 'reps-rest-timer';

// Schedule and cancel run one at a time, in call order, so a cancel is never overtaken by an earlier schedule.
let notificationQueue: Promise<unknown> = Promise.resolve();
function inOrder<T>(work: () => Promise<T>): Promise<T> {
  const next = notificationQueue.then(work, work);
  notificationQueue = next.catch(() => undefined);
  return next;
}

/** Asks once, when the first rest alert is wanted; a refusal is kept by the system and is not asked again. */
async function mayNotify(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  return current.canAskAgain && (await Notifications.requestPermissionsAsync()).granted;
}

/** The local alert at the rest end; false when the end has passed or the phone refuses. */
export function scheduleRestEndNotification(endsAtMs: number): Promise<boolean> {
  return inOrder(async () => {
    if (!alertOn) return false;
    try {
      // Android 13 shows the permission prompt only once a channel exists.
      if (Platform.OS === 'android')
        await Notifications.setNotificationChannelAsync(REST_END_CHANNEL_ID, {
          name: t('exercise.restTimer'),
          importance: Notifications.AndroidImportance.HIGH,
        });
      if (!(await mayNotify()) || endsAtMs <= Date.now()) return false;
      await Notifications.scheduleNotificationAsync({
        identifier: REST_END_NOTIFICATION_ID,
        content: { title: t('timer.done'), sound: 'default' },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: endsAtMs,
          channelId: REST_END_CHANNEL_ID,
        },
      });
      return true;
    } catch {
      return false;
    }
  });
}

/** Removes the pending alert: the rest was stopped, the workout finished or discarded, or the session ended. */
export function cancelRestEndNotification(): Promise<void> {
  return inOrder(async () => {
    try {
      await Notifications.cancelScheduledNotificationAsync(REST_END_NOTIFICATION_ID);
    } catch {
      // Nothing to cancel, or no native module: an expected answer.
    }
  });
}

/**
 * Keeps the pending alert equal to the running rest: `endsAt` is its end (epoch ms), null when no rest runs, undefined
 * while the draft is not read yet. The alert stays when the screen closes, because the rest goes on.
 */
export function useRestEndNotification(endsAt: number | null | undefined): void {
  const on = useRestAlert();
  useEffect(() => {
    if (endsAt === undefined) return;
    if (!on || endsAt === null || endsAt <= Date.now()) void cancelRestEndNotification();
    else void scheduleRestEndNotification(endsAt);
  }, [endsAt, on]);
}

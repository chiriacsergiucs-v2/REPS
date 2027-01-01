// C-ST-17 restCountdown (F-048, D-329, D-330, BR-033): the countdown is computed from its start timestamp, so a return
// from background shows the right remaining time (AC-F048-04). No default duration and no step size (D-328): the
// client types minutes and seconds, and the duration must be above 0 seconds (F-048 E1).
import type { Invalid } from '@reps/shared/errors';
import { err, ok, type Result } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';

export function restCountdown(input: { startedAt: Instant; durationSeconds: number; now: Instant }): {
  remainingSeconds: number;
  done: boolean;
} {
  const elapsedMs = Math.max(0, Date.parse(input.now) - Date.parse(input.startedAt));
  const remainingMs = input.durationSeconds * 1000 - elapsedMs;
  return remainingMs <= 0
    ? { remainingSeconds: 0, done: true }
    : { remainingSeconds: Math.ceil(remainingMs / 1000), done: false };
}

/** "01:30" (minutes and seconds, zero-padded). */
export function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** SCR-026: minutes and seconds as typed; seconds 0-59 whole numbers; the total must be above 0. */
export function validateDuration(minutes: string, seconds: string): Result<number, Invalid<'durationSeconds'>> {
  const m = minutes.trim() === '' ? 0 : Number(minutes.trim());
  const s = seconds.trim() === '' ? 0 : Number(seconds.trim());
  const whole = (n: number) => Number.isSafeInteger(n) && n >= 0;
  if (!/^\d*$/.test(minutes.trim()) || !/^\d*$/.test(seconds.trim()) || !whole(m) || !whole(s) || s > 59) {
    return err({ kind: 'invalid', field: 'durationSeconds', code: 'not_a_duration' });
  }
  const total = m * 60 + s;
  return total > 0 ? ok(total) : err({ kind: 'invalid', field: 'durationSeconds', code: 'not_positive' });
}

/** A workout's running time: "mm:ss" under an hour, then "h:mm:ss". */
export function formatElapsed(seconds: number): string {
  if (seconds < 3600) return formatCountdown(seconds);
  const minutes = formatCountdown(seconds % 3600).padStart(5, '0');
  return `${String(Math.floor(seconds / 3600))}:${minutes}`;
}

// Task 182 (PT-243; F-127 Kitchen Mode): one step timer on `setTimeout`, with no network call and no log line. The time
// left is read from the end instant, so a delayed tick (a page in the background) never slows the countdown.
import { useCallback, useEffect, useState } from 'react';
import { secondsLeft } from '@reps/domain-food/model';

export type StepTimer = {
  /** Whole seconds left: `null` before a start and after a stop, 0 once the time is up. */
  remaining: number | null;
  running: boolean;
  /** The end instant (epoch ms) once the time is up, else `null`. */
  endedAt: number | null;
  /** Starts or restarts; anything but a whole number of seconds above 0 is refused, never rounded (QG-15). */
  start: (seconds: number) => boolean;
  stop: () => void;
};

export function useStepTimer(): StepTimer {
  const [timer, setTimer] = useState<{ endsAt: number; remaining: number } | null>(null);

  useEffect(() => {
    if (!timer || timer.remaining === 0) return;
    const { endsAt } = timer;
    const tick = () => setTimer({ endsAt, remaining: secondsLeft(endsAt, Date.now()) });
    // The next whole-second boundary before the end.
    const id = setTimeout(tick, Math.max(0, endsAt - Date.now() - (timer.remaining - 1) * 1000));
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearTimeout(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [timer]);

  const start = useCallback((seconds: number) => {
    if (!Number.isSafeInteger(seconds) || seconds <= 0) return false;
    setTimer({ endsAt: Date.now() + seconds * 1000, remaining: seconds });
    return true;
  }, []);
  const stop = useCallback(() => setTimer(null), []);

  return {
    remaining: timer?.remaining ?? null,
    running: timer !== null && timer.remaining > 0,
    endedAt: timer?.remaining === 0 ? timer.endsAt : null,
    start,
    stop,
  };
}

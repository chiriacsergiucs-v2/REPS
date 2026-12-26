// The kitchen mode step timer (web: food/ui/use-step-timer.ts; F-127): one `setTimeout`, no network call and no log line.
// The time left is read from the end instant, so a late tick (the app in the background) never slows the countdown.
import { secondsLeft } from '@reps/domain-food';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

export function useStepTimer() {
  const [timer, setTimer] = useState<{ endsAt: number; remaining: number } | null>(null);

  useEffect(() => {
    if (!timer || timer.remaining === 0) return;
    const { endsAt } = timer;
    const tick = () => setTimer({ endsAt, remaining: secondsLeft(endsAt, Date.now()) });
    // The next whole-second boundary before the end.
    const id = setTimeout(tick, Math.max(0, endsAt - Date.now() - (timer.remaining - 1) * 1000));
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearTimeout(id);
      subscription.remove();
    };
  }, [timer]);

  /** Starts or restarts; anything but a whole number of seconds above 0 is refused, never rounded (QG-15). */
  const start = useCallback((seconds: number) => {
    if (!Number.isSafeInteger(seconds) || seconds <= 0) return false;
    setTimer({ endsAt: Date.now() + seconds * 1000, remaining: seconds });
    return true;
  }, []);
  const stop = useCallback(() => setTimer(null), []);

  return {
    /** Whole seconds left: `null` before a start and after a stop, 0 once the time is up. */
    remaining: timer?.remaining ?? null,
    running: timer !== null && timer.remaining > 0,
    start,
    stop,
  };
}

// The in-app signal at the end of a rest (Task 121, PF-103; owner answer to Question 97: sound or vibration only, while
// the app is open; no web push). The signal itself, its 3-second window and the rest alert setting are in
// platform/end-signal.ts; it carries no workout value.
import { useEffect, useRef } from 'react';
import { prepareEndSound, signalEnd } from '../../../platform/end-signal.ts';

/** Called from the press that starts a rest: browsers let a page play sound only once a press has allowed it. */
export const prepareRestEndSound = prepareEndSound;

/**
 * One signal per rest end while the page is visible. `endedAt` is the end instant (epoch ms) once the countdown is
 * done, else null (running, stopped or no rest); `nowMs` is the screen's clock.
 */
export function useRestEndSignal(endedAt: number | null, nowMs: number): void {
  const seen = useRef<number | null>(null);
  // After a reload no press has allowed sound yet: any press or key on the screen does, not only saving a set.
  useEffect(() => {
    document.addEventListener('pointerup', prepareRestEndSound, true);
    document.addEventListener('keydown', prepareRestEndSound, true);
    return () => {
      document.removeEventListener('pointerup', prepareRestEndSound, true);
      document.removeEventListener('keydown', prepareRestEndSound, true);
    };
  }, []);
  useEffect(() => {
    if (endedAt === null || seen.current === endedAt) return;
    seen.current = endedAt;
    signalEnd(endedAt, nowMs);
  }, [endedAt, nowMs]);
}

// F-048 / PT-047: hold the screen awake while a rest countdown runs, where the platform supports it. The lock is released
// at the end of the countdown, on stop, and while the page is hidden; it is requested again when the page is visible and
// the countdown still runs. Where the API is missing or refuses (low battery, permission policy), nothing changes: the
// countdown is computed from its start timestamp and stays correct without the lock (AC-F048-04). A refused request is
// an expected platform answer here, not a fault, so it is not reported.
import { useEffect } from 'react';

export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    let live = true;
    let sentinel: WakeLockSentinel | null = null;

    const release = () => {
      const held = sentinel;
      sentinel = null;
      if (held) void held.release().catch(() => undefined);
    };
    const acquire = () => {
      if (sentinel || document.visibilityState !== 'visible') return;
      navigator.wakeLock
        .request('screen')
        .then((lock) => {
          if (!live || document.visibilityState !== 'visible') return void lock.release().catch(() => undefined);
          sentinel = lock;
          // The platform may release the lock itself (page hidden, battery saver): forget it so a return re-requests.
          lock.addEventListener('release', () => {
            if (sentinel === lock) sentinel = null;
          });
        })
        .catch(() => undefined);
    };
    const onVisibility = () => (document.visibilityState === 'visible' ? acquire() : release());

    acquire();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', onVisibility);
      release();
    };
  }, [active]);
}

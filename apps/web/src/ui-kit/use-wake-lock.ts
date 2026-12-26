// Holds the screen awake while `active` (F-048 AC-F048-05, PT-047 rest countdown; F-127 kitchen mode, PT-243), where the
// platform supports it. One hook for both domains. The lock is released when `active` ends, on leaving and while the
// page is hidden, and requested again when the page is visible and still active. Where the API is missing or refuses
// (battery saver, permissions policy) the hook does nothing: the screen behaves as usual and a countdown computed from
// its timestamp stays correct (AC-F048-04). A refusal is an expected platform answer, so it is a typed value here, not
// a thrown error (QG-15), and nothing is logged (QG-05).
import { useEffect } from 'react';
import { err, ok, type Result } from '@reps/shared/result';

type LockProblem = { kind: 'unsupported' } | { kind: 'refused' };

async function requestScreenLock(): Promise<Result<WakeLockSentinel, LockProblem>> {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return err({ kind: 'unsupported' });
  try {
    return ok(await navigator.wakeLock.request('screen'));
  } catch {
    return err({ kind: 'refused' });
  }
}

/** Releasing a lock the platform already dropped is not an error worth reporting. */
async function releaseScreenLock(lock: WakeLockSentinel): Promise<boolean> {
  try {
    await lock.release();
    return true;
  } catch {
    return false;
  }
}

export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    let live = true;
    let pending = false;
    let held: WakeLockSentinel | null = null;

    const release = () => {
      const lock = held;
      held = null;
      if (lock) void releaseScreenLock(lock);
    };
    const acquire = async () => {
      if (held || pending || document.visibilityState !== 'visible') return;
      pending = true;
      const got = await requestScreenLock();
      pending = false;
      if (!got.ok) return;
      // The effect ended, the page was hidden or another request won while this one was in flight: give it back.
      if (!live || held || document.visibilityState !== 'visible') return void releaseScreenLock(got.value);
      held = got.value;
      // The platform may drop the lock itself (page hidden, battery saver): forget it so a return asks again.
      got.value.addEventListener(
        'release',
        () => {
          if (held === got.value) held = null;
        },
        { once: true },
      );
    };
    const onVisibility = () => (document.visibilityState === 'visible' ? void acquire() : release());

    void acquire();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', onVisibility);
      release();
    };
  }, [active]);
}

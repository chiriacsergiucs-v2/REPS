// F-048 countdown of the active workout: its 1 s tick is this component's state, so the workout screen does not
// re-render each second. Wake lock (AC-F048-05) and the end signal (Task 121) live with the tick.
import { useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { formatCountdown, restCountdown, type WorkoutDraft } from '@reps/domain-strength/model';
import { Button } from '../../../ui-kit/index.ts';
import { useRestEndSignal } from './useRestEndSignal.ts';
import { useWakeLock } from './useWakeLock.ts';

export function RestTimerCountdown({
  run,
  now,
  busy,
  onStop,
  onAdjust,
}: {
  run: WorkoutDraft['restTimerRun'];
  now: () => Parameters<typeof restCountdown>[0]['now'];
  busy: boolean;
  onStop: () => void;
  onAdjust: (seconds: number) => void;
}): ReactElement {
  const [tick, setTick] = useState(() => now());
  useEffect(() => {
    if (!run) return;
    const id = window.setInterval(() => setTick(now()), 1000);
    return () => window.clearInterval(id);
  }, [run, now]);
  const countdown = run
    ? restCountdown({ startedAt: run.startedAt, durationSeconds: run.durationSeconds, now: tick })
    : null;
  // AC-F048-05: the screen stays awake only while the countdown is running, not after it has ended.
  useWakeLock(countdown !== null && !countdown.done);
  // Task 121 (Question 97): vibration and a short tone at the end, only while the app is open.
  useRestEndSignal(
    run && countdown?.done ? Date.parse(run.startedAt) + run.durationSeconds * 1000 : null,
    Date.parse(tick),
  );
  return (
    <>
      {countdown && run ? (
        <div className="strength__timer" role="timer" aria-live="off">
          {/* The end is read once by the status region below (T-193, A-09); the ticking text is never announced. */}
          <p aria-hidden={countdown.done || undefined}>
            {countdown.done ? (
              t('timer.done')
            ) : (
              <>
                <span className="visually-hidden">
                  {t('timer.running', { time: formatCountdown(countdown.remainingSeconds) })}
                </span>
                <span className="b10-rest" aria-hidden="true">
                  <span className="b10-rest__label">{t('exercise.pause')}</span>
                  <span className="b10-rest__time">{formatCountdown(countdown.remainingSeconds)}</span>
                </span>
              </>
            )}
          </p>
          {busy ? null : (
            <>
              {countdown.done ? null : (
                <>
                  <Button variant="secondary" onPress={() => onAdjust(-15)}>
                    {t('timer.less')}
                  </Button>
                  <Button variant="secondary" onPress={() => onAdjust(15)}>
                    {t('timer.more')}
                  </Button>
                </>
              )}
              <Button variant="text" onPress={onStop}>
                {t('timer.stop')}
              </Button>
            </>
          )}
        </div>
      ) : null}
      {/* Mounted before the countdown ends so the polite announcement of "Pauza s-a încheiat" is not missed. */}
      <p className="visually-hidden" role="status">
        {countdown?.done && run ? t('timer.done') : ''}
      </p>
    </>
  );
}

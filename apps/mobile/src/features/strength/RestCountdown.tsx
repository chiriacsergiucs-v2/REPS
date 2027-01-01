// F-048 Rest timer: the running countdown. It owns the one-second tick, so only this block re-renders each second; while
// it is mounted the screen stays awake until the end, and the end gives one haptic (AC-F048-05, Question 762).
import { formatCountdown, restCountdown, type WorkoutDraft } from '@reps/domain-strength';
import { t } from '@reps/i18n';
import type { Instant } from '@reps/shared/time';
import { AppText, Surface, TextButton, useTheme } from '@reps/ui-native';
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useRestEndHaptic, useScreenAwake } from '../../platform/rest-alerts.ts';

export function RestCountdown(props: {
  run: NonNullable<WorkoutDraft['restTimerRun']>;
  now: () => Instant;
  /** Absent while the draft is read-only. */
  onStop?: (() => void) | undefined;
  /** Absent while the draft is read-only. */
  onAdjust?: ((seconds: number) => void) | undefined;
}) {
  const theme = useTheme();
  const { run, now, onStop, onAdjust } = props;
  const [tick, setTick] = useState(() => now());
  useEffect(() => {
    const id = setInterval(() => setTick(now()), 1000);
    return () => clearInterval(id);
  }, [run, now]);
  const countdown = restCountdown({ startedAt: run.startedAt, durationSeconds: run.durationSeconds, now: tick });
  useScreenAwake(!countdown.done);
  // Spoken explicitly: a live region switched on together with its text is often missed on Android.
  useEffect(() => {
    if (countdown.done) AccessibilityInfo.announceForAccessibility(t('timer.done'));
  }, [countdown.done]);
  useRestEndHaptic(countdown.done ? Date.parse(run.startedAt) + run.durationSeconds * 1000 : null, Date.parse(tick));
  return (
    <Surface
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: theme.spacing.space2,
        paddingVertical: theme.spacing.space2,
        paddingHorizontal: theme.spacing.space4,
      }}
    >
      <AppText weight="700" shrink>
        {countdown.done ? t('timer.done') : t('timer.running', { time: formatCountdown(countdown.remainingSeconds) })}
      </AppText>
      {onAdjust && !countdown.done ? (
        <>
          <TextButton label={t('timer.less')} onPress={() => onAdjust(-15)} />
          <TextButton label={t('timer.more')} onPress={() => onAdjust(15)} />
        </>
      ) : null}
      {onStop ? <TextButton label={t('timer.stop')} onPress={onStop} /> : null}
    </Surface>
  );
}

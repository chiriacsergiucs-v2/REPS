// F-048 Rest timer: the running countdown. It owns the one-second tick, so only this block re-renders each second; while
// it is mounted the screen stays awake until the end, and the end gives one haptic (AC-F048-05, Question 762).
import { formatCountdown, restCountdown, type WorkoutDraft } from '@reps/domain-strength';
import { t } from '@reps/i18n';
import type { Instant } from '@reps/shared/time';
import { AppText, Button, useTheme } from '@reps/ui-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRestEndHaptic, useScreenAwake } from '../../platform/rest-alerts.ts';

export function RestCountdown(props: {
  run: NonNullable<WorkoutDraft['restTimerRun']>;
  now: () => Instant;
  /** Absent while the draft is read-only. */
  onStop?: (() => void) | undefined;
}) {
  const theme = useTheme();
  const { run, now, onStop } = props;
  const [tick, setTick] = useState(() => now());
  useEffect(() => {
    const id = setInterval(() => setTick(now()), 1000);
    return () => clearInterval(id);
  }, [run, now]);
  const countdown = restCountdown({ startedAt: run.startedAt, durationSeconds: run.durationSeconds, now: tick });
  useScreenAwake(!countdown.done);
  useRestEndHaptic(countdown.done ? Date.parse(run.startedAt) + run.durationSeconds * 1000 : null, Date.parse(tick));
  return (
    <View accessibilityRole="timer" style={{ gap: theme.spacing.space2 }}>
      <AppText accessibilityLiveRegion={countdown.done ? 'polite' : 'none'}>
        {countdown.done ? t('timer.done') : t('timer.running', { time: formatCountdown(countdown.remainingSeconds) })}
      </AppText>
      {onStop ? <Button variant="secondary" label={t('timer.stop')} onPress={onStop} /> : null}
    </View>
  );
}

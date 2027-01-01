// The running time of the workout in the header (ADR-062). It ticks in its own state and is not announced.
import { formatCountdown } from '@reps/domain-strength';
import { t } from '@reps/i18n';
import type { Instant } from '@reps/shared/time';
import { AppText } from '@reps/ui-native';
import { useEffect, useState } from 'react';

export function Elapsed({ startedAt, now }: { startedAt: Instant; now: () => Instant }) {
  const [tick, setTick] = useState(() => now());
  useEffect(() => {
    const id = setInterval(() => setTick(now()), 1000);
    return () => clearInterval(id);
  }, [now]);
  const seconds = Math.max(0, Math.floor((Date.parse(tick) - Date.parse(startedAt)) / 1000));
  return <AppText color="muted">{t('active.elapsed', { time: formatCountdown(seconds) })}</AppText>;
}

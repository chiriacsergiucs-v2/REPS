// The running time of the workout in the header (ADR-062). It ticks in its own state and is not announced.
import { useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { formatCountdown } from '@reps/domain-strength/model';
import type { Instant } from '@reps/shared/time';

export function Elapsed({ startedAt, now }: { startedAt: Instant; now: () => Instant }): ReactElement {
  const [tick, setTick] = useState(() => now());
  useEffect(() => {
    const id = window.setInterval(() => setTick(now()), 1000);
    return () => window.clearInterval(id);
  }, [now]);
  const seconds = Math.max(0, Math.floor((Date.parse(tick) - Date.parse(startedAt)) / 1000));
  return <p className="strength__elapsed">{t('active.elapsed', { time: formatCountdown(seconds) })}</p>;
}

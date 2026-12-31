// The shared parts of a client's cycle, on the trainer's client page (F-140, ADR-058; native counterpart of the web
// TrainerCycleSection): read only. With nothing shared the section is not there at all, so the page says nothing about
// the client's cycle. Offline it is not mounted, so no client data stays in memory (ADR-011).
import type { HealthData } from '@reps/domain-health';
import { formatCivilDate } from '@reps/i18n';
import { tHealth } from '@reps/i18n/health';
import type { AccountId } from '@reps/shared/ids';
import { addDays, type CivilDate } from '@reps/shared/time';
import { AppText, useTheme } from '@reps/ui-native';
import { useCallback } from 'react';
import { View } from 'react-native';
import { RetryBlock } from '../RetryBlock.tsx';
import { Section } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { daySummary } from '@reps/app-core/health';

export interface TrainerCycleSectionProps {
  data: HealthData;
  clientId: AccountId;
  today: CivilDate;
  online: boolean;
}

export function TrainerCycleSection({ online, ...props }: TrainerCycleSectionProps) {
  return online ? <Shared {...props} /> : null;
}

function Shared({ data, clientId, today }: Omit<TrainerCycleSectionProps, 'online'>) {
  const theme = useTheme();
  const [loaded, reload] = useLoad(
    useCallback(
      // One year back; one day ahead for a client whose zone is past the trainer's date.
      () => data.trainerCycle({ clientId, from: addDays(today, -365), to: addDays(today, 1) }),
      [data, clientId, today],
    ),
  );
  if (loaded.status === 'loading') return null;
  if (loaded.status === 'error') {
    if (loaded.error.kind === 'offline') return null;
    return (
      <Section title={tHealth('health.title')}>
        <RetryBlock error={loaded.error} onRetry={reload} />
      </Section>
    );
  }
  if (loaded.value === null) return null;
  const { parts, entries, estimate } = loaded.value;
  return (
    <Section title={tHealth('health.title')}>
      {parts.estimate ? (
        <>
          <AppText>
            {estimate
              ? tHealth('health.estimate.value', { date: formatCivilDate(estimate, 'long') })
              : tHealth('health.trainer.estimateNone')}
          </AppText>
          <AppText variant="caption" color="muted">
            {tHealth('health.estimate.note')}
          </AppText>
        </>
      ) : null}
      {entries.length === 0 && (parts.dates || parts.flow || parts.symptoms || parts.notes) ? (
        <AppText>{tHealth('health.trainer.empty')}</AppText>
      ) : null}
      {[...entries].reverse().map((day) => (
        <View key={day.journalDate} style={{ gap: theme.spacing.space1 }}>
          <AppText accessibilityRole="header">{formatCivilDate(day.journalDate, 'long')}</AppText>
          {daySummary(day) ? <AppText>{daySummary(day)}</AppText> : null}
          {day.note ? <AppText color="muted">{day.note}</AppText> : null}
        </View>
      ))}
    </Section>
  );
}

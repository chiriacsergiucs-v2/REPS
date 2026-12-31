// The shared parts of a client's cycle, on the trainer's client page (F-140, ADR-058): read only. With nothing shared
// the section is not there at all, so the page says nothing about the client's cycle.
import { useCallback, type ReactElement } from 'react';
import { formatCivilDate } from '@reps/i18n';
import { tHealth } from '@reps/i18n/health';
import type { HealthData } from '@reps/domain-health/data';
import type { AccountId } from '@reps/shared/ids';
import { addDays, type CivilDate } from '@reps/shared/time';
import { ReadError, readFailureText, useLoad } from '../../../ui-kit/index.ts';
import { daySummary } from '@reps/app-core/health';
import './health.css';

export interface TrainerCycleSectionProps {
  data: HealthData;
  clientId: AccountId;
  today: CivilDate;
  online: boolean;
}

export function TrainerCycleSection({ online, ...props }: TrainerCycleSectionProps): ReactElement | null {
  // Offline it is not mounted, so no client data stays in memory (ADR-011).
  return online ? <Shared {...props} /> : null;
}

function Shared({ data, clientId, today }: Omit<TrainerCycleSectionProps, 'online'>): ReactElement | null {
  const [loaded, reload] = useLoad(
    useCallback(
      // One year back; one day ahead for a client whose zone is past the trainer's date.
      () => data.trainerCycle({ clientId, from: addDays(today, -365), to: addDays(today, 1) }),
      [data, clientId, today],
    ),
  );
  if (loaded.status === 'loading') return null;
  if (loaded.status === 'error' && loaded.error.kind === 'offline') return null;
  if (loaded.status === 'ready' && loaded.value === null) return null;
  return (
    <section className="client__section health" aria-labelledby="client-cycle">
      <h2 id="client-cycle">{tHealth('health.title')}</h2>
      {loaded.status === 'error' ? <ReadError text={readFailureText(loaded.error)} onRetry={reload} /> : null}
      {loaded.status === 'ready' && loaded.value ? (
        <>
          {loaded.value.parts.estimate ? (
            <>
              <p>
                {loaded.value.estimate
                  ? tHealth('health.estimate.value', { date: formatCivilDate(loaded.value.estimate, 'long') })
                  : tHealth('health.trainer.estimateNone')}
              </p>
              <p className="field__hint">{tHealth('health.estimate.note')}</p>
            </>
          ) : null}
          {loaded.value.entries.length === 0 ? (
            loaded.value.parts.dates ||
            loaded.value.parts.flow ||
            loaded.value.parts.symptoms ||
            loaded.value.parts.notes ? (
              <p>{tHealth('health.trainer.empty')}</p>
            ) : null
          ) : (
            <ul className="health__list">
              {[...loaded.value.entries].reverse().map((day) => (
                <li key={day.journalDate} className="health__item">
                  <h3>{formatCivilDate(day.journalDate, 'long')}</h3>
                  {daySummary(day) ? <p>{daySummary(day)}</p> : null}
                  {day.note ? <p className="health__note">{day.note}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </section>
  );
}

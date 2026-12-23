// CMP-187 RecordList on SCR-060 (F-096; ADR-029, D-495, D-499; screens.md): the heaviest load, the best volume of one
// session and the best estimated one-rep max with their dates. The heaviest load is shown as stored, with its own unit
// (BR-015); the estimate always carries the model name and version; a record that does not exist is not shown, never as
// zero. Computed on read by `exerciseRecords` and never stored.
import type { ReactElement } from 'react';
import { formatDecimal, t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { CivilDate } from '@reps/shared/time';
import { EPLEY_MODEL, type ExerciseRecords, type LoadUnit } from '@reps/domain-strength/model';
import { shortDate } from './shared.tsx';
import './strength.css';

const load = (value: Decimal, unit: LoadUnit): string => `${formatDecimal(value)} ${unit}`;

export function RecordsSection({
  records,
  today,
}: {
  records: ExerciseRecords;
  today: CivilDate;
}): ReactElement | null {
  const { heaviest, bestVolume, bestEstimate } = records;
  if (!heaviest && !bestVolume && !bestEstimate) return null;
  const at = (value: string, date: CivilDate) => t('exerciseHistory.recordAt', { value, date: shortDate(date, today) });
  return (
    <section className="strength__records" aria-labelledby="exercise-records-title">
      <h2 id="exercise-records-title">{t('exerciseHistory.records')}</h2>
      <dl>
        {heaviest ? (
          <>
            <dt>{t('exerciseHistory.heaviest')}</dt>
            <dd>{at(load(heaviest.loadValue, heaviest.loadUnit), heaviest.sessionDate)}</dd>
          </>
        ) : null}
        {bestVolume ? (
          <>
            <dt>{t('exerciseHistory.bestVolume')}</dt>
            <dd>
              {at(
                t('exerciseHistory.volume', { value: formatDecimal(bestVolume.volumeKgReps, 2) }),
                bestVolume.sessionDate,
              )}
            </dd>
          </>
        ) : null}
        {bestEstimate ? (
          <>
            <dt>{t('exerciseHistory.bestEstimate')}</dt>
            <dd>
              {at(load(bestEstimate.estimate.value, bestEstimate.estimate.unit), bestEstimate.sessionDate)}{' '}
              <span>
                {t('exerciseHistory.estimate', {
                  model: EPLEY_MODEL.name,
                  version: `v${bestEstimate.estimate.version}`,
                })}
              </span>
            </dd>
          </>
        ) : null}
      </dl>
    </section>
  );
}

// CMP-187 RecordList on SCR-060 (F-096; ADR-029, D-495, D-499; screens.md): the heaviest load, the best volume of one
// session and the best estimated one-rep max with their dates. The heaviest load is shown as stored, with its own unit
// (BR-015); the estimate always carries the model name and version; a record that does not exist is not shown, never as
// zero. Computed on read by `exerciseRecords` and never stored.
import type { ReactElement } from 'react';
import { formatDecimal, t } from '../../../platform/i18n/index.ts';
import type { Decimal } from '../../../shared/decimal.ts';
import type { CivilDate } from '../../../shared/time.ts';
import { EPLEY_MODEL, type ExerciseRecords, type LoadUnit } from '../model/index.ts';
import { shortDate } from './shared.tsx';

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
    <section className="card strength__records" aria-labelledby="exercise-records-title">
      <h2 id="exercise-records-title">{t('exerciseHistory.records')}</h2>
      <dl className="strength__records-list">
        {heaviest ? (
          <>
            <dt>{t('exerciseHistory.heaviest')}</dt>
            <dd className="num">{at(load(heaviest.loadValue, heaviest.loadUnit), heaviest.sessionDate)}</dd>
          </>
        ) : null}
        {bestVolume ? (
          <>
            <dt>{t('exerciseHistory.bestVolume')}</dt>
            <dd className="num">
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
            <dd className="num">
              {at(load(bestEstimate.estimate.value, bestEstimate.estimate.unit), bestEstimate.sessionDate)}{' '}
              <span className="strength__estimate">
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

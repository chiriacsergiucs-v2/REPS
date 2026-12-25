// Preview step of the activity import (Task 276, F-126; the wizard pattern of SCR-053: file, preview, duplicates,
// result). Shows every record of the file with its state as text plus an icon, never colour only; duplicates are
// marked and stay out of the batch, so a repeated import adds nothing. Cells are rendered as text only (T-117).
import type { ReactElement } from 'react';
import { t, formatDuration, formatKcal, formatMetres, formatStart } from '@reps/i18n';
import type { ActivityPreviewRow } from '@reps/domain-transfer/model';
import { StatusTag } from '../../../ui-kit/index.ts';
import { formatSource } from './activity-format.ts';
import './transfer.css';

export function ActivityPreviewTable({ rows }: { rows: ReadonlyArray<ActivityPreviewRow> }): ReactElement {
  const fresh = rows.filter((r) => !r.duplicate).length;
  return (
    <>
      <h2>{t('activitySource.preview.title')}</h2>
      <ul className="import__summary">
        <li>{t('activitySource.preview.newCount', { n: String(fresh) })}</li>
        <li>{t('activitySource.preview.duplicateCount', { n: String(rows.length - fresh) })}</li>
      </ul>
      <div className="import__scroll" role="region" aria-label={t('activitySource.preview.caption')} tabIndex={0}>
        <table className="import__table">
          <caption>{t('activitySource.preview.caption')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('activitySource.col.started')}</th>
              <th scope="col">{t('activitySource.col.source')}</th>
              <th scope="col">{t('activitySource.col.duration')}</th>
              <th scope="col">{t('activitySource.col.distance')}</th>
              <th scope="col">{t('activitySource.col.energy')}</th>
              <th scope="col">{t('activitySource.col.status')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ activity, duplicate }, i) => (
              <tr key={i + activity.sourceRef}>
                <td>{formatStart(activity.startedAt)}</td>
                <td>{formatSource(activity.source)}</td>
                <td>{formatDuration(activity.durationSeconds)}</td>
                <td>{formatMetres(activity.distanceM)}</td>
                <td>{formatKcal(activity.energyKcal)}</td>
                <td>
                  {duplicate ? (
                    <StatusTag tone="info" text={t('activitySource.status.duplicate')} />
                  ) : (
                    <StatusTag tone="ok" icon="check" text={t('activitySource.status.new')} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

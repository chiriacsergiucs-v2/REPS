// SCR-137 What is shared with each trainer (Task 1040, F-064): the server-confirmed grants per trainer and category, with
// a link to SCR-033 where each is changed or revoked. Read only. It offers no history depth: the database bounds none
// yet (Question 885), so a shared category says it covers everything until revoked, unless the grant carries a bound.
import { useCallback, type ReactElement } from 'react';
import { tS5 } from '@reps/i18n/screens-s5';
import type { RecipientGrant, SharingOverviewData } from '@reps/domain-consent';
import { CATEGORIES } from '@reps/domain-consent/model';
import { EmptyState, HeroImage, Icon, LoadingState, ScreenTitle, useLoad } from '../../../ui-kit/index.ts';
import { categoryName, formatDateTime, stateName } from './format.ts';
import { Avatar, RetryBlock } from './parts.tsx';
import './consent.css';

export interface SharingOverviewScreenProps {
  data: SharingOverviewData;
  sharingHref: (relationshipId: string) => string;
}

const BOUNDS = [
  ['entriesFrom', 'overview.entriesFrom'],
  ['entriesUntil', 'overview.entriesUntil'],
  ['accessFrom', 'overview.accessFrom'],
  ['accessUntil', 'overview.accessUntil'],
] as const;

function windowText(grant: RecipientGrant): string {
  const bounds = BOUNDS.flatMap(([field, key]) => {
    const value = grant[field];
    return value === null ? [] : [tS5(key, { datetime: formatDateTime(value) })];
  });
  return bounds.length > 0 ? bounds.join(' · ') : tS5('overview.wholeHistory');
}

export function SharingOverviewScreen({ data, sharingHref }: SharingOverviewScreenProps): ReactElement {
  const [grants, reload] = useLoad(useCallback(() => data.listSharingByRecipient(), [data]));
  const byTrainer = new Map<string, RecipientGrant[]>();
  if (grants.status === 'ready') {
    for (const g of grants.value) byTrainer.set(g.relationshipId, [...(byTrainer.get(g.relationshipId) ?? []), g]);
  }

  return (
    <div className="screen consent">
      <div className="screen-header">
        <div className="screen-header__text">
          <ScreenTitle>{tS5('overview.title')}</ScreenTitle>
          <p className="consent__hint">{tS5('overview.intro')}</p>
        </div>
        <HeroImage art="ce-partajezi" variant="thumb" />
      </div>
      {grants.status === 'loading' ? <LoadingState rows={3} /> : null}
      {grants.status === 'error' ? <RetryBlock onRetry={reload} error={grants.error} /> : null}
      {grants.status === 'ready' && byTrainer.size === 0 ? <EmptyState text={tS5('overview.empty')} /> : null}
      {[...byTrainer].map(([relationshipId, rows], index) => {
        const trainer = rows[0]?.trainerName ?? tS5('overview.unnamed');
        const ordered = CATEGORIES.flatMap((category) => rows.filter((g) => g.category === category));
        // One line for the card when both categories changed at the same instant, otherwise one under each.
        const oneChange = new Set(ordered.map((g) => g.changedAt)).size === 1;
        const changed = (datetime: string) => (
          <p className="b15-changed">
            <Icon name="clock" /> {tS5('overview.changedAt', { datetime: formatDateTime(datetime) })}
          </p>
        );
        return (
          <section
            key={relationshipId}
            className="card consent__section"
            aria-labelledby={'overview-' + relationshipId}
          >
            <div className="consent__person">
              <Avatar name={rows[0]?.trainerName ?? null} />
              <div>
                <h2 id={'overview-' + relationshipId}>{trainer}</h2>
                <span className="b15-pill b15-pill--on">{tS5('overview.connected')}</span>
              </div>
            </div>
            <dl className="b15-rows">
              {ordered.map((g) => {
                const shared = g.state === 'shared';
                // The start of access, when the grant has one, is the pill; the other bounds stay in the line below.
                const from = shared ? g.accessFrom : null;
                const window = from === null ? windowText(g) : windowText({ ...g, accessFrom: null });
                return (
                  <div key={g.category} className="b15-grant">
                    <span className={g.category === 'workouts' ? 'row__icon' : 'row__icon row__icon--fresh'}>
                      <Icon name={g.category === 'workouts' ? 'dumbbell' : 'utensils'} />
                    </span>
                    <div className="b15-grant__body">
                      <dt className="b15-grant__head">
                        <span className="consent__grant-name">{categoryName(g.category)}</span>
                        <span className="b15-pill">
                          {from === null
                            ? stateName(g.state)
                            : tS5('overview.accessFrom', { datetime: formatDateTime(from) })}
                        </span>
                      </dt>
                      <dd>
                        {shared && (from === null || window !== tS5('overview.wholeHistory')) ? (
                          <p className="consent__meta">{window}</p>
                        ) : null}
                        {oneChange ? null : changed(g.changedAt)}
                      </dd>
                    </div>
                  </div>
                );
              })}
            </dl>
            {oneChange && ordered[0] ? changed(ordered[0].changedAt) : null}
            <a
              className={['btn', index === 0 ? 'btn--primary' : 'btn--secondary', 'consent__link-button'].join(' ')}
              href={sharingHref(relationshipId)}
            >
              <span className="btn__label">{tS5('overview.change', { trainer })}</span>
            </a>
          </section>
        );
      })}
    </div>
  );
}

// SCR-137 What is shared with each trainer (Task 1040, F-064): the server-confirmed grants per trainer and category, with
// a link to SCR-033 where each is changed or revoked. Read only. It offers no history depth: the database bounds none
// yet (Question 885), so a shared category says it covers everything until revoked, unless the grant carries a bound.
import { useCallback, type ReactElement } from 'react';
import { tS5 } from '@reps/i18n/screens-s5';
import type { RecipientGrant, SharingOverviewData } from '@reps/domain-consent';
import { CATEGORIES } from '@reps/domain-consent/model';
import { EmptyState, HeroImage, Icon, LoadingState, ScreenTitle, useLoad } from '../../../ui-kit/index.ts';
import { categoryName, formatDateTime, stateName } from './format.ts';
import { RetryBlock } from './parts.tsx';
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

/** The first letters of the first two words of a shown name; null without one. */
const initials = (name: string | null): string | null =>
  name
    ?.split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => [...word][0]?.toLocaleUpperCase('ro-RO'))
    .join('') || null;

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
        </div>
        <HeroImage art="ce-partajezi" variant="thumb" />
      </div>
      <p className="consent__hint">{tS5('overview.intro')}</p>
      {grants.status === 'loading' ? <LoadingState rows={3} /> : null}
      {grants.status === 'error' ? <RetryBlock onRetry={reload} error={grants.error} /> : null}
      {grants.status === 'ready' && byTrainer.size === 0 ? <EmptyState text={tS5('overview.empty')} /> : null}
      {[...byTrainer].map(([relationshipId, rows]) => {
        const trainer = rows[0]?.trainerName ?? tS5('overview.unnamed');
        return (
          <section
            key={relationshipId}
            className="card consent__section"
            aria-labelledby={'overview-' + relationshipId}
          >
            <div className="consent__person">
              <span className="consent__initials" aria-hidden="true">
                {initials(rows[0]?.trainerName ?? null) ?? <Icon name="person" />}
              </span>
              <h2 id={'overview-' + relationshipId}>{trainer}</h2>
            </div>
            <dl className="consent__grants">
              {CATEGORIES.flatMap((category) => rows.filter((g) => g.category === category)).map((g) => (
                <div key={g.category} className="consent__grant">
                  <dt className="consent__grant-name">
                    <Icon name={g.category === 'workouts' ? 'dumbbell' : 'utensils'} /> {categoryName(g.category)}
                  </dt>
                  <dd>
                    <span className="consent__grant-state">{stateName(g.state)}</span>
                    {g.state === 'shared' ? <p className="consent__meta">{windowText(g)}</p> : null}
                    <p className="consent__meta">
                      {tS5('overview.changedAt', { datetime: formatDateTime(g.changedAt) })}
                    </p>
                  </dd>
                </div>
              ))}
            </dl>
            <a className="btn btn--secondary consent__link-button" href={sharingHref(relationshipId)}>
              <span className="btn__label">{tS5('overview.change', { trainer })}</span>
            </a>
          </section>
        );
      })}
    </div>
  );
}

// The accent colour section of SCR-002 (Task 228, F-124; drawn in UI-173, SCR-097): three round radio buttons named Verde,
// Roșu and Turcoaz. The choice is applied at once and kept on this device for the account (Task 229); nothing is sent.
import { useSyncExternalStore, type ReactElement } from 'react';
import {
  ACCENTS,
  applyAccent,
  readAccent,
  saveAccent,
  watchAccent,
  type Accent,
} from '../../../platform/appearance/index.ts';
import type { AccountId } from '@reps/shared/ids';
import { t } from '@reps/i18n';
import './identity.css';

export function AccentSection({ accountId }: { accountId?: AccountId }): ReactElement {
  const accent = useSyncExternalStore(watchAccent, () => readAccent());
  const femeie = useSyncExternalStore(watchAccent, () => document.documentElement.dataset.theme === 'femeie');
  const choose = (next: Accent) => {
    applyAccent(next);
    if (accountId) saveAccent(accountId, next);
  };
  const nameOf = (value: Accent) =>
    femeie ? t(`account.theme.accent.femeie.${value}`) : t(`account.theme.accent.${value}`);
  return (
    <section className="card account__appearance" aria-labelledby="accent-title">
      <h2 id="accent-title" className="screen__subtitle">
        {t('account.theme.accent')}
      </h2>
      <div className="account__accent" role="radiogroup" aria-labelledby="accent-title">
        {ACCENTS.map((value) => (
          <input
            key={value}
            type="radio"
            name="accent"
            // Each name is spelled out so the style-rule check reads it (Task 890).
            className={
              value === 'brand'
                ? 'account__accent-dot account__accent-dot--brand'
                : value === 'accent'
                  ? 'account__accent-dot account__accent-dot--accent'
                  : 'account__accent-dot account__accent-dot--fresh'
            }
            aria-label={nameOf(value)}
            checked={accent === value}
            onChange={() => choose(value)}
          />
        ))}
      </div>
      {/* Decorative for a screen reader: each dot already carries its name. */}
      <p className="account__note" aria-hidden="true">
        {nameOf(accent)}
      </p>
    </section>
  );
}

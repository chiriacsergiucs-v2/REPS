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
  const themed = useSyncExternalStore(watchAccent, () => document.documentElement.dataset.theme !== undefined);
  const choose = (next: Accent) => {
    applyAccent(next);
    if (accountId) saveAccent(accountId, next);
  };
  return (
    <section className="account__appearance" aria-labelledby="accent-title">
      <h2 id="accent-title" className="screen__subtitle">
        {t('account.theme.accent')}
      </h2>
      <div className="account__accent" role="radiogroup" aria-labelledby="accent-title">
        {ACCENTS.map((value, index) => (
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
            aria-label={
              themed
                ? t('account.theme.accent.numbered', { n: String(index + 1) })
                : t(`account.theme.accent.${value}`)
            }
            checked={accent === value}
            onChange={() => choose(value)}
          />
        ))}
      </div>
    </section>
  );
}

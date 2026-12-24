// The accent colour section of SCR-002 (Task 228, F-124; drawn in UI-173, SCR-097): three round radio buttons named Verde,
// Roșu and Turcoaz. The choice is applied at once; nothing is sent and nothing is stored (Task 229).
import { useState, type ReactElement } from 'react';
import { ACCENTS, applyAccent, readAccent, type Accent } from '../../../platform/appearance/index.ts';
import { t } from '@reps/i18n';
import './identity.css';

export function AccentSection(): ReactElement {
  const [accent, setAccent] = useState<Accent>(() => readAccent());
  const choose = (next: Accent) => {
    setAccent(next);
    applyAccent(next);
  };
  return (
    <section className="account__appearance" aria-labelledby="accent-title">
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
            aria-label={t(`account.theme.accent.${value}`)}
            checked={accent === value}
            onChange={() => choose(value)}
          />
        ))}
      </div>
    </section>
  );
}

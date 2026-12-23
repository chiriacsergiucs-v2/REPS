// The appearance section of SCR-002 (Task 694, ADR-031): mode (Sistem, Luminos, Întunecat) and surface (Sticlă, Solid),
// for everyone. The choice is applied at once and kept on this device only; nothing is sent. With no choice the
// controls show the admin defaults. When the admin has turned glass off, the surface control is replaced by a note.
import { useState, type ReactElement } from 'react';
import {
  applyAppearance,
  MODES,
  readChoice,
  readDefaults,
  saveChoice,
  SURFACES,
  type AppearanceChoice,
  type Mode,
  type Surface,
} from '../../../platform/appearance/index.ts';
import { t } from '@reps/i18n';
import { ChoiceGroup } from '../../../ui-kit/index.ts';
import './identity.css';

export function AppearanceSection(): ReactElement {
  const [choice, setChoice] = useState<AppearanceChoice>(() => readChoice());
  const defaults = readDefaults();
  const update = (next: AppearanceChoice) => {
    setChoice(next);
    saveChoice(next);
    applyAppearance();
  };
  return (
    <section className="account__appearance" aria-labelledby="appearance-title">
      <h2 id="appearance-title" className="screen__subtitle">
        {t('account.appearance.title')}
      </h2>
      <ChoiceGroup<Mode>
        legend={t('appearance.mode')}
        value={choice.mode ?? defaults.mode}
        options={MODES.map((value) => ({ value, label: t(`appearance.mode.${value}`) }))}
        onChange={(mode) => update({ ...choice, mode })}
      />
      {defaults.glassAllowed ? (
        <ChoiceGroup<Surface>
          legend={t('appearance.surface')}
          value={choice.surface ?? defaults.surface}
          options={SURFACES.map((value) => ({ value, label: t(`appearance.surface.${value}`) }))}
          onChange={(surface) => update({ ...choice, surface })}
        />
      ) : (
        <p className="account__note">{t('appearance.glassOff')}</p>
      )}
      <p className="account__note">{t('appearance.note')}</p>
    </section>
  );
}

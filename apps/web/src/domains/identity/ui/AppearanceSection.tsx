// The appearance section of SCR-002 (Task 694, ADR-031): mode (Sistem, Luminos, Întunecat) and surface (Contur, Sticlă, Solid),
// for everyone. The choice is applied at once and kept on this device only; nothing is sent. With no choice the
// controls show the admin defaults. When the admin has turned glass off, glass is not offered and a note says so.
import { useState, type ReactElement } from 'react';
import { allowedSurfaces, shownSurface } from '@reps/shared/appearance';
import {
  applyAppearance,
  MODES,
  readChoice,
  readDefaults,
  saveChoice,
  type AppearanceChoice,
  type Mode,
  type Surface,
} from '../../../platform/appearance/index.ts';
import { t } from '@reps/i18n';
import { themes } from '@reps/tokens';
import { DESIGN_IDS, DESIGNS, type DesignId } from '@reps/tokens/themes';
import { ChoiceGroup } from '../../../ui-kit/index.ts';
import './identity.css';

// Bărbat is the token theme itself, so its swatches come from the solid token themes.
const previews = [
  {
    id: 'barbat' as const,
    radius: themes['light-solid'].radius,
    light: themes['light-solid'],
    dark: themes['dark-solid'],
  },
  ...Object.values(DESIGNS),
];

function DesignSwatches({ id }: { id: DesignId }): ReactElement | null {
  const design = previews.find((p) => p.id === id);
  if (!design) return null;
  return (
    <>
      {(['light', 'dark'] as const).map((mode) => (
        <span
          key={mode}
          className="design-preview"
          style={{ background: design[mode].colors.surface100, borderRadius: design.radius.lg }}
        >
          <i style={{ background: design[mode].colors.brand }} />
          <i style={{ background: design[mode].colors.fresh }} />
          <i style={{ background: design[mode].colors.ink }} />
        </span>
      ))}
    </>
  );
}

export function AppearanceSection(): ReactElement {
  const [choice, setChoice] = useState<AppearanceChoice>(() => readChoice());
  const defaults = readDefaults();
  const update = (next: AppearanceChoice) => {
    setChoice(next);
    saveChoice(next);
    applyAppearance();
  };
  return (
    <section className="card account__appearance" aria-labelledby="appearance-title">
      <h2 id="appearance-title" className="screen__subtitle">
        {t('account.appearance.title')}
      </h2>
      <div className="design-previews">
        <ChoiceGroup<DesignId>
          legend={t('appearance.design')}
          value={choice.design ?? 'barbat'}
          options={DESIGN_IDS.map((value) => ({
            value,
            label: t(`appearance.design.${value}`),
            preview: <DesignSwatches id={value} />,
          }))}
          onChange={(design) => update({ ...choice, design })}
        />
      </div>
      <ChoiceGroup<Mode>
        legend={t('appearance.mode')}
        value={choice.mode ?? defaults.mode}
        options={MODES.map((value) => ({ value, label: t(`appearance.mode.${value}`) }))}
        onChange={(mode) => update({ ...choice, mode })}
      />
      <ChoiceGroup<Surface>
        legend={t('appearance.surface')}
        value={shownSurface(choice.surface ?? defaults.surface, !defaults.glassAllowed)}
        options={allowedSurfaces(defaults.glassAllowed).map((value) => ({
          value,
          label: t(`appearance.surface.${value}`),
        }))}
        onChange={(surface) => update({ ...choice, surface })}
      />
      {defaults.glassAllowed ? null : <p className="account__note">{t('appearance.glassOff')}</p>}
      <p className="account__note">{t('appearance.note')}</p>
    </section>
  );
}

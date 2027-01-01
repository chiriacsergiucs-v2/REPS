// The appearance section of SCR-002 (Task 721, the native counterpart of apps/web/src/domains/identity/ui/
// AppearanceSection.tsx; ADR-031): mode (Sistem, Luminos, Întunecat) and surface (Contur, Sticlă, Solid), for everyone. The choice
// is applied at once and kept on this device only; nothing is sent. With no choice the controls show the defaults. When
// glass is not allowed it is not offered and a note says so.
import { t } from '@reps/i18n';
import { allowedSurfaces, MODES, shownSurface, type Mode, type Surface } from '@reps/shared/appearance';
import { DESIGN_IDS, type DesignId } from '@reps/tokens/themes';
import { AppText, ChoiceGroup } from '@reps/ui-native';
import { useAppearance } from '../../platform/appearance.tsx';
import { Section } from '../ui.tsx';

export function AppearanceSection() {
  const { choice, defaults, setChoice } = useAppearance();
  return (
    <Section title={t('account.appearance.title')}>
      <ChoiceGroup<DesignId>
        legend={t('appearance.design')}
        value={choice.design ?? 'barbat'}
        options={DESIGN_IDS.map((value) => ({ value, label: t(`appearance.design.${value}`) }))}
        onChange={(design) => setChoice({ ...choice, design })}
      />
      <ChoiceGroup<Mode>
        legend={t('appearance.mode')}
        value={choice.mode ?? defaults.mode}
        options={MODES.map((value) => ({ value, label: t(`appearance.mode.${value}`) }))}
        onChange={(mode) => setChoice({ ...choice, mode })}
      />
      <ChoiceGroup<Surface>
        legend={t('appearance.surface')}
        value={shownSurface(choice.surface ?? defaults.surface, !defaults.glassAllowed)}
        options={allowedSurfaces(defaults.glassAllowed).map((value) => ({
          value,
          label: t(`appearance.surface.${value}`),
        }))}
        onChange={(surface) => setChoice({ ...choice, surface })}
      />
      {defaults.glassAllowed ? null : (
        <AppText variant="caption" color="muted">
          {t('appearance.glassOff')}
        </AppText>
      )}
      <AppText variant="caption" color="muted">
        {t('appearance.note')}
      </AppText>
    </Section>
  );
}

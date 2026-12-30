// The accent colour section of SCR-002 (Task 228, F-124; the native counterpart of apps/web/src/domains/identity/ui/
// AccentSection.tsx; drawn in UI-173): three round radio buttons named Verde, Roșu and Turcoaz. The choice is applied at
// once and kept on this device for the account (Task 229); nothing is sent.
import { t } from '@reps/i18n';
import { ACCENTS } from '@reps/shared/appearance';
import { useTheme, MIN_TARGET } from '@reps/ui-native';
import { Pressable, View } from 'react-native';
import { useAppearance } from '../../platform/appearance.tsx';
import { themes } from '@reps/tokens';
import { applyDesign } from '@reps/tokens/themes';
import { Section } from '../ui.tsx';

export function AccentSection() {
  const { choice, accent, setAccent } = useAppearance();
  const theme = useTheme();
  // The theme's brand is the chosen accent already, so each dot takes its colour from the untouched token theme.
  const own = applyDesign(themes[theme.id], choice.design ?? 'reps').colors;
  return (
    <Section title={t('account.theme.accent')}>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('account.theme.accent')}
        style={{ flexDirection: 'row', gap: theme.spacing.space4 }}
      >
        {ACCENTS.map((value, index) => {
          const selected = value === accent;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityLabel={
                (choice.design ?? 'reps') === 'reps'
                  ? t(`account.theme.accent.${value}`)
                  : t('account.theme.accent.numbered', { n: String(index + 1) })
              }
              accessibilityHint={t('account.theme.accent')}
              accessibilityState={{ selected, checked: selected }}
              onPress={() => setAccent(value)}
              style={({ pressed }) => ({
                width: MIN_TARGET,
                height: MIN_TARGET,
                borderRadius: MIN_TARGET / 2,
                // The ring tells the chosen dot apart without colour; the hairline keeps a dot visible on a light page.
                borderWidth: selected ? 4 : 1,
                borderColor: selected ? theme.colors.ink : theme.colors.controlBorder,
                backgroundColor: own[value],
                opacity: pressed ? 0.8 : 1,
              })}
            />
          );
        })}
      </View>
    </Section>
  );
}

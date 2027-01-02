// The initials of a person in a tinted circle, or the person icon without a name (web: consent/ui/parts.tsx).
// Decorative: the name sits beside it.
import { initialsOf } from '@reps/app-core/consent';
import { AppText, Icon, useTheme } from '@reps/ui-native';
import { View } from 'react-native';

export function Avatar({ name, fresh = false }: { name: string | null; fresh?: boolean }) {
  const theme = useTheme();
  const tone = fresh ? theme.colors.fresh : theme.colors.brand;
  const initials = initialsOf(name);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: `${tone}24`,
      }}
    >
      {initials ? (
        <AppText weight="700" maxFontSizeMultiplier={1.3}>
          {initials}
        </AppText>
      ) : (
        <Icon name="person" color={tone} />
      )}
    </View>
  );
}

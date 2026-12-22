import { ActivityIndicator, View } from 'react-native';
import { AppText } from './AppText.tsx';
import { useTheme } from './theme.tsx';

/** The loading state of a read: a spinner and the caller's translated label (`t('state.loading')`). */
export function Loading({ label }: { label: string }) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      style={{ alignItems: 'center', gap: theme.spacing.space2 }}
    >
      <ActivityIndicator color={theme.colors.brand} />
      <AppText variant="caption" color="muted">
        {label}
      </AppText>
    </View>
  );
}

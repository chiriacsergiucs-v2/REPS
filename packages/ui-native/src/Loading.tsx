import { ActivityIndicator, View } from 'react-native';
import { useAnnounce } from './a11y.ts';
import { AppText } from './AppText.tsx';
import { useTheme } from './theme.tsx';

/** The loading state of a read: a spinner and the caller's translated label (`t('state.loading')`). */
export function Loading({ label, announce = true }: { label: string; announce?: boolean }) {
  const theme = useTheme();
  // iOS says nothing for a progressbar that appears. A section of a screen passes `announce={false}`, so the screen
  // does not repeat the word once per section.
  useAnnounce(announce ? label : null);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      style={{ alignItems: 'center', gap: theme.spacing.space2 }}
    >
      <ActivityIndicator color={theme.colors.focus} />
      <AppText variant="caption" color="muted">
        {label}
      </AppText>
    </View>
  );
}

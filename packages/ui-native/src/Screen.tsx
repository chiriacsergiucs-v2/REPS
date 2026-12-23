import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from './theme.tsx';

export type ScreenProps = { children: ReactNode; scroll?: boolean };

/** The padding of a screen's content: the device's safe area plus the side padding of the scale (for a list screen). */
export function useScreenPadding() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return {
    paddingTop: insets.top + theme.spacing.space4,
    paddingBottom: insets.bottom + theme.spacing.space4,
    paddingLeft: insets.left + theme.spacing.space4,
    paddingRight: insets.right + theme.spacing.space4,
  };
}

/** A screen's container: the theme's page colour, the device's safe area and the side padding of the scale. */
export function Screen({ children, scroll = false }: ScreenProps) {
  const theme = useTheme();
  const padding = useScreenPadding();
  if (scroll) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: theme.colors.surface100 }}
        contentContainerStyle={{ ...padding, flexGrow: 1, gap: theme.spacing.space4 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {children}
      </ScrollView>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.surface100, gap: theme.spacing.space4, ...padding }}>
      {children}
    </View>
  );
}

import { createContext, useContext, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { ScrollView, View, type ScrollViewProps } from 'react-native';
import { Ambient } from './Ambient.tsx';
import { useChromeInsets } from './Chrome.tsx';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from './theme.tsx';

export type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  /** Pull to refresh, on a scrolling screen. */
  refreshControl?: ScrollViewProps['refreshControl'];
};

/** The ref a shell gives a scrolling screen below it, so that it can scroll that screen to the top. */
export const ScreenScrollRef = createContext<RefObject<ComponentRef<typeof ScrollView> | null> | null>(null);

/** The padding of a screen's content: the device's safe area and the shell's bars plus the side padding of the scale (for a list screen). */
export function useScreenPadding() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const bars = useChromeInsets();
  return {
    paddingTop: insets.top + bars.top + theme.spacing.space4,
    paddingBottom: insets.bottom + bars.bottom + theme.spacing.space4,
    paddingLeft: insets.left + theme.spacing.space4,
    paddingRight: insets.right + theme.spacing.space4,
  };
}

/** A screen's container: the theme's page colour, the device's safe area and the side padding of the scale. */
export function Screen({ children, scroll = false, refreshControl }: ScreenProps) {
  const theme = useTheme();
  const padding = useScreenPadding();
  const scrollRef = useContext(ScreenScrollRef);
  if (scroll) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.surface100 }}>
        <Ambient />
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={{ ...padding, flexGrow: 1, gap: theme.spacing.space4 }}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          {...(refreshControl ? { refreshControl } : {})}
        >
          {children}
        </ScrollView>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.surface100, gap: theme.spacing.space4, ...padding }}>
      <Ambient />
      {children}
    </View>
  );
}

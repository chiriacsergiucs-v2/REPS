import { createContext, useContext, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { ScrollView, useWindowDimensions, View, type ScrollViewProps } from 'react-native';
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
  // The drawn side margin: 20px on a phone.
  const side = theme.spacing.space4 + theme.spacing.space1;
  return {
    paddingTop: insets.top + bars.top + theme.spacing.space4,
    paddingBottom: insets.bottom + bars.bottom + theme.spacing.space4,
    paddingLeft: insets.left + side,
    paddingRight: insets.right + side,
  };
}

/**
 * Covers the status bar on a screen without a top bar, so scrolled content does not run under the clock or the notch.
 * With `glow` it shows the part of the page's glow that lies there, so the strip has no edge (Task 1056).
 */
export function StatusBarStrip({ glow = false }: { glow?: boolean }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  if (useChromeInsets().top > 0) return null;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: insets.top,
        overflow: 'hidden',
        backgroundColor: theme.colors.surface100,
      }}
    >
      {glow ? (
        <View style={{ height }}>
          <Ambient />
        </View>
      ) : null}
    </View>
  );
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
        <StatusBarStrip glow />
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

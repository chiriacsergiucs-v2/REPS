// The signed-in shell's bars (CMP-002 TopBar, CMP-003 PrimaryNav): the top bar with the wordmark and the account, and the
// navigation: a floating pill, or flat at the bottom edge on the Outline surface (ADR-055). Both lie over the screen; `ChromeInsets` tells the screens below how much room they take.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Platform, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from './AppText.tsx';
import { Icon, type IconName } from './Icon.tsx';
import { MIN_TARGET } from './target.ts';
import { useBlur, useSurfaceKind, useTheme } from './theme.tsx';

export const TOP_BAR_HEIGHT = 56;
export const NAV_HEIGHT = 58;
const NAV_GAP = 12;
const NONE = { top: 0, bottom: 0 };

/** The height the bars take below the top and above the bottom safe area; 0 on a screen without them. */
export const ChromeInsets = createContext<{ top: number; bottom: number }>(NONE);
const FLOATING = { top: TOP_BAR_HEIGHT, bottom: NAV_HEIGHT + NAV_GAP };
const FLAT = { top: TOP_BAR_HEIGHT, bottom: NAV_HEIGHT };
/** The room the bars of the current surface take, for `ChromeInsets`. */
export function useBars(): { top: number; bottom: number } {
  return useSurfaceKind() === 'outline' ? FLAT : FLOATING;
}
export function useChromeInsets() {
  return useContext(ChromeInsets);
}

/** A surface over scrolling content: blurred glass on iOS, the opaque page colour under the fill elsewhere. */
function Raised({
  children,
  style,
  radius = 0,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  radius?: number;
}) {
  const theme = useTheme();
  const Blur = useBlur();
  // Android's blur view only tints, so the text under a bar would show through: the bar is opaque there.
  const blurred = theme.glass && Blur !== null && Platform.OS === 'ios';
  const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;
  return (
    <View style={[{ borderColor: theme.colors.cardBorder, borderRadius: radius }, style]}>
      <View pointerEvents="none" style={{ ...fill, borderRadius: radius, overflow: 'hidden' }}>
        {blurred ? <Blur intensity={Math.min(100, theme.glassBlur * 3)} tint={theme.scheme} style={fill} /> : null}
        <View style={{ ...fill, backgroundColor: theme.colors.surface100, opacity: blurred ? 0.6 : 1 }} />
        <View style={{ ...fill, backgroundColor: theme.colors.surface200 }} />
      </View>
      {children}
    </View>
  );
}

export type TopBarProps = {
  /** Already translated texts. */
  wordmark: string;
  accountLabel: string;
  onAccount: () => void;
  /** The account screen is the shown one. */
  accountCurrent?: boolean;
};

export function TopBar({ wordmark, accountLabel, onAccount, accountCurrent = false }: TopBarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Raised
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        height: TOP_BAR_HEIGHT + insets.top,
        paddingTop: insets.top,
        paddingLeft: insets.left + theme.spacing.space4,
        paddingRight: insets.right + theme.spacing.space4,
        borderBottomWidth: 1,
      }}
    >
      <AppText size={22} weight="800" maxFontSizeMultiplier={1.3}>
        {wordmark}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accountLabel}
        accessibilityState={{ selected: accountCurrent }}
        onPress={onAccount}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.space2,
          minHeight: MIN_TARGET,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Icon name="person" size={24} color={accountCurrent ? theme.colors.focus : theme.colors.ink} />
        <AppText weight="600" color={accountCurrent ? 'focus' : 'ink'} maxFontSizeMultiplier={1.3}>
          {accountLabel}
        </AppText>
      </Pressable>
    </Raised>
  );
}

export type NavItem = { key: string; label: string; icon: IconName; current: boolean; onPress: () => void };

/** Android moves the window's bottom edge above the keyboard, which would put the navigation over the focused field. */
function useAndroidKeyboard(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', () => setShown(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
}

export function NavBar({ items }: { items: ReadonlyArray<NavItem> }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const typing = useAndroidKeyboard();
  const flat = useSurfaceKind() === 'outline';
  if (typing) return null;
  return (
    <Raised
      radius={flat ? 0 : NAV_HEIGHT / 2}
      style={
        flat
          ? {
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              paddingLeft: insets.left,
              paddingRight: insets.right,
              paddingBottom: insets.bottom,
              borderTopWidth: 1,
            }
          : {
              position: 'absolute',
              left: insets.left + NAV_GAP,
              right: insets.right + NAV_GAP,
              bottom: insets.bottom + NAV_GAP,
              minHeight: NAV_HEIGHT,
              borderWidth: 1,
            }
      }
    >
      <View accessibilityRole="tablist" style={{ flexDirection: 'row' }}>
        {items.map((item) => (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: item.current }}
            onPress={item.onPress}
            style={({ pressed }) => ({
              // The longest label gets the width the short ones leave, as on the web (five items, ADR-053).
              flexGrow: 1,
              flexShrink: 1,
              paddingHorizontal: 6,
              minHeight: NAV_HEIGHT - 2,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              borderRadius: flat ? 0 : NAV_HEIGHT / 2,
              borderWidth: flat ? 0 : 1,
              borderColor: item.current ? theme.colors.focus : 'transparent',
              overflow: 'hidden',
              opacity: pressed ? 0.7 : 1,
            })}
          >
            {item.current && flat ? (
              // Brand on a light surface is too faint; focus is the same hue at 3:1 or more (WCAG 1.4.11).
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: 0,
                  right: 0,
                  left: 0,
                  height: 4,
                  backgroundColor: theme.scheme === 'dark' ? theme.colors.brand : theme.colors.focus,
                }}
              />
            ) : null}
            {item.current && !flat ? (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: 0,
                  right: 0,
                  bottom: 0,
                  left: 0,
                  backgroundColor: theme.colors.brand,
                  opacity: 0.18,
                }}
              />
            ) : null}
            <Icon name={item.icon} size={24} color={item.current ? theme.colors.ink : theme.colors.muted} />
            <AppText
              variant="caption"
              color={item.current ? 'ink' : 'muted'}
              weight={item.current ? '700' : '500'}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              maxFontSizeMultiplier={1.3}
            >
              {item.label}
            </AppText>
          </Pressable>
        ))}
      </View>
    </Raised>
  );
}

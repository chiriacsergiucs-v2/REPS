// The signed-in shell's bars (CMP-002 TopBar, CMP-003 PrimaryNav): the top bar with the wordmark and the account, and the
// navigation: a floating pill on every surface (ADR-062). Both lie over the screen; `ChromeInsets` tells the screens below how much room they take.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Platform, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from './AppText.tsx';
import { Icon, type IconName } from './Icon.tsx';
import { MIN_TARGET } from './target.ts';
import { useBlur, useTheme } from './theme.tsx';

const TOP_BAR_HEIGHT = 56;
const NAV_HEIGHT = 58;
const NAV_GAP = 12;
const NONE = { top: 0, bottom: 0 };

/** The height the bars take below the top and above the bottom safe area; 0 on a screen without them. */
export const ChromeInsets = createContext<{ top: number; bottom: number }>(NONE);
const FLOATING = { top: TOP_BAR_HEIGHT, bottom: NAV_HEIGHT + NAV_GAP };
/** The room the bars take, for `ChromeInsets`. */
export function useBars(): { top: number; bottom: number } {
  return FLOATING;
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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space2 }}>
        <Icon name="dumbbell" size={24} color={theme.colors.brand} />
        <AppText size={22} weight="800" maxFontSizeMultiplier={1.3}>
          {wordmark}
        </AppText>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accountLabel}
        accessibilityState={{ selected: accountCurrent }}
        onPress={onAccount}
        style={({ pressed }) => ({
          width: MIN_TARGET,
          height: MIN_TARGET,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: MIN_TARGET / 2,
          borderWidth: accountCurrent ? 2 : 1,
          borderColor: accountCurrent ? theme.colors.focus : theme.colors.cardBorder,
          backgroundColor: theme.colors.surface200,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Icon name="person" size={24} color={accountCurrent ? theme.colors.focus : theme.colors.ink} />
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
  if (typing) return null;
  return (
    <Raised
      radius={NAV_HEIGHT / 2}
      style={{
        position: 'absolute',
        left: insets.left + NAV_GAP,
        right: insets.right + NAV_GAP,
        bottom: insets.bottom + NAV_GAP,
        minHeight: NAV_HEIGHT,
        borderWidth: 1,
      }}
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
              borderRadius: NAV_HEIGHT / 2,
              borderWidth: 1,
              borderColor: item.current ? theme.colors.focus : 'transparent',
              overflow: 'hidden',
              opacity: pressed ? 0.7 : 1,
            })}
          >
            {item.current ? (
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

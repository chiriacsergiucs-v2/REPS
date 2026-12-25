import { View } from 'react-native';
import { useAnnounce } from './a11y.ts';
import { AppText } from './AppText.tsx';
import { Button } from './Button.tsx';
import { Icon, type IconName } from './Icon.tsx';
import { KitStateView, READY, type KitState } from './KitState.tsx';
import { Surface } from './Surface.tsx';
import { useTheme } from './theme.tsx';

export type BannerProps = {
  tone: 'info' | 'warn' | 'ok' | 'error';
  text: string;
  action?: { label: string; onPress: () => void };
  dismiss?: { label: string; onPress: () => void };
  state?: KitState;
  disabled?: boolean;
};

// Same shape per tone as the web Banner (apps/web/src/ui-kit/Banner.tsx), so the tone never rests on colour alone
// (WCAG 1.4.1).
const TONE_ICON: Record<BannerProps['tone'], IconName> = { info: 'info', warn: 'alert', ok: 'check', error: 'close' };

/**
 * CMP-222 Banner (Task 754): a polite notice inside a card or section, with one optional action and a dismiss button.
 * StatusBanner stays the app shell's notice (offline, expired); the text says what happened, the tone only adds colour.
 */
export function Banner({ tone, text, action, dismiss, state = READY, disabled = false }: BannerProps) {
  const theme = useTheme();
  // `ok` is the brand on dark and 3:1 or more on light; fresh is not on light (WCAG 1.4.11).
  const edges = {
    ok: theme.colors.ok,
    info: theme.scheme === 'light' ? theme.colors.controlBorder : theme.colors.fresh,
    warn: theme.colors.accent,
    error: theme.colors.error,
  };
  const edge = edges[tone];
  // The icon colour matches the edge colour above, as a token name (`ColorName`).
  const iconColor =
    tone === 'warn' ? 'accent' : tone === 'info' ? (theme.scheme === 'light' ? 'controlBorder' : 'fresh') : tone;
  useAnnounce(state.kind === 'ready' ? text : null);
  return (
    <View accessibilityLiveRegion="polite">
      <Surface
        radius="md"
        borderColor={edge}
        style={{ padding: theme.spacing.space2, paddingHorizontal: theme.spacing.space4, gap: theme.spacing.space2 }}
      >
        {state.kind === 'ready' ? (
          <>
            <View style={{ flexDirection: 'row', gap: theme.spacing.space2 }}>
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Icon name={TONE_ICON[tone]} size={20} color={iconColor} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="caption">{text}</AppText>
              </View>
            </View>
            {action || dismiss ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}>
                {action ? (
                  <Button label={action.label} variant="secondary" disabled={disabled} onPress={action.onPress} />
                ) : null}
                {dismiss ? (
                  <Button label={dismiss.label} variant="secondary" disabled={disabled} onPress={dismiss.onPress} />
                ) : null}
              </View>
            ) : null}
          </>
        ) : (
          <KitStateView state={state} />
        )}
      </Surface>
    </View>
  );
}

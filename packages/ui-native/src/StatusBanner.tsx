import { View } from 'react-native';
import { Surface } from './Surface.tsx';
import { AppText } from './AppText.tsx';
import { Icon } from './Icon.tsx';
import { useAnnounce } from './a11y.ts';
import { useTheme } from './theme.tsx';

export type StatusBannerProps = {
  /** Already translated message. */
  message: string;
  tone?: 'info' | 'error';
};

/** A banner for a state the user should notice; read out by screen readers when it appears. */
export function StatusBanner({ message, tone = 'info' }: StatusBannerProps) {
  const theme = useTheme();
  useAnnounce(message);
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Surface
        radius="md"
        borderColor={tone === 'error' ? theme.colors.error : undefined}
        style={{
          flexDirection: 'row',
          gap: theme.spacing.space2,
          padding: theme.spacing.space2,
          paddingHorizontal: theme.spacing.space4,
        }}
      >
        {/* The icon tells the tones apart without colour; the message itself is what is read out. */}
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Icon name={tone === 'error' ? 'alert' : 'info'} size={20} color={tone === 'error' ? 'error' : 'muted'} />
        </View>
        <View style={{ flex: 1 }}>
          <AppText variant="caption">{message}</AppText>
        </View>
      </Surface>
    </View>
  );
}

/** The banner for a device with no connection (D-317); the caller passes `t('banner.offline')`. */
export function OfflineBanner({ message }: { message: string }) {
  return <StatusBanner message={message} />;
}

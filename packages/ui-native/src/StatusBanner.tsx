import { View } from 'react-native';
import { Surface } from './Surface.tsx';
import { AppText } from './AppText.tsx';
import { useTheme } from './theme.tsx';

export type StatusBannerProps = {
  /** Already translated message. */
  message: string;
  tone?: 'info' | 'error';
};

/** A banner for a state the user should notice; read out by screen readers when it appears. */
export function StatusBanner({ message, tone = 'info' }: StatusBannerProps) {
  const theme = useTheme();
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Surface
        radius="md"
        borderColor={tone === 'error' ? theme.colors.accent : undefined}
        style={{ padding: theme.spacing.space2, paddingHorizontal: theme.spacing.space4 }}
      >
        <AppText variant="caption">{message}</AppText>
      </Surface>
    </View>
  );
}

/** The banner for a device with no connection (D-317); the caller passes `t('banner.offline')`. */
export function OfflineBanner({ message }: { message: string }) {
  return <StatusBanner message={message} />;
}

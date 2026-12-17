// The retry block of a failed read (the native counterpart of the web's RetryBlock).
import { t } from '@ritm/i18n';
import { AppText, Button, useTheme } from '@ritm/ui-native';
import { View } from 'react-native';

export function RetryBlock({ onRetry, text }: { onRetry: () => void; text?: string }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <AppText accessibilityRole="alert">{text ?? t('error.generic')}</AppText>
      <Button label={t('action.retry')} variant="secondary" onPress={onRetry} />
    </View>
  );
}

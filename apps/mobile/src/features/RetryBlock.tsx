// The retry block of a failed read (the native counterpart of the web's RetryBlock).
import { t } from '@reps/i18n';
import { AppText, Button, useTheme } from '@reps/ui-native';
import { View } from 'react-native';
import { readFailureText } from './read-failure.ts';

/** `error` is the failed read's value: a cut read shows its own message (Task 783); `text` overrides both. */
export function RetryBlock({ onRetry, text, error }: { onRetry: () => void; text?: string; error?: { kind: string } }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <AppText accessibilityRole="alert">{text ?? readFailureText(error)}</AppText>
      <Button label={t('action.retry')} variant="secondary" onPress={onRetry} />
    </View>
  );
}

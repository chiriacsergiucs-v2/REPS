// The retry block of a failed read (the native counterpart of the web's RetryBlock).
import { t } from '@reps/i18n';
import { Button, StatusBanner, useTheme } from '@reps/ui-native';
import { tWidgets } from '@reps/i18n/widgets';
import { useContext } from 'react';
import { View } from 'react-native';
import { readFailureText } from './read-failure.ts';
import { WidgetContext } from './widget-context.ts';

/** `error` is the failed read's value: a cut read shows its own message (Task 783); `text` overrides both. */
export function RetryBlock({ onRetry, text, error }: { onRetry: () => void; text?: string; error?: { kind: string } }) {
  const theme = useTheme();
  const widget = useContext(WidgetContext);
  const retry = t('action.retry');
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <StatusBanner tone="error" message={text ?? readFailureText(error)} />
      <Button
        label={retry}
        {...(widget
          ? { accessibilityLabel: tWidgets('dashboard.action', { action: retry, widget: widget.name }) }
          : {})}
        variant="secondary"
        onPress={onRetry}
      />
    </View>
  );
}

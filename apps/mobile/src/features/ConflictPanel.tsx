// A save that found a newer version (BR-020), on the entry, session and activity screens: what is stored now and what the
// person typed (the caller's lines), then apply mine again or drop it.
import { t } from '@reps/i18n';
import { Button, StatusBanner, useTheme } from '@reps/ui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

export function ConflictPanel({
  children,
  onReapply,
  onDrop,
  disabled = false,
}: {
  children: ReactNode;
  onReapply: () => void;
  onDrop: () => void;
  disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <StatusBanner tone="error" message={t('conflict.title')} />
      {children}
      <Button variant="secondary" label={t('conflict.reapply')} disabled={disabled} onPress={onReapply} />
      <Button variant="secondary" label={t('conflict.drop')} disabled={disabled} onPress={onDrop} />
    </View>
  );
}

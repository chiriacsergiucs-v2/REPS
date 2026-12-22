// A headed block of the overview screens.
import { AppText, useTheme } from '@reps/ui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

export function Part({ heading, children }: { heading: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <AppText accessibilityRole="header">{heading}</AppText>
      {children}
    </View>
  );
}

import { View } from 'react-native';
import { AppText } from './AppText.tsx';
import { useTheme } from './theme.tsx';

/**
 * Error text under a field: ink text, readable on every theme (accent is not for body text, Task 818), marked by an
 * accent rule on its left so an error still stands out by colour.
 */
export function ErrorCaption({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <View style={{ borderLeftWidth: 2, borderLeftColor: theme.colors.accent, paddingLeft: theme.spacing.space2 }}>
      <AppText variant="caption" color="ink">
        {text}
      </AppText>
    </View>
  );
}

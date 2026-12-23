import { View } from 'react-native';
import { useAnnounce } from './a11y.ts';
import { AppText } from './AppText.tsx';
import { useTheme } from './theme.tsx';

/**
 * Error text under a field: ink text, readable on every theme (accent is not for body text, Task 818), marked by an
 * error-colour rule on its left so an error still stands out by colour. It is announced when it appears, on both platforms.
 */
export function ErrorCaption({ text }: { text: string }) {
  const theme = useTheme();
  useAnnounce(text, { everywhere: true });
  return (
    <View style={{ borderLeftWidth: 2, borderLeftColor: theme.colors.error, paddingLeft: theme.spacing.space2 }}>
      <AppText variant="caption" color="ink">
        {text}
      </AppText>
    </View>
  );
}

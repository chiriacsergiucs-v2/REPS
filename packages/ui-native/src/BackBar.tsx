// The top bar of a pushed screen (ADR-062): the one "Înapoi" arrow, the logo and the account button. A screen draws its
// own BackControl, so the arrow keeps that screen's own way back; without a provider it is the text button.
import { createContext, useContext } from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from './AppText.tsx';
import { Icon, type IconName } from './Icon.tsx';
import { notePress } from './modal-focus.ts';
import { MIN_TARGET } from './target.ts';
import { TextButton } from './TextButton.tsx';
import { useTheme } from './theme.tsx';

export type BackBarValue = {
  /** Already translated texts. */
  wordmark: string;
  accountLabel: string;
  onAccount: () => void;
};

export const BackBarContext = createContext<BackBarValue | null>(null);

function RoundButton({
  icon,
  label,
  onPress,
  tinted = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  /** The account button: a blue tint with a blue glyph; the back arrow is dark and bare. */
  tinted?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={(event) => {
        notePress(event);
        onPress();
      }}
      style={({ pressed }) => ({
        width: MIN_TARGET,
        height: MIN_TARGET,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: MIN_TARGET / 2,
        backgroundColor: tinted ? `${theme.colors.brand}24` : 'transparent',
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Icon name={icon} size={24} color={tinted ? theme.colors.focus : theme.colors.ink} />
    </Pressable>
  );
}

/** The one in-app "Înapoi" control (UI-D22). */
export function BackControl({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  const bar = useContext(BackBarContext);
  if (!bar) return <TextButton label={label} icon="chevron-left" tone="ink" onPress={onPress} />;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space2 }}>
      <RoundButton icon="chevron-left" label={label} onPress={onPress} />
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space2 }}>
        <Icon name="dumbbell" size={24} color={theme.colors.brand} />
        <AppText size={22} weight="800" color="brand" maxFontSizeMultiplier={1.3}>
          {bar.wordmark}
        </AppText>
      </View>
      <RoundButton icon="person" label={bar.accountLabel} onPress={bar.onAccount} tinted />
    </View>
  );
}

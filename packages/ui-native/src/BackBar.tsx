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

function RoundButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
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
        borderWidth: 1,
        borderColor: theme.colors.cardBorder,
        backgroundColor: theme.colors.surface200,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Icon name={icon} size={24} color={theme.colors.ink} />
    </Pressable>
  );
}

/** The one in-app "Înapoi" control (UI-D22). */
export function BackControl({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  const bar = useContext(BackBarContext);
  if (!bar) return <TextButton label={label} icon="chevron-left" tone="ink" onPress={onPress} />;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <RoundButton icon="chevron-left" label={label} onPress={onPress} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space2 }}>
        <Icon name="dumbbell" size={24} color={theme.colors.brand} />
        <AppText size={22} weight="800" maxFontSizeMultiplier={1.3}>
          {bar.wordmark}
        </AppText>
      </View>
      <RoundButton icon="person" label={bar.accountLabel} onPress={bar.onAccount} />
    </View>
  );
}

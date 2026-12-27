import { Pressable, View } from 'react-native';
import { AppText } from './AppText.tsx';
import { KitStateView, READY, type KitState } from './KitState.tsx';
import { notePress } from './modal-focus.ts';
import { useTheme } from './theme.tsx';
import { MIN_TARGET } from './target.ts';

export type ChipProps = {
  text: string;
  selected?: boolean;
  onPress?: () => void;
  state?: KitState;
  disabled?: boolean;
};

/** CMP-219 Chip (Task 754): a pill for a filter, a streak or a choice; a selected chip shows a check, not colour alone. */
export function Chip({ text, selected, onPress, state = READY, disabled = false }: ChipProps) {
  const theme = useTheme();
  if (state.kind !== 'ready') return <KitStateView state={state} />;
  const on = selected === true;
  const pill = (
    <View
      style={{
        minHeight: MIN_TARGET,
        justifyContent: 'center',
        paddingHorizontal: theme.spacing.space4,
        borderRadius: theme.radius.pill,
        borderWidth: 1,
        borderColor: on ? theme.colors.brand : theme.colors.cardBorder,
        backgroundColor: on ? theme.colors.brand : theme.colors.surface200,
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <AppText weight="600" color={on ? 'brandInk' : 'ink'}>
        {on ? ['✓', text].join(' ') : text}
      </AppText>
    </View>
  );
  if (!onPress) return pill;
  return (
    <Pressable
      // In a half-width card a long label wraps instead of leaving the card.
      style={({ pressed }) => ({ maxWidth: '100%', opacity: pressed && !disabled ? 0.8 : 1 })}
      accessibilityRole="button"
      accessibilityLabel={text}
      accessibilityState={{ disabled, ...(selected === undefined ? {} : { selected }) }}
      onPress={(event) => {
        if (disabled) return;
        notePress(event);
        onPress();
      }}
    >
      {pill}
    </Pressable>
  );
}

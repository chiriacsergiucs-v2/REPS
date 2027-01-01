import type { ReactNode } from 'react';
import { View } from 'react-native';
import { AppText } from './AppText.tsx';
import { KitStateView, READY, type KitState } from './KitState.tsx';
import { Surface } from './Surface.tsx';
import { useTheme } from './theme.tsx';

export type CardProps = {
  /** Already translated title; read as a header. */
  title?: string;
  /** Kept for the same props as the web kit; native headers have no level. */
  headingLevel?: 2 | 3;
  state?: KitState;
  disabled?: boolean;
  disabledReason?: string;
  action?: ReactNode;
  children?: ReactNode;
};

/** CMP-216 Card (Task 754): a Surface with an optional header, whose body is replaced by its loading, empty or error state. */
export function Card({ title, state = READY, disabled = false, disabledReason, action, children }: CardProps) {
  const theme = useTheme();
  return (
    <Surface style={{ padding: theme.spacing.space4 + theme.spacing.space1, gap: theme.spacing.space2 }}>
      {title || action ? (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: theme.spacing.space2,
          }}
        >
          {title ? (
            <AppText accessibilityRole="header" size={18}>
              {title}
            </AppText>
          ) : null}
          {action}
        </View>
      ) : null}
      <View
        pointerEvents={disabled ? 'none' : 'auto'}
        style={{ opacity: disabled ? 0.55 : 1, gap: theme.spacing.space2 }}
      >
        {state.kind === 'ready' ? children : <KitStateView state={state} />}
      </View>
      {disabled && disabledReason ? (
        <AppText variant="caption" color="muted">
          {disabledReason}
        </AppText>
      ) : null}
    </Surface>
  );
}

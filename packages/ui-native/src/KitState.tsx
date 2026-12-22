// The shared state of the dashboard components (Task 754, ADR-033): the same shape as the web kit's
// `apps/web/src/ui-kit/KitState.tsx`, so a widget passes the same props to either kit. Every text arrives translated.
import { View } from 'react-native';
import { useAnnounce } from './a11y.ts';
import { AppText } from './AppText.tsx';
import { Button } from './Button.tsx';
import { Loading } from './Loading.tsx';
import { useTheme } from './theme.tsx';

export type KitState =
  | { kind: 'ready' }
  | { kind: 'loading'; label: string }
  | { kind: 'empty'; text: string }
  | { kind: 'error'; text: string; retryLabel: string; onRetry: () => void };

export const READY: KitState = { kind: 'ready' };

/** The loading, empty or error body of a component; null when the state is ready. */
export function KitStateView({ state }: { state: KitState }) {
  const theme = useTheme();
  useAnnounce(state.kind === 'error' ? state.text : null);
  switch (state.kind) {
    case 'ready':
      return null;
    case 'loading':
      return <Loading label={state.label} />;
    case 'empty':
      return (
        <AppText variant="caption" color="muted">
          {state.text}
        </AppText>
      );
    case 'error':
      return (
        <View accessibilityLiveRegion="polite" style={{ gap: theme.spacing.space2, alignItems: 'flex-start' }}>
          <AppText variant="caption" color="muted">
            {state.text}
          </AppText>
          <Button label={state.retryLabel} variant="secondary" onPress={state.onRetry} />
        </View>
      );
  }
}

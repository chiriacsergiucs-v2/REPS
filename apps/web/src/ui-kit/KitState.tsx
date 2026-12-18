// The shared state of the dashboard components CMP-216..CMP-222 (Task 754, ADR-033): one shape in the web kit and the
// native kit (`packages/ui-native/src/KitState.tsx`), so a widget passes the same props to either. Every text arrives
// already translated; the kit adds none of its own.
import type { ReactElement } from 'react';
import { Button } from './Button.tsx';
import { EmptyState, LoadingState } from './States.tsx';

export type KitState =
  | { kind: 'ready' }
  | { kind: 'loading'; label: string }
  | { kind: 'empty'; text: string }
  | { kind: 'error'; text: string; retryLabel: string; onRetry: () => void };

export const READY: KitState = { kind: 'ready' };

/** The loading, empty or error body of a component; null when the state is ready. */
export function KitStateView({ state, rows = 2 }: { state: KitState; rows?: number }): ReactElement | null {
  switch (state.kind) {
    case 'ready':
      return null;
    case 'loading':
      return <LoadingState rows={rows} label={state.label} />;
    case 'empty':
      return <EmptyState text={state.text} />;
    case 'error':
      return (
        <div className="kit-error" role="status">
          <p className="kit-error__text">{state.text}</p>
          <Button variant="secondary" onPress={state.onRetry}>
            {state.retryLabel}
          </Button>
        </div>
      );
  }
}

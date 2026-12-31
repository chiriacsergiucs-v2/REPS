// CMP-006 RouteErrorBoundary: a render fault in a route shows k:error.generic with "Încearcă din nou", which resets
// the boundary; the navigation stays usable (navigation.md §10). CMP-214 WidgetFrame reuses it around each widget
// (F-098, AC-F098-06), with its own class, so a failing widget leaves the others usable.
import { Component, type ReactNode } from 'react';
import { t } from '@reps/i18n';
import { logUnexpected } from '@reps/shared/logger';
import { retryFailedRoutes } from './lazy-route.tsx';
import { ReadError } from '../ui-kit/index.ts';

type Props = { children: ReactNode; resetKey: string; className?: string };
type State = { failed: boolean; resetKey: string };

export class RouteErrorBoundary extends Component<Props, State> {
  override state: State = { failed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.resetKey === state.resetKey ? null : { failed: false, resetKey: props.resetKey };
  }

  override componentDidCatch(): void {
    // The fallback is committed: a chunk that failed to load may be asked for again.
    retryFailedRoutes();
    // A fixed source and code only, never the error or its payload (QG-05).
    logUnexpected({ source: 'route_boundary', code: 'render_fault' });
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <div className={this.props.className ?? 'screen'}>
        <ReadError text={t('error.generic')} onRetry={() => this.setState({ failed: false })} />
      </div>
    );
  }
}

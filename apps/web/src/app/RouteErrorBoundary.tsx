// CMP-006 RouteErrorBoundary: a render fault in a route shows k:error.generic with "Încearcă din nou", which resets
// the boundary; the navigation stays usable (navigation.md §10).
import { Component, type ReactNode } from 'react';
import { t } from '../platform/i18n/index.ts';

type Props = { children: ReactNode; resetKey: string };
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
    // The error-kind logger arrives with WP-071 (QG-05); nothing is logged before it exists.
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="screen" role="alert">
        <p>{t('error.generic')}</p>
        <button type="button" className="btn btn--secondary" onClick={() => this.setState({ failed: false })}>
          <span className="btn__label">{t('action.retry')}</span>
        </button>
      </div>
    );
  }
}

// CMP-214 WidgetFrame (components.md §3; F-098, ADR-033, Task 757): a `section` named by its title, with an error
// boundary of its own, so a widget that fails to render shows `k:error.generic` with "Încearcă din nou" and the other
// widgets stay usable (AC-F098-06). A widget whose read fails shows its own error and retry inside its content (SCR-010
// States). The edit toolbar (Move up, Move down, Size, Configure, Remove) comes with edit mode (Task 758).
import { Component, useId, type ReactElement, type ReactNode } from 'react';
import { t } from '@reps/i18n';
import type { WidgetSize } from '@reps/shared/dashboard';

type BoundaryProps = { children: ReactNode };
type BoundaryState = { failed: boolean; attempt: number };

class WidgetBoundary extends Component<BoundaryProps, BoundaryState> {
  override state: BoundaryState = { failed: false, attempt: 0 };

  static getDerivedStateFromError(): Partial<BoundaryState> {
    return { failed: true };
  }

  override componentDidCatch(): void {
    // Nothing is logged: the error-kind logger arrives with WP-071 (QG-05), as in CMP-006.
  }

  override render(): ReactNode {
    if (!this.state.failed) return <WidgetBody key={this.state.attempt}>{this.props.children}</WidgetBody>;
    return (
      <div role="alert">
        <p>{t('error.generic')}</p>
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => this.setState((s) => ({ failed: false, attempt: s.attempt + 1 }))}
        >
          <span className="btn__label">{t('action.retry')}</span>
        </button>
      </div>
    );
  }
}

/** Remounted on retry, so the widget's own reads start again. */
function WidgetBody({ children }: { children: ReactNode }): ReactElement {
  return <>{children}</>;
}

export function WidgetFrame({
  title,
  size,
  children,
}: {
  title: string;
  size: WidgetSize;
  children: ReactNode;
}): ReactElement {
  const id = useId();
  return (
    <section className={['widget', `widget--${size}`].join(' ')} aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <WidgetBoundary>{children}</WidgetBoundary>
    </section>
  );
}

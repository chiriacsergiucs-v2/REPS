// An optional part of a screen loaded on demand in its own chunk. A chunk that fails to load is caught here, so the rest of
// the screen stays; "Încearcă din nou" asks for it again, for every section that failed. React keeps a rejected `lazy`,
// so a new one is made after a failure.
import { Component, lazy, Suspense, type ComponentType, type ReactElement, type ReactNode } from 'react';
import { t } from '@reps/i18n';
import { ReadError } from './ReadError.tsx';

/** The resets of the sections now showing their error: one retry brings back all of them (they may share a chunk). */
const broken = new Set<() => void>();

class SectionBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  private readonly reset = () => this.setState({ failed: false });
  override componentDidCatch(): void {
    this.props.onError();
    broken.add(this.reset);
  }
  override componentWillUnmount(): void {
    broken.delete(this.reset);
  }
  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <ReadError
        text={t('error.generic')}
        onRetry={() => {
          const resets = [...broken];
          broken.clear();
          for (const reset of resets) reset();
        }}
      />
    );
  }
}

export function lazySection<P extends object>(load: () => Promise<ComponentType<P>>): (props: P) => ReactElement {
  let rejected = false;
  const make = () =>
    lazy(() =>
      load().then(
        (component) => ({ default: component }),
        (error: unknown) => {
          rejected = true;
          throw error;
        },
      ),
    );
  let Loaded = make();
  // Only a failed load needs a new one: replacing a loaded component would remount its other copies.
  const renew = () => {
    if (!rejected) return;
    rejected = false;
    Loaded = make();
  };
  // Reads `Loaded` when it renders: an element made before the failure would keep the rejected one.
  const Current = (props: P): ReactElement => <Loaded {...props} />;
  return function Section(props: P): ReactElement {
    return (
      <SectionBoundary onError={renew}>
        <Suspense fallback={null}>
          <Current {...props} />
        </Suspense>
      </SectionBoundary>
    );
  };
}

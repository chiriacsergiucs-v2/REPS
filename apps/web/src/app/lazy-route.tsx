// A route component loaded on demand in its own chunk (G-092). Like React's `lazy`, it suspends until its chunk has
// loaded; unlike it, `preload` can load the chunk ahead of the first render, after which it renders without suspending.
// A chunk that fails to load throws to the route's RouteErrorBoundary; the next render tries again.
import { use, type ComponentType, type ReactElement } from 'react';

export type LazyRoute<P> = ((props: P) => ReactElement) & { preload: () => Promise<unknown> };

export function lazyRoute<P extends object>(load: () => Promise<ComponentType<P>>): LazyRoute<P> {
  let loaded: ComponentType<P> | null = null;
  let pending: Promise<ComponentType<P>> | null = null;
  const start = () =>
    (pending ??= load().then(
      (component) => (loaded = component),
      (error: unknown) => {
        pending = null;
        throw error;
      },
    ));
  // Once a render has suspended, React expects `use` again when it replays it; it answers a settled promise at once.
  let suspended = false;
  function Route(props: P): ReactElement {
    let Component = loaded;
    if (!Component || suspended) {
      suspended = true;
      Component = use(start());
    }
    return <Component {...props} />;
  }
  return Object.assign(Route, { preload: start });
}

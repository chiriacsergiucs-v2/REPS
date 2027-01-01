// A route component loaded on demand in its own chunk (G-092). Like React's `lazy`, it suspends until its chunk has
// loaded; unlike it, `preload` can load the chunk ahead of the first render, after which it renders without suspending.
// A chunk that fails to load throws to the route's RouteErrorBoundary. The rejected promise is kept until that boundary
// has caught it (`retryFailedRoutes`): dropped earlier, each replay of the render would load again, without end.
import { use, type ComponentType, type ReactElement } from 'react';

export type LazyRoute<P> = ((props: P) => ReactElement) & { preload: () => Promise<unknown> };

const failed = new Set<() => void>();

/** Registers another failed load to be forgotten with the chunks. */
export function forgetOnRetry(forget: () => void): void {
  failed.add(forget);
}

/** Forgets the chunks that failed to load, so the next render (the boundary's Retry, another screen) loads again. */
export function retryFailedRoutes(): void {
  for (const forget of failed) forget();
  failed.clear();
}

export function lazyRoute<P extends object>(load: () => Promise<ComponentType<P>>): LazyRoute<P> {
  let loaded: ComponentType<P> | null = null;
  let pending: Promise<ComponentType<P>> | null = null;
  const forget = () => {
    pending = null;
  };
  const start = () =>
    (pending ??= load().then(
      (component) => (loaded = component),
      (error: unknown) => {
        failed.add(forget);
        throw error;
      },
    ));
  // An explicit preload tries a failed chunk again.
  const preload = () => {
    if (failed.delete(forget)) forget();
    return start();
  };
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
  return Object.assign(Route, { preload });
}

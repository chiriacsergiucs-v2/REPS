// CMP-005 RouteGuard: signed-out visitors on a signed-in route go to sign-in with `next`; signed-in visitors on a
// signed-out route go to the journal; a `public` route renders for everyone and every route is signed-in unless it says
// otherwise (Task 426); a route whose feature is not enabled renders SCR-003. No capability is checked
// (UI-D01 as revised, RV3-009).
import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { ENABLED_FEATURES, type FeatureId } from './features.ts';
import { NotFound } from './NotFound.tsx';
import type { RouteDef } from './route-def.ts';
import { PATHS, screenKey } from './routes.ts';
import { useRouter } from './router.tsx';
import { useServices } from './services.tsx';

export interface RouteGuardProps {
  /** Defaults to `signedIn`: deny by default. */
  auth?: RouteDef['auth'];
  features: ReadonlyArray<FeatureId>;
  children: ReactNode;
  /** The enabled features; defaults to this build's list (tests pass their own). */
  enabled?: ReadonlyArray<FeatureId>;
}

export function RouteGuard({
  auth = 'signedIn',
  features,
  children,
  enabled = ENABLED_FEATURES,
}: RouteGuardProps): ReactElement | null {
  const { account } = useServices();
  const { path, search, navigate } = useRouter();
  const featureOn = features.every((id) => enabled.includes(id));
  // Redirect only from the screen this guard was mounted for: after a redirect the guard never fires again.
  const shown = screenKey(path);
  const [guarded] = useState(shown);
  const redirect =
    !featureOn || shown !== guarded
      ? null
      : auth === 'signedIn' && !account
        ? `${PATHS.signIn}?next=${encodeURIComponent(`${path}${search}`)}`
        : auth === 'signedOut' && account
          ? PATHS.journal
          : null;

  useEffect(() => {
    if (redirect) navigate(redirect, { replace: true });
  }, [redirect, navigate]);

  if (!featureOn) return <NotFound />;
  if (redirect || shown !== guarded) return null;
  return <>{children}</>;
}

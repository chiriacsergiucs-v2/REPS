// Dev-only demo routes /user and /trainer (no sign-in screen). Specified for the local preview: the owner opens
// http://localhost:5173/REPS/user or /REPS/trainer and the app runs as the seeded demo athlete or trainer.
//
// How: the Vite dev server answers those two paths, signs the demo account in against the LOCAL backend with the
// password grant (the demo password is fake and lives only here and in supabase/demo/seed.sql), and redirects to the
// role's landing screen with the session in the URL fragment. The app already takes a session from the fragment at
// launch (`captureLaunchLink` in packages/backend, run by platform/setup.ts, the email-link path), so nothing about sign-in changes in the client and
// every read and write still runs as that user under row-level security (F-003, ADR-009, QG-13).
//
// Gates: `apply: 'serve'` means the plugin does not exist in `vite build`, so no production artifact has these routes
// or the password (QG-12); and it refuses any backend that is not on this machine, so it can never sign in to a hosted
// database (the demo accounts are only ever seeded locally by `pnpm demo:seed`).
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

/** Fake, public, local-stack only. Must equal the password hashed in supabase/demo/seed.sql. */
const DEMO_PASSWORD = 'ritm-demo-only';

export const DEMO_ROLES = {
  user: { email: 'atlet@demo.ritm.test', landing: 'jurnal' },
  trainer: { email: 'antrenor@demo.ritm.test', landing: 'conexiuni' },
} as const;
export type DemoRole = keyof typeof DEMO_ROLES;

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

/** The role a request path names under the base (`/REPS/user`, trailing slash allowed), else null. */
export function roleOfPath(pathname: string, base: string): DemoRole | null {
  if (!pathname.startsWith(base)) return null;
  const rest = pathname.slice(base.length).replace(/\/+$/, '');
  return rest === 'user' || rest === 'trainer' ? rest : null;
}

/** True when the backend URL points at this machine, the only place the demo accounts exist. */
export function isLocalBackend(url: string | undefined): boolean {
  if (!url) return false;
  try {
    return LOCAL_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

function plain(res: ServerResponse, status: number, text: string): void {
  res.statusCode = status;
  res.setHeader('content-type', 'text/plain; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(text);
}

type Tokens = { access_token: string; refresh_token: string };

async function signIn(backend: string, key: string, email: string): Promise<Tokens | null> {
  const answer = await fetch(`${new URL(backend).origin}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: key, 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: DEMO_PASSWORD }),
  });
  if (!answer.ok) return null;
  const body = (await answer.json()) as Partial<Tokens>;
  return typeof body.access_token === 'string' && typeof body.refresh_token === 'string'
    ? { access_token: body.access_token, refresh_token: body.refresh_token }
    : null;
}

const UNAVAILABLE =
  'Demo indisponibil: porniți stack-ul local (pnpm exec supabase start), rulați pnpm demo:seed, apoi pnpm demo.';

export function demoRoutes(): Plugin {
  return {
    name: 'ritm-demo-routes',
    apply: 'serve',
    configureServer(server) {
      const base = server.config.base.endsWith('/') ? server.config.base : `${server.config.base}/`;
      const backend = server.config.env.VITE_BACKEND_URL as string | undefined;
      const key = server.config.env.VITE_BACKEND_PUBLISHABLE_KEY as string | undefined;
      server.middlewares.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const role = req.method === 'GET' ? roleOfPath((req.url ?? '').split('?')[0] ?? '', base) : null;
        if (!role) return next();
        if (!backend || !key || !isLocalBackend(backend)) return plain(res, 503, UNAVAILABLE);
        const { email, landing } = DEMO_ROLES[role];
        signIn(backend, key, email)
          .then((tokens) => {
            if (!tokens) return plain(res, 503, UNAVAILABLE);
            const fragment = new URLSearchParams(tokens).toString();
            res.statusCode = 302;
            res.setHeader('cache-control', 'no-store');
            res.setHeader('location', `${base}${landing}#${fragment}`);
            res.end();
          })
          .catch(() => plain(res, 503, UNAVAILABLE));
      });
    },
  };
}

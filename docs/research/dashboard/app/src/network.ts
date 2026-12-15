// The dashboard's one network door (D-WS-59, WS-AC-04-05): every request lives here, enforced by ESLint and
// tests/architecture/dashboard-network.test.ts, as EN-5 does for src/platform/backend. The dashboard reads only the
// datasets published next to it; it has no backend.

/** A published dataset next to the app (same origin, under the build's base path). */
export async function getDataset(file: string): Promise<unknown> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${file}`);
  if (!res.ok) throw new Error(`${file} ${res.status}`);
  return res.json() as Promise<unknown>;
}

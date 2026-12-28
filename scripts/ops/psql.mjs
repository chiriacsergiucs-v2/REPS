// One way for the import scripts to reach the database. The connection string never becomes an argument, which `ps`
// shows to other users of the machine: as in pre-migration-dump.sh, psql gets host, port, user and database through
// PG* variables and the password through a temporary PGPASSFILE (mode 600, removed afterwards).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export class ImportError extends Error {}

const URL_FORM =
  /^postgres(?:ql)?:\/\/([^:@/]+)(?::([^@]*))?@(\[[^\]]+\]|[^:/?[]+)(?::(\d+))?(?:\/([^?]*))?(?:\?(.*))?$/;
// The query parameters passed on; another one is refused, so that no connection setting is silently dropped.
const PARAMETERS = {
  sslmode: 'PGSSLMODE',
  sslrootcert: 'PGSSLROOTCERT',
  sslcert: 'PGSSLCERT',
  sslkey: 'PGSSLKEY',
  channel_binding: 'PGCHANNELBINDING',
  connect_timeout: 'PGCONNECT_TIMEOUT',
  application_name: 'PGAPPNAME',
  options: 'PGOPTIONS',
};

/** A postgres:// URL → its PG* variables and password. No error text quotes the URL. */
export function connection(databaseUrl) {
  const match = URL_FORM.exec(databaseUrl);
  if (!match) throw new ImportError('the database URL is not a postgres:// URL with a user and a host');
  const [, user, password = '', host, port = '5432', database = '', query = ''] = match;
  try {
    const env = {
      PGUSER: decodeURIComponent(user),
      PGHOST: decodeURIComponent(host.replace(/^\[|\]$/g, '')),
      PGPORT: port,
    };
    if (database) env.PGDATABASE = decodeURIComponent(database);
    for (const pair of query.split('&').filter(Boolean)) {
      const [key, ...value] = pair.split('=');
      if (!Object.hasOwn(PARAMETERS, key))
        throw new ImportError('the database URL has a query parameter that is not supported');
      env[PARAMETERS[key]] = decodeURIComponent(value.join('='));
    }
    return { env, password: decodeURIComponent(password) };
  } catch (error) {
    if (error instanceof ImportError) throw error;
    throw new ImportError('the database URL has a wrong percent escape');
  }
}

/** Runs `sql` and returns the number it selects. `sqlstate` keeps row values out of error output. */
export function psqlNumber(databaseUrl, sql, timeout = 120_000) {
  const { env: variables, password } = connection(databaseUrl);
  // Inherited settings would win over the URL's.
  const dropped = new Set(['REPS_DB_URL', 'PGPASSWORD', 'PGSERVICE', 'PGHOSTADDR', 'PGDATABASE']);
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !dropped.has(name)));
  Object.assign(env, variables);
  const directory = mkdtempSync(join(tmpdir(), 'reps-pg-'));
  try {
    if (password) {
      const escape = (text) => text.replace(/[\\:]/g, '\\$&');
      const { PGHOST, PGPORT, PGDATABASE, PGUSER } = variables;
      env.PGPASSFILE = join(directory, 'pgpass');
      const fields = [PGHOST, PGPORT, PGDATABASE ?? PGUSER, PGUSER, password];
      writeFileSync(env.PGPASSFILE, `${fields.map(escape).join(':')}\n`, { mode: 0o600 });
    }
    const out = execFileSync('psql', ['-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=sqlstate'], {
      input: sql,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout,
      env,
    });
    return Number(out.trim());
  } catch (error) {
    // The thrown error carries what psql printed, so only its code leaves this function.
    const state = String(error.stderr ?? '').match(/ERROR:\s+([0-9A-Z]{5})/)?.[1];
    throw new ImportError(`the upsert failed (${state ? `SQLSTATE ${state}` : `psql exit ${error.status ?? '?'}`})`);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

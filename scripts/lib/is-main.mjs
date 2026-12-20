// One main-module guard for the scripts (Task 808). `import.meta.url` is percent-encoded and Node resolves the entry
// through realpath, while `process.argv[1]` is the raw path: a checkout under a path with a space, `#`, `%`,
// non-ASCII or a symlink made `import.meta.url === \`file://${process.argv[1]}\`` false, so the check ran nothing
// and exited 0. Compare real file paths instead.
import { realpathSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** True when the module at `metaUrl` (its `import.meta.url`) is the script Node was started with. */
export function isMain(metaUrl) {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return realpathSync(fileURLToPath(metaUrl)) === realpathSync(entry);
  } catch {
    return metaUrl === pathToFileURL(entry).href;
  }
}

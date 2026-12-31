#!/usr/bin/env node
// Secret scan (T-177; QG-12, TH-039): no service key, secret variable or private key pattern in apps/web/src/, packages/, the mobile app's source and config (Task 705) or the build
// output. Only the publishable key and the backend URL are public settings (ADR-015, ADR-021). A negative self-test
// runs first on synthetic fixtures, so a broken scanner cannot pass silently.
// `--tracked` (CI S0) scans every file git tracks, binaries aside; only the exact synthetic fixtures of FIXTURES pass.
// Usage: node scripts/scan-secrets.mjs --tracked | [dir ...] (default: apps/web/src packages apps/web/dist and the mobile app's app/, src/, app.json, app.config.ts and eas.json). Exit 0 = no match.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from './lib/is-main.mjs';

// "service_role" inside a base64 JWT payload, with each of the three base64 alignments.
const SERVICE_ROLE_B64 = ['c2VydmljZV9yb2xl', 'NlcnZpY2Vfcm9sZ', 'zZXJ2aWNlX3JvbG'];

export const PATTERNS = [
  { name: 'private key block', re: /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/ },
  { name: 'service role key name', re: /service[_-]?role[_-]?key/i },
  { name: 'service role JWT', re: new RegExp(`eyJ[\\w-]*\\.[\\w-]*(?:${SERVICE_ROLE_B64.join('|')})[\\w-]*\\.`) },
  { name: 'backend secret key', re: /\bsb_secret_[\w-]{10,}/ },
  { name: 'backend access token', re: /\bsbp_[a-f0-9]{40}\b/ },
  { name: 'secret build variable', re: /\bVITE_[A-Z0-9_]*(?:SECRET|SERVICE|PRIVATE|PASSWORD|TOKEN)[A-Z0-9_]*\b/ },
  { name: 'GitHub token', re: /\b(?:ghp|gho|ghs|ghu|github_pat)_[A-Za-z0-9_]{20,}/ },
  { name: 'AWS access key', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'Postgres URL with password', re: /postgres(?:ql)?:\/\/[^:\s/]+:[^@\s]+@/ },
];

const TEXT = /\.(?:[cm]?[jt]sx?|css|html?|json|webmanifest|svg|txt|map|md)$/;

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

/** Returns `{ file, line, pattern }` for every match in the text files under the given directories. */
export function scan(dirs) {
  const hits = [];
  for (const dir of dirs.filter((d) => existsSync(d))) {
    // A path may name a single file (the mobile app's config files).
    for (const file of (statSync(dir).isDirectory() ? walk(dir) : [dir]).filter((f) => TEXT.test(f))) {
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((text, i) => {
          for (const { name, re } of PATTERNS) if (re.test(text)) hits.push({ file, line: i + 1, pattern: name });
        });
    }
  }
  return hits;
}

// Synthetic secrets the repository holds on purpose: by file, the exact matched text. Any other match in the same file,
// and the same text in another file, still fails.
export const FIXTURES = {
  'scripts/check-mobile.mjs': ['-----BEGIN PRIVATE KEY-----', 'sb_secret_abcdefghijklmnop'],
  'scripts/maestro-check.mjs': ['AKIAABCDEFGHIJKLMNOP'],
  'scripts/scan-secrets.mjs': [
    '-----BEGIN PRIVATE KEY-----',
    '-----BEGIN RSA PRIVATE KEY-----',
    'SERVICE_ROLE_KEY',
    'sb_secret_abcdefghijklmnop',
    ['sbp', '0123456789abcdef0123456789abcdef01234567'].join('_'),
    'AKIAABCDEFGHIJKLMNOP',
    'VITE_SERVICE_KEY',
    'ghp_abcdefghijklmnopqrstuvwxyz0123',
    'postgres://user:pw@',
    'postgres://dump-user:s3cr%3At@',
    'postgresql://user:pass@',
  ],
  'tests/ci/check-mobile.test.ts': ['SERVICE_ROLE_KEY'],
  'tests/ci/pre-migration-dump.test.ts': ['postgres://dump-user:s3cr%3At@'],
  'tests/ci/staging-checks.test.ts': ['postgresql://user:pass@'],
};

/** `{ file, line, pattern }` for every match in the tracked files under `root` that is not a listed fixture. */
export function scanTracked(root = '.') {
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 2 ** 26 })
    .split('\0')
    .filter(Boolean);
  const hits = [];
  let scanned = 0;
  for (const file of files) {
    const path = join(root, file);
    // Deleted in the working tree, or a submodule entry.
    if (!existsSync(path) || !statSync(path).isFile()) continue;
    const content = readFileSync(path);
    if (content.includes(0)) continue;
    scanned += 1;
    const allowed = FIXTURES[file] ?? [];
    content
      .toString('utf8')
      .split('\n')
      .forEach((text, i) => {
        for (const { name, re } of PATTERNS) {
          const found = text.matchAll(new RegExp(re.source, `${re.flags}g`));
          if ([...found].some((m) => !allowed.includes(m[0]))) hits.push({ file, line: i + 1, pattern: name });
        }
      });
  }
  return { hits, scanned };
}

/** The scanner must catch each synthetic secret and pass a clean public setting. */
export function selfTest() {
  const header = Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url');
  const fixtures = [
    '-----BEGIN PRIVATE KEY-----',
    '-----BEGIN RSA PRIVATE KEY-----',
    'SUPABASE_SERVICE_ROLE_KEY=x',
    ...['{"role":"service_role"}', '{"a":"service_role"}', '{"ab":"service_role"}'].map(
      (payload) => `${header}.${Buffer.from(payload).toString('base64url')}.sig`,
    ),
    'sb_secret_abcdefghijklmnop',
    ['sbp', '0123456789abcdef0123456789abcdef01234567'].join('_'),
    'import.meta.env.VITE_SERVICE_KEY',
    'ghp_abcdefghijklmnopqrstuvwxyz0123',
    'AKIAABCDEFGHIJKLMNOP',
    'postgres://user:pw@host:5432/db',
  ];
  const missed = fixtures.filter((text) => !PATTERNS.some(({ re }) => re.test(text)));
  const clean = [
    `${header}.${Buffer.from('{"role":"anon"}').toString('base64url')}.sig`,
    'VITE_BACKEND_URL',
    'sb_publishable_abcdefghijk',
  ];
  const falsePositives = clean.filter((text) => PATTERNS.some(({ re }) => re.test(text)));
  return { missed, falsePositives };
}

if (isMain(import.meta.url)) {
  const { missed, falsePositives } = selfTest();
  if (missed.length || falsePositives.length) {
    console.error('scan-secrets: self-test FAILED', { missed, falsePositives });
    process.exit(2);
  }
  if (process.argv[2] === '--tracked') {
    const { hits, scanned } = scanTracked();
    for (const hit of hits) console.error(`T-177 secret pattern "${hit.pattern}" at ${hit.file}:${hit.line}`);
    console.log(`scan-secrets: self-test pass; ${scanned} tracked files: ${hits.length} match(es)`);
    // No file read is a broken run, not a clean one.
    process.exit(hits.length || !scanned ? 1 : 0);
  }
  const dirs = process.argv.slice(2).length
    ? process.argv.slice(2)
    : [
        'apps/web/src',
        'packages',
        'apps/web/dist',
        'apps/mobile/app',
        'apps/mobile/src',
        'apps/mobile/app.json',
        'apps/mobile/app.config.ts',
        'apps/mobile/eas.json',
      ];
  // A path that is not there is a failure, not an empty scan: a moved or unwritten build output would otherwise pass
  // with 0 matches (Task 781). Run the build first for the default apps/web/dist.
  const missing = dirs.filter((d) => !existsSync(d));
  if (missing.length) {
    console.error(`scan-secrets: path not found: ${missing.join(', ')}`);
    process.exit(2);
  }
  const hits = scan(dirs);
  for (const hit of hits) console.error(`T-177 secret pattern "${hit.pattern}" at ${hit.file}:${hit.line}`);
  console.log(`scan-secrets: self-test pass; ${dirs.join(', ')}: ${hits.length} match(es)`);
  process.exit(hits.length ? 1 : 0);
}

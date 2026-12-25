// T-183 (TH-002; WP-077, ADR-007): the auth configuration file records the sign-in code lifetime, the attempt limit and
// the session length that D-439 and D-440 decided (OPEN-404 closed). The values are upper bounds: the file may be
// stricter, never looser. The staging half (the hosted project matches this file) is a FLOW 11 check through
// docs/runbooks/hosted-auth-settings.md; the bounds the provider cannot express here are gap G-090.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

type Toml = Map<string, Map<string, string>>;

/** Reads the `[section]` and `key = value` lines of the file (comments and arrays are not needed for these keys). */
function parseToml(text: string): Toml {
  const out: Toml = new Map([['', new Map()]]);
  let section = '';
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\s+#.*$/, '').trim();
    if (line === '' || line.startsWith('#')) continue;
    const head = /^\[([^\]]+)\]$/.exec(line);
    if (head?.[1]) {
      section = head[1];
      if (!out.has(section)) out.set(section, new Map());
      continue;
    }
    const kv = /^([A-Za-z0-9_]+)\s*=\s*(.+)$/.exec(line);
    if (kv?.[1] && kv[2]) out.get(section)?.set(kv[1], kv[2].replace(/^"(.*)"$/, '$1'));
  }
  return out;
}

const config = parseToml(readFileSync('supabase/config.toml', 'utf8'));
const value = (section: string, key: string): string | undefined => config.get(section)?.get(key);
const integer = (section: string, key: string): number => {
  const v = value(section, key);
  expect(v, `${section}.${key} is set`).toMatch(/^\d+$/);
  return Number(v);
};
/** A Go duration of hours, minutes and seconds ("720h", "90m") in seconds. */
const duration = (text: string | undefined): number => {
  expect(text, 'a duration is set').toMatch(/^(\d+h)?(\d+m)?(\d+s)?$/);
  const part = (unit: string) => Number(new RegExp(`(\\d+)${unit}`).exec(text ?? '')?.[1] ?? 0);
  return part('h') * 3600 + part('m') * 60 + part('s');
};

describe('T-183 auth configuration (D-439, D-440)', () => {
  test('T-183 D-439 the emailed code is valid for at most 10 minutes', () => {
    const seconds = integer('auth.email', 'otp_expiry');
    expect(seconds).toBeGreaterThan(0);
    expect(seconds).toBeLessThanOrEqual(600);
  });

  test('T-183 D-439 code verifications stay at or below 100 per hour (provider limit per 5 minutes)', () => {
    const per5min = integer('auth.rate_limit', 'token_verifications');
    expect(per5min).toBeGreaterThan(0);
    expect(per5min * 12).toBeLessThanOrEqual(100);
  });

  test('T-183 D-440 a session needs a new sign-in code at most 30 days after sign-in, with no inactivity timeout', () => {
    const timebox = duration(value('auth.sessions', 'timebox'));
    expect(timebox).toBeGreaterThan(0);
    expect(timebox).toBeLessThanOrEqual(30 * 24 * 3600);
    expect(value('auth.sessions', 'inactivity_timeout')).toBeUndefined();
  });

  test('T-183 ADR-007 sign-in is the emailed code only: no anonymous sign-in, no SMS and no second factor', () => {
    expect(value('auth', 'enable_anonymous_sign_ins')).toBe('false');
    expect(value('auth.sms', 'enable_signup')).toBe('false');
    expect(value('auth.mfa.totp', 'enroll_enabled')).toBe('false');
    expect(value('auth.mfa.phone', 'enroll_enabled')).toBe('false');
  });

  test('T-183 ADR-007 no address is confirmed without proof of the mailbox', () => {
    expect(value('auth.email', 'enable_confirmations')).toBe('true');
  });

  test('T-183 the parser reads a looser file as looser (negative self-test)', () => {
    const loose = parseToml('[auth.email]\notp_expiry = 3600 # one hour\n[auth.sessions]\ntimebox = "800h"\n');
    expect(Number(loose.get('auth.email')?.get('otp_expiry'))).toBeGreaterThan(600);
    expect(duration(loose.get('auth.sessions')?.get('timebox'))).toBeGreaterThan(30 * 24 * 3600);
  });
});

// The web app's address as a build setting (Task 722, owner decision 2026-12-17, Question 176): `<origin><base>` of the
// installed web app, e.g. "https://example.org/REPS". The phone builds the invitation link from it (`<root>/invitatie#<token>`,
// the web's format) and recognizes such a link when the system hands it to the app. Never invented: unset means "no link".
// This file imports nothing.

/** A usable root (no trailing slash), null when unset or blank, or the typed error of a malformed value. */
export type WebRootParse = { ok: true; value: string | null } | { ok: false; error: { kind: 'invalid' } };

// https only; a host, an optional port and an optional path. No credentials, query or fragment.
const ROOT =
  /^https:\/\/[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*(:\d{1,5})?(\/[A-Za-z0-9._~-]+)*\/*$/i;

export function parseWebRoot(raw: string | undefined): WebRootParse {
  const value = (raw ?? '').trim();
  if (value === '') return { ok: true, value: null };
  if (!ROOT.test(value)) return { ok: false, error: { kind: 'invalid' } };
  return { ok: true, value: value.replace(/\/+$/, '') };
}

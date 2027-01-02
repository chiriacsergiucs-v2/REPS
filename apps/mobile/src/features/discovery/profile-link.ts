// The shared link of a published profile: the web app's `<root>/antrenor/<profileId>`. It names no account.
import { parseUuid, type Uuid } from '@reps/shared/ids';

export const profileLink = (root: string, profileId: string): string => `${root}/antrenor/${profileId}`;

/** The profile of a pasted link or bare id; null for anything else, the sharing page `/conexiuni/antrenor/…` too. */
export function profileIdFrom(input: string): Uuid | null {
  const text = input.trim();
  const id = parseUuid(/(?<!\/conexiuni)\/antrenor\/([^/?#]*)\/?(?:[?#].*)?$/.exec(text)?.[1] ?? text);
  return id.ok ? id.value : null;
}

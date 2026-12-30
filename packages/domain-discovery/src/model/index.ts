// The trainer profile (Task 498, F-076; ADR-057): what a trainer writes about themselves, and the rules a screen checks
// before it sends. The database checks the same rules and decides who reads and writes (F-003, ADR-009).
import { err, ok, type Result } from '@reps/shared/result';
import type { Invalid } from '@reps/shared/errors';
import type { Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';

/** The texts of a profile, in the order a screen shows them. All are public once the profile is published. */
export const PROFILE_FIELDS = ['name', 'description', 'services', 'conditions', 'availability'] as const;
export type ProfileField = (typeof PROFILE_FIELDS)[number];
/** `name` is typed for this profile; it is never copied from the private display name (owner decision 2026-12-30). */
export type ProfileText = Record<ProfileField, string>;

/** The longest text of each field, in characters; equal to the checks of 20261231430000_discovery_trainer_profiles.sql. */
export const PROFILE_MAX: Readonly<Record<ProfileField, number>> = {
  name: 100,
  description: 2000,
  services: 2000,
  conditions: 2000,
  availability: 2000,
};

/** The owner's own profile, published or not. */
export type TrainerProfile = ProfileText & {
  /** The handle of the profile's link; it names no account. */
  profileId: Uuid;
  published: boolean;
  revision: number;
  updatedAt: Instant;
};

/** A published profile as any signed-in user reads it. */
export type PublishedProfile = ProfileText & { profileId: Uuid };

export type ProfileProblemKey = 'discovery.profile.tooLong' | 'discovery.profile.descriptionRequired';
export type ProfileProblem = Invalid<ProfileField> & {
  code: 'too_long' | 'required';
  messageKey: ProfileProblemKey;
};

export const EMPTY_PROFILE_TEXT: ProfileText = {
  name: '',
  description: '',
  services: '',
  conditions: '',
  availability: '',
};

/** The texts of a profile without its other fields. */
export function profileText({ name, description, services, conditions, availability }: ProfileText): ProfileText {
  return { name, description, services, conditions, availability };
}

/** Characters as the database counts them (code points, not UTF-16 units). */
const lengthOf = (text: string): number => [...text].length;

/**
 * The texts to send, without surrounding white space, or every field that cannot be saved. A text over its limit is
 * refused, never cut (QG-15). Only a published profile needs a description.
 */
export function checkProfile(text: ProfileText, published: boolean): Result<ProfileText, ProfileProblem[]> {
  const trimmed = { ...EMPTY_PROFILE_TEXT };
  const problems: ProfileProblem[] = [];
  for (const field of PROFILE_FIELDS) {
    trimmed[field] = text[field].trim();
    if (lengthOf(trimmed[field]) > PROFILE_MAX[field]) {
      problems.push({ kind: 'invalid', field, code: 'too_long', messageKey: 'discovery.profile.tooLong' });
    } else if (published && field === 'description' && trimmed[field] === '') {
      problems.push({ kind: 'invalid', field, code: 'required', messageKey: 'discovery.profile.descriptionRequired' });
    }
  }
  return problems.length > 0 ? err(problems) : ok(trimmed);
}

/** True when both hold the same texts once surrounding white space is left out. */
export function sameProfileText(a: ProfileText, b: ProfileText): boolean {
  return PROFILE_FIELDS.every((field) => a[field].trim() === b[field].trim());
}

/** The longest inquiry message, in characters; equal to the check of 20261231600100_discovery_inquiries.sql. */
export const INQUIRY_MAX = 2000;
export type InquiryStatus = 'sent' | 'declined' | 'accepted';
/** The state of an accepted inquiry's invitation, as its inquirer reads it. */
export type InquiryInvitation = 'open' | 'expired' | 'accepted' | 'closed';

/** One of the signed-in account's inquiries, sent or received. It names no account. */
export type Inquiry = {
  id: Uuid;
  /** The profile the inquiry was sent to; null when there is none any more. */
  profileId: Uuid | null;
  /** True for the inquirer, false for the trainer. */
  sent: boolean;
  message: string;
  status: InquiryStatus;
  createdAt: Instant;
  /** Null for the trainer and until the inquiry is accepted. */
  invitation: InquiryInvitation | null;
};

export * from './community.ts';
/** The longest format or area, in characters; equal to the checks of 20261231820000_discovery_search_trainers.sql. */
export const SEARCH_TERM_MAX = 100;
/** How a trainer works and where, in their own words (Task 500, F-077): no list of values exists. */
export type SearchTerms = { format: string; area: string };
/** One search result: a published profile and its terms. */
export type FoundProfile = PublishedProfile & SearchTerms;
/** The most profiles one search answers; equal to the limit of discovery_search_trainers. */
export const SEARCH_LIMIT = 100;

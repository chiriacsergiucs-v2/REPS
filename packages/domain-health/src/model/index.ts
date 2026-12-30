// Values of a cycle entry, as the database checks them (20261231440000_health_cycle.sql).
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate, Instant } from '@reps/shared/time';

export const FLOWS = ['spotting', 'light', 'medium', 'heavy'] as const;
export type Flow = (typeof FLOWS)[number];
export const SYMPTOMS = [
  'cramps',
  'headache',
  'bloating',
  'fatigue',
  'mood_change',
  'breast_tenderness',
  'back_pain',
  'acne',
] as const;
export type Symptom = (typeof SYMPTOMS)[number];
/** The parts of the cycle data an athlete can share with a trainer, each on its own. */
export const SHARE_PARTS = ['dates', 'flow', 'symptoms', 'notes', 'estimate'] as const;
export type SharePart = (typeof SHARE_PARTS)[number];
/** The consent text version the server accepts (private.health_cycle_text_version). */
export const CYCLE_CONSENT_VERSION = 'ro-2026-12-30';

/** The longest note the database stores, in characters. */
export const NOTE_MAX = 2000;

/** What an athlete logs for one day; at least one of the fields carries something. */
export type CycleEntryInput = {
  journalDate: CivilDate;
  periodStart: boolean;
  periodEnd: boolean;
  flow: Flow | null;
  symptoms: Symptom[];
  note: string | null;
};
export type CycleEntry = CycleEntryInput & { id: Uuid; revision: number };

export type CycleConsent = {
  id: Uuid;
  textVersion: string;
  givenAt: Instant;
  withdrawnAt: Instant | null;
};
export type ConsentStatus = 'none' | 'given' | 'withdrawn';
/** `latest` is the newest record of the account; null when none was ever given. */
export const consentStatus = (latest: CycleConsent | null): ConsentStatus =>
  latest === null ? 'none' : latest.withdrawnAt === null ? 'given' : 'withdrawn';

export type ShareParts = Record<SharePart, boolean>;
export const NOTHING_SHARED: ShareParts = {
  dates: false,
  flow: false,
  symptoms: false,
  notes: false,
  estimate: false,
};
/** The choice offered when an athlete opts in: period dates only; every other part is off (owner, 2026-12-30). */
export const DEFAULT_SHARE: ShareParts = { ...NOTHING_SHARED, dates: true };
export const sharesSomething = (parts: ShareParts): boolean => SHARE_PARTS.some((part) => parts[part]);

/** What the athlete shows one trainer, with the revision the next change is based on. */
export type CycleShare = { relationshipId: Uuid; revision: number; parts: ShareParts };

/** One day as a trainer reads it: a key is present only when its part is shared. */
export type SharedCycleDay = {
  journalDate: CivilDate;
  periodStart?: boolean;
  periodEnd?: boolean;
  flow?: Flow | null;
  symptoms?: Symptom[];
  note?: string | null;
};
export type TrainerCycle = { parts: ShareParts; entries: SharedCycleDay[]; estimate?: CivilDate | null };

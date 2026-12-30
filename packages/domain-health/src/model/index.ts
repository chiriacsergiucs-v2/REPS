// Values of a cycle entry, as the database checks them (20261231430000_health_cycle.sql).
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

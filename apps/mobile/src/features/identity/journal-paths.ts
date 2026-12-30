// The journal routes behind the health consent (D-494), the native paths of JOURNAL_ROOTS in
// apps/web/src/app/HealthConsent.tsx: the journal, food, workouts, progress, weekly, history, the import, the activities and the
// measurements.
// Account, consent, export, settings, connections and a trainer's client screens are not gated. Change both together.
import { FEATURE_F_017, FEATURE_F_018, FEATURE_F_023, FEATURE_F_126, FEATURE_F_141 } from '../feature-constants.ts';

const JOURNAL_ROOTS: ReadonlyArray<string> = [
  ...(FEATURE_F_017 || FEATURE_F_018 ? ['/journal'] : []),
  ...(FEATURE_F_017 ? ['/food'] : []),
  ...(FEATURE_F_018 ? ['/strength', '/progress'] : []),
  ...(FEATURE_F_017 && FEATURE_F_018 ? ['/weekly', '/history'] : []),
  ...(FEATURE_F_023 ? ['/import'] : []),
  ...(FEATURE_F_126 ? ['/activities'] : []),
  ...(FEATURE_F_141 ? ['/measurements'] : []),
];

export function isJournalPath(path: string): boolean {
  return JOURNAL_ROOTS.some((root) => path === root || path.startsWith(`${root}/`));
}

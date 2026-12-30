// The web build's view of the feature registry (`@reps/shared/features`): one boolean constant per feature.
// This file is read by vite.config.ts at build time.
import { ELIGIBLE_FEATURES, ENABLED_FEATURES, NOT_SELECTED_FEATURES, type FeatureId } from '@reps/shared/features';

export * from '@reps/shared/features';

/** The compile-time constant name of a feature, e.g. 'F-017' → '__FEATURE_F_017__'. */
export const featureConstant = (id: FeatureId): string => `__FEATURE_${id.replace('-', '_')}__`;

/**
 * Built but not selected and with no id in the feature register, so none is invented here: the constants are `false` in
 * every build and the code behind them is absent from the bundle. `__CARE_CIRCLE__` is Care Circle (Epic 173, Task 391);
 * selecting it means registering a feature id and moving it into the lists above. `__COMMUNITY__` is the community recipe
 * feed (PF-059, Task 465), with no register id either.
 */
export const UNREGISTERED_SWITCHES = { __CARE_CIRCLE__: 'false', __COMMUNITY__: 'false' } as const;

/** Vite `define` entries: one boolean literal per eligible feature. */
export function featureDefines(enabled: ReadonlyArray<FeatureId> = ENABLED_FEATURES): Record<string, string> {
  const known: ReadonlyArray<FeatureId> = [...ELIGIBLE_FEATURES, ...NOT_SELECTED_FEATURES];
  return {
    ...Object.fromEntries(known.map((id) => [featureConstant(id), JSON.stringify(enabled.includes(id))])),
    ...UNREGISTERED_SWITCHES,
  };
}

const LEAVE_OUT_NAMES: ReadonlyArray<string> = ['ingredient-builder', 'dictation'];

/**
 * Parts inside an enabled feature that a build can still leave out (Tasks 418, 441, 442): the typed ingredient builder
 * and dictation. Both are in by default; `VITE_LEAVE_OUT=ingredient-builder,dictation` defines the named ones `false`,
 * so their code is removed from the bundle. Dictation lives in the builder, so leaving the builder out removes it too.
 * An unknown name fails the build, so a misspelled one never ships the part it meant to leave out.
 */
export function switchDefines(leaveOut = ''): Record<string, string> {
  const out = leaveOut
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '');
  const unknown = out.filter((name) => !LEAVE_OUT_NAMES.includes(name));
  if (unknown.length > 0) {
    throw new Error(`VITE_LEAVE_OUT: unknown name ${unknown.join(', ')}; known: ${LEAVE_OUT_NAMES.join(', ')}`);
  }
  return {
    __INGREDIENT_BUILDER__: JSON.stringify(!out.includes('ingredient-builder')),
    __DICTATION__: JSON.stringify(!out.includes('dictation')),
  };
}

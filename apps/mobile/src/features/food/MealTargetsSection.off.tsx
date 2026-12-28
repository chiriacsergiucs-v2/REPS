// What Metro bundles in place of MealTargetsSection.tsx when F-106 is off (metro.config.js, T-201): nothing is drawn
// and none of the section's code ships. The types are imported as types only, so the real module is not bundled.
import type * as Section from './MealTargetsSection.tsx';

export const MealTargetLines: typeof Section.MealTargetLines = () => <></>;
export const MealTargetsSection: typeof Section.MealTargetsSection = () => <></>;

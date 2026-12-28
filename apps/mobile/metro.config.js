// Expo's default Metro config (ADR-032, Task 705; reserv's wraps it with an error-reporting serializer, which Reps does
// not use: no telemetry). Expo's default already sees the pnpm workspace: it watches the monorepo root and resolves the
// source-only packages (@reps/*) through their symlinks and `exports`.
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');
const { ENABLED_FEATURES } = require('../../packages/shared/src/features.ts');

// Metro removes no code behind a feature constant, so a feature that is off has its module replaced by an empty one
// (T-201, Task 210). REPS_LEAVE_OUT=F-106 turns a feature off for scripts/check-mobile-leave-out.mjs.
const OFF_MODULES = { 'F-106': 'src/features/food/MealTargetsSection' };
const leftOut = (process.env.REPS_LEAVE_OUT ?? '').split(',').filter((id) => id !== '');
const unknown = leftOut.filter((id) => !(id in OFF_MODULES));
if (unknown.length > 0) throw new Error(`REPS_LEAVE_OUT: no off module for ${unknown.join(', ')}`);

const swaps = new Map(
  Object.entries(OFF_MODULES)
    .filter(([id]) => !ENABLED_FEATURES.includes(id) || leftOut.includes(id))
    .map(([, file]) => [path.join(__dirname, `${file}.tsx`), path.join(__dirname, `${file}.off.tsx`)]),
);

const config = getDefaultConfig(__dirname);
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const found = context.resolveRequest(context, moduleName, platform);
  const swap = found.type === 'sourceFile' ? swaps.get(found.filePath) : undefined;
  return swap === undefined ? found : { type: 'sourceFile', filePath: swap };
};

module.exports = config;

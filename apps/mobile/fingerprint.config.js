// What the native fingerprint is computed from (follows reserv's apps/mobile/fingerprint.config.js, ADR-032, Task 705).
// Expo's default ("balanced") sources, minus the package.json scripts: they only start Metro and EAS, never change the
// native project, and would otherwise ask for a native build on every script edit. Reps sets no runtimeVersion and no
// updates url (EAS Update is a new origin), so the fingerprint is only a tool for telling when a native rebuild is needed.
const { SourceSkips } = require('expo/fingerprint');

/** @type {import('expo/fingerprint').Config} */
module.exports = {
  sourceSkips:
    SourceSkips.ExpoConfigVersions |
    SourceSkips.ExpoConfigRuntimeVersionIfString |
    SourceSkips.EasJson |
    SourceSkips.Easignore |
    SourceSkips.AutolinkingConfigPaths |
    SourceSkips.PackageJsonScriptsAll,
};

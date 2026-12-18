// Expo's default Metro config (ADR-032, Task 705; reserv's wraps it with an error-reporting serializer, which Reps does
// not use: no telemetry). Expo's default already sees the pnpm workspace: it watches the monorepo root and resolves the
// source-only packages (@reps/*) through their symlinks and `exports`.
const { getDefaultConfig } = require('expo/metro-config');

module.exports = getDefaultConfig(__dirname);

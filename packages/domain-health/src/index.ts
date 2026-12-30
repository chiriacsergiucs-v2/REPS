// @reps/domain-health: the platform-neutral model and data of the health domain (Task 361, ADR-058; source-only, no UI).
// Kept apart from food and strength. Other areas reach it only through this index (EN-3).
export * from './model/index.ts';
export * from './data/index.ts';

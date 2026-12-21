// @reps/domain-measurement: the platform-neutral model and data of the measurement domain (ADR-032, Task 704b; source-only, no UI). Other
// areas reach it only through this index (EN-3).
export * from './model/index.ts';
export { createMeasurementReads, type DoorAnswer, type MeasurementDoor, type MeasurementReads } from './data/index.ts';

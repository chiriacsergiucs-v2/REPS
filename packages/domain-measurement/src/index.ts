// @reps/domain-measurement: the platform-neutral model and data of the measurement domain (ADR-032, Task 704b; source-only, no UI). Other
// areas reach it only through this index (EN-3); the web app adds the screens in apps/web/src/domains/measurement/index.ts.
export * from './model/index.ts';
export { createMeasurementReads, type DoorAnswer, type MeasurementDoor, type MeasurementReads } from './data/index.ts';

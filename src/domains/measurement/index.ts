// measurement public surface (EN-3: other areas reach it only through this file). Read-only operator values and the
// port that reads them (Task 115); no screen, no recording call from the client, no new table.
export * from './model/index.ts';
export { createMeasurementReads, type DoorAnswer, type MeasurementDoor, type MeasurementReads } from './data/index.ts';

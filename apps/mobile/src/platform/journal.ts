// What the food and strength screens need from the backend door and the device port (ADR-032, Task 708). Screens never
// import @reps/backend or @reps/device (EN-5): this file is their door. It hands them the retry-safe
// command runner (one operation id per intent, kept until a definitive answer, ADR-010) and record ids. The data objects are the
// domain packages' own (`foodData`, `strengthData`), the same calls the web app makes, so authorization and totals are
// decided exactly as there (the database decides, ADR-009).
import { pendingKey, runWithPending } from '@reps/backend';
import type { CommandError, CommandName } from '@reps/backend';
import type { Uuid } from '@reps/shared/ids';
import { newOperationId } from './commands.ts';

export type { CommandError, CommandName };
export { pendingKey, runWithPending };

/** A new device-generated UUID for a record (D-401). */
export const newId = (): Uuid => newOperationId() as Uuid;

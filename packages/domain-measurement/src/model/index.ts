// measurement model: pure rules (EN-4: imports only the shared kernel).
export type * from './types.ts';
export { PILOT_ATTR_KEYS, PILOT_EVENT_TYPES, PILOT_ID_FIELDS } from './types.ts';
export { parseEventGap, parsePilotEvent } from './event.ts';

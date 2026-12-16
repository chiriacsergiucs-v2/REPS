// The one place that writes to the console (eslint LOGGER_FILES; QG-05, ADR-016). An entry carries a fixed source name
// and a code, never journal content, personal data or a request payload; the type allows nothing else.
export type LogEntry = { source: string; code: string };

export function logUnexpected(entry: LogEntry): void {
  console.warn(`ritm: unexpected ${entry.code} from ${entry.source}`);
}

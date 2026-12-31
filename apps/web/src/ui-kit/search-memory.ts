// Search terms kept for this run of the app, so Back from a result finds the search again. In memory only: never stored,
// put in the URL or logged (QG-05), and forgotten when the session ends.
const kept = new Map<string, unknown>();

export const recallSearch = <T>(key: string): T | undefined => kept.get(key) as T | undefined;
export const rememberSearch = <T>(key: string, value: T): void => void kept.set(key, value);
export const forgetSearches = (): void => kept.clear();

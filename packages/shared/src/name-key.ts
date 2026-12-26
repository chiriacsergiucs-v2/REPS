// The key two names are compared by: the device twin of the server's `lower(NFC(trim(name)))` (C-ST-26, D-416, D-309).

/** The name key: NFC, trimmed, lower case. SQL test strength_exercises.sql holds the parity vector. */
export const nameKey = (name: string): string => name.normalize('NFC').trim().toLowerCase();

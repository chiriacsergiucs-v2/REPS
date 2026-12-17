// The appearance vocabulary (ADR-031 point 7): the light, dark or follow-system mode, the glass or solid surface and the
// value used before any read. The web platform (apps/web/src/platform/appearance) applies it to the page; the identity
// domain reads the admin defaults against it. Pure constants and types (ADR-032, Task 704b), so neither imports the other.
export type Mode = 'system' | 'light' | 'dark';
export type Surface = 'glass' | 'solid';
export const MODES: ReadonlyArray<Mode> = ['system', 'light', 'dark'];
export const SURFACES: ReadonlyArray<Surface> = ['glass', 'solid'];

/** The admin defaults and limit (`identity_app_settings`). */
export type AppDefaults = { mode: Mode; surface: Surface; glassAllowed: boolean };

/** Used before any read: ADR-031 point 7 ("system and glass"). */
export const FALLBACK_DEFAULTS: AppDefaults = { mode: 'system', surface: 'glass', glassAllowed: true };

// The appearance vocabulary (ADR-031 point 7): the light, dark or follow-system mode, the outline, glass or solid surface and
// the value used before any read. The web platform (apps/web/src/platform/appearance) applies it to the page; the identity
// domain reads the admin defaults against it. Pure constants and types (ADR-032, Task 704b), so neither imports the other.
export type Mode = 'system' | 'light' | 'dark';
export type Surface = 'outline' | 'glass' | 'solid';
export const MODES: ReadonlyArray<Mode> = ['system', 'light', 'dark'];
export const SURFACES: ReadonlyArray<Surface> = ['outline', 'glass', 'solid'];

/**
 * The accent choice (Task 228, F-124): which design-system token the brand colour takes. The names are token names;
 * `brand` is the design system's own value. Drawn in UI-173 as Verde, Roșu and Turcoaz.
 */
export type Accent = 'brand' | 'accent' | 'fresh';
export const ACCENTS: ReadonlyArray<Accent> = ['brand', 'accent', 'fresh'];

/** The surfaces a device may show: the admin limit is on glass only (ADR-055 point 6). */
export function allowedSurfaces(glassAllowed: boolean): ReadonlyArray<Surface> {
  return glassAllowed ? SURFACES : SURFACES.filter((surface) => surface !== 'glass');
}

/** The surface drawn for a wanted one: where glass is off or unwanted by the device it is solid; others are kept. */
export function shownSurface(wanted: Surface, glassOff: boolean): Surface {
  return glassOff && wanted === 'glass' ? 'solid' : wanted;
}

/** The admin defaults and limit (`identity_app_settings`). */
export type AppDefaults = { mode: Mode; surface: Surface; glassAllowed: boolean };

/** Used before any read: ADR-031 point 7 as amended by ADR-055 ("system and outline"). */
export const FALLBACK_DEFAULTS: AppDefaults = { mode: 'system', surface: 'outline', glassAllowed: true };

/**
 * The accent of a stored device-settings record (Task 229, F-124); `null` for a record with no known accent, so the
 * device store reports it as unreadable and keeps it.
 */
export function parseAccentSettings<A extends { accountId: unknown }>(
  raw: Record<string, unknown>,
): (A & { accent: Accent }) | null {
  const accent = ACCENTS.find((known) => known === raw.accent);
  return accent ? ({ ...raw, accent } as A & { accent: Accent }) : null;
}

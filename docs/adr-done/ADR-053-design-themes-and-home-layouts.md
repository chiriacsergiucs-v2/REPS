# ADR-053 Design themes and the three home layouts

- **Status:** Accepted (owner request, 2026-12-25; choices: add the themes beside the current look, five-item navigation,
  one pull request)
- **Amended 2027-01-01** (owner choice "Drawn 4 tabs"): the bottom bar has Astăzi, Alimentație, Antrenament and
  Progres; Conexiuni is reached from the account screen behind the profile button. This replaces the five-item navigation.
- **Task:** 912. **Relates to:** ADR-031 (device-only preference), ADR-033 (dashboard model).

## Context

The owner asked for three design systems (Quiet Luxury, Liquid Glass, Dark Titanium) chosen in settings, more widgets,
and three layouts: Daily Command Center as the home page, Training First and Progress Hub from the bottom menu.

## Decision

1. A theme is data in `packages/tokens/src/themes.ts`: colours, surface fill and radii per light and dark. The web gets
   `themes.css` (generated) keyed by `data-theme`; the app lays the same values over its native theme. The current Reps
   look (`reps`) stays the default and is still defined by the design-system artifact, which wins for that look.
2. The chosen theme is part of the appearance preference on the device; it is not sent to the server.
3. A layout is a preset of the existing widget model (`@reps/shared/dashboard-presets`). Daily is the default of the home
   page and stays editable; Training First (below the workout history, owner choice 2026-12-25) and Progress Hub (`/progres`, RT-84) are fixed.
4. New widgets are new types of ADR-033's registry with a forward-only migration for the server's list.

## Alternatives

- Replace the current look with the three themes: rejected by the owner.
- A separate layout engine per dashboard: rejected, it would duplicate ADR-033.

## Consequences

- Navigation has four destinations (amendment of 2027-01-01).
- A stored home layout is unchanged; only accounts without one see the new default.
- The database must have migration `20261231140000` before the new widget types can be saved.

# ADR-054 Outlined surface as the default look

- **Status:** Proposed (owner choices 2026-12-25 are recorded below; acceptance of this text is pending)
- **Tasks:** 914 to 918. **Relates to:** ADR-031 (surface and admin default), ADR-053 (themes).

## Context

The owner asked for the component style of the Figma Community file "Luma - AI Study Companion": outlined cards, 8 px
buttons, a flat tab bar with a marker over the current item, and a soft background glow. The Reps look today has two
surfaces, glass and solid.

## Owner choices (2026-12-25)

1. Luma component shapes with Reps colours and font.
2. The main action is a solid brand button with black text.
3. Outlined is a new default; glass and solid stay selectable.
4. Web and mobile.

## Decision

1. `outline` is a third value of the surface setting, not a theme of ADR-053. It combines with every theme and with
   light and dark.
2. Shapes: card radius 16 px with a 1 px light edge and no blur or shadow; buttons and chips 8 px; inputs 10 px. One
   solid brand button per screen for the main action; other actions are outlined. The tab bar is flat, full width, with
   a 4 px marker over the current item. Every label stays visible (UI-D29) and every target stays 44 px or more.
3. The values are defined in the design-system artifact first, then generated into `@reps/tokens`. The artifact wins on
   any difference.
4. A light version is new (the source file shows dark screens only) and must pass the theme contrast test.
5. The admin default `default_surface` accepts `outline` and becomes `outline` by a forward-only migration, only where
   no admin has changed it. A device with its own choice keeps it.
6. "Glass not allowed" and reduced transparency turn glass into solid only. They leave outline as it is.
7. No file, image, icon, name or font of the source design is copied. Its licence was not checked.

## Alternatives

- A fifth theme of ADR-053: rejected, shapes would then not combine with the other themes.
- Replace glass: rejected by the owner.

## Consequences

- Combinations to check: 4 themes x 2 modes x 3 surfaces.
- ADR-031 decision points 3, 4 and 7 gain the third surface value.
- An app version from before this change that reads `outline` must fall back to a surface it knows (verify in Task 915).

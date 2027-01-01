# Watercolor design for Reps

Status: waiting for owner approval. Owner answers: 2027-01-01.

## Intent

The Stitch project "Reps Fitness Tracker PWA" (id 902843630967062324) becomes the look of Reps. It replaces every
existing design. Each of its two variants gets a light and a dark mode.

## Goals

- Two designs only, chosen by the user in Meniu › Aspect: Bărbat (cobalt, teal, indigo washes; page `#F6F9FC`) and
  Femeie (rose, plum, peach, sage washes; page `#FDF9FB`). The names are the ones in the Stitch screens.
- Each design in light and dark, with the existing Mod choice (Sistem, Luminos, Întunecat).
- The Suprafață choice (Contur, Sticlă, Solid) stays: 2 designs × 2 modes × 3 surfaces.
- Web app and `apps/mobile` both.
- Colours, card shapes, fonts and washes change everywhere.
- Astăzi, Adaugă aliment and Antrenament also take the drawn Stitch layout.

## Non-goals

- No other screen changes layout.
- No change to data, routes, permissions or text meaning.
- The design lab page (ADR-056) stays as it is.

## Anti-goals

- A current function disappears from one of the three restyled screens because the drawing leaves it out.
- The app loads fonts, scripts or styles from another origin. The Stitch HTML uses Google Fonts and the Tailwind CDN;
  neither is copied.
- A text or control colour fails WCAG 2.2 AA (4.5:1 text, 3:1 controls and focus).
- Mock content from the drawings ships: names, numbers, initials, the Bărbat/Femeie switch in the header.

## Constraints

- The design-system artifact is the source (CLAUDE.md, Design source). It is updated first; `packages/tokens` follows.
- ADR-031, ADR-053 and ADR-055 are amended by a new ADR recording this owner decision.
- The admin keeps the default mode, default surface and the glass switch (ADR-031).
- Reduced motion stops the moving washes. Reduced transparency turns glass into solid.
- The accent choice (F-124) stays, with three accent colours per design.
- The removed designs (`reps`, `quiet-luxury`, `liquid-glass`, `dark-titanium`) leave the picker. A device that stored
  one of them gets the default design; nothing else in its choice changes.

## Approaches

1. **Extend the existing design picker (picked).** Two new designs in `@reps/tokens`, used by web and mobile; the four
   old ones removed; layout changes on three screens. Keeps every function. Most work of the three.
2. **Tokens only.** Colours, shapes and fonts; no layout change. Less work; the three screens would not match.
3. **Rebuild the screens from the Stitch HTML.** Closest pixels; brings Tailwind and loses working behaviour.

## Decided

Depth: look plus three layouts. Surfaces: keep the picker. Platforms: web and mobile. Both variants, user picks.
- Default design: Bărbat, until the user picks.
- Default surface: Solid. Needs a forward-only migration of the admin default and a change of the fallback.
- Astăzi stays customisable. The drawn order becomes the new default layout; stored custom layouts are kept.
- Contur and Sticlă use the Watercolor shapes too (28 px cards, pill buttons). The surfaces differ only in fill and
  border, so the outline-only radii and flat tab bar of ADR-055 go.

## Builder's calls

- Dark palettes are derived from each light palette, since Stitch draws light only, and are checked for contrast.
- Contur: 1 px outline, no wash on the card. Sticlă: translucent card with blur. Solid: opaque card with the soft wash
  and halo, as drawn.
- Plus Jakarta Sans (headings, numbers) and Inter (body) are bundled with each app after a licence and Romanian
  diacritics check.
- The app's own icons stay; Material Symbols is not added.

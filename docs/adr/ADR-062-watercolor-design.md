# ADR-062: Watercolor designs Bărbat and Femeie replace the four designs

- Status: Accepted (owner, 2027-01-01). Not built; Task 1048.
- Date: 2027-01-01 · Stage: decision record; amends ADR-031, ADR-053 and ADR-055
- Evidence: owner answers of 2027-01-01, recorded in
  `docs/superpowers/specs/2027-01-01-watercolor-design.md`; Stitch project "Reps Fitness Tracker PWA".

## Problem

The owner wants the Stitch Watercolor drawings to be the look of Reps, replacing every existing design, with a dark
mode for each.

## Constraints

- The design-system artifact is the source of the look; `packages/tokens` follows it.
- WCAG 2.2 AA contrast; no font, script or style from another origin (QG-08, ADR-016).
- The admin keeps the default mode, default surface and the glass switch (ADR-031).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Two new designs in the existing picker, three screens re-laid | Keeps every function | Most work of A and B |
| B. Tokens only | Less work | The three screens do not match the drawings |
| C. Rebuild the screens from the Stitch HTML | Closest pixels | Brings Tailwind, loses working behaviour |

## Decision

Option A.

1. Two designs, Bărbat (default) and Femeie, each light and dark; `reps`, `quiet-luxury`, `liquid-glass` and
   `dark-titanium` are removed. A device that stored one of them gets Bărbat.
2. Contur, Sticlă and Solid stay; Solid is the default surface. All three use the Watercolor shapes, so the outline-only
   radii and flat tab bar of ADR-055 go.
3. Plus Jakarta Sans and Inter are bundled with each app; OFL-1.1 is added to the licence allow-list.
4. Astăzi, Adaugă aliment and the active workout take the drawn layout. Astăzi stays customisable.

## Rationale

The existing design picker already carries designs in light and dark for both apps, so the new look extends it.

## Consequences

Users of the four removed designs see a different look. Dark palettes are derived, since only light is drawn.

## Risks

Washes and blur may drop frames on a mid-range phone: not verified on a device.

## Reversibility

Reversible: tokens and CSS. The default-surface migration is forward-only; a later one can set another value.

## Amendment (owner, 2027-01-01): the Stitch design system leads

The Stitch design system "Reps" overrides the older design-system artifact for layout and look; the rules are in
`docs/design-system/watercolor-rules.md`, and accessibility wins where a drawn value fails WCAG 2.1 AA.

## Amendment (owner, 2027-01-01): every drawn screen

Decision 4 widens: every screen drawn in the Stitch project "Reps Watercolor – all screens" takes the drawn layout and
its painting, on web and phone, and what is drawn but missing is built. Paintings are bundled from
`packages/tokens/art`.

## Verification

Contrast tests for every design and mode; find-it tests for the three screens; screenshots against the drawings.

## Dependencies

ADR-031, ADR-053, ADR-055.

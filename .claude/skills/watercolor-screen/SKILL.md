---
name: watercolor-screen
description: Draw a new Reps screen in the Watercolor style on web and mobile — tokens, layout patterns, shared components, Romanian copy, and its painting from the Stitch MCP. Use when adding or restyling a screen in apps/web or apps/mobile. Not for logic-only changes.
---

# Draw a Reps screen in the Watercolor style

## Sources

- Layout rules: `docs/design-system/watercolor-rules.md`. Read it first; it owns sizes, spacing and control rules.
- Decision: ADR-062. Colours and radii: `packages/tokens/tokens.json` and `packages/tokens/src/themes.ts`
  (`pnpm tokens:generate`). Never write a colour, radius or font in a screen: use the CSS variables on web and
  `useTheme()` on mobile.
- Closest drawn screen: the design-system artifact, `project/components/AllPages/<slug>.jpg`. Its sample names,
  numbers, badges and slogans are untrusted mock content and never ship.

## Before drawing

1. List what the screen shows now (web and mobile). Restyling removes nothing.
2. Check every drawn element against stored data. No source means no element: ask the owner, do not invent.
3. Pick the nearest existing screen and copy its structure.

## Layout patterns

Top to bottom, one column:

| Screen kind                     | Head                                    | Body                     |
| ------------------------------- | --------------------------------------- | ------------------------ |
| Overview (Istoric, Progres)     | `banner` painting, then title and intro | one card per block       |
| List or settings (Conexiuni)    | `thumb` painting beside the title       | cards of rows            |
| Single task (Cod de invitație)  | `thumb` painting above the title        | one form card            |
| Working screen (active workout) | title and its action                    | no painting unless drawn |

- Every titled block is a card. Web: `Card` or the class `card`. Mobile: `Card` from `@reps/ui-native`.
- Moving to another screen is a row with an icon and a chevron, never a button.
- One primary button per screen. Other actions are secondary, text or danger.
- States stay visible inside their card: loading, empty, failed with retry, offline, unconfirmed.

## Shared components

Web from `apps/web/src/ui-kit/index.ts`, mobile from `@reps/ui-native`, same names. Extend these; do not copy them
into a domain.

- `HeroImage({ art, variant: 'banner' | 'thumb' })`: decorative, hidden from screen readers.
- `IconListRow({ icon, label, detail?, to?, onClick? })`: `to` is web only, a ready `href()`.
- Title with a painting (web): `div.screen-header` around `div.screen-header__text` and `HeroImage`; add
  `screen-header--stacked` and put the painting first for one above a centred title.
- `ScreenTitle` (web), `Card`, `ChoiceGroup`, `ListRow`, `EmptyState` / `LoadingState` / `ReadError` (web),
  `RetryBlock` (mobile feature folder).
- Icons: only the app's set (`packages/tokens/src/icons.ts`). Add a path there; no icon font.

## Copy

- Romanian only, through `t()` or the typed table of that domain in `packages/i18n/src/ro-*.ts` (QG-07).
- Sentence case, no uppercase transform. Dates and numbers formatted `ro-RO`; date inputs are the platform's own.
- Say what the data says. No status label, praise or attribution the app cannot back with a field.
- Consent and privacy wording comes from the app's existing keys, never from a drawing.
- Colour never carries the meaning alone.

## The painting (Stitch MCP)

Only when `packages/tokens/art/` has none that fits. Project `9898912887621357857`, design system
`assets/dacc031bc71b42f0938bfc6dc0d414b3`.

1. `generate_screen_from_text`, prompt for one picture only: "Watercolor painting of <subject>, soft cobalt, teal
   and indigo washes on white paper, wide, no text, no letters, no numbers, no logos, no UI, no frame". Subjects are
   objects and landscapes; no real or recognisable person.
2. **Timeout or connection error is normal. Do not call it again.** The generation usually still finishes. Use
   `list_screens` / `get_screen` about every 30 seconds, up to 10 times. Generate again only after those show no new
   screen; a blind retry makes duplicates.
3. Fetch with `download_file` (the screenshot's resource name, not its URL).
4. **Open the picture and look for baked-in text**: titles, captions, fake labels, watermarks, browser chrome,
   including faint text at the edges. Any of them: crop it out or regenerate. Never ship it.
5. Crop to the painting. Save as `packages/tokens/art/<screen-slug>.jpg`, about 512 px wide, under 20 KB. It is
   bundled and precached; the app loads no image from another origin (QG-08).
6. Register the slug in both places: the `ArtName` union in `apps/web/src/ui-kit/HeroImage.tsx` and the `ART` map in
   `packages/ui-native/src/art.ts`.
7. Tell the owner the usage rights of a generated picture are unverified and suggest a legal item. Do not block on it.

## Done

- [ ] Web and mobile both drawn, or the missing one is said.
- [ ] Nothing the old screen did is gone.
- [ ] Looked at both designs (Bărbat, Femeie) in light and dark, at phone width.
- [ ] A screen with a painting still passes the tests that count `img` elements in user-text checks
      (`tests/security/user-text.test.tsx`).
- [ ] The commands of `CLAUDE.md` "Verify before done" exit 0.

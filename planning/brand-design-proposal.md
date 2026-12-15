# Brand and design proposal: modern, clean, smooth, animated

Proposal for the owner. Nothing here is applied: no `src/`, token or test change. Baseline: `docs/flow-05/design-system.md`
(FLOW 05, revised 2026-12-09), `docs/flow-05/components.md`, `src/ui-kit/tokens.css`. Written 2026-12-15, while the UI
pull request for the done tasks is open (PR #169 and its follow-up); this proposal is a follow-up work list, so it does
not collide with it. It is a design proposal, not a legal or trademark opinion.

## Summary

1. Keep the system: green primary, system font, tokens, both themes, the contrast gate. They are already clean.
2. Add one warm accent ("tempo", burnt orange) for records, streaks and the one highlight per screen, so the app stops
   being green-on-grey only.
3. Brand = the wordmark "ritm." plus a small pulse mark (a dot that "beats"), voice in plain Romanian, no mascot.
4. Add a motion system on three tokens (120 / 200 / 300 ms), transform and opacity only, with a fallback for every
   animation under `prefers-reduced-motion`.
5. Two rules of `design-system.md` §4 ("no auto-playing animation"; rest timer "not an animation") must be amended by the
   owner before the motion work starts (Open questions 1 and 2).

## Baseline findings

What is already modern and clean: a full token set (colour, type, space, shape, depth, motion), a computed 54-row
contrast table, light and dark themes, 44 px touch targets, a 120 ms and 200 ms motion pair, a reduced-motion layer,
bundled monochrome icons, no third-party origin.

What is flat or missing (checked in the docs and `tokens.css`):

- One hue. Primary green carries everything, so records, success, selection and links all look alike.
- Motion is two tokens and almost unused: `--t-base` had no consumer before the current UI pull request.
- No brand layer: only the text "ritm." at weight 700 (`design-system.md` header: "No brand assets are invented").
- Key numbers (`--fs-2xl`) exist but the app does not give them a visual moment.
- Cards had no surface until the current UI pull request.

## Brand

| Element          | Proposal                                                                                                                                           | Why                                                                              |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Name use         | Wordmark "ritm." lowercase with the full stop, weight 700, system UI font; in prose "Ritm".                                                        | Already the baseline wordmark [B:885]; the stop reads as a beat.                 |
| Mark             | A filled circle (8 px at the stop of the wordmark) that expands and settles once on app start. The circle is the full stop; no separate logo file. | Cheap, scalable, self-hosted as inline SVG or CSS, no asset licence.             |
| App icon         | Rounded square in `--primary`, the stop-dot in `--accent`, no letters. Sizes per PWA manifest.                                                     | Reads at 48 px; independent of a font.                                           |
| Voice (Romanian) | Short, active, informal-polite ("tu"), no exclamation marks, numbers first: "Ai salvat 3 seturi", not "Felicitări!!!".                             | Matches the existing copy register; calm, athletic, not gamified.                |
| Imagery          | None in V1. Illustration only as the monochrome icon set.                                                                                          | No asset to license; keeps the offline shell small.                              |
| Typography       | Keep the system stack. Optional later: one bundled open-licence variable font (self-hosted, subset for Romanian ș ț).                              | ADR-021: no remote fonts. A bundled font is an owner decision (Open question 4). |
| Tone of colour   | Deep green = structure and action; warm orange = achievement and attention; red/amber/blue = feedback only.                                        | One meaning per colour.                                                          |

## Design language

### Colour (additions to the existing table; existing tokens unchanged)

| Token              | Use                                                             | Light     | Dark      |
| ------------------ | --------------------------------------------------------------- | --------- | --------- |
| `--accent`         | Record marks, streak, the single highlight per screen, mark dot | `#B4440B` | `#FFA06B` |
| `--on-accent`      | Text and icons on `--accent`                                    | `#FFFFFF` | `#2B1204` |
| `--accent-soft`    | Record badge background                                         | `#FFEBDD` | `#3F2314` |
| `--on-accent-soft` | Text on `--accent-soft`                                         | `#8A3306` | `#FFD0B3` |
| `--primary-tint`   | Hero strip behind key numbers; selected card                    | `#E9F3EE` | `#17241F` |

Computed with the WCAG 2.x relative-luminance formula (same method as `stage-report.md` contrast-check.mjs); the
existing 54 rows are unchanged. New pairs:

| Theme | Foreground               | Background             | Use                         | Ratio   | Min | Result |
| ----- | ------------------------ | ---------------------- | --------------------------- | ------- | --- | ------ |
| light | `accent` #B4440B         | `surface` #FFFFFF      | accent text                 | 5.57:1  | 4.5 | pass   |
| light | `accent` #B4440B         | `bg` #F6F7F5           | accent mark (non-text)      | 5.18:1  | 3   | pass   |
| light | `on-accent` #FFFFFF      | `accent` #B4440B       | label on accent fill        | 5.57:1  | 4.5 | pass   |
| light | `on-accent-soft` #8A3306 | `accent-soft` #FFEBDD  | record badge text           | 7.11:1  | 4.5 | pass   |
| light | `ink` #1B1F1D            | `primary-tint` #E9F3EE | text on hero strip          | 14.69:1 | 4.5 | pass   |
| light | `primary` #1D5C47        | `primary-tint` #E9F3EE | key number on hero strip    | 6.93:1  | 4.5 | pass   |
| light | `primary` #1D5C47        | `surface` #FFFFFF      | graph line, ring (non-text) | 7.85:1  | 3   | pass   |
| dark  | `accent` #FFA06B         | `surface` #1B1F1D      | accent text                 | 8.33:1  | 4.5 | pass   |
| dark  | `accent` #FFA06B         | `bg` #121514           | accent mark (non-text)      | 9.18:1  | 3   | pass   |
| dark  | `on-accent` #2B1204      | `accent` #FFA06B       | label on accent fill        | 8.81:1  | 4.5 | pass   |
| dark  | `on-accent-soft` #FFD0B3 | `accent-soft` #3F2314  | record badge text           | 10.21:1 | 4.5 | pass   |
| dark  | `ink` #E7EBE8            | `primary-tint` #17241F | text on hero strip          | 13.33:1 | 4.5 | pass   |
| dark  | `primary` #7FC8AA        | `primary-tint` #17241F | key number on hero strip    | 8.21:1  | 4.5 | pass   |
| dark  | `primary` #7FC8AA        | `surface` #1B1F1D      | graph line, ring (non-text) | 8.53:1  | 3   | pass   |

14 of 14 new rows pass. Rules: the accent never carries state alone (always with text or an icon, WCAG 1.4.1); at most
one accent element per screen region; the raw-colour test (`tests/design/raw-colour.test.ts`) stays satisfied because
the values live only in `tokens.css`.

### Type, space, shape, elevation

- Type scale unchanged. Key numbers (`--fs-2xl`, weight 700, tabular) get the hero strip (`--primary-tint`, `--r`, 16 px
  padding) on the day totals, the plate result and the workout summary.
- Space and breakpoints unchanged (`--s-1..--s-8`, 600 / 1024 px, 390 / 1280 px acceptance).
- Shape: cards `--r` (10 px), sheets `--r-lg`. Proposed: raise the card radius to 14 px (`--r` 14) for a softer look;
  buttons stay `--r-sm`. This changes `--r` for every consumer: owner decision (Open question 5).
- Elevation: keep `--shadow-1..3`; dark keeps borders. Add `--shadow-press` (`0 0 0 rgb(0 0 0 / 0)`) only if the pressed
  state of cards is adopted.
- Icons: keep the bundled monochrome set (`src/ui-kit/Icon.tsx`). Add `flame`-free neutral icons only if needed
  (trophy for record, pulse for the mark); each is a new inline SVG path, no new dependency.

## Motion system

Tokens (extend `tokens.css`; the reduced-motion block already zeroes durations):

| Token        | Value                            | Use                                                                |
| ------------ | -------------------------------- | ------------------------------------------------------------------ |
| `--t-fast`   | 120 ms                           | hover, press, focus ring (exists)                                  |
| `--t-base`   | 200 ms                           | enter and exit of dialog, sheet, toast (exists)                    |
| `--t-slow`   | 300 ms                           | the longest allowed single animation (graph draw-in, number count) |
| `--ease-out` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | enter, settle                                                      |
| `--ease-in`  | `cubic-bezier(0.4, 0, 1, 1)`     | exit                                                               |

Rules: animate only `transform`, `opacity` and `stroke-dashoffset`; never `width`, `height`, `top`, `margin` (no
layout); one-shot, triggered by an event or by data arrival, never looping or autoplay; nothing blocks input; no
flashing (WCAG 2.3.1); meaning is always also in text or icon.

| Component                     | Trigger                                | Property                                                                                                              | Duration                  | Easing                   | Reduced-motion fallback                                                |
| ----------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------- | ------------------------ | ---------------------------------------------------------------------- |
| Button (all variants)         | hover, press                           | background-color; press scales to 0.98                                                                                | 120 ms                    | ease-out                 | no scale; instant colour                                               |
| Button busy to done           | save completes                         | label cross-fade, check icon fades in                                                                                 | 200 ms                    | ease-out                 | instant swap                                                           |
| Card (tappable)               | press                                  | transform scale 0.99                                                                                                  | 120 ms                    | ease-out                 | none                                                                   |
| List row                      | hover, press                           | background-color                                                                                                      | 120 ms                    | ease-out                 | instant                                                                |
| Dialog (centred)              | open, close                            | opacity 0 to 1, translateY 8 px to 0, backdrop opacity                                                                | 200 ms open, 120 ms close | ease-out in, ease-in out | no movement, opacity step                                              |
| Bottom sheet (phone confirm)  | open, close                            | translateY 100% to 0                                                                                                  | 200 ms / 120 ms           | ease-out / ease-in       | instant                                                                |
| Toast                         | show, dismiss                          | opacity, translateY 8 px                                                                                              | 200 ms / 120 ms           | ease-out / ease-in       | instant                                                                |
| Menu / popover                | open                                   | opacity, scale 0.98 to 1 from the trigger                                                                             | 120 ms                    | ease-out                 | instant                                                                |
| Bottom nav / rail item        | route change                           | active bar scaleX 0 to 1; label weight no change                                                                      | 200 ms                    | ease-out                 | instant bar                                                            |
| Route change                  | navigation                             | new screen opacity 0 to 1, translateY 6 px to 0                                                                       | 200 ms                    | ease-out                 | none                                                                   |
| Skeleton                      | loading                                | none in V1 (static block, baseline rule)                                                                              | n/a                       | n/a                      | static                                                                 |
| Number counters (day totals)  | data first arrives on a screen         | tabular value counts from previous value                                                                              | 300 ms                    | ease-out                 | final value at once; the value is always in the DOM text               |
| Progress to goal bar          | value changes                          | transform scaleX                                                                                                      | 300 ms                    | ease-out                 | final state                                                            |
| Graph (exercise progress)     | first render                           | line `stroke-dashoffset` draw-in; points fade in                                                                      | 300 ms                    | ease-out                 | drawn at once                                                          |
| Set saved (SCR-021)           | set save confirmed                     | the new set row fades in, a check icon pulses once                                                                    | 200 ms                    | ease-out                 | row appears; the text "Salvat pe acest dispozitiv" is the confirmation |
| Rest timer (SCR-021, SCR-026) | timer runs                             | a ring drains with `stroke-dashoffset`, updated each second, no flashing; the text countdown stays the primary signal | 1 s steps                 | linear                   | ring jumps per second or is hidden; the text is unchanged              |
| Record badge                  | a record is set                        | badge scales 0.9 to 1 once and fades in                                                                               | 200 ms                    | ease-out                 | appears                                                                |
| Wordmark dot                  | app start                              | scales 0.6 to 1 once                                                                                                  | 300 ms                    | ease-out                 | static                                                                 |
| Stagger on list enter         | first render of a list of up to 8 rows | each row opacity, 20 ms offset                                                                                        | 200 ms                    | ease-out                 | none                                                                   |

Smoothness checks (for the follow-up pull request): animations use compositor properties only; the Playwright smoke
and `tests/design` stay green; a manual check at 390 px on a mid-range Android phone is listed as unverified until run.

## Component changes

| CMP                                      | Change                                                                                                                                                        |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CMP-010 Button                           | hover/press tokens exist; add press scale and busy-to-done cross-fade; secondary and danger hover (the current UI pull request adds hover); no variant added. |
| CMP-011 Text field, CMP-014 Number field | focus ring transition 120 ms; error border change fades.                                                                                                      |
| CMP-012 Dialog, CMP-013 Confirmation     | enter and exit motion per table; confirmation is a bottom sheet on phone (already proposed in the UI pull request).                                           |
| CMP-015 Toast                            | enter and exit motion; `info` tone style added.                                                                                                               |
| CMP-016 Choice group                     | selected segment background cross-fades 120 ms.                                                                                                               |
| CMP-017 Checkbox                         | check draws in 120 ms.                                                                                                                                        |
| CMP-019 Empty state                      | none.                                                                                                                                                         |
| CMP-020 Loading state                    | none (static skeleton stays, Open question 2).                                                                                                                |
| CMP-021 List row                         | hover and press background; stagger on first render.                                                                                                          |
| CMP-022 Date stepper                     | value cross-fades on change, 120 ms.                                                                                                                          |
| CMP-023 Save status                      | state swap fades 120 ms.                                                                                                                                      |
| CMP-026 Menu                             | open motion per table; outside-click close (already proposed).                                                                                                |
| CMP-029 Status tag                       | none; add `accent` tone (record) with the trophy icon.                                                                                                        |
| Nav bar and rail                         | active bar animation; route-change enter.                                                                                                                     |
| New: Card                                | exists after the current UI pull request; add tappable press state and `primary-tint` hero variant.                                                           |
| New: KeyNumber                           | wraps a tabular `--fs-2xl` value with the optional count-up; text is always the final value.                                                                  |
| New: Ring and Bar progress               | goal progress and rest timer, drawn with SVG or CSS, text value always present.                                                                               |

## Follow-up work list

Order of work; each item is a separate package (CLAUDE.md "Git and merge") unless the owner says one pull request again.

| #   | Task                                                                                                                                             | Size | Touches                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---- | ----------------------------------------------------------- |
| 1   | Owner decisions: amend `design-system.md` §4 and §1 (accent) with change-management steps (ADR or revision line, impact list)                    | S    | docs/flow-05, docs/flow-04/adr                              |
| 2   | Tokens: accent set, `--primary-tint`, `--t-slow`, easings; extend `stage-report.md` contrast script rows; update `tests/design/contrast.test.ts` | S    | `tokens.css`, tests/design, docs                            |
| 3   | Motion foundation: enter/exit for dialog, sheet, toast, menu; press and hover states; reduced-motion test                                        | M    | `ui-kit.css`, ui-kit components, tests/design               |
| 4   | Brand: wordmark dot, app icon set, manifest colours, `<meta theme-color>`                                                                        | M    | `index.html`, `public/`, PWA manifest, `src/app/TopBar.tsx` |
| 5   | Card hero variant and KeyNumber; apply to food day, plate result, workout summary                                                                | M    | `ui-kit`, food and strength UI                              |
| 6   | Route-change and nav-bar animation                                                                                                               | S    | `src/app/AppShell.tsx`, `PrimaryNav.tsx`, `styles.css`      |
| 7   | Progress: goal bar, rest-timer ring, set-saved and record moments                                                                                | M    | food goals UI, strength UI                                  |
| 8   | Graph draw-in and list stagger                                                                                                                   | S    | `ProgressGraph.tsx`, `ListRow`                              |
| 9   | Mid-range phone check at 390 px and the Playwright layout smoke                                                                                  | S    | `e2e/`                                                      |

Local checks per package: `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm docs:check`, `pnpm plan:check`,
`pnpm exec vitest related --run <changed files>`. CI runs the rest.

## Open questions for the owner

1. `design-system.md` §4 says "no auto-playing animation" and "no parallax". This proposal uses only one-shot, event
   or data-triggered animation. Does that fit the rule, or is the rule amended to say so? (Needed before task 3.)
2. §4 says skeletons are static and the rest timer "is a text countdown, not an animation". Keep skeletons static?
   Allow a draining ring that sits beside the text countdown?
3. Accent: is a warm orange `--accent` acceptable next to the green, or should the brand stay single-hue?
4. Optional bundled open-licence variable font: which one, and is the licence verified? (A new dependency or asset;
   ADR-016 and ADR-021 forbid remote fonts.) Not in the work list until answered.
5. Card radius 10 px to 14 px changes `--r` everywhere. Approve?
6. Trademark, domain and logo clearance for "ritm." and the dot mark are not checked here. Legal item suggested (never
   a blocker, D-728).
7. Route-change transitions use plain CSS. The View Transition API is not used because browser support for this app's
   target phones is unverified.

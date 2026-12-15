# FLOW 05 — Design system

- Stage: RUN FLOW 05, run 2026-12-08. Baseline sha256 `296dccef…bc0c7`.
- Sources: ADR-002 (phone-first PWA), ADR-014 (Romanian UI, `ro-RO`), ADR-021 (no third-party origins), FLOW 01
  engineering reference §K and §P (find-it widths 390 and 1280 px; no horizontal page scroll at 390 px; keyboard focus
  visible). The token **structure** (surfaces, ink, lines, primary, feedback, type, space, shape, depth, motion, control
  height) follows Furniture Builder `docs/ui-design.md` §2, read only; no value or asset was copied.
- **No brand assets are invented.** The only brand element is the wordmark text "ritm." [B:885], set in the UI font at
  weight 700. There is no logo, mascot, illustration set or brand colour in the baseline; the colour values below are
  functional UI choices of this stage (proposals, reversible), chosen to pass contrast, not a brand identity.
- **Revision 2026-12-09 (FLOW 09).** RV3-017 (navigation labels may wrap, UI-D29), RV3-018 (active navigation
  indicator, UI-D28, four new contrast rows), RV3-007 ("Înapoi" rule, UI-D22), RV3-024 (no native `disabled` during
  requests), RV5-007 (the contrast script is now embedded in `stage-report.md` and checks every row of the table).
  Details: `docs/flow-09/corrections-B.md`.
- Implementation: one stylesheet `src/app/styles.css` with CSS custom properties; components read tokens only, never raw
  values (a lint rule or test rejects hex colours outside the token block, FLOW 11).

## 1. Colour tokens

Themes follow the system setting (`prefers-color-scheme`) until the person picks Luminos or Întunecat in SCR-002 (UI-D16,
Task 694). The surface is Sticlă (glass) or Solid (UI-D30). Both themes are complete; every component is tested in both (ui-tests.md › Theme checks).

| Token | Use | Light | Dark |
| --- | --- | --- | --- |
| `--bg` | Page background | `#F2F2F7` | `#08080A` |
| `--surface` | Cards, dialogs, inputs | `#FFFFFF` | `#1C1C1E` |
| `--surface-2` | Section bands, selected rows, table header | `#E8E8EE` | `#2C2C30` |
| `--ink` | Body and heading text | `#0B0B0F` | `#F5F5F7` |
| `--ink-2` | Secondary text (meta, hints) | `#53535C` | `#A8A8B3` |
| `--line` | Dividers (decorative, not a control boundary) | `#D4D4DC` | `#333338` |
| `--line-strong` | Control borders (inputs, checkboxes, outline buttons) | `#6B6B76` | `#8E8E99` |
| `--primary` | Primary button fill, selected control fill, active nav indicator | `#3A7A0A` | `#92E82A` |
| `--on-primary` | Text and icons on `--primary` | `#FFFFFF` | `#0B1400` |
| `--primary-soft` | Selected segment background, active nav item background | `#E3F5C8` | `#2A3D0F` |
| `--on-primary-soft` | Text on `--primary-soft` | `#1E3A05` | `#DDF7B0` |
| `--link` | Links and text buttons | `#33700A` | `#A6EE4B` |
| `--focus` | Focus ring | `#0B57D0` | `#8AB4F8` |
| `--error` / `--error-soft` | Error text and icon / error banner background | `#B3261E` / `#FBE4E2` | `#FF8A80` / `#3A1E1C` |
| `--warn` / `--warn-soft` | Warning text (unconfirmed, offline) / warning banner background | `#7A4A00` / `#FCEFD2` | `#F2B85B` / `#3A2E14` |
| `--ok` / `--ok-soft` | Success text / success toast background | `#1E6B3A` / `#E1F1E6` | `#8FD3A5` / `#1B3324` |
| `--info` / `--info-soft` | Informational text / info banner background | `#1F4E8C` / `#E3ECF8` | `#9CC0F5` / `#1C2A3F` |
| `--disabled-ink` / `--disabled-bg` | Disabled control label / fill | `#6A6A73` / `#E2E2E8` | `#8E8E99` / `#2C2C30` |
| `--backdrop` | Dialog backdrop | `rgb(0 0 0 / 0.4)` | `rgb(0 0 0 / 0.6)` |

Rules:

- `--line` is never used as the only boundary of a control; controls use `--line-strong` (≥ 3:1, WCAG 1.4.11).
- State is never conveyed by colour alone (WCAG 1.4.1): every status (shared, unconfirmed, duplicate, error) carries text
  and, where useful, an icon.
- Category colours, chart palettes and per-user colours do not exist in V1.

### Contrast ratios (computed)

Computed with the WCAG 2.x relative-luminance formula. Since the FLOW 09 revision the script that recomputes every row
of this table from its hex values, and fails on any mismatch, is embedded in `stage-report.md` › Validation evidence
(`contrast-check.mjs`; the earlier session script was not kept, RV5-007). Thresholds: 4.5:1 for text
(WCAG 1.4.3 AA, normal-size text), 3:1 for non-text UI components and focus indicators (WCAG 1.4.11). Disabled controls
are exempt from 1.4.3; their labels are kept above 3:1 anyway.

| Theme | Foreground | Background | Use | Ratio | Minimum | Result |
| --- | --- | --- | --- | --- | --- | --- |
| light | `ink` #0B0B0F | `bg` #F2F2F7 | body text | 17.60:1 | 4.5:1 | pass |
| light | `ink` #0B0B0F | `surface` #FFFFFF | body text | 19.64:1 | 4.5:1 | pass |
| light | `ink` #0B0B0F | `surface2` #E8E8EE | body text | 16.10:1 | 4.5:1 | pass |
| light | `ink2` #53535C | `bg` #F2F2F7 | secondary text | 6.82:1 | 4.5:1 | pass |
| light | `ink2` #53535C | `surface` #FFFFFF | secondary text | 7.61:1 | 4.5:1 | pass |
| light | `ink2` #53535C | `surface2` #E8E8EE | secondary text | 6.24:1 | 4.5:1 | pass |
| light | `onPrimary` #FFFFFF | `primary` #3A7A0A | primary button label | 5.29:1 | 4.5:1 | pass |
| light | `onPrimarySoft` #1E3A05 | `primarySoft` #E3F5C8 | selected chip text | 10.92:1 | 4.5:1 | pass |
| light | `link` #33700A | `surface` #FFFFFF | link text | 6.06:1 | 4.5:1 | pass |
| light | `link` #33700A | `bg` #F2F2F7 | link text | 5.43:1 | 4.5:1 | pass |
| light | `error` #B3261E | `surface` #FFFFFF | inline error text | 6.54:1 | 4.5:1 | pass |
| light | `error` #B3261E | `errorSoft` #FBE4E2 | error banner text | 5.38:1 | 4.5:1 | pass |
| light | `warn` #7A4A00 | `warnSoft` #FCEFD2 | warning banner text | 6.56:1 | 4.5:1 | pass |
| light | `warn` #7A4A00 | `surface` #FFFFFF | warning text | 7.48:1 | 4.5:1 | pass |
| light | `ok` #1E6B3A | `okSoft` #E1F1E6 | success toast text | 5.57:1 | 4.5:1 | pass |
| light | `info` #1F4E8C | `infoSoft` #E3ECF8 | info banner text | 6.97:1 | 4.5:1 | pass |
| light | `ink` #0B0B0F | `errorSoft` #FBE4E2 | banner body | 16.18:1 | 4.5:1 | pass |
| light | `ink` #0B0B0F | `warnSoft` #FCEFD2 | banner body | 17.23:1 | 4.5:1 | pass |
| light | `ink` #0B0B0F | `infoSoft` #E3ECF8 | banner body | 16.48:1 | 4.5:1 | pass |
| light | `ink` #0B0B0F | `okSoft` #E1F1E6 | toast body | 16.77:1 | 4.5:1 | pass |
| light | `focus` #0B57D0 | `bg` #F2F2F7 | focus ring (non-text) | 5.72:1 | 3:1 | pass |
| light | `focus` #0B57D0 | `surface` #FFFFFF | focus ring (non-text) | 6.39:1 | 3:1 | pass |
| light | `lineStrong` #6B6B76 | `surface` #FFFFFF | control border (non-text) | 5.26:1 | 3:1 | pass |
| light | `lineStrong` #6B6B76 | `bg` #F2F2F7 | control border (non-text) | 4.72:1 | 3:1 | pass |
| light | `primary` #3A7A0A | `surface` #FFFFFF | selected control fill (non-text) | 5.29:1 | 3:1 | pass |
| light | `disabledInk` #6A6A73 | `disabledBg` #E2E2E8 | disabled label (exempt; kept legible) | 4.15:1 | 3:1 | pass |
| light | `primary` #3A7A0A | `bg` #F2F2F7 | active navigation bar (non-text, UI-D28) | 4.74:1 | 3:1 | pass |
| dark | `ink` #F5F5F7 | `bg` #08080A | body text | 18.38:1 | 4.5:1 | pass |
| dark | `ink` #F5F5F7 | `surface` #1C1C1E | body text | 15.63:1 | 4.5:1 | pass |
| dark | `ink` #F5F5F7 | `surface2` #2C2C30 | body text | 12.77:1 | 4.5:1 | pass |
| dark | `ink2` #A8A8B3 | `bg` #08080A | secondary text | 8.50:1 | 4.5:1 | pass |
| dark | `ink2` #A8A8B3 | `surface` #1C1C1E | secondary text | 7.22:1 | 4.5:1 | pass |
| dark | `ink2` #A8A8B3 | `surface2` #2C2C30 | secondary text | 5.91:1 | 4.5:1 | pass |
| dark | `onPrimary` #0B1400 | `primary` #92E82A | primary button label | 12.38:1 | 4.5:1 | pass |
| dark | `onPrimarySoft` #DDF7B0 | `primarySoft` #2A3D0F | selected chip text | 10.16:1 | 4.5:1 | pass |
| dark | `link` #A6EE4B | `surface` #1C1C1E | link text | 12.12:1 | 4.5:1 | pass |
| dark | `link` #A6EE4B | `bg` #08080A | link text | 14.25:1 | 4.5:1 | pass |
| dark | `error` #FF8A80 | `surface` #1C1C1E | inline error text | 7.45:1 | 4.5:1 | pass |
| dark | `error` #FF8A80 | `errorSoft` #3A1E1C | error banner text | 6.65:1 | 4.5:1 | pass |
| dark | `warn` #F2B85B | `warnSoft` #3A2E14 | warning banner text | 7.45:1 | 4.5:1 | pass |
| dark | `warn` #F2B85B | `surface` #1C1C1E | warning text | 9.55:1 | 4.5:1 | pass |
| dark | `ok` #8FD3A5 | `okSoft` #1B3324 | success toast text | 7.78:1 | 4.5:1 | pass |
| dark | `info` #9CC0F5 | `infoSoft` #1C2A3F | info banner text | 7.76:1 | 4.5:1 | pass |
| dark | `ink` #F5F5F7 | `errorSoft` #3A1E1C | banner body | 13.95:1 | 4.5:1 | pass |
| dark | `ink` #F5F5F7 | `warnSoft` #3A2E14 | banner body | 12.20:1 | 4.5:1 | pass |
| dark | `ink` #F5F5F7 | `infoSoft` #1C2A3F | banner body | 13.28:1 | 4.5:1 | pass |
| dark | `ink` #F5F5F7 | `okSoft` #1B3324 | toast body | 12.48:1 | 4.5:1 | pass |
| dark | `focus` #8AB4F8 | `bg` #08080A | focus ring (non-text) | 9.50:1 | 3:1 | pass |
| dark | `focus` #8AB4F8 | `surface` #1C1C1E | focus ring (non-text) | 8.07:1 | 3:1 | pass |
| dark | `lineStrong` #8E8E99 | `surface` #1C1C1E | control border (non-text) | 5.25:1 | 3:1 | pass |
| dark | `lineStrong` #8E8E99 | `bg` #08080A | control border (non-text) | 6.17:1 | 3:1 | pass |
| dark | `primary` #92E82A | `surface` #1C1C1E | selected control fill (non-text) | 11.18:1 | 3:1 | pass |
| dark | `disabledInk` #8E8E99 | `disabledBg` #2C2C30 | disabled label (exempt; kept legible) | 4.29:1 | 3:1 | pass |
| dark | `primary` #92E82A | `bg` #08080A | active navigation bar (non-text, UI-D28) | 13.15:1 | 3:1 | pass |

Result: **54 of 54 rows pass** (52 at FLOW 05; FLOW 09 added the active-navigation bar on `bg` in both themes). The
`--primary-soft` pill measures 1.23:1 on `surface` light and 1.35:1 dark, so it no longer carries the state: the
3 px `--primary` bar does, at 7.85:1 / 8.53:1 on `surface` (rows "selected control fill") and 7.31:1 / 9.40:1 on `bg`
(RV3-018). Every body-text pair is ≥ 4.5:1 (lowest body-text pair: light `error` on `errorSoft`,
5.38:1; lowest secondary-text pair: light `ink2` on `surface2`, 6.70:1).

## 2. Typography

- **Font:** the system UI stack `system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", "Helvetica Neue", Arial,
  sans-serif`. No web font is downloaded or bundled: no remote fonts (ADR-021) and no brand typeface exists. The stacks
  listed render Romanian comma-below letters (ș, ț) on current Android, iOS, Windows and macOS system fonts — **to be
  verified** on the pilot devices in FLOW 13 (UI-D20; a bundled open-licence font is the fallback if a device shows
  cedilla or missing glyphs).
- **Numerals:** `font-variant-numeric: tabular-nums` for energy, loads, reps, timers and totals, so columns align.
- **Scale** (rem at a 16 px root; the root is not changed, so browser text-size settings scale everything):

| Token | Size / line height | Weight | Use |
| --- | --- | --- | --- |
| `--fs-xs` | 13 px / 18 px | 400 | Nav labels, badges, meta under rows. Minimum text size anywhere. |
| `--fs-sm` | 14 px / 20 px | 400 | Hints, helper text, table cells at 1280 px |
| `--fs-md` | 16 px / 24 px | 400 | Body text, **every input** (16 px avoids the automatic zoom on input focus in iOS Safari) |
| `--fs-lg` | 18 px / 26 px | 600 | `h2` section headings, row titles |
| `--fs-xl` | 22 px / 28 px | 700 | `h1` screen titles |
| `--fs-2xl` | 28 px / 34 px | 700 | Key numbers: portion energy preview, plate result, timer |
| `--fs-display` | 34 px / 36 px | 800 (`--fw-display`) | Display numerals of the Fitness look (Task 697): token only until a screen splits the figure from its unit |

- Text never overflows its container at 200% zoom (WCAG 1.4.4) and at 390 px; long Romanian words wrap with
  `overflow-wrap: anywhere` only in user-provided text (names, labels, notes), never in controls, whose labels must fit
  (design rule: if a label does not fit at 390 px, the copy changes).

## 3. Spacing, layout grid and breakpoints

- **Spacing scale** (`--s-1` … `--s-8`): 4, 8, 12, 16, 20, 24, 32, 48 px. Screen side padding 16 px at < 600 px, 24 px
  at ≥ 600 px. Vertical rhythm between sections 24 px; between fields 16 px; label to field 4 px.
- **Grid:** single column below 1024 px. At ≥ 1024 px: navigation rail 200 px + content area; content max width 720 px
  (forms 560 px, dialogs 480 px, confirmations 400 px); screens that declare **two panes** use two columns of the
  content area with a 16 px gap (SCR-010, SCR-022, SCR-023, SCR-030, SCR-042, SCR-044).
- **Breakpoints** (min-width): `--bp-sm` 600 px (dialogs become centred panels; padding 24 px), `--bp-lg` 1024 px
  (navigation rail; two panes). Acceptance widths: **390 px** (phone) and **1280 px** (desktop) (FLOW 01 ER §K).
- **No horizontal page scroll at 390 px** (and down to 320 px, WCAG 1.4.10 reflow): wide content (CSV raw rows, import
  preview at 390 px) scrolls inside its own labelled, keyboard-focusable region or reflows to cards.
- **Safe areas:** the bottom navigation adds `env(safe-area-inset-bottom)` padding for installed PWAs on notched phones.

## 4. Shape, elevation, motion

| Token | Value | Use |
| --- | --- | --- |
| `--r-sm` | 6 px | Inputs, buttons, badges |
| `--r` | 10 px | Cards, list groups |
| `--r-lg` | 26 px | Dialogs, bottom sheets (top corners only on phone), the glass cards. Revised 2026-12-15 (Task 697): was 16 px |
| `--r-pill` | 999 px | Status tags |
| `--shadow-1` | `0 1px 2px rgb(0 0 0 / 0.08)` | Cards (light); dark uses `--surface-2` borders instead of shadow |
| `--shadow-2` | `0 4px 12px rgb(0 0 0 / 0.12)` | Menus, toasts |
| `--shadow-3` | `0 12px 32px rgb(0 0 0 / 0.18)` | Dialogs |
| `--t-fast` | 120 ms ease-out | Hover, press, focus ring appearance |
| `--t-base` | 200 ms ease-out | Sheet and dialog enter, toast enter |

- **Reduced motion:** under `prefers-reduced-motion: reduce` every transition and animation duration is 0 ms; dialogs
  and toasts appear without movement. No screen depends on motion to convey meaning; the rest timer is a text countdown,
  not an animation, and its last seconds do not flash (WCAG 2.3.1).
- No parallax, no auto-playing animation, no skeleton shimmer under reduced motion (skeletons are static blocks).

## 5. Icons

- A small set of monochrome SVG icons, **bundled in the app code** as React components (`src/shared/ui/icons/`), drawn
  with `currentColor` so they follow the theme. No icon font, no CDN, no sprite fetched at runtime (ADR-021).
- Source: either hand-drawn simple paths or an open-licence icon package imported per icon at build time; the package
  and its licence are verified in FLOW 11 before adoption (no dependency with an unknown licence). Until then, the
  required set is: notebook (Jurnal), bowl (Mâncare), dumbbell (Antrenamente), people (Conexiuni), person (Cont),
  chevron-left, chevron-right, plus, more-vertical (row menu), check, close, alert, info, clock (timer), lock (private
  hint), copy, share, calendar, upload, download.
- Every icon is decorative (`aria-hidden="true"`) next to visible text, or the sole content of an icon button that has an
  accessible name from the copy table. Icon-only buttons exist only for the row menu (`k:food.entry.menu` style names)
  and the day/month steppers; all others show text.
- Size 20 px in controls, 24 px in the navigation; hit area always ≥ 44 × 44 px.

## 6. Controls

| Control | Component | Anatomy and states |
| --- | --- | --- |
| Button | CMP-010 | Variants: `primary` (fill `--primary`, text `--on-primary`), `secondary` (surface, `--line-strong` border, `--ink` text), `text` (`--link` text, underline on hover), `danger` (text `--error`, used only in confirm dialogs for destructive actions). Height 44 px under `pointer: coarse`, 40 px with a mouse; min width 44 px; label never wraps. States: hover (fill darkened 8% via `color-mix`), pressed, focus-visible (ring), busy (spinner + label kept, `aria-busy`), `aria-disabled` (label `--disabled-ink`, fill `--disabled-bg`, still focusable, UI-D08). Native `disabled` is never used: a request in flight sets `busy` (`aria-busy`, `aria-disabled`, repeat presses ignored
in the handler) so keyboard focus stays on the button (RV3-024). |
| Text field | CMP-011 | Visible label above (`--fs-sm`, `--ink`), input 16 px text, `--line-strong` 1 px border, `--r-sm`; hint below in `--ink-2`; error below in `--error` with an alert icon and the border 2 px `--error`. Textarea variant grows to 6 lines then scrolls. |
| Number field | CMP-014 | Text input `inputmode=decimal`; accepts `,` or `.` as decimal separator; shows the value back in `ro-RO` format; never clamps (ADR-012): out-of-range values stay visible with an error. Optional unit suffix outside the input. |
| Choice group (segmented / radios) | CMP-016 | `radiogroup` with a visible legend. Two or three short options render as a segmented control (each segment ≥ 44 px tall, selected = `--primary-soft` with `--on-primary-soft` text and a check icon); longer options render as stacked radios. **No option is preselected unless the screen says so** (D-301, BR-038). |
| Checkbox | CMP-017 | 24 px box with `--line-strong` border, check in `--on-primary` on `--primary`; the whole label row is the hit area (≥ 44 px). |
| Date input | native `input type=date` | Formatted by the browser in the device locale; the visible label states the meaning ("Data în jurnal", "Data antrenamentului"). |
| Select | native `select` | Used only in the import column mapping. |
| Menu button | CMP-026 | Button with `aria-haspopup="menu"`; menu items are `menuitem`s; arrow keys move; Escape closes and returns focus. |

## 7. Cards, lists and content blocks

- **Card:** `--surface`, `--r`, `--shadow-1` (light) or a 1 px `--line` border (dark), 16 px padding. Used for the
  journal hub sections, the workout start card, the import offer, invitation identity.
- **List row (CMP-021):** full-width link or button, min height 56 px, title (`--fs-md`, 600) and meta (`--fs-xs`,
  `--ink-2`); trailing chevron for navigation, trailing menu button for actions (separate hit area). Rows are separated
  by `--line`.
- **Description list:** label in `--ink-2`, value in `--ink`; stacked at 390 px, two columns at ≥ 600 px.
- **Status tag (CMP-029):** pill with text and optional icon: neutral (`--surface-2`/`--ink`), info, warn, ok, error
  using the soft background with the strong text colour (pairs in the contrast table).
- **Empty state (CMP-019):** a short sentence in `--ink-2` and, where useful, one primary action. No illustration.

## 8. Navigation components

- **Top bar (CMP-002):** 56 px tall, `--surface`, bottom `--line`; left: wordmark "ritm." (link to `/jurnal`, accessible
  name from `k:shell.homeLink`, navigation.md § 1); centre (≥ 600 px) or below (< 600 px): the screen
  title is in `main` as `h1`, not in the bar; right: "Cont" text button with person icon.
- **Bottom navigation (< 1024 px, CMP-003):** at least 64 px + safe-area inset, height driven by content; 4 equal items;
  icon 24 px above the label (`--fs-xs`, 13 px; the label may wrap to two lines and is never truncated, UI-D29); active
  item: a 3 px `--primary` bar on the item's top edge, label 600 weight, `aria-current` (UI-D28); the `--primary-soft`
  pill behind the icon is decoration only.
- **Navigation rail (≥ 1024 px, CMP-003):** 200 px, items 48 px tall with icon and label in a row; the active bar is on
  the item's left edge.
- **Back:** screens below a destination show a text button "Înapoi" with a chevron at the top of `main` (not in the top
  bar). It goes back in history when the previous entry is the parent route, otherwise it replaces the current entry
  with the parent; it never pushes an entry (UI-D22, navigation.md § 6, RV3-007).
- **Step indicator (import):** "Pasul n din 5" text plus an ordered list of steps.

## 9. Feedback

| Pattern | Component | When | Behaviour |
| --- | --- | --- | --- |
| Inline field error | CMP-018 | A field fails a rule (on blur or on submit) | Text under the field in `--error`, icon, `aria-describedby`; on submit a summary at the top of the form (`role=alert`) lists the problems as links to the fields |
| Save status | CMP-023 | Any write | Text + icon: "Se salvează…" (busy), "Salvat pe acest dispozitiv" (ok, workout sets), "Neconfirmat încă" + "Încearcă din nou" (warn), conflict → CMP-024 |
| Toast | CMP-015 | Success of a navigation-ending action; deletion with Undo | Bottom of the screen above the nav (390 px) or bottom-left of the content (1280 px); `--ok-soft` or `--surface`; polite live region; success toasts hide after the person's next action or route change (no fixed timeout — WCAG 2.2.1; and D-342 forbids a fixed Undo window); one toast at a time |
| Banner | CMP-004 | Offline, session expired | Full-width strip under the top bar; `--warn-soft`/`--warn` (offline) or `--info-soft`/`--info`; `role=status`; stays while the condition lasts |
| Confirmation | CMP-013 | Destructive or consent-changing actions | Title states the effect; the safe button is focused; destructive button uses `danger` text |
| Denied | CMP-025 | Trainer read denied | Replaces the protected content with `k:error.denied` and a link back; never shows stale data |
| Conflict | CMP-024 | Stale revision | Shows "Valoarea actuală" and "Modificarea ta" side by side (stacked at 390 px) with "Aplică din nou modificarea mea" / "Renunță la modificarea mea" |
| Loading | CMP-020 | Query pending > 0 ms | Static skeleton blocks the size of the expected rows, plus visually hidden "Se încarcă…"; no spinner for page loads; spinner only inside a busy button |

## 10. Charts

One chart is specified, for F-097 Exercise progress graph (D-501). Daily totals stay text (BR-012), trainer aggregates are
not offered (BR-025, D-500) and the calendar (F-045) is a date grid.

- **Component:** `ProgressLine` (CMP-188): one series, one point per confirmed session, drawn as inline SVG; no charting
  library and no new dependency (QG-08).
- **Colour:** the line and points use `--primary` on `--surface` (7.85:1 light, 8.53:1 dark, above the 3:1 needed for a
  graphic, UI-D28); the axis and grid use `--border`. Colour is never the only carrier: every point is a button with a
  visible focus ring and a text name (date and load).
- **Text alternative:** a table of the same points (date, load) follows the graph and is the accessible name target.
- **Size:** 320 px high 160 at 390 px; the graph spans the column. The y axis starts at the lowest plotted load, not at
  zero, and is labelled with the unit.
- **No other chart is specified.** A later feature that needs one starts from the `dataviz` method and adds tokens here.

## 11. Focus and disabled states

- **Focus visible:** every interactive element shows a 2 px solid `--focus` outline with a 2 px offset on
  `:focus-visible` (contrast ≥ 3:1 against `--bg` and `--surface` in both themes, table above). Inputs show the ring in
  addition to their border. The ring is never removed (`outline: none` without a replacement fails lint, FLOW 11).
- **Focus not obscured (WCAG 2.4.11):** the sticky top bar, bottom navigation and timer bar reserve space with
  `scroll-padding-top` / `scroll-padding-bottom` so a focused field is never hidden behind them.
- **Focus order** follows the visual order; dialogs trap focus and return it to the opener on close; route changes move
  focus to the `h1` (`tabindex=-1`).
- **Disabled:** prefer `aria-disabled` with a stated reason (UI-D08). Visual: `--disabled-bg` fill and `--disabled-ink`
  label (≥ 3:1, see table); cursor `not-allowed` with a mouse. A disabled control never hides the reason; the reason text
  is visible next to it (e.g. D-314 finish hint, F-033 confirmation hint).

## 12. Composition rules

1. **Rendering only in components.** A component formats and lays out; it never computes energy, plates, prefill,
   totals, access or statuses. It calls the owning domain's model functions or use cases (components.md › Separation).
2. **One `h1` per screen**, then `h2` for sections; no skipped heading levels.
3. **One primary button per view** (the main action of the screen or dialog); other actions are secondary or text.
4. **Labels are visible**; placeholders only show an example and never replace a label.
5. **Copy comes from the typed key table** (`t('key')`, ADR-014); JSX contains no literal user-facing text (lint rule,
   FLOW 11).
6. **Numbers, dates and units** are formatted with `Intl` in `ro-RO`; stored values are never reformatted in place
   (BR-015 display-only conversion).
7. **No optional feature in onboarding** (J-05); optional actions appear as secondary actions where they are used.
8. **Destructive and consent-changing actions confirm** (CMP-013); deletions offer Undo (D-342).
9. **Trainer views never show cached client data** after a denial or while offline (UI-D09).
10. **Shared components are justified by at least two users** (components.md); a component used by one screen lives in
    that screen's domain `ui/` folder.

## 13. Decisions of this document

| ID | Decision | Alternatives | Rationale | Confidence | Reversible |
| --- | --- | --- | --- | --- | --- |
| UI-D15 | System font stack; no bundled or remote font | Bundle an open-licence font | No remote fonts (ADR-021); no brand typeface in the baseline; smallest bundle | 85% | Yes |
| UI-D16 | Mode is Sistem (follows the device) by default; Luminos and Întunecat and the surface (Sticlă, Solid) are a per-device choice in SCR-002 for everyone, kept on the device only. Revised 2026-12-15 (owner, Task 694; ADR-031): replaces "no in-app switch in V1" | No switch (the earlier decision) | The owner asked for the toggles in the menu for everyone; no account data, no network call | 85% | Yes |
| UI-D17 | Fitness lime primary: `#3A7A0A` (light) and `#92E82A` (dark), with black or white labels chosen for contrast. Revised 2026-12-15 (owner, Task 695): replaces the green-teal `#1D5C47` / `#7FC8AA` | Keep the green-teal primary | The owner chose the Apple-Fitness-style look (rings, bold numerals, lime action colour); every pair of the contrast table still passes | 85% | Yes |
| UI-D18 | 44 px touch targets under coarse pointers; 40 px with a mouse | 48 px everywhere | WCAG 2.5.5 enhanced target size; phone-first gym use with gloves or sweat; denser desktop tables | 85% | Yes |
| UI-D19 | No fixed-duration toasts; Undo stays until the next change or route change | 5 s toast | D-342 forbids an invented Undo time; WCAG 2.2.1 timing | 90% | Yes |
| UI-D20 | Romanian glyph rendering verified on pilot devices before release | Assume system fonts support ș and ț | Device fonts were not checked in this session | 85% | Yes |
| UI-D28 | The active navigation item is marked by a 3 px `--primary` bar plus weight 600 (FLOW 09 RV3-018) | `--primary-soft` pill only | A state indicator needs 3:1 (WCAG 1.4.11); the pill is 1.23:1 light and 1.35:1 dark | 90% | Yes |
| UI-D29 | Navigation labels may wrap to two lines; the bar height follows content (FLOW 09 RV3-017) | Never wrap; icon-only at large text | At 200 % text "Antrenamente" cannot fit 97.5 px on one line; truncation hides the name (WCAG 1.4.4, 1.4.10) | 85% | Yes |
| UI-D30 | Glass surface: the shell's bars, menus, dialogs and cards (the sign-in card and the import card) are translucent with a 22 px blur at 180 % saturation, a bright edge and an inset top highlight (`--glass-highlight`), over a soft ambient colour behind the page; progress rings and bold numerals carry the Fitness look. Solid has none of these. Task 695, ADR-031; revised 2026-12-15 (owner, Task 697): blur 20 px to 22 px, saturation 160 % to 180 %, cards and highlight added | Glass everywhere; no ambient colour | One look across the app; solid stays plain for slow devices, reduced transparency and the admin lock | 80% | Yes |

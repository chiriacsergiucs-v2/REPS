# Watercolor Design Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the four current designs with two Watercolor designs (Bărbat, Femeie), each light and dark, on web and mobile.

**Architecture:** Keep the existing picker. `barbat` becomes the base theme in `tokens.json` (no `data-theme`, as `reps` is today); `femeie` is the only entry of `DESIGNS`. Surfaces stay; layouts change on Astăzi, Adaugă aliment and the active workout only.

**Tech Stack:** `@reps/tokens` generator, CSS, React, Expo / React Native, Supabase SQL, Vitest, pgTAP.

**Spec:** `docs/superpowers/specs/2027-01-01-watercolor-design.md`

## Global Constraints

- The design-system artifact `b3e13caa-4dd6-408f-9d9d-4ba2b813bfae` is updated first; tokens follow. Read its `SKILL.md` before editing.
- WCAG 2.2 AA: 4.5:1 text, 3:1 controls, brand fills and focus.
- No font, script or style from another origin. CSP `font-src 'self'`: no font inlined as `data:`.
- Text through `t()` with typed keys, Romanian.
- No current function leaves the three restyled screens. No drawing mock data ships.
- Applied migrations are never edited. Dependencies pinned exactly and added to the boundary allow-list.
- Reduced motion stops the washes; reduced transparency or glass off turns Sticlă into Solid.
- One branch `ops_i_did_it_again/dazzling-wright-yj1iy3`, pull request 604, one commit per task, `export PATH=/opt/node24/bin:$PATH`.
- Before each commit: `pnpm exec vitest related --run <changed files>`; add `pnpm test:unit` when imports or dependencies change.

## Review Focus

- A device that stored `reps`, `quiet-luxury`, `liquid-glass`, `dark-titanium` or `new-67`: opens in Bărbat, keeps mode and surface (Task 3).
- A stored accent on the other design or mode: button text stays readable (Task 3, `accent-contrast`).
- A user with a customised Astăzi layout: layout unchanged (Task 7).
- An admin who chose a default surface: the migration leaves it (Task 6).
- Text at 200 % and 320 px width on the three restyled screens: nothing clipped or hidden (Tasks 7-9).

## Tasks

### Task 1: Record the decision

**Files:** Create `docs/adr/ADR-062-watercolor-design.md`; modify `docs/adr/ADR-000-index.md` (lifecycle row, register row, totals), `planning/tasks.json` (tasks from 1048).

**Produces:** planning task number used in every later commit message.

- [ ] ADR-062 amends ADR-031, ADR-053, ADR-055: two designs, default Bărbat and Solid, Watercolor shapes on all surfaces, OFL-1.1 allowed (owner, 2027-01-01).
- [ ] Add the planning task, and one legal item for the OFL notices.
- [ ] `pnpm docs:generate && pnpm docs:check` exits 0. Commit.

### Task 2: Update the design-system artifact

**Files:** artifact `project/tokens.json`, `project/README.md` (edit copies, publish with `publish_files`).

**Produces:** the token values Task 3 copies into `packages/tokens/tokens.json`.

- [ ] Write the Bărbat values (base, six themes `{dark,light}-{glass,solid,outline}`):

| token | light | dark |
| --- | --- | --- |
| surface-100 | #f6f9fc | #0f1424 |
| surface-200 solid | #ffffff | #1a2036 |
| ink | #1e1b2e | #f4f4f8 |
| muted | #474156 | #b9bdd0 |
| brand / brand-ink | #2563eb / #ffffff | #7aa2ff / #000000 |
| accent | #4f46e5 | #a5b4fc |
| fresh | #0f766e | #5eead4 |
| focus | #1e40af | #bfdbfe |
| control-border | #6b7280 | #7b83a3 |

- [ ] Status colours stay per mode (light #2f6b00, #7a4f00, #b3002b; dark #92e82a, #ffb340, #ff8ca3 as today for error in `DARK_STATUS`). Glass surface-200: light #ffffffb8, dark #ffffff12. Outline surface-200: transparent fill over the page, card-border = control-border at 40 %.
- [ ] Radius: md 20, lg 28, pill 999, outline-card 28, outline-control 999, outline-input 20. Type: headings "Plus Jakarta Sans", body "Inter", both with the current system stack as fallback.
- [ ] README: replace the Decision section with the two designs. Verify with `read_file`.

### Task 3: Tokens and design ids

**Files:** Modify `packages/tokens/tokens.json`, `packages/tokens/src/themes.ts`, `scripts/generate-native.mjs` (only if it cannot emit the per-theme brand), `packages/ui-native/src/theme.tsx`, `apps/web/src/platform/appearance/index.ts`, `apps/mobile/src/platform/appearance.tsx`, both `AppearanceSection.tsx` and `AccentSection.tsx`, `packages/i18n/src/ro-identity.ts`, `apps/web/index.html`, `apps/web/public/manifest.webmanifest`, `apps/mobile/app.config.ts` (splash and icon background).
**Tests:** `tests/shared/theme-contrast.test.ts`, `tests/platform/{tokens-native,tokens-edge-web,tokens-contrast,appearance}.test.ts`, `tests/ui/ui-kit/accent-contrast.test.ts`, `tests/find-it/identity/{catchup-theme,accent}.test.tsx`, `apps/mobile/tests/ui/{gaps-kit-theme,t3-kit,accent-section,appearance-section}.test.tsx`.

**Produces:** `DESIGN_IDS = ['barbat', 'femeie'] as const`; `DESIGNS: Readonly<Record<'femeie', Design>>`; `parseDesignId(value: unknown): DesignId | null`; `applyDesign(base, id)` returns `base` for `'barbat'`.

- [ ] Failing tests first:

```ts
test.each(['reps', 'quiet-luxury', 'liquid-glass', 'dark-titanium', 'new-67'])('%s is no longer a design', (id) => {
  expect(parseDesignId(id)).toBeNull();
});
test('the two designs', () => expect(DESIGN_IDS).toEqual(['barbat', 'femeie']));
```

In `appearance.test.ts`: `readChoice` of `{mode:'dark',surface:'glass',design:'reps'}` returns `{mode:'dark',surface:'glass'}`.

- [ ] Femeie values (light / dark): surface100 #fdf9fb / #1c1018; surfaceSolid #ffffff / #2a1a24; ink #1e1b2e / #f8f2f6; muted #474156 / #cdbbc6; brand #be123c / #fb7185; brandInk #ffffff / #000000; accent #7e22ce / #d8b4fe; fresh #047857 / #6ee7b7; focus #9f1239 / #fecdd3; controlBorder #6b7280 / #9b8292; radius md 20, lg 28.
- [ ] Labels: `'appearance.design.barbat': 'Bărbat'`, `'appearance.design.femeie': 'Femeie'`. Accent names: Bărbat "Albastru, Indigo, Turcoaz"; Femeie "Roz, Violet, Verde" (order `brand, accent, fresh`), replacing the numbered "Accent n".
- [ ] Remove the `reps` special cases (`'barbat'` takes their place) and the `whiteInk` list.
- [ ] `pnpm tokens:generate && pnpm tokens:check`; update the pinned values in the listed tests to the new ones; all pass. Commit.

### Task 4: Fonts

**Files:** Modify `apps/web/src/main.tsx`, `packages/tokens` package (web font CSS import), `apps/mobile` root layout, `packages/ui-native/src/AppText.tsx`, `scripts/check-licences.mjs`, boundary allow-list.

- [ ] Add `'OFL-1.1'` to `ALLOWED` with the owner-decision comment.
- [ ] Web: `@fontsource-variable/plus-jakarta-sans`, `@fontsource-variable/inter` (latin, latin-ext). Mobile: `expo-font`, `@expo-google-fonts/plus-jakarta-sans`, `@expo-google-fonts/inter`. Check current APIs with Context7; pin exactly.
- [ ] Set `build.assetsInlineLimit` so `.woff2` files are never inlined.
- [ ] `pnpm check:licences && pnpm build && pnpm test:unit` exit 0; `dist` has no `data:font`; ă â î ș ț render in the font (screenshot). Commit.

### Task 5: Surfaces and washes

**Files:** Modify `apps/web/src/ui-kit/{designs,outline,base,tokens}.css`, `packages/ui-native/src/{Ambient,Chrome}.tsx`, `apps/mobile/tests/ui/gaps-kit-components.test.tsx`, `e2e/{theme-background,ui-kit-surfaces}.spec.ts`.

**Consumes:** `DesignId` (Task 3). Source values: the Stitch screens' `.wc-bg`, `.wc-wash-*`, `.wc-card` rules.

- [ ] Page washes per design behind every surface. Bărbat rgba: 37,99,235 · 13,148,136 · 79,70,229. Femeie: 225,29,72 · 147,51,234 · 16,185,129. Dark mode at half alpha.
- [ ] Solid: opaque card, centre-out wash and halo. Sticlă: translucent card, blur. Contur: 1 px `--control-border` mix, no card wash.
- [ ] Delete the Quiet Luxury, Liquid Glass and Dark Titanium blocks and the outline-only radii and flat tab bar.
- [ ] Animation: 24/30/27 s, transform and opacity only, none under `prefers-reduced-motion`.
- [ ] Failing test first: `Ambient` draws on solid; then implement. Screenshot 12 looks at 390 px. Commit.

### Task 6: Default surface Solid

**Files:** Create `supabase/migrations/20270101000100_identity_solid_surface.sql`; modify `packages/shared/src/appearance.ts`, `supabase/tests/{identity_admin_app_settings,identity_app_settings_surface}.sql`.

**Produces:** `FALLBACK_DEFAULTS = { mode: 'system', surface: 'solid', glassAllowed: true }`.

- [ ] Failing test: `expect(FALLBACK_DEFAULTS.surface).toBe('solid')` in `tests/platform/appearance.test.ts`.
- [ ] Migration mirrors `20261231140200_identity_outline_surface.sql`: set `'solid'` only where `private.app_settings_audit` has no `default_surface` row.
- [ ] SQL test: untouched default becomes solid; an admin's `glass` stays. Update the expected values in `app-settings.test.ts`, mobile appearance tests.
- [ ] `pnpm exec vitest related --run` passes; SQL tests run in CI. Commit.

### Task 7: Astăzi

**Files:** Modify `packages/shared/src/dashboard-presets.ts`, `apps/web/src/app/dashboard/{client-home.tsx,dashboard.css}`, `apps/mobile/src/features/dashboard/views.tsx`.
**Tests:** `tests/shared/dashboard-presets.test.ts`, `apps/mobile/tests/ui/gaps-dashboard-presets.test.tsx`.

- [ ] Failing test: `PRESETS.daily.map(([t]) => t)` equals `['food_today','add_food','workout_start','exercise_progress','trainer_note','goals_summary','water_today']`; sizes unchanged.
- [ ] Restyle as drawn: calories remaining as the large number with percent ring and three macro pills; workout card with session progress and "Continuă antrenamentul"; progress tiles. Use only data the widgets already have.
- [ ] Stored layouts still win (existing `dashboard-edit` tests pass). Screenshot against Stitch. Commit.

### Task 8: Adaugă aliment

**Files:** Modify `apps/web/src/domains/food/ui/{LabelEntryScreen.tsx,food.css}`, `apps/mobile/src/features/food/EntryScreen.tsx`.
**Tests:** `tests/find-it/food/{scr-012,scr-013,recent-tab}.test.tsx`, `apps/mobile/tests/ui/food-entry-modes.test.tsx`.

- [ ] Order as drawn: back and title with meal picker; search; tabs (the existing Caută, Recente, Manual); selected-food card with portion stepper and macro pills; full-width add button "Adaugă la {masă}".
- [ ] Existing label entry, barcode and other current controls stay, below the drawn block.
- [ ] All listed tests pass unchanged except where order is asserted. Screenshot. Commit.

### Task 9: Antrenament (active workout)

**Files:** Modify `apps/web/src/domains/strength/ui/{ActiveWorkoutScreen.tsx,strength.css}`, `apps/mobile/src/features/strength/ActiveWorkoutScreen.tsx`.
**Tests:** `tests/find-it/strength/scr-021-active.test.tsx`, `apps/mobile/tests/ui/strength-active.test.tsx`, `e2e/strength-workout.spec.ts`.

- [ ] Order as drawn: header with routine name, timer and "Finalizează"; exercise card "Exercițiul n din N" with last result; set table; current-set logger; rest timer; collapsible next exercises (collapsed content stays reachable by keyboard and screen reader).
- [ ] Every current control stays. All listed tests pass. Screenshot. Commit.

### Task 10: Record and verify

**Files:** Modify `planning/tasks.json`, `planning/test-gaps.md`, `docs/wiki/STATE.md`.

- [ ] One planning task for each drawn element Reps does not have (compare the six screens after Tasks 7-9, for example Favorite tab, quick suggestions).
- [ ] `node scripts/ci/static-checks.mjs` exits 0; task status and evidence set. Push; watch `verify` on pull request 604; replace the pull request body.

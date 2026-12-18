# UI components and customizable dashboards: competitor research

Research input and proposals only. This file does not change the approved scope, the feature register, the scope
manifest or any ADR. Accessed 2026-12-18. Language: English. Competitor facts come from public sources only; the
detail is in the five part files under `docs/research/work/parts/` (`ui-mfp.md`, `ui-yazio.md`, `ui-loseit.md`,
`ui-eatntrack.md`, `ui-dashboard-refs.md`). Every claim there carries a source URL or `[VERIFY]`; "inference" marks
reasoning, not a sourced fact. Library versions and licences were re-checked against the npm registry on 2026-12-18.

## 1. Summary

1. No researched competitor offers an Android-style editable dashboard (add, reorder, resize widgets). Customization is
   narrow, mostly Premium-gated, and in two apps unconfirmed (details in section 4).
2. MyFitnessPal moved the other way: its April 2026 redesign replaced the Diary tab with a fixed "Today" screen and says
   there is no way back (`ui-mfp.md`, Navigation). A fixed layout is the current direction of the market leader.
3. Table stakes across the four apps: a bottom tab bar, a logging entry point ("+"), a calories-remaining summary,
   macro bars or cards, and one card per meal.
4. Dashboard references (Android, iOS, Grafana, Home Assistant) all set size by grid spans, with allowed sizes declared
   per widget type. Almost none documents a non-drag way to reorder. WCAG 2.2 SC 2.5.7 (AA) requires one.
5. Evidence is thin for the four food apps: help centers returned 403, no live app was used and no screenshots were
   read except Eat & Track's promo images. Treat section 3 and 4 as a map of what is publicly known, not a full audit.

## 2. Evidence quality

| App | Best evidence | Main gap |
| --- | --- | --- |
| MyFitnessPal | Press release (2023), news and blog summaries of the 2026 Today tab | Help pages read only through search summaries; no screenshots |
| YAZIO | App Store and vendor iOS pages | Help center, Medium and feature board blocked; nav and components mostly unconfirmed |
| Lose It! | App Store listing, one personal blog, reviews | Customization rests on one caption; tab names and widgets not found |
| Eat & Track (S.R.L.) | Vendor site, blog, promo images viewed | Widget sizes and platforms; colours; any in-app captures |
| Dashboard references | Official platform docs, npm registry | Android user-side flow; GitHub stars; accessibility docs of three libraries |

Upgrade path: a hands-on session on Free and Premium accounts with screenshots would close most `[VERIFY]` items.

## 3. Component matrix

Cell values: yes (sourced), not found (searched, no source), n/a. "Not found" is not proof of absence.

| Component | MFP | YAZIO | Lose It! | Eat & Track |
| --- | --- | --- | --- | --- |
| Bottom tab bar | yes: Today, Progress, More; Plans (Premium+, one source) | yes: Diary tab confirmed, rest not found | not found (tab names unconfirmed) | yes: Jurnal, Rețete, PRO (raised centre), Specialiști, Profil |
| Logging "+" button | yes (blue plus) | not found | quick-action menu (opening unconfirmed) | yes (round "+" FAB) |
| Calories remaining summary | yes (calories card, tap opens pie chart) | yes (dashboard: consumed, remaining, burned; shape not found) | yes (Budget, Food, Exercise, Net header; newer circle header per users) | yes (ring "kCal rămase") |
| Macro display | yes (swipeable macro card) | not found | circle with up to 3 nutrients (user reviews) | yes (three linear bars) |
| Meal cards | yes (Breakfast, Lunch, others, Log button, "View All") | yes (meal categories, openable) | yes (meal sections with suggested calories) | yes (card per meal: ring, macro columns, camera, "…") |
| Date navigation | not found | not found | not found | yes (week strip of day rings, calendar icon) |
| Streak | yes (not hideable) | not found | yes (location unknown) | yes (flame chip) |
| Water | yes (Healthy Habits: water, exercise, steps) | yes | not found | yes (water card) |
| Weight / progress | yes (latest weight on Today; Progress tab) | yes (history insights, Pro) | yes (weight trend, milestones) | yes (PRO measurements report) |
| Charts | pie on tap; Progress trend charts | history insights (Pro) | "clean charts" (review) | ring and bars only seen |
| Paywall / upsell | gated macro views, AI coach | Pro plans; layout not seen | Premium for barcode, photo, reports | PRO tab, "Vreau PRO" button |
| Empty, loading, error states | not found | not found | not found | not found |
| Bottom sheets, date picker | not found | not found | not found | not found |

Observation (inference): no source documents the state set (empty, loading, error) of any competitor, so the component
book can not copy it. Ritm's own contracts in `docs/flow-05/components.md` are the better reference for states.

## 4. Customization and widgets

| Capability | MFP | YAZIO | Lose It! | Eat & Track |
| --- | --- | --- | --- | --- |
| Reorder dashboard cards | not found on 2026 Today tab; unofficial claim for the 2023 dashboard | "arrange diary elements" (Pro, snippet) | not found | not found |
| Hide / add cards | not found | not found | not found | meal count and names (PRO) |
| Resize cards | not found | not found | not found | not found |
| Display options | macro card: grams or percent, plus one extra view (Premium) | rename meal categories (Pro) | "edit the home screen" in one blog caption, unexplained | 16 colours, per-day goals (PRO) |
| OS home-screen widget | Android: calories and/or macros, resizable on Android 13+; iOS: calories, macros, water (iOS 18+ per one summary) | iOS: calories, nutrients, water (older vendor page); Android not found | not found | PRO widget: calories, macros, fibre; sizes and platforms not found |
| Tier | Premium for customization | Pro | unknown | PRO |

Conclusion: the four apps give users display toggles and meal naming, not a layout editor. This supports the dashboard as
a differentiator, and also shows nobody has proved demand for it. Demand is an open question (section 7).

## 5. Dashboard reference patterns

Source: `ui-dashboard-refs.md`.

- **Grid and sizes.** Android widgets declare default, min and max size and a resize mode (none, horizontal, vertical,
  both). iOS offers fixed families (small, medium, large) and no free resize. Grafana uses 24 columns with a 30 px row
  unit and stores `gridPos` x, y, w, h per panel. Home Assistant sets card size in grid columns and rows.
- **Edit mode.** iOS: touch and hold the background, tap Edit. Samsung Health: Edit home. Home Assistant: Edit, top
  right. Grafana: Editing or Viewing mode switch. Apple Health: Edit next to Pinned.
- **Per-widget configuration.** Android configure activity, reconfigurable by long-press on Android 12+. iOS Edit
  Widget, with the editor generated from intent parameters. Home Assistant has Config, Visibility and Layout tabs;
  visibility conditions (user, screen, time, entity state) are a candidate pattern.
- **Phone signal.** Notion's mobile apps do not support multiple columns (page FAQ, `ui-dashboard-refs.md`, Others).
- **Accessibility.** WCAG 2.2 SC 2.5.7 Dragging Movements (AA) needs a single-pointer alternative to dragging. W3C's own
  compliant examples are up/down buttons and pop-up move menus. Apple Health, Samsung Health and Home Assistant
  document only drag.

## 6. Proposals for Ritm

Proposals, not decisions. They need owner approval and, for anything touching scope, a change request.

### 6.1 Component book (build order)

1. Tokens: already a derived copy in `apps/web/src/ui-kit/tokens.css`; the design-system artifact wins (CLAUDE.md,
   Design source).
2. Atoms and molecules seen in all or most competitors: tab bar, "+" action, progress ring, macro bar, meal card, stat
   tile, streak chip, week strip.
3. Required states per component (default, loading, empty, error, disabled): follow `docs/flow-05/components.md`;
   competitors give no reference.
4. Every component takes already-computed props and emits intents (flow-05 separation of concerns), so the same contract
   serves `apps/web` and `packages/ui-native`.

### 6.2 Widget system

- A registry: each widget type declares id, default span, min span, max span, allowed resize axes, config schema, data
  hook and states. This matches the Android model (provider declares, host owns the grid).
- Layout stored per user as a list of `{id, type, x, y, w, h, config}`, mirroring Grafana's `gridPos`. Storage and
  authorization follow the existing rules (decided in the database, ADR-009).
- Edit mode with a per-widget toolbar: Move up, Move down, Size (menu of allowed spans), Configure, Remove. Drag is an
  enhancement on top, so WCAG 2.5.7 holds.
- Start with a small fixed set of widget types and sizes; free-form resize across arbitrary spans is the expensive part.

### 6.3 Libraries (registry facts re-checked 2026-12-18; all MIT)

| Target | Option | Version | Documented strength | Documented gap |
| --- | --- | --- | --- | --- |
| Web | react-grid-layout | 3.1.0 (2026-12-17) | drag, resize, breakpoints, layout serialization | README has no keyboard or accessibility text |
| Web | @dnd-kit/core + sortable | 6.3.1 / 10.0.0 (Dec 2024) | keyboard sensor, announcements, instructions | no resize; last release Dec 2024, about 2 years before access date |
| Web | gridstack | 14.1.1 | drag, resize, responsive | README has no accessibility text |
| Expo | react-native-sortables | 1.10.1 | sortable grid, mixed item sizes | accessibility not documented |
| Expo | react-native-reanimated-dnd | 2.0.0 | sortable lists and 2D grids; accessibility guide recommends move buttons | resize across cells not documented |

Inference: Expo needs a custom resize layer over a sortable; both platforms need the move and size buttons of 6.2 for
accessibility. A shared layout model in a package, with web and native renderers, fits the workspace layout in
CLAUDE.md. Licence sign-off by the owner or legal is still open.

## 7. Open questions (for the owner)

1. Scope: `docs/flow-10/scope-manifest.md` and `docs/flow-02/feature-register.md` returned no match for "dashboard",
   "widget" or "home screen" when searched. If that holds, a customizable dashboard is not in the approved scope and
   needs a change request before any build.
2. Demand: no competitor offers this, so it is untested. Is a smaller step (fixed Today layout plus a few display
   toggles, like MFP) enough for the first release?
3. Grid columns on phone and allowed spans: not decided; no source fixes a number for a phone-first app.
4. Should trainers get a dashboard, and what may they see through consent? Not researched.
5. OS home-screen widgets for the PWA: not researched; a PWA has no native home-screen widget API in what was read. Open.
6. Re-do the thin apps with screenshots from real accounts (YAZIO, Lose It!, MFP component detail).

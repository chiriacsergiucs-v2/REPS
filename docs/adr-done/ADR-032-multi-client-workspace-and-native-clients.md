# ADR-032: Multi-client workspace and native clients: a pnpm workspace, shared packages, and one Expo mobile app beside the web app

- Status: Accepted (owner, 2026-12-16, Question 169: "Approve ADR-032 as written and continue", in the Claude Code session, on PR #202 at its commit d24ad06). Phases 0 to 2 may proceed; phase 3 still waits for Question 170.
- Date: 2026-12-16 · Stage: Task 702 (multi-client phase 0), Epic 196 · Plan: `docs/migration/multi-client-plan.md`
- Change class: C4 (architecture, new runtime origins and client platform) and C5 (scope: native clients are not in the
  selected V1 scope). The highest class applies (`docs/flow-07/change-management.md` §3). Scope change request: §12.
- Lifecycle: `in progress (PR #202, Task 702)` in `docs/adr/ADR-000-index.md` (claim per `change-management.md` §5.1).

## Scope decision

Owner decisions, Claude Code session, 2026-12-16. The wording below is the decision as recorded for this ADR; the
owner's choices were made through the session's question prompt; their text is quoted here and on PR #202 (a message in a chat session is not a file in the repository).

- **D1, native stack:** "Expo with Expo Router." Plan row D1 recommended this (`docs/migration/multi-client-plan.md` §4).
- **D2, one app:** "One role-aware mobile app" for the client and the trainer (plan §4, row D2). Not two apps.
- **D7, UI sharing:** "Share model, data, i18n and tokens; keep separate UI per client." No `react-native-web` single UI
  (plan §4, row D7).
- **Scope of this ADR:** "Start phases 0 to 2 only": (0) this ADR and the change request, (1) the workspace skeleton and
  the web app move, (2) the shared packages. The Expo app (phase 3) waits for Question 170 (store accounts, bundle ids,
  submission date) and needs its own decision before it starts. Phases 4 to 6 are not authorised here.
- **Question 169** (approve this ADR as written) is answered: approved by the owner, 2026-12-16, option "Approve ADR-032 as written and continue" (`planning/questions.json`, Question 169). Question 171 asks the minimum Android and iOS versions and is open.
- **Later scope decision** (2026-12-16, recorded in the Revision history): the native clients enter the scope and phases 3 to 5 start. The "phases 0 to 2 only" line above is superseded by it.

## Problem

Reps is one Vite React web app installed as a PWA (`docs/migration/multi-client-plan.md` §1, citing `package.json:1-9`),
and `pnpm-workspace.yaml:1-4` lists the single root package. Native shells are deferred by ADR-002 (`docs/adr-done/ADR-002-application-platform.md`,
Decision, lines 40-51). The owner now wants an Android app and an iPhone app beside the web app. Shared code is
needed so that the two clients do not drift apart, but the React DOM screens cannot run in React Native, so the native
UI must be built separately. The repository must change shape before any native code can live in it.

## Constraints

- Authorization is decided in the database, never in the client (F-003, ADR-009, QG-13, `docs/flow-06/quality-gates.md:46`).
  A native client never decides access.
- Only `src/platform/backend` may call the backend SDK or a network API (EN-5, `docs/flow-04/domains.md:275`). The
  workspace must keep this as one network door, also in `packages/backend`.
- Exact pins, committed lockfile, frozen installs and an install-script allowlist (QG-08, `quality-gates.md:41`; ADR-004).
  Every new dependency states purpose, licence and telemetry check in its pull request (QG-08).
- No analytics or telemetry package (QG-08). No journal content or personal data in logs (QG-05, `quality-gates.md:38`).
- Visible text through `t()` with a typed Romanian key; `ro-RO` formatting (QG-07, `quality-gates.md:40`; ADR-014).
- No secret in the repository, the build or CI logs (QG-12, `quality-gates.md:45`). Store signing material is never in the repository.
- Offline: online-first idempotent saves, same-device workout draft, offline finishing not built (ADR-010).
- Migrations are forward-only (QG-10). This ADR adds no migration.
- Scope: build and deploy only what the approved scope selects (APF line 14, `docs/apf/Reps-V1-APF.md:14`;
  `docs/flow-10/scope-manifest.md:6-10`, 35 selected features). Native clients are not among them.
- "Never assume accounts or permissions exist" (APF line 102, `docs/apf/Reps-V1-APF.md:102`). Store accounts are owner actions.
- Health Connect (F-061 to F-063) is conditional and Android-native only (ADR-002 lines 26-27 and 50-51; `docs/flow-02/feature-register.md:71-73`).

## Alternatives

| Option | Benefits | Costs and reasons not chosen |
| --- | --- | --- |
| A. Expo with Expo Router, one role-aware app, shared packages, separate UI (chosen, D1, D2, D7) | Same language, React 19 and TypeScript as the web app; file-based routes; the model, data, i18n and tokens are shared | New runtime (React Native), its own UI kit, store accounts, native build chain; Expo SDK, React Native and Supabase compatibility to verify (verify) |
| B. Capacitor (hybrid shell) around the web app (ADR-002 option C) | Smallest change: the web UI is wrapped; one UI | Weaker native UX and no shared-UI win (plan §4, row D1); still needs store accounts; the camera and storage limits of the web view remain. Rejected by D1. If the owner picks it instead, phases 3 to 5 shrink (plan §5, Phase 0 risk) |
| C. Kotlin (Android) and Swift (iPhone), two native code bases | Full native APIs; Health Connect is Jetpack-native (ADR-002 line 27) | Two code bases for one product; the shared model and data would be rewritten or bridged; the team is small (plan §4, row D1) |
| D. react-native-web: one UI for web and native | One set of screens | Risks the web accessibility tests in `tests/ui` that use axe (plan §4, row D7); the web look is set by the design artifact, which is not shared as code (`CLAUDE.md` Design source) |
| E. Two mobile apps, one for the client and one for the trainer | Each app is simpler and smaller | Doubles store work and review (plan §4, row D2); D2 decided one app |
| F. Web only (keep ADR-002 as it is) | No new platform, no store accounts, no new origins | Does not meet the owner's request for Android and iPhone apps |

## Decision

1. **Workspace.** The repository becomes a pnpm workspace with `apps/web` and `apps/mobile`, and shared `packages/*`
   (`packages/shared`, `packages/i18n`, `packages/domain-<d>`, `packages/backend`, `packages/tokens`, `packages/ui-web`,
   `packages/ui-native`). The target tree and the folder names are the plan's §3; the names and the `@reps/` scope are
   defaults to confirm. Folders appear only when a package creates them (ADR-022; `CLAUDE.md` Repository layout).
2. **Phases in this ADR.** Phase 1 moves the web app to `apps/web` with its behaviour unchanged; phase 2 extracts the
   platform-neutral code into packages. The Phase 1 and 2 steps are the plan's §5 steps. Each phase is one pull request,
   or one per package where the plan marks it.
3. **Native stack (D1).** Expo with Expo Router for `apps/mobile`, when phase 3 is approved. The SDK is pinned exactly
   (ADR-004 exact pins); the version is chosen then, not here (verify, see Verification).
4. **One app (D2).** `apps/mobile` is one application for the client and the trainer. Roles are decided by the database
   (ADR-009) and shown by the app; the app holds no role logic that grants access.
5. **Shared and separate (D7).** Packages shared by both clients: `shared`, `i18n` (Reps's own `t()` and `ro-RO`
   formatting, no i18next), `domain-<d>` (`model/`, `data/`, `index.ts`), `backend` (the only Supabase SDK importer, with
   injected session storage and fetch), and `tokens` (design tokens). The UI is not shared: `ui-web` is the DOM kit from
   `src/ui-kit`, and `ui-native` is a React Native kit built from the same tokens.
6. **Network door.** `packages/backend` stays the only network code. The EN-5 test is re-pointed to the packages; the
   exact hosts the mobile app calls are listed in config (plan Phase 3 step 6).
7. **Storage ports.** Device storage is an interface in a package. The IndexedDB implementation stays in `apps/web`. The
   native store (for the same-device workout draft and pending commands, ADR-010) is a later decision with its own
   library choice (plan Phase 3 step 3).
8. **Text and formatting.** Visible text in both clients goes through `t()` with typed keys (QG-07). A lint rule covers
   `.tsx` under `apps/mobile`.
9. **Hosting and builds.** The web client stays on GitHub Pages (ADR-018). `pages.yml` builds `apps/web` only. Native
   builds are on demand, not on every push (plan Phase 5 step 4). OTA updates are off (§7).

## Supersession

Implemented ADRs are not edited (D-703; `change-management.md` §1 and §5.1). The four parts below are superseded as far as
they conflict with this ADR. Each stays in force for the rest of its content.

| ADR | State | Part superseded by this ADR | Part that stays |
| --- | --- | --- | --- |
| ADR-002 (`docs/adr-done/`) | done | The title's "native shells deferred": native clients are now decided (D1, D2) | Installable web app (PWA) for V1 (Decision, lines 40-43); Health Connect stays conditional and Android-only (lines 50-51) |
| ADR-004 (`docs/adr-done/`) | done | "A single package to start; workspace packages only when a second consumer exists" (lines 28-31) | Tool set, exact pins, lockfile, install-script allowlist |
| ADR-022 (`docs/adr-done/`) | done | The `src/domains/<d>/…`, `src/platform`, `src/shared`, `src/app` paths (lines 30-32, and the 2026-12-16 revision) once phases 1 and 2 move the files | The boundary rules: EN-1 to EN-5 and the domain matrix, re-pointed to package paths |
| ADR-018 (`docs/adr/`, Accepted by the owner, not yet done) | pending | The base path and PWA scope (line 39) only as far as the web app moves to `apps/web`; the reading that the static client is the whole client (lines 27-31) only for native clients | GitHub Pages for the web client; the backend in the EU; the CSP meta tag |

ADR-018 is accepted but not implemented, so under `change-management.md` §1 its correction is a dated `## Revision`
section written when this ADR is accepted, in the same pull request (`operating-model.md` §1.1). This draft does not
edit it.

## Rationale

- The owner chose Expo and one app (D1, D2), which the plan recommended. Sharing the model, data, i18n and tokens keeps
  the rules (EN-1 to EN-5, QG-07, the authorization rule) in one place, and separate UI avoids the axe-test risk of
  D (plan §4, row D7).
- The phases are sized so that phases 0 to 2 move files and add no native app. Each step is revertible by package
  (plan Phase 2 rollback). A native app waits for store facts the repository does not have (Question 170).
- Reserv was read as a reference, not as a template. Its layout (`apps/*`, `packages/*`) and its Expo choice (reserv
  ADR 015, in reserv's `docs/adr-done/`) match D1 and the workspace step. Choices that
  conflict with a settled Reps decision are not adopted (below). Reserv's ADR numbers are written with a space
  ("reserv ADR 015") so that the Reps reference check does not read them as Reps decisions with the same number.

### Reserv choices not adopted

| Reserv choice (source) | Not adopted in Reps | Why |
| --- | --- | --- |
| NestJS API (reserv `CLAUDE.md:9`; reserv ADR 003) | No API server; Supabase with SQL functions and RLS | ADR-005 (`docs/adr-done/ADR-005-backend-and-database.md`); authorization in the database (F-003, ADR-009) |
| Drizzle ORM and `packages/db` (reserv `CLAUDE.md:10`; reserv ADR 002) | Supabase migrations and SQL tests in `supabase/` | ADR-005; QG-10 forward-only migrations |
| oxlint (reserv `CLAUDE.md:13`; reserv ADR 001, line 21) | ESLint flat config with Reps's boundary and text rules | ADR-004 (ESLint, Prettier); EN-1 to EN-5 and QG-07 are the rules |
| Sentry for errors and crashes (reserv `CLAUDE.md:199`; reserv ADR 073) | No error-reporting SDK; no runtime telemetry | QG-08 "no analytics or telemetry package"; EN-5; Reps ADR-016 (pending, logs and monitoring) |
| i18next (reserv `packages/i18n/package.json:24`, version 26.4.5) | Reps's own `t()` over a typed Romanian key table, `Intl` `ro-RO` | ADR-014; QG-07 |
| EAS Update for JavaScript updates (reserv ADR 016, line 31) | Off. Each new host is an ADR decision | QG-08 (new origin), EN-5 (one network door), plan D6 |

EAS Build (on demand, for store builds) is not decided here; it is a later decision that cites reserv ADR 016 as a
reference and passes QG-08 and QG-12 first.

## Consequences

- The repository changes shape: about 134 files reference `src/(app|platform|shared|ui-kit|domains)` (plan §5 Phase 1
  step 6). The move is one mechanical pull request with the whole local fast set and CI `full` (plan §6).
- Store accounts are unknown. The Android application id and the iOS bundle identifier are not invented; they wait for
  Question 170. Their owner and cost are owner actions (APF line 102). Apple and Google fees are not verified (verify).
- Minimum Android and iOS versions are unknown (Question 171). Hermes support for `Intl` formatting is not verified
  (verify; plan Phase 2 step 2).
- OTA updates and EAS hosts are not adopted. A later decision names each host (QG-08, EN-5).
- Health Connect (F-061 to F-063) stays conditional. A native Android app makes it possible later; it is not built, and
  none of the three is in the selected V1 scope (`docs/flow-10/scope-manifest.md`, Scope table lines 30-66).
- Parity drift between web and native is a known risk. Each gap is a row in `planning/test-gaps.md` (D-729).
- The web deploy and its tests keep running from `apps/web`; no native build runs in CI until phase 5 is approved.

## Risks

- **Owner declines native (Question 169):** phases 3 to 5 are not started; this ADR is withdrawn or superseded. Phases 0
  to 2 are still useful on their own, but the owner must confirm that. Capacitor (B) remains the alternative.
- **Path breakage during the move:** scripts, tests, workflows, the ESLint config and docs reference `src/` paths. A
  miss is silent in some scripts; the impact matcher defaults to `full`, so a miss costs minutes, not correctness (plan §6).
- **Architecture tests break silently** (`tests/architecture/rules.ts`, `source.ts`) after a move. They must pass after
  every phase.
- **Expo and React Native versions** may conflict with exact pins and the pnpm release-age rules. Verify before phase 3.
- **Supabase SDK 2.120.0 on React Native** needs a storage adapter and an injected fetch. Not verified (verify; the pin is
  `package.json:64`).
- **Native session storage** must be in the platform's secure store, not plain storage (QG-12, plan Phase 3 step 2).
  Not verified in this repository (verify).
- **iPhone storage and background limits** differ from the browser (ADR-002 risks); must be checked on a real device (verify).
- **Authorization drift:** a native client that checks access itself would break F-003 and ADR-009. Only `supabase/`
  policies decide access.
- **Cost and accounts** are owner actions (Question 170). Nothing here assumes them.

## Reversibility

- Phases 0 to 2: high. Each package reverts by a squash revert; no data or migration is touched (plan Phase 1 and 2 rollback).
- This ADR before acceptance: withdrawn by closing draft pull request #202 and returning the index cell to `pending`
  (`change-management.md` §5.1 step 2).
- Phase 3 and later: medium. `apps/mobile` can be deleted, but store submissions, developer accounts and any OTA host
  are external and costly to undo. Those need their own decision.

## Verification

- Phase 0 (this change): `pnpm docs:check`, `pnpm check:ids`, `pnpm plan:check` and
  `node .claude/scripts/check-agent-files.mjs` exit 0 (Task 702 acceptance, `planning/tasks.json`).
- Phase 1: `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm typecheck` and `pnpm lint` from the root; the
  architecture tests; `pnpm test:ci-matchers` with the path matcher extended to `apps/web` and `packages/*`.
- Phase 2: the same set per package, plus `pnpm check:licences` and the network-door test on `packages/backend`.
- Phase 3 (not approved): device checks on Android and iPhone, and the store facts from Question 170.
- No new tests are written in phase 0 (D-729). Any uncovered item is a row in `planning/test-gaps.md`.

## Dependencies

ADR-002, ADR-004, ADR-005, ADR-009, ADR-010, ADR-014, ADR-015, ADR-017, ADR-018, ADR-022. Decisions: owner, 2026-12-16
(D1, D2, D7, phases 0 to 2). Questions 169 (approval), 170 (store accounts) and 171 (minimum versions). Task 702, Epic 196.
Plan: `docs/migration/multi-client-plan.md`.

## Scope change request (C5, with C4)

This is a request, not an edit. Frozen sources are not changed in this pull request.

| Field | Content |
| --- | --- |
| Trigger | Owner request, 2026-12-16: an Android and an iPhone app in addition to the web app |
| Class | C5 (scope: native Android and iPhone clients enter the release only by a C5 decision; `change-management.md` §3 line 48 and §7 line 145). C4 for the architecture (§3 line 47). Highest class: C5 |
| Impact list (§4) | Changed in this pull request: `docs/adr/ADR-032-…md` (this file), `docs/adr/ADR-000-index.md` (row, totals, register), `planning/tasks.json` (Task 702 status and evidence). Not changed, follow-up: the items below |
| Frozen sources that change | `docs/flow-10/scope-manifest.md` (Frozen source revision lines 13-26; the scope table has no native client and no F-061 to F-063); `docs/flow-10/selection.json` (the input of the selection run, which would list the new features and their closure); `docs/apf/Reps-V1-APF.md` (APF line 14 and the scope it sets; the team never edits the APF, an owner change makes a new APF version and hash, `change-management.md` §1 line 17). `planning/frozen.json` lists the frozen files and is unchanged |
| Not frozen, changed later | `docs/flow-04/domains.md` (repository tree and EN checks), `docs/flow-06/quality-gates.md` (new ids only if the owner asks), `docs/flow-02/features.json` (only if a native feature id is added; none is added here), `CLAUDE.md` and `AGENTS.md` (layout and commands, plan Phase 6) |
| Packages affected | Merged work: none of the packages is merged yet. Pending: phases 1 and 2 (re-plan with sizes L), phase 3 (blocked by Question 170), phases 4 to 6 (not started) |
| Critical path | Phase 1 is on the path of any native work; phase 3 waits for Question 170 |
| Gate effect | QG-08 (new dependency lines, a new origin if OTA or EAS hosts are adopted), QG-12 (signing material outside the repository), EN-5 (new network door check in `packages/backend`), the Gate F checklist for store release (ADR-000 Register row ADR-027, line 88) |
| Owner items | Question 169 (approve this ADR and the request), Question 170 (store accounts, owner, submission date), Question 171 (minimum versions); the store accounts are owner actions (APF line 102) |
| Options | (1) Accept now and run a new selection run that adds the native clients to scope (the request). Consequence: phase 3 can start after Question 170. (2) Defer to the next release: no native client in V1; phases 0 to 2 may still run as platform work only if the owner accepts it as C2 or C3. (3) Reject: the ADR is withdrawn; the web app remains the only client (ADR-002). |
| Decision | Owner decision, 2026-12-16, in the Claude Code session, Option (1): the native clients enter the scope and phases 3 to 5 start, with the native screens of phase 4 ("2 Plus, follow the exact infrastructure and app building logic we have in Reserv app"; answer to the question what native work should start). Question 170 stays open: the app ids are placeholders marked for the owner to replace. The new selection run and the frozen scope sources are follow-up Task 710; this ADR edits no frozen file |

## Revision history

- 2026-12-16: first draft, Proposed, in draft pull request #202 (Task 702).
- 2026-12-16: Accepted by the owner (Question 169) in the Claude Code session; Task 702 evidence updated.
- 2026-12-16: Owner scope decision recorded (Option 1 of the scope change request): native Android and iPhone clients are in scope; phases 3 to 5 and the native screens start. Reserv's infrastructure and app-building logic is followed (Expo SDK and Expo Router, `eas.json` build profiles, `jest-expo`, shared tokens and `ui-native` packages, `expo export` check, Maestro flows, native session in `expo-secure-store`, device store on AsyncStorage) except where a Reps rule forbids it: Sentry (QG-08, no telemetry), EAS Update (a new origin, EN-5, ADR-016), i18next (ADR-014), NestJS and Drizzle (ADR-005). Question 173 asks the owner to confirm those exceptions. The design tokens come from the design-system artifact's `project/tokens.json` (Question 172 stays open for the owner's confirmation). The mobile app's component tests use `jest-expo`, as reserv's do; Vitest stays everywhere else (ADR-017).
- 2026-12-16: Task 705 (phase 3) built the Expo app shell, `packages/tokens` and `packages/ui-native` as the 2026-12-16 revision describes; the record is in `docs/migration/multi-client-plan.md` Phase 3 and `docs/runbooks/mobile-build.md`. Question 170 stays open: the app ids, the Expo owner and the EAS project are placeholders.
- 2026-12-17: Task 710 ran the new selection run for the C5 decision: `docs/flow-10/selection.json` lists the clients (web, android, ios) and the scope manifest and its generator carry them; no frozen source hash moved, no feature id was added, `docs/apf/Reps-V1-APF.md` and `work-packages.json` were not edited. Record: `docs/flow-10/stage-report.md`.

# FLOW 04 — Architecture (second pass)

- Stage: RUN FLOW 04, second pass (04b), 2026-12-08. Decisions: `adr/` (ADR-001..ADR-022, revised per
  `reconciliation.md`); domains and repository tree: `domains.md`; data: `data-model.md`; contracts: `contracts.md`.
- Every name in the diagrams below is a contract name (TypeScript, `contracts.md` §2) or an SQL object
  (`contracts.md` §3, `data-model.md` §4); the stage report checks this by script.
- Reviewer: an in-context analytical pass, not an independent agent.
- **Revision 2026-12-09 (FLOW 09, corrections-A):** pending command ids are persisted (D-427, RV2-011); installed-app
  updates and the minimum client version (D-428, RV2-013); the note publication locks the relationship (D-432,
  RV2-008); F-090 composition and the narrower V1 TypeScript edges (RV2-016, RV2-021); EN-9 checks per-group grants
  (D-438, RV2-012); the UI kit sits outside `src/shared` (RV2-022).

- **Revision 2026-12-25 (audit P4-20; change class C2, cites ADR-022 and ADR-032): path mapping.** The `src/...` paths
  in this file are from the single-package layout. Read them as follows; names, contracts and edges are unchanged.
  - `src/app`, `src/ui-kit`: `apps/web/src/app`, `apps/web/src/ui-kit`.
  - `src/domains/<d>/model`, `src/domains/<d>/data` and the domain's public data and model exports:
    `packages/domain-<d>/src`.
  - `src/domains/<d>/ui` and the web composition `index.ts`: `apps/web/src/domains/<d>`.
  - `src/shared`: `packages/shared/src`.
  - `src/platform/commands`, `src/platform/backend`: `packages/backend/src` (`commands/`, `backend.ts`).
  - `src/platform/i18n`: `packages/i18n/src`.
  - `src/platform/device-store`: the port `packages/device/src`; the web adapter
    `apps/web/src/platform/device-store`.
  - Other `src/platform` services of the web app: `apps/web/src/platform`.
  - The native app `apps/mobile` uses the same packages (ADR-032).

## 1. System context

```mermaid
flowchart LR
  client(["Client: phone browser or installed web app"])
  trainer(["Trainer: phone or desktop browser"])
  operator(["Pilot operator: provider console, service role"])
  app["Reps web app: static files on the host (ADR-002, ADR-018)"]
  api["Backend API: REST reads under RLS, RPC to SQL functions (ADR-005, ADR-006)"]
  auth["Backend auth: email one-time code (ADR-007)"]
  db[("Postgres: tables, RLS, SQL functions, measurement_events")]
  email["Transactional email sender (ADR-008)"]
  client -->|HTTPS| app
  trainer -->|HTTPS| app
  app -->|"public key, user session"| api
  app -->|requestSignInCode, verifySignInCode| auth
  api --> db
  auth --> db
  auth -->|sign-in code| email
  email --> client
  email --> trainer
  operator -->|"freezePilot, readPilotEvents"| db
```

Trust boundaries: the browser is untrusted; the database decides every read and write (ADR-009); only the public key
ships in the bundle (ADR-015, ADR-021). No other origin is contacted: no analytics, CDN, fonts or error reporter
(ADR-016). Invitation links carry the token in the URL fragment, so the static host never receives it (D-410).

## 2. Components

```mermaid
flowchart TB
  subgraph Device["Browser (one bundle)"]
    appShell["src/app: shell, routes, features.ts, cross-domain screen composition"]
    subgraph Domains["src/domains"]
      identityD["identity: requestSignInCode, verifySignInCode, getMyProfile"]
      consentD["consent: acceptInvitation, changeGrant, listMyConnections"]
      foodD["food: saveFoodEntry, getFoodDay, computePortionEnergy"]
      strengthD["strength: finishWorkout, recoverDraft, listSessions, computePlateBreakdown"]
      coachingD["coaching: publishSessionNote, listSessionNotes, addSessionComment"]
      transferD["transfer: importWorkouts, exportWorkouts, parseCsv"]
      measurementD["measurement: PilotEventType (types only)"]
    end
    subgraph Platform["src/platform"]
      commands["commands: runCommand, newOperationId"]
      deviceStore["device-store: draftStore (IndexedDB reps)"]
      backend["backend: query, SDK client (only importer of the SDK)"]
      i18n["i18n: t, formatDecimal, formatDate"]
    end
    shared["src/shared: Result, ids, CivilDate, Decimal, error kinds"]
  end
  subgraph Server["Managed backend"]
    rpc["public SQL functions: food_save_entry, strength_finish_session, consent_change_grant, coaching_publish_note, ..."]
    views["views and tables under RLS: food_day_totals, strength_calendar_days, coaching_session_notes_view, ..."]
    priv["private: op_begin, op_finish, can_read, record_event"]
  end
  appShell --> Domains
  Domains --> Platform
  Domains --> shared
  Platform --> shared
  commands --> backend
  backend --> rpc
  backend --> views
  rpc --> priv
  views --> priv
```

| Component | Responsibility | Owns state | Tests (ADR-017) |
| --- | --- | --- | --- |
| `src/app` | Routes enabled features (`features.ts`), composes the client's cross-domain screens (for example `SessionView` with `SessionNotesPanel`); checks `checkClientVersion` at launch and shows the service worker's "A new version is ready — Reload" prompt (D-428) | Route state only | find-it (jsdom), bundle test for disabled features |
| `src/domains/<d>/model` | Pure rules: BR calculations, validators, selection rules | None | Vitest unit and property tests with the TV vectors |
| `src/domains/<d>/data` | Contract functions: call `runCommand` or `query`, map rows to types | None | Unit tests against a fake backend; SQL tests cover the server side |
| `src/domains/<d>/ui` | Screens and query hooks (TanStack Query, ADR-011) | Form state, server cache | find-it by role and Romanian text |
| `src/platform/commands` | Operation ids, transport outcomes (`Unconfirmed`, `Offline`), SQLSTATE mapping (D-437), resending pending commands at launch | None of its own: pending commands are in the device store (D-427) | Unit tests, including a reload between send and answer |
| `src/platform/device-store` | IndexedDB access for drafts and pending commands; requests persistent storage on the first write (D-429) | `workoutDrafts`, `pendingCommands` | Unit tests with fake IndexedDB |
| `src/platform/backend` | The only SDK and network user (EN-5) | Auth session | Network boundary test |
| SQL functions | Commands with invariants, idempotency, events | Database | SQL tests on a local stack (ADR-017) |

## 3. Dependency graph

Domain graph: `domains.md` › Domain dependency graph (acyclic, 23 edges). Database references follow the same edges
(`data-model.md` §5). Module-level graph of the built domains:

```mermaid
flowchart BT
  shared["src/shared"]
  platform["src/platform"]
  identity["identity"]
  measurement["measurement"]
  consent["consent"]
  food["food"]
  strength["strength"]
  coaching["coaching"]
  transfer["transfer"]
  app["src/app"]
  platform --> shared
  identity --> platform
  measurement --> identity
  consent --> identity
  consent --> measurement
  food --> consent
  food --> measurement
  food --> identity
  strength --> consent
  strength --> measurement
  strength --> identity
  coaching --> strength
  coaching --> food
  coaching --> consent
  coaching --> measurement
  coaching --> identity
  transfer --> strength
  transfer --> consent
  transfer --> measurement
  transfer --> identity
  app --> identity
  app --> consent
  app --> food
  app --> strength
  app --> coaching
  app --> transfer
```

The graph shows the allowed domain edges. V1 TypeScript code uses a subset (`domains.md` › V1 TypeScript edges: only
coaching → strength, food, consent and transfer → strength), and measurement has a `src` folder with no edge since Task 115; EN-1 and EN-2
enforce the subset (FLOW 09 RV2-021). Arrows point from the importer to the imported module. Every domain may also import `src/platform` and `src/shared`
(drawn once for identity). No domain imports `src/app`; `src/platform` imports no domain (EN-1).

## 4. Critical flows

### 4.1 Save food entry (F-014, F-006; SM-4; BR-001, BR-019)

```mermaid
sequenceDiagram
  actor C as Client
  participant UI as food/ui
  participant M as food/model
  participant D as food/data
  participant P as platform/commands
  participant F as food_save_entry
  participant O as private.op_begin
  participant E as private.record_event
  C->>UI: enter V, unit, basis, portion, journal date
  UI->>M: validateFoodEntryInput(input)
  M-->>UI: ok, computePortionEnergy = E (preview)
  C->>UI: Save
  UI->>P: newOperationId()
  UI->>D: saveFoodEntry(input)
  D->>P: runCommand(food_save_entry, input, operationId)
  P->>F: rpc
  F->>O: claim operationId (hash of input)
  O-->>F: new
  F->>F: validate, E = V x P x f, insert food_entries
  F->>E: food_entry_created (ids, route, elapsed_ms)
  F->>F: private.op_finish(result)
  F-->>P: ok(FoodEntry)
  alt acknowledgement lost
    P-->>D: Unconfirmed
    D-->>UI: "Not yet confirmed", form keeps values
    C->>UI: Retry
    UI->>D: saveFoodEntry(input) with the same operationId
    D->>P: runCommand(food_save_entry, input, operationId)
    P->>F: rpc
    F->>O: claim operationId
    O-->>F: stored result
    F-->>P: ok(FoodEntry) (same entry, no duplicate)
  end
  P-->>D: ok(FoodEntry)
  D-->>UI: saved; refetch getFoodDay (food_day_totals)
```

### 4.2 Finish workout with retry (F-008, F-019, F-004; SM-3; BR-019, D-317)

```mermaid
sequenceDiagram
  actor C as Client
  participant UI as strength/ui
  participant D as strength/data
  participant S as platform/device-store draftStore
  participant P as platform/commands
  participant F as strength_finish_session
  participant O as private.op_begin
  participant E as private.record_event
  C->>UI: Finish
  UI->>D: finishWorkout(draft)
  D->>P: newOperationId() (only if draft.finishOperationId is null)
  D->>S: put(draft with finishOperationId)
  alt device offline
    P-->>D: Offline
    D-->>UI: "No connection - your workout is kept on this device"
  else sent
    D->>P: runCommand(strength_finish_session, session, finishOperationId)
    P->>F: rpc
    F->>O: claim finishOperationId
    O-->>F: new
    F->>F: insert strength_sessions and strength_sets
    F->>E: workout_session_confirmed (ids, elapsed_ms)
    F-->>P: ok(sessionId, revision 1)
    Note over P,F: acknowledgement dropped after commit
    P-->>D: Unconfirmed
    D->>S: put(draft, status unconfirmed)
    D-->>UI: "Not yet confirmed"
    Note over C,UI: app killed and relaunched
    UI->>D: recoverDraft(accountId)
    D->>S: get(accountId)
    S-->>D: draft (unconfirmed, finishOperationId)
    D->>P: runCommand(strength_finish_session, same session, same finishOperationId)
    P->>F: rpc
    F->>O: claim finishOperationId
    O-->>F: stored result
    F-->>P: ok(sessionId, revision 1)
    P-->>D: ok
    D->>S: remove(accountId)
    D-->>UI: session confirmed, one session in listSessions
  end
```

A retry with the same `finishOperationId` and a changed set list returns `operation_conflict` and stores nothing
(TV-022b); the draft stays for the client to review.

### 4.3 Trainer reads a shared workout, then the client revokes (F-021, F-003; SM-2; BR-023, BR-024)

```mermaid
sequenceDiagram
  actor T as Trainer
  actor C as Client
  participant TU as strength/ui (trainer view)
  participant Q as platform/backend query
  participant R as strength_sessions RLS
  participant K as private.can_read
  participant G as consent_change_grant
  participant N as coaching_publish_note
  T->>TU: open client history
  TU->>Q: listSessions(clientId)
  Q->>R: select strength_sessions, strength_sets
  R->>K: can_read(trainer, client, workouts, session_date)
  K-->>R: true (accepted, current version shared)
  R-->>TU: sessions and sets
  C->>G: changeGrant(workouts, not_shared, baseVersion) via runCommand
  G->>G: lock relationship, append consent_grant_versions version + 1
  G-->>C: ok (UI: "Not shared" after "Change requested")
  T->>TU: refocus the view opened earlier
  TU->>Q: listSessions(clientId) (refetch on focus, ADR-011)
  Q->>R: select strength_sessions
  R->>K: can_read(trainer, client, workouts, session_date)
  K-->>R: false
  R-->>TU: zero rows (no content, D-424); cache cleared
  T->>N: publishSessionNote(sessionId, reviewedRevision, body) from the stale view
  N->>K: can_read(trainer, client, workouts, session_date)
  K-->>N: false
  N->>N: record_event note_publication_denied (ids only)
  N-->>T: denied, nothing stored
```

Nutrition follows its own grant: `getClientFoodDay` still returns rows if nutrition is shared (AC-F021-03).

### 4.4 Publish a session note (F-022, F-013; BR-028, BR-029)

```mermaid
sequenceDiagram
  actor T as Trainer
  actor C as Client
  participant CU as coaching/ui
  participant P as platform/commands
  participant N as coaching_publish_note
  participant O as private.op_begin
  participant K as private.can_read
  participant E as private.record_event
  participant V as coaching_session_notes_view
  T->>CU: open shared session (revision r), write note
  T->>CU: Publish
  CU->>P: publishSessionNote(sessionId, reviewedRevision r, body)
  P->>N: runCommand(coaching_publish_note, input, operationId)
  N->>O: claim operationId
  O-->>N: new
  N->>N: lock session (for share), lock accepted relationship (for share, D-432), read current workouts grant once
  N->>K: can_read(trainer, client, workouts, session_date)
  K-->>N: true
  N->>N: insert coaching_session_notes (reviewed_revision r, first_published_at, grant_version_id)
  N->>E: note_published (trainer, client, session, note, grant version ids)
  N->>N: private.op_finish(result)
  N-->>P: ok(SessionNote)
  P-->>CU: published
  C->>V: listSessionNotes(sessionId)
  V-->>C: note with author, first_published_at, workout_changed_after_note
  C->>N: recordNoteDisplayed(noteId) via coaching_record_note_displayed
  Note over C,E: note_displayed recorded once per note
```

If the client later corrects the session (`reviseWorkoutSession`, revision r + 1), the view returns
`workout_changed_after_note = true` and the note text is unchanged (TV-029).

## 5. Enforcement plan

The checks `EN-1`..`EN-8` are specified in `domains.md` › Enforcement and run in CI under the single `verify` job
(ADR-019). This pass maps them to the data model and contracts and adds three checks that the second pass makes
necessary.

| ID | Check | Applies to (this pass) | Proven in |
| --- | --- | --- | --- |
| EN-1 | ESLint domain matrix | `src/domains/*` imports per §3 | FLOW 11 throwaway commit |
| EN-2 | Architecture test re-checks the matrix on source text | same | FLOW 11 |
| EN-3 | Cross-domain imports only through `index.ts` | the exports in `contracts.md` §4 | FLOW 11 |
| EN-4 | `model/` is pure | every contract of kind "model" | FLOW 11 |
| EN-5 | One network door: only `src/platform/backend` uses the SDK or network APIs | C-PL-01, all data contracts | FLOW 11 |
| EN-6 | No import cycles | §3 graph | FLOW 11 |
| EN-7 | `domains.md` V1 TypeScript edges equal the code matrix, and each is a domain edge | — | FLOW 11 |
| EN-8 | RLS on every `public` table; no client write grant; no `anon` execute; foreign keys follow the domain graph by table prefix | all 21 tables of `data-model.md` §5 | FLOW 11 (SQL test) |
| EN-9 (new) | Contract surface: every SQL function named in `contracts.md` §3 is defined and granted by the migration of its feature group (D-438); no other `public` function and no `private` function except `can_read` is executable by API roles (D-436) | `contracts.md` §3, `data-model.md` §6.3 | FLOW 11 (SQL test + docs check) |
| EN-10 (new) | Content-free events: `measurement_events.attrs` whitelist (check constraint) and a test that every command's event carries no text, load, reps or energy value | C-ME-01 | FLOW 11 (SQL test, AC-F013-02) |
| EN-11 (new) | Validator parity: the same test vectors (TV-001..TV-014, TV-022, TV-023, TV-026) run against `food/model`, `strength/model` and the SQL functions | C-FO-09, C-FO-10, C-ST-05, C-ST-08, C-ST-09, C-CO-10 | FLOW 11, FLOW 13 (ADR-012 risk "TS and SQL rules drift") |

Each check is proven in FLOW 11 by a deliberate violation that fails CI, then reverted (`domains.md`).

## 6. Optional feature composition and independent testability

- Each eligible feature maps to contracts (`contracts.md` §5) and to a migration group (`data-model.md` §6.3);
  `src/app/features.ts` lists enabled feature ids (ADR-015). Disabling F-023/F-060 removes the transfer domain's routes
  and functions; no other domain imports transfer. Disabling F-022, F-068 or F-069 removes panels composed in `src/app`;
  disabling F-090 removes the trainer's read screens (coaching routes) and, by `dependsOn`, F-022. No domain imports
  coaching; the server read rules of F-003/F-021 do not depend on it (`domains.md`, FLOW 09 RV2-016).
- Foundations always present when any journal feature is selected: F-001, F-004 (identity/platform), F-003 with F-002
  (consent tables and `private.can_read`, because RLS policies call it), F-013 (`measurement_events`, because every
  command records events). Food alone needs consent's tables even with no trainer: the policies reference them.
- Every domain is testable alone: model tests need no I/O; data contracts take the platform's `runCommand` and `query`
  as the only seam; SQL tests run per domain migration group on a local stack (ADR-017).

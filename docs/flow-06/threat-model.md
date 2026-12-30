# FLOW 06 — Threat model and security and privacy controls

- Stage: RUN FLOW 06 (security, QA and production operations design), run 2026-12-08.
- Inputs: FLOW 03 specs (`docs/flow-03/*`, functional-specs sha256 `7da5685d…d314`), FLOW 04a ADRs
  (`docs/adr/ADR-001..022`), `docs/flow-04/domains.md`, baseline `docs/baseline/Reps-baseline.md` (sha256
  `296dccef…bc0c7`). FLOW 04b (data model, contracts) and FLOW 05 (UI) were written in parallel and were not read; where a
  control needs a table, function or screen name this file cites the AC, BR or ADR instead. FLOW 09 reconciles.
- Citation form: `[B:n]` baseline line; `AC-`, `BR-`, `TV-`, `D-3xx`, `OPEN-3xx` from FLOW 03; `ADR-0NN` from FLOW 04;
  `EN-n` enforcement checks in `domains.md`; `T-###` tests in `test-matrix.md`; `QG-##` in `quality-gates.md`;
  `RISK-###` in `risk-register.md`; `LEG-##` legal items in `legal-and-privacy.md`; `OD-n` owner decisions (ADR-000).
- Reviewer: an in-context analytical pass, not an independent agent.
- **Revision 2026-12-09 (FLOW 09, corrections-A):** TH-009 replaced (no trainer capability exists, D-414; RV2-018);
  TH-007 extended to `private` functions (D-436, RV2-006); new TH-048 for invitation secrets in a path, query, log or
  Referer (RV3-001, RV5-003); §7, §8 and §13 aligned with FLOW 04b (`can_read`, D-432 lock order, pre-migration dump
  runbook OA-07).
- **Revision 2026-12-14 (G-006; change class C4, owner-approved in the 2026-12-14 session):** TH-030 records the residual
  risk of keeping the unsalted SHA-256 of the typed invitation code (D-461, revising D-410).
- Nothing here asserts that an account, project, key, domain or permission exists. Provider features named below are
  those the ADRs name; any provider behaviour not verified in this session is marked "not verified".

## 1. Scope

The system of ADR-001: one static, installable web client (ADR-002, ADR-018) and one managed backend (Postgres with
row-level security, auth and SQL functions, ADR-005, recommended and pending OD-1), a transactional email sender
(ADR-008, OD-2), GitHub for source and CI/CD (ADR-019). In scope: the 26 eligible features of FLOW 03 (eligibility is not
approval). Out of scope for V1 and recorded as not applicable: private files, media and location metadata [B:61-71]
(no eligible feature stores files, ADR-009 "Files"), payments and the marketplace (deferred F-077..F-089).

Revision 2026-12-30 (Task 497, ADR-057): trainer profiles (F-076) are in scope, for signed-in readers only. The new
exposure is a view with its owner's rights over an owner-only table; TH-004, TH-007 and TH-017 cover it
(`supabase/tests/discovery_trainer_profiles.sql`).

## 2. Assets

| Asset | Description | Where it lives | Owner domain | Classification (section 5) |
| --- | --- | --- | --- | --- |
| A-01 Food journal | Food entries: name, energy value and unit, basis, preparation state, portion, computed energy, journal date, save time, copiedFrom (F-006) | Server | food | C4 |
| A-02 Workout journal | Exercises, sessions, sets (load, unit, reps), session date, revisions (F-007, F-008) | Server | strength | C4 |
| A-03 Workout draft | In-progress session and saved sets, its finish operation id (D-316, ADR-010) | Device storage (IndexedDB) | strength | C4 |
| A-04 Coaching content | Trainer session notes (F-022), client comments (F-069), trainer preparation cue (F-068) | Server | coaching | C4 |
| A-05 Private helpers | Personal exercise reminders (F-056), rest-timer settings (F-048), equipment inputs (F-051) | Server | strength | C4 (owner-only) |
| A-06 Consent state | Invitations and tokens, relationships, grant versions with actor and time (F-002, F-020, F-021) | Server | consent | C3; tokens C5 while valid |
| A-07 Identity | Account email, display name (no trainer capability, D-414) | Server (auth) | identity | C3 |
| A-08 Session credentials | Access and refresh tokens; emailed one-time codes | Device; email; auth server | identity | C5 |
| A-09 Pilot events | Event type, actor and subject ids, server time, grant state (F-013, BR-044) | Server | measurement | C3 (pseudonymous ids; linkable to accounts) |
| A-10 Import files and batches | CSV bytes (read on the device only), batch fingerprint, mappings, source row references (F-023) | Device (file), server (batch) | transfer | C4 |
| A-11 Export files | Workout CSV downloaded by the client (F-060) | Leaves Reps [B:438] | transfer | C4 outside Reps's control |
| A-12 Secrets | Backend service key, SMTP credentials, CI deploy and migration credentials, database password | Backend secret store, GitHub environment secrets (ADR-015) | platform | C5 |
| A-13 Source, build and pipeline | Repository, lockfile, workflows, built `dist/` | GitHub, static host | platform | C2 (integrity-critical) |
| A-14 Backups and dumps | Provider daily backups (if Pro, OD-4), pre-migration dumps (ADR-020) | Provider; owner-controlled storage | platform | Same as source data (C4) |
| A-15 Logs | Provider function and API logs; CI logs; browser console | Provider, GitHub | platform | C3 at most; must hold no C4 (section 12) |
| A-16 Service availability | Ability to sign in, log, finish and share during the four-week pilot [B:609] | All | platform | — |

## 3. Actors

| Actor | Trust | Legitimate capability | Adversarial capability considered |
| --- | --- | --- | --- |
| Client | Authenticated for own data | Read and write own journal; grant and revoke categories; export | Tampers with own device storage or requests; tries to read another client's data |
| Trainer | Authenticated; any account that issued an invitation and was accepted (D-318, D-414) | Read granted categories of connected clients; publish and edit own notes; pin own cue | Reads a category not granted or after revocation; edits client records; spoofs authorship; reads other clients |
| Signed-out person | None | Open an invitation link; request a sign-in code | Guesses codes or tokens; enumerates accounts |
| Link preview agent | None | Fetches URLs pasted in chats [B:585-587] | Consumes or accepts an invitation by fetching it |
| Other device user | Physical access to a shared or lost phone | None | Reads cached journal or draft; uses a live session |
| Pilot operator / owner | Full administrative access to provider projects and repository | Freezes the pilot frame; runs migrations, dumps and restores | Insider misuse; mistaken destructive operation |
| CI pipeline | Holds deployment secrets in protected environments | Builds, tests, deploys after approval (ADR-019) | Compromised action or dependency exfiltrates secrets |
| Third-party code | Dependencies, GitHub Actions | Runs at build or in the bundle | Supply-chain injection |
| Processors | Backend provider, email provider, static host (OD-1..OD-3) | Store or transmit data on the owner's behalf | Breach on the provider side |
| External attacker | None | Reaches public endpoints | Floods, injects, scans |

## 4. Trust boundaries

```mermaid
flowchart LR
  subgraph Device["Person's device (TB-1, TB-2)"]
    person(["Client or trainer"])
    app["Reps web app in browser"]
    store[("Device storage: draft, session token, query cache")]
    file[/"CSV file: import in, export out (TB-10)"/]
  end
  subgraph Internet
    bot(["Link preview agent (TB-11)"])
    host["Static host: built files (TB-9)"]
  end
  subgraph Backend["Managed backend, EU region (TB-3, TB-4, TB-6)"]
    api["API gateway: REST reads, RPC write functions, auth"]
    db[("Postgres: RLS policies call the consent predicate; append-only events")]
    bkp[("Provider backups")]
  end
  email["Email sender (TB-5)"]
  subgraph Ops["Operations (TB-7, TB-8, TB-12)"]
    gh["GitHub: repo, CI, environments, secrets"]
    deps["npm packages, GitHub Actions"]
    owner(["Owner / pilot operator"])
    dumps[("Pre-migration dumps, owner storage")]
  end
  person --> app
  app <--> store
  app <--> file
  host -->|"HTTPS: code"| app
  app -->|"HTTPS, public key + user token"| api
  bot -->|"GET invitation URL"| host
  api --> db
  db --> bkp
  api -->|"sign-in codes"| email
  email --> person
  deps --> gh
  gh -->|"deploy after approval"| host
  gh -->|"migrations after approval"| db
  owner --> gh
  owner -->|"dashboard, service role"| db
  owner --> dumps
```

| Boundary | Between | What crosses | Enforcement point |
| --- | --- | --- | --- |
| TB-1 | Person ↔ device | Physical access, shared phones | Sign-out; account-scoped draft (F-019 E2) |
| TB-2 | App ↔ device storage | Draft, tokens, cached server data | Account scoping; validation on load (F-019); server re-validates every write (ADR-012) |
| TB-3 | Device ↔ backend API | Every read and command | TLS; authenticated token; RLS and write functions (ADR-006, ADR-009) |
| TB-4 | API roles ↔ database objects | Role grants, policies, `security definer` functions | No client write grants; RLS on every table (EN-8); predicate per row |
| TB-5 | Backend ↔ email provider | Email addresses, one-time codes | SMTP over TLS (provider), domain authentication (ADR-008) |
| TB-6 | Client account ↔ trainer account (logical, inside the database) | Journal rows, notes, comments | Consent predicate BR-023, evaluated at request time (BR-024) |
| TB-7 | Pull request code ↔ CI secrets and production | Workflow runs, environment secrets | `permissions: contents: read`; environment approval (ADR-019); QG-14 |
| TB-8 | Operator ↔ production data | Dashboard, service role, backups, dumps | Owner-only access; MFA (owner action, not verified to exist); dumps encrypted (ADR-020) |
| TB-9 | Static host ↔ browser | Application code | HTTPS; CSP meta (ADR-018); build from the verified sha (ADR-019) |
| TB-10 | Reps ↔ files outside it | Import CSV in, export CSV out | Local parsing as text; explicit scope notice [B:438] |
| TB-11 | Invitation link ↔ automated fetchers | GET of the link | GET never consumes or accepts (BR-026) |
| TB-12 | Third-party code ↔ build | Packages and actions | Exact pins, lockfile, install-script allowlist, SHA-pinned actions (ADR-004) |

## 5. Data classification

| Class | Definition | Examples | Handling rules |
| --- | --- | --- | --- |
| C1 Public | Intended for anyone | Built app files, privacy notice | Integrity only |
| C2 Internal | Not personal; harm limited to integrity or operations | Source, workflow files, public backend URL and publishable key (ADR-015) | Integrity controls; publishable key is public by design (ADR-005) |
| C3 Personal | Identifies or relates to a person but reveals no journal content | Email, display name, relationship and grant metadata, invitation labels (D-318), pilot events (ids and times) | Server only; least access; no logs of email in plain text beyond the provider's auth logs (not verified what those hold) |
| C4 Journal personal data (possible special category) | Content of a person's food or training journal and coaching text about it | A-01..A-05, A-10, A-11 | Server enforced deny-by-default (ADR-009); never in logs, events, URLs or analytics; minimized; deletion mechanism (section 11) |
| C5 Secret | Grants access | Service key, SMTP and CI credentials, database password, one-time codes, session tokens, valid invitation tokens | Never in the repository or bundle (QG-12); environment secrets only; rotation on suspicion (section 14) |

**Article 9 question (OPEN, OD-5, LEG-02).** GDPR Article 4(15) defines "data concerning health" as "personal data related
to the physical or mental health of a natural person, including the provision of health care services, which reveal
information about his or her health status", and recital 35 extends it to information on "the physiological or
biomedical state of the data subject independent of its source" (Regulation (EU) 2016/679, OJ L 119, 4.5.2016, read
from the Publications Office in this session, see `legal-and-privacy.md`). Whether food intake, energy values and
training loads in Reps "reveal information about … health status" is **not decided here**. It is OPEN for legal review
(LEG-02) and an owner decision (OD-5). Until it is decided, engineering treats class C4 as if it were special-category
data: the strictest handling in this file applies to all of C4, and only synthetic data is used (ADR-021).

## 6. Threats (STRIDE per boundary)

STRIDE letters: S spoofing, T tampering, R repudiation, I information disclosure, D denial of service, E elevation of
privilege. Likelihood and impact are qualitative (rationale in `risk-register.md` where a risk is registered). Residual
risk is the risk left after the listed mitigation is built and its test passes.

| ID | Boundary | STRIDE | Threat | Mitigation | Verified by | Residual risk |
| --- | --- | --- | --- | --- | --- | --- |
| TH-001 | TB-3 | S | A stolen session token (XSS, malware, shared device) is used to act as the account | HTTPS only; no third-party script or origin (CSP, EN-5); tokens never in URLs; sign-out revokes the refresh token at the provider (not verified, FLOW 11 checks) | T-176, T-178, T-182, T-184 | Medium: a token stolen from an unlocked device remains usable until expiry (session length OPEN-313) |
| TH-002 | TB-3 | S | Guessing an emailed one-time code | Provider code expiry and attempt rate limits configured and recorded: code valid at most 10 minutes and used once, at most 96 verifications per hour per IP address; the per-account limit was withdrawn because the provider cannot count it (D-439 as amended by D-511, WP-003, from OWASP ASVS 4.0.3 and NIST SP 800-63B-4) | T-183 | Medium until values are set and verified |
| TH-003 | TB-3 | I | Account enumeration through sign-in responses | Same response for known and unknown identifiers (F-001 E1) | T-005 | Low |
| TH-004 | TB-6 | E | Trainer reads a category not granted, another client's data, or a list/single-entry path missed by a policy | One predicate (BR-023) on every journal table and view; RLS everywhere; four access states tested on lists, single entries, day views and note publication | T-010, T-011, T-012, T-016, T-017 | Low after T-010..T-012 pass on staging and production [B:47] |
| TH-005 | TB-6, TB-2 | E/I | Trainer keeps reading after a confirmed revocation through an earlier opened view or a cache | Request-time evaluation, no server cache of grants or trainer aggregates (ADR-009); client query cache refetches on focus and clears on denial (ADR-011) | T-094, T-095, T-099 | Low on the server; content already displayed on the trainer's screen before revocation is outside control [B:63] |
| TH-006 | TB-4 | T | Client writes tables directly and skips revision and idempotency checks (Furniture Builder incident G-544, FB `supabase/migrations/20261127000000_records_writes_via_functions.sql:1-3`, ADR-006) | Insert/update/delete revoked from client roles; every write through a named function | T-018, T-017 | Low |
| TH-007 | TB-4 | E | A `security definer` function trusts a caller-supplied actor id or a mutable `search_path`, or an internal (`private`) function is callable by API roles | Each function derives the actor from the authenticated session, sets a fixed `search_path`, and checks BR-023/BR-046 itself; a test scans every function definition; no `private` function except `can_read` is executable by `anon` or `authenticated` (D-436; verified in `docs/flow-04/sql-checks.sql` C1) | T-186, T-108, T-226 | Low |
| TH-008 | TB-6 | T | Trainer edits or deletes a client's sets or entries; spoofs the visible author of a note | BR-046: only the owning client writes records; author = authenticated actor (BR-028) | T-014, T-108 | Low |
| TH-009 | TB-3 | E | A self-registered account acts as a trainer to read client data | No trainer capability exists (D-318, D-414): any account may issue invitations, but a trainer reads only what a client accepted and shared (BR-023, BR-027); every read and note write passes `private.can_read` | T-224 | Low (replaced 2026-12-09, FLOW 09 RV2-018; the earlier control did not exist) |
| TH-010 | TB-3 | I | Denied responses or error messages leak journal values, counts or existence of records | Denials return empty results or a uniform not-found/denied error without content [B:38]; error kinds only (ADR-012) | T-013, T-187 | Low |
| TH-011 | TB-6 | I | Disclosure by differencing through a trainer-facing total [B:75-77] | V1 offers no trainer aggregate (BR-025); any later aggregate computed at request time from authorized rows | T-015 | Low in V1; reopens when F-025 or F-037 is selected |
| TH-012 | TB-6 | I | Owner-only or trainer-only data reaches the other party: reminders (BR-032), preparation cue (BR-031), timer settings (BR-033), equipment inputs (F-051) | Audience rules in the predicate and in the response shape; trainer views select explicit columns | T-139, T-152, T-154, T-167 | Low |
| TH-013 | TB-3 | T | Replay or payload swap under an existing operation id creates duplicates or overwrites | BR-019: same id + same payload returns the first result; different payload is a conflict; id stored atomically with the change | T-021, T-023, T-026 | Low |
| TH-014 | TB-3 | T | A stale edit silently replaces a newer value (lost update) | BR-020 revision precondition in every edit function | T-025, T-071 | Low |
| TH-015 | TB-3 | D | Request flooding or expensive queries exhaust plan quotas during the pilot | Provider rate limits (not verified which apply to RPC); bounded history reads (FLOW 04b contract); uptime check alerts (ADR-016) | T-199, T-214 | Medium-low at 20 participants [B:609]; plan quotas not verified (RISK-004) |
| TH-016 | TB-6 | R | A trainer denies having published a note, or a client denies a grant change | Grant versions are append-only with actor and server time (F-002); publication events record actor and first publication time (BR-044) | T-007, T-038, T-040 | Low against participants; an operator with the service role can still alter rows (TH-039) |
| TH-017 | TB-4 | I/E | The public (anonymous) key is used to read tables or call functions directly | RLS denies the anonymous role on every journal table; functions reject an unauthenticated caller | T-020, T-017 | Low |
| TH-018 | TB-4 | I | A provider delivery path not covered by tests (for example a realtime or file-storage interface, if enabled) bypasses the four-state checks [B:47] | Route and data-path inventory before staging (FLOW 11); unused provider interfaces disabled; RLS still applies to every table | T-017, T-200 | Medium until the inventory is done (provider defaults not verified in this session) |
| TH-019 | TB-1, TB-2 | I | On a shared device the next person sees a previous account's draft or cached journal | Draft scoped to the account and hidden from others (F-019 E2); sign-out clears the query cache | T-081, T-184 | Medium: the draft bytes stay in device storage after sign-out (D-316); deleting them on sign-out is LEG-09 |
| TH-020 | TB-2 | T | Edited device storage injects invalid sets or another account's ids | Server validates every command (ADR-012) and derives the owner from the session | T-035, T-057, T-080 | Low |
| TH-021 | TB-2 | D | Browser storage eviction loses an unfinished workout | Draft written on every set; device checks on iPhone and Android [B:390] | T-076 | Medium (ADR-010 risk, not verified) |
| TH-022 | TB-2 | I | Script injection reads tokens or cached data from storage | No `dangerouslySetInnerHTML`; CSP; no third-party scripts | T-182, T-178 | Low |
| TH-023 | TB-1, TB-10 | T/E | Stored script injection through user text: notes, comments, labels, food and exercise names, CSV cells | React text rendering only; lint ban on raw HTML APIs; import preview renders cells as text | T-182, T-117 | Low |
| TH-024 | TB-12 | T/E | Compromised dependency or GitHub Action | Exact pins, committed lockfile, frozen installs, install-script allowlist, SHA-pinned actions, audit on every pull request | T-179, T-180 | Medium (supply-chain risk cannot be removed; RISK-012) |
| TH-025 | TB-9 | I | Third-party origins (fonts, CDN, analytics, error reporters) learn usage | CSP `connect-src` lists only the backend origin; single network door (EN-5); no analytics SDK | T-176, T-178, T-180 | Low |
| TH-026 | TB-9 | S/T | Clickjacking of Accept, Share or Revoke: a meta-tag CSP cannot set `frame-ancestors` (ADR-018) | Header-capable host if OD-3 chooses it; until then a confirmation dialog on every grant change (D-322) and an in-app frame check (proposal for FLOW 11) | T-188 | Medium on GitHub Pages; Low on a header-capable host |
| TH-027 | TB-11 | S | Phishing: a look-alike link imitates an invitation | The acceptance screen shows the trainer's name and identifier before Accept (AC-F020-02); the app lives on one origin (OD-3) | T-084 | Medium-low; social engineering outside the product |
| TH-028 | TB-11 | E | A preview agent consumes the token or creates consent by fetching the link | BR-026: a GET or preview never changes state; acceptance needs a signed-in explicit action | T-085 | Low |
| TH-029 | TB-11 | S | A forwarded link is accepted by someone other than the intended client (D-319 consequence) | Client sees trainer identity; trainer sees who accepted; nothing is shared unless ticked (BR-027) | T-084, T-086 | Accepted residual (D-319): low impact because sharing starts empty |
| TH-030 | TB-11 | I/E | Guessing invitation tokens or typed codes | High-entropy opaque token; attempt limiting on code acceptance; code length set in FLOW 04b (no value invented here) | T-091 | Residual risk (D-461, G-006, owner-accepted 2026-12-14): the typed code (50 bits, D-441) is stored as an unsalted SHA-256 (D-410), so a reader of the database could test guesses offline; the code is not an authenticator, is single use, expires with the invitation (7 days, D-462) and failed tries are capped at 100 per account per hour (D-441); the token, not the code, has 256 bits. NIST SP 800-63B-4 §3.1.2.2 (salted hashing) is not met for the code and is recorded as kept by decision |
| TH-031 | TB-10 | I | An exported CSV leaves Reps's access controls | Scope stated before download [B:438]; export only own confirmed strength sessions (BR-037) | T-157, T-158 | Accepted: a downloaded copy cannot be recalled |
| TH-032 | TB-10 | T | Spreadsheet formula execution from exported cells (an exercise name beginning with `=`, `+`, `-` or `@`) | Neutralize formula-leading cells or document the risk; conflicts with "original values" round trip (AC-F060-04), so the choice is made with OPEN-312 | T-160 | Medium until OPEN-312 decides (RISK-014) |
| TH-033 | TB-10 | T/D | Hostile import file: huge, malformed, wrong encoding, HTML or formula cells | Parse on the device as text, never evaluate; every row gets exactly one status; a technical size limit is a FLOW 04b decision (no value invented); server re-validates imported rows | T-117, T-119, T-120 | Low |
| TH-034 | TB-5 | I | Email provider tracks opens or clicks, or stores addresses beyond need | Tracking off (ADR-008); processor agreement (LEG-05) | T-215 | Pending OD-2 |
| TH-035 | TB-5 | S | Spoofed emails imitating Reps sign-in codes | Owner's domain with sender authentication (ADR-008) | T-215 | Pending OD-2; domain not verified to exist |
| TH-036 | TB-5 | D | Email delivery failure blocks sign-in (codes are the only method, ADR-007) | Production sender (OD-2); monitoring of sign-in failures; manual operator support during the pilot | T-211, T-215 | Medium (RISK-003) |
| TH-037 | TB-7 | E | A pull request workflow exfiltrates secrets or deploys to production | No secrets available to pull-request jobs; `pull_request_target` not used; production environment requires the owner's approval (ADR-019) | QG-14 | Low if the GitHub environment protection exists (not verified; owner action) |
| TH-038 | TB-7 | T | Unreviewed or destructive migration on production | Owner approval gate, backup before production migrations, destructive migration needs an ADR (ADR-019, ADR-020) | T-203, T-205 | Low |
| TH-039 | TB-8 | I/T | Insider or compromised operator account reads or alters journals | Owner-only administrative access; MFA on provider and GitHub accounts (owner action; not verified); no service key outside the backend secret store | QG-12 | Medium: inherent to a managed backend (RISK-010) |
| TH-040 | TB-8 | I | Backups or dumps leak | Dumps never in CI artifacts; encrypted owner storage; deleted at the end of the retention period (period OPEN, LEG-07) | T-206 | Medium until OD-4 and LEG-07 |
| TH-041 | TB-3, TB-8 | I | Logs hold journal values (error payloads, debug output, console) | Logging restriction (section 12); test scans logs and console output for fixture marker values | T-181 | Low |
| TH-042 | TB-6 | I | Pilot events carry content | BR-044: ids and times only; schema has no free-text columns | T-039 | Low |
| TH-043 | TB-3 | E | Parameter tampering: a trainer passes a relationship or client id of another pair to a function | Functions resolve the pair from the authenticated actor and the requested client; predicate requires an accepted relationship for that exact pair | T-016 | Low |
| TH-044 | TB-6 | I | Location metadata in shared media, signed file links surviving revocation [B:61-71] | Not applicable in V1: no eligible feature stores files (ADR-009). Export is a direct authenticated download, never a signed link | T-161 | None in V1; reopens with F-034 or F-070 |
| TH-045 | TB-3 | R/I | Retention without limit or deletion requests not honoured | Deletion mechanism (section 11); periods OPEN (LEG-07) | T-189 | High legal exposure until LEG-07 and LEG-08 are decided (RISK-002) |
| TH-046 | TB-3 | T | Device clock or zone manipulation changes journal or session dates | Dates are client-confirmed civil dates by design (D-306, D-307); server instants come from the server clock; events use server time (BR-044) | T-061, T-217 | Low (by design the client chooses the journal date) |
| TH-047 | TB-4 | E | A new table is added without RLS or with a client write grant | RLS-everywhere and no-client-write test in CI (EN-8) | T-017 | Low |
| TH-048 | TB-1, TB-11 | I | An invitation secret leaks through the URL path or query, the static host's access or 404 logs, the Referer header, browser history or a `next` redirect parameter | The token travels only in the URL fragment (`<origin><base>/invitatie#<token>`, D-410), which browsers never send to the host; one route `/invitatie` with no deep-link fallback; the token is held in memory across sign-in, never copied into `next` or any query; `Referrer-Policy: no-referrer` (header or meta); the typed code is read only from the input field (FLOW 09 RV3-001, RV5-003; FLOW 05 routes corrected in part B) | T-225 | Low once FLOW 05 uses the fragment; High while a path-token route exists |

## 7. Authentication

- Method: passwordless email one-time code; one account type; "trainer" is a position in an accepted relationship, not a
  capability (ADR-007 R-02, D-318, D-414). Session length, code lifetime and attempt limits are set in provider
  configuration and recorded in `environments-and-operations.md`; their values are D-439 and D-440 (OPEN-404 closed by
  WP-003, 2026-12-09, each with its cited standard).
- Controls and tests: identical failure response (T-005); session persists across relaunch until expiry (T-002);
  sign-out revokes and clears local state (T-184); a self-declared trainer reads nothing unshared (T-224); code attempt limits configured
  (T-183).

## 8. Authorization (deny by default, ADR-009)

- One predicate `private.can_read(actor, client, category, entry_date)` evaluated by the database for every journal
  read and reused by note publication (ADR-009 revision 2026-12-09); the publication locks the relationship before the
  check, so a concurrent revocation either commits first or waits (D-432, T-228).
- **Deny by default:** anything not explicitly allowed by BR-023 is denied: unauthenticated callers, a pending or
  unknown relationship, an unreadable grant record (F-003 E2), a category not granted, any write to a client's records by
  a trainer (BR-046).
- **Mandatory four-state tests** (from [B:40-45], TV-026), each on workout list, single session, nutrition day and note
  publication, with the trainer's session kept open across the change. They run in CI on a local backend (T-010), on
  staging before the pilot (T-011) and on production with synthetic accounts (T-012):

| State [B:40-45] | Workout reads | Nutrition reads | Note publication | Test |
| --- | --- | --- | --- | --- |
| S1 Invitation pending, or trainer connected only to a different client | Denied | Denied | Denied | T-010 (rows S1a pending, S1b other client, AC-F003-05) |
| S2 Accepted, workouts shared, nutrition private | Allowed | Denied | Allowed on a completed shared session | T-010 |
| S3 Accepted, nutrition shared, workouts private | Denied | Allowed | Denied | T-010 |
| S4 Workouts revoked and confirmed, view opened earlier | Next request denied | Follows its own grant | Next attempt denied | T-010, T-094 |

  Each denied response is checked for the absence of journal content (T-013) and each denied write for the absence of
  a stored row (T-010 assertions).
- Additional authorization tests: RLS on every table and no client write grants (T-017, T-018), owner-only data (T-139,
  T-152, T-154), trainer-only cue (T-167), no trainer aggregates (T-015), anonymous role (T-020), cross-pair parameter
  tampering (T-016).

## 9. Input validation

- Pure validators per domain plus the same invariants as SQL constraints and function checks; errors are typed values;
  no silent clamping (ADR-012). The server is authoritative: every client-side rule that protects integrity has a server
  test with the same vectors (T-057 for food, T-035 for sets, T-120 for import).
- Free text (notes, comments, labels, names, cues) is rendered as text only (T-182). Maximum text lengths are a FLOW 04b
  technical decision (FLOW 03 D-324 not adopted); this file sets no number.
- Import: delimiter, date order and decimal notation confirmed separately; ambiguous rows stay out of history (BR-038 to
  BR-041); the file is parsed on the device and never executed (T-117, T-119).
- Invitation tokens and codes: format validated before lookup; failures give one message (BR-026).

## 10. Secrets

| Secret | Store | Who can read | Rotation trigger | Test |
| --- | --- | --- | --- | --- |
| Backend service key | Backend secret store only; never in repository, CI logs or bundle (ADR-015) | Owner | Suspected exposure; operator change | T-177 |
| Database password / migration credential | GitHub environment secret for the migration job (ADR-019) | Owner; production job after approval | Suspected exposure | QG-14 |
| SMTP credential | Backend auth configuration (ADR-008) | Owner | Provider change; exposure | T-215 |
| CI deploy token for the static host | GitHub environment (if the host needs one, OD-3) | Deploy job | Exposure | QG-14 |
| One-time codes, session and invitation tokens | Generated by auth or the consent domain | The person | Expiry, single use, reissue (BR-026) | T-091, T-183 |

The public backend URL and publishable key are configuration, not secrets (ADR-005, ADR-015). A grep test fails the build
on any service-key pattern or known secret variable name in `src/` or `dist/` (T-177, QG-12).

## 11. Privacy, data minimization, retention and deletion (mechanism only)

- **Collected:** email and display name (ADR-021); journal data the eligible features need; invitation labels written by
  trainers (D-318, a third party's description of the client, see LEG-10); pilot events with ids only (BR-044).
- **Not collected:** location, device identifiers beyond the auth session, analytics, advertising ids, contacts, photos.
- **Defaults:** both categories private at acceptance (BR-027); reminders, cues, timer and equipment never shared.
- **Retention periods: OPEN** (LEG-07, OD-5). No period is set in this file.
- **Deletion mechanism** (to be built when LEG-08 is decided; the data model is FLOW 04b's):
  1. Account deletion request from the signed-in account (and, for operator-handled requests, a documented operator
     procedure).
  2. In one server transaction: delete or anonymize every row whose owning account is the subject, by domain, following
     the ownership in `domains.md`: journal rows (food, strength), private helpers, comments, imports; invitations and
     relationships the account is part of; grants.
  3. Content authored by another person about the subject (trainer notes on the client's sessions, the trainer's
     preparation cue and invitation label) is deleted with the client's data or kept under a rule decided in LEG-08 and
     OPEN-317; no default is chosen here.
  4. Pilot events: delete, or keep with the account id replaced by an unlinkable value, per LEG-06; no default is chosen.
  5. Device: on sign-out, the query cache is cleared (T-184); the local draft is deleted or kept per LEG-09.
  6. Backups: deleted data remains in provider backups until they expire (Pro: "Daily backups stored for 7 days",
     supabase.com/pricing as cited in ADR-005, not re-verified here) and in any pre-migration dump until it is deleted;
     the privacy notice states this (LEG-04).
  7. Evidence: a deletion test on synthetic accounts proves that no row referencing the deleted account remains except
     those LEG-06/LEG-08 keep (T-189).
- **Export (access and portability):** F-060 exports workouts only (BR-037). A full data copy for an access request
  (GDPR Art. 15(3)) is an operator procedure until a feature is selected (LEG-11).

## 12. Logging restrictions

- Never logged anywhere (server function logs, client console, CI output, error messages): food names, energy values,
  portions, loads, repetitions, note, comment, cue, reminder or label text, CSV cell contents, one-time codes, tokens,
  email addresses in application logs.
- Allowed: error kind, operation id, record ids, account ids, server time, function name, HTTP status.
- Errors thrown by SQL functions carry an error kind and ids only, never the rejected payload (ADR-012).
- Client: no `console.*` in production code except an allowlisted error-kind logger (lint rule, QG-05).
- Verification: T-181 seeds fixtures with unique marker values, runs the SQL suite and the e2e smoke, then scans
  captured function logs, the browser console and CI output for the markers.
- Provider-side logs (API gateway, auth) are outside the code's control; their content and retention are not verified
  and are part of LEG-05 (processor terms).

## 13. Backups and recovery

- Recommended (ADR-020, OD-4): provider daily backups on a paid plan for production during the pilot plus a manual
  logical dump before every production migration in owner-controlled encrypted storage. Recovery objective proposed in
  ADR-020 (lose at most one day of entries) is a proposal, not a measured value.
- Restore rehearsal on staging before the pilot: restore, then rerun the four-state tests and a synthetic-journal
  integrity check (T-206). Details in `environments-and-operations.md` section 9.
- Device drafts are not backed up; they live until finish or discard (D-316).
- Pre-migration dump: an owner-run runbook (`environments-and-operations.md` OA-07); the dump never passes through CI
  (QG-14); every write confirmed after the last backup is lost by a restore (ADR-020 revision 2026-12-09).

## 14. Incident handling

| Step | Action | Owner | Evidence |
| --- | --- | --- | --- |
| 1 Detect | Uptime check failure (ADR-016), provider alert (not verified which exist), participant report, failed smoke test | Owner (on-call is the owner during the pilot) | Run id or message |
| 2 Triage | Classify: availability, integrity, confidentiality (possible personal data breach per GDPR Art. 4(12)) | Owner | Incident record |
| 3 Contain | Confidentiality: rotate the exposed secret, revoke sessions, disable sign-in or pause the project; integrity: stop deploys, freeze migrations; availability: roll back the client (section 8 of operations) | Owner | Actions with times |
| 4 Assess breach | Decide whether the breach is "unlikely to result in a risk"; if not, notify ANSPDCP without undue delay and where feasible within 72 hours (GDPR Art. 33(1)); the ANSPDCP site offers an online breach notification form (verified page, `legal-and-privacy.md`) | Controller (owner, LEG-01) | Notification copy |
| 5 Inform people | If high risk, inform affected participants in plain language (Art. 34) | Controller | Message copy |
| 6 Document | Every breach is documented with facts, effects and remedial action (Art. 33(5)), notified or not | Controller | Incident record |
| 7 Recover and learn | Restore or forward-fix (operations sections 8-9); add a test reproducing the cause; a new rule cites the incident (ER §O) | Owner + team | Test id, PR |

Processors must notify the controller without undue delay (Art. 33(2)); this is a term to check in each processor
agreement (LEG-05).

## 15. Residual risk summary

Highest residual risks after mitigation: legal basis and retention undecided (TH-045, LEG-02, LEG-07), email-dependent
sign-in (TH-036), clickjacking on a header-less host (TH-026), supply chain (TH-024), insider access inherent to a managed
backend (TH-039), browser storage eviction (TH-021), untested provider delivery paths until the inventory (TH-018). Each is
registered in `risk-register.md`.

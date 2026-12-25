# FLOW 06 — Environments, deployment and production operations

- Stage: RUN FLOW 06, run 2026-12-08. Builds on ADR-005 (backend), ADR-008 (email), ADR-015 (configuration), ADR-016
  (monitoring), ADR-017 (tests), ADR-018 (hosting), ADR-019 (deployment), ADR-020 (backups), ADR-021 (privacy), and on
  Furniture Builder's demonstrated CI and deploy pattern (`docs/flow-01/engineering-reference.md` §C, §D;
  `docs/flow-01/delivery-trace.md`).
- **Owner decisions OD-1..OD-4 are pending.** This file designs around them; it names the recommended option of each ADR
  and an alternative, and never assumes that an account, project, domain, secret or permission exists. Every item that
  needs an owner action is marked **[owner]**.
- **Revision 2026-12-09 (FLOW 09, corrections-A):** FM-09 resolved (RV2-005); the "Grant trainer capability" procedure
  removed (RV4-029); owner actions get ids OA-01..OA-09 (§11, RV4-010), including the pre-migration dump runbook OA-07
  (RV4-002) and the smoke-test mailbox OA-08 (RV4-003); FM-12 staging paused (RV4-014); auth settings cite OPEN-404
  (RV4-020); client rollback reaches installed apps (D-428, RV2-013); pilot instruments outside the app listed (§12,
  RV1-007).
- Prices: only the figures already verified in ADR-005/ADR-020 (supabase.com/pricing read on 2026-12-08) are repeated;
  every other cost is "not verified".

## 1. Environments

| Environment | Purpose | Client | Backend | Email | Data | Who deploys | Exists today |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E-LOCAL | Development and debugging | `pnpm dev` (Vite) | Provider CLI local stack in Docker (ADR-017), migrations applied from `supabase/migrations` | The local stack's test mail catcher (which tool it bundles is not verified) | Synthetic seed only | Developer | No (FLOW 11) |
| E-CI | Every pull request and every push to `main` | Production build (`pnpm build`) for bundle checks and the browser smoke suite | Fresh local stack per job; migrations from empty, then SQL tests | Test mail catcher | Synthetic fixtures created per test (`test-matrix.md` §Fixtures) | GitHub Actions, no secrets | No (FLOW 11) |
| E-STAGING | Pre-production rehearsal: migrations, four-state checks on a real provider project [B:47], restore rehearsal | Same build as production, staging settings (ADR-015) | Provider project `staging` **[owner]** (OD-1) | Production-grade sender on a staging sub-address **[owner]** (OD-2) | Synthetic accounts only, always | CI after merge to `main`, automatic (ADR-019) | No |
| E-PROD | Pilot | Build of the verified `main` sha | Provider project `production` **[owner]** (OD-1, plan per OD-4) | Production sender **[owner]** (OD-2) | Synthetic until LEG-01..LEG-08 are decided; then pilot participants | CI after the owner's approval in a protected GitHub environment (ADR-019) | No |

Notes:

- Two provider projects are recommended (ADR-005, ADR-019); whether the chosen plan allows them at no extra cost is not
  verified (ADR-019 consequences). Alternative if only one project is available: no staging backend; staging checks run
  on the CI local stack only, and the four-state checks [B:47] run on production with synthetic accounts before any
  participant data (weaker: no rehearsal of production migrations or restore on a real project). Recorded as RISK-005.
- Preview deployments per pull request are not designed: GitHub Pages has no preview environments (ADR-018 lists
  previews only for Option B hosts).

## 2. Configuration and secrets per environment

| Setting | Kind (ADR-015) | E-LOCAL | E-CI | E-STAGING | E-PROD | Stored in |
| --- | --- | --- | --- | --- | --- | --- |
| Backend URL | Public build setting | Local stack URL | Local stack URL | Staging project URL **[owner]** | Production project URL **[owner]** | `.env.local` (git-ignored); GitHub environment variables |
| Publishable (anon) key | Public build setting | Local stack key | Local stack key | **[owner]** | **[owner]** | Same |
| Enabled feature ids (`features.ts`) | Build-time constant | All eligible | All eligible | Owner-approved scope (FLOW 10) | Owner-approved scope | Repository |
| Service key | Secret | Local only | Not present | Backend secret store **[owner]** | Backend secret store **[owner]** | Never in GitHub unless a job needs it; none is designed to |
| Database connection for migrations | Secret | Local | Local | GitHub environment `staging` secret **[owner]** | GitHub environment `production` secret **[owner]** | GitHub environments |
| SMTP credentials | Secret | — | — | Backend auth settings **[owner]** | Backend auth settings **[owner]** | Provider |
| Auth settings: code lifetime, attempt limits, session length (D-439, D-440; OPEN-404, which replaced OPEN-313, closed by WP-003) | Provider configuration | `supabase/config.toml` | Same | Applied by migration job or dashboard **[owner]** | Same | Versioned file; dashboard drift checked manually (§7) |
| Custom domain, CSP origin list | Build setting | — | — | **[owner]** (OD-3) | **[owner]** (OD-3) | Repository |
| Firm identity: legal name, CUI, Reg. Com. number, contact (ADR-027, WP-083) | Public build setting | — (placeholders, D-491) | — (placeholders) | GitHub environment `staging` variables, optional | Repository variables of the Pages build **[owner]** (OA-17, release day) | GitHub environments and repository variables; never in the translation files |
| Smoke-test mailbox address and read credential (T-211, T-215) | Secret | — (mail catcher) | — (mail catcher) | GitHub environment `staging` secret **[owner]** (OA-08) | GitHub environment `production` secret **[owner]** (OA-08) | GitHub environments; the mailbox provider may be a processor (LEG-05) |

Names in the GitHub environments `staging` and `production` (WP-080; the same name in both): variable
`VITE_BACKEND_URL` (backend URL), variable `VITE_BACKEND_PUBLISHABLE_KEY` (publishable key), secret `REPS_DB_URL`
(database connection for migrations and the manual `food-catalog-import.yml`). `.github/workflows/deploy.yml` and `db-migrate.yml` read only these and fail
closed when one is missing (`scripts/staging-checks.mjs`). The mailbox names are set with OA-08. The firm identity
variables `VITE_CONTROLLER_NAME`, `VITE_CONTROLLER_CUI`, `VITE_CONTROLLER_REG_COM` and `VITE_CONTROLLER_CONTACT` are
optional: both build workflows pass them, and unset ones give the marked placeholders (§10, ADR-027).
The `staging` variable `PRODUCTION_MIGRATION_LEVEL` is the newest migration version applied to production. It stays unset
until a production project exists (T-205 passes as vacuous, D-715); once set, T-205 fails until WP-090 builds the
rehearsal.

The environment `production` also holds the variable `REPS_ENVIRONMENT` with the value `production`. It is set there and
nowhere else (not as a repository or organisation variable): the rollback approval job of `deploy.yml` fails closed
without it, which shows that the environment holding the approval gate was configured (OA-02).

## 3. Deployment pipeline and permissions

```mermaid
flowchart LR
  PR["Pull request"] --> CI["CI: static, unit, ui, sql, build, e2e → verify (single required check)"]
  CI -->|"squash merge"| MAIN["main"]
  MAIN --> CIM["CI on main (full)"]
  CIM -->|"success, sha = main tip"| STG["Deploy staging: migrations, then client"]
  STG --> STGT["Staging checks: four states, smoke"]
  STGT -->|"owner approval in GitHub environment 'production'"| BK["Pre-migration dump (if the release has migrations)"]
  BK --> PRODM["Production migrations"]
  PRODM --> PRODC["Production client deploy (same sha)"]
  PRODC --> SMOKE["Production smoke T-209..T-213"]
  SMOKE -->|"fail"| RB["Rollback (section 8)"]
```

| Action | Who may do it | Mechanism | Evidence recorded |
| --- | --- | --- | --- |
| Open a pull request | Any collaborator | GitHub | PR number |
| Merge to `main` | Collaborator after `verify` is green; documentation merges per APF review D-005; application code only after Gate E (APF review D-005) | Squash merge (Demonstrated in Furniture Builder, `docs/flow-01/delivery-trace.md:113`) | Merge sha |
| Deploy to staging | CI only | `workflow_run` of CI on `main`, deploy only when the run's sha equals the `main` tip and only that sha (FB `deploy.yml` pattern, ER §D) | Run id, sha |
| Apply staging migrations | CI only | Same workflow, `staging` environment secret | Run id, migration list |
| Approve production | **The owner only** **[owner]**: required reviewers on the GitHub environment `production` (setting not verified to exist; GitHub plan and repository visibility affect availability, not verified) | GitHub environment protection | Approval record |
| Pre-migration dump | Release operator (the owner or a person the owner names) **[owner]** | OA-07 runbook, from the operator's machine; never in CI | Dump reference (file name, SHA-256) in the release record |
| Production migrations and client | CI after approval | `production` environment | Run id, sha, dump reference |
| Restore a backup | Owner | Provider console or procedure (§9) | Incident or rehearsal record |

Workflow hardening (from ER §C, transferred): every workflow sets `permissions: contents: read` and raises only what a
job needs (`pages: write`, `id-token: write` for the Pages deploy); actions pinned by commit SHA; `pull_request_target`
not used; no secret is referenced by a job that runs on `pull_request` (QG-14).

Branch protection on `main` requiring `verify` is recommended; Furniture Builder has none (`docs/flow-01/delivery-trace.md:17`: HTTP 404
"Branch not protected"), and whether it is available for this repository depends on its visibility and plan (not
verified) **[owner]**.

## 4. Infrastructure and external services

| Service | Role | Recommended (ADR) | Alternatives (ADR) | Owner decision | Data it holds | Configuration owner |
| --- | --- | --- | --- | --- | --- | --- |
| Managed backend | Database, RLS, auth, SQL functions, scheduled jobs if any | Supabase, EU region, owner's account (ADR-005 A) | Custom Node server + managed Postgres (B); Firebase (C); self-hosted Postgres + PostgREST (D) | OD-1 | All C3, C4 and auth data | Owner |
| Email sender | Sign-in codes | Transactional provider over SMTP on the owner's domain, tracking off (ADR-008 A) | Owner's mailbox over SMTP (B); built-in sender (C, unusable: team-only, "2 messages per hour"); no email (D) | OD-2 | Email addresses, codes | Owner |
| Static host | Serves the client | GitHub Pages, custom domain if provided (ADR-018 A) | Header-capable static host (B); provider-hosted static files (C, not verified) | OD-3 | Visitor IPs in host logs (not verified) | Owner |
| Domain and DNS | Sender authentication, stable origin for PWA scope and CSP | Owner's domain (ADR-008, ADR-018) | GitHub Pages project URL (no custom domain) | OD-2, OD-3 | — | Owner |
| Backups | Recovery | Provider daily backups on a paid plan + pre-migration dumps (ADR-020 A) | Free plan + scheduled encrypted dumps (B); none (C) | OD-4 | Copies of all data | Owner |
| Source and CI | Code, pipeline, environments | GitHub repository `chiriacsergiucs-v2/REPS` (APF review APF-R04) | — | — | No production data (QG-14) | Owner |
| Uptime check | Availability signal | Scheduled GitHub Actions job (ADR-016) | External uptime service (a new processor; not chosen) | — | URLs only | Owner |

## 5. Failure modes

| ID | Failure | Detection | User-visible effect (FLOW 03 behaviour) | Response |
| --- | --- | --- | --- | --- |
| FM-01 | Backend unreachable or paused (Free plan pauses "after 1 week of inactivity", ADR-005) | Uptime check (T-214); participant report | Saves show "Not yet confirmed" (D-317); offline label on day view and calendar (F-017 E2, F-045 E1); drafts kept on device | Resume project; Pro plan removes the pause (OD-1/OD-4) |
| FM-02 | Email codes not delivered or in spam | Sign-in failures reported; T-215 on staging | Cannot sign in (ADR-007 sole method); signed-in sessions continue | Check sender authentication; operator support; provider status |
| FM-03 | Bad client release (crash, broken flow) | Production smoke (T-209..T-213); participant report | Feature unusable | Client rollback (§8) |
| FM-04 | Bad migration (wrong constraint, policy gap) | Staging checks; production smoke four-state (T-012) | Saves rejected or, worst case, data exposure | Stop; forward-fix migration or restore (§8, §9); if exposure, incident procedure (`threat-model.md` §14) |
| FM-05 | Client and schema incompatible during rollout | Smoke; error kinds in function logs | Commands fail with contract errors | Migrations stay backward compatible with the previous client for one release (ADR-019); deploy order migrations → client |
| FM-06 | Browser storage eviction on a device | Participant report; device checks (T-076) | Draft lost (ADR-010 risk) | None server-side; documented limitation |
| FM-07 | Provider incident or data loss | Provider status; uptime check | Outage | Restore from backup (§9); data since the last backup is lost (ADR-020) |
| FM-08 | Secret exposure | Secret scan (T-177), provider notice, report | None until misused | Rotate; incident procedure |
| FM-09 | Event write failure | SQL test T-043; operator view `measurement_event_gaps` (weekly, §7) | None (BR-044: user action completes; the event is written in a subtransaction, R-11, D-413) | Investigate the logged event type; the gap is counted as indeterminate in the evaluation [B:724] (RISK-015 closed, FLOW 09) |
| FM-10 | GitHub Pages or CI outage | Deploy job fails | No new release; current release keeps serving | Wait; manual redeploy of the same sha |
| FM-11 | Quota or plan limit reached (database size, MAU, emails) | Provider usage page (not verified which alerts exist) | Writes or sign-ins refused | Upgrade plan **[owner]**; at 20 participants the Free limits quoted in ADR-005 ("500 MB database size", "50,000 monthly active users") are far above expected use, but no measurement exists yet |
| FM-12 | Staging project paused (Free plan, a week without activity) | The deploy workflow's pre-check before S6 | None for participants; staging deploy and S6 stop with "staging paused" (not a test failure) | Resume the project **[owner]** or a paid staging plan (OD-1, RV4-014) |

## 6. Cost assumptions

| Item | Verified figure | Source | Status |
| --- | --- | --- | --- |
| Backend Free plan | $0; "500 MB database size", "50,000 monthly active users", paused after 1 week inactive, backups "Not included" | ADR-005, supabase.com/pricing read 2026-12-08 | Verified in FLOW 04a, not re-verified here |
| Backend Pro plan | "from $25/month", "Daily backups stored for 7 days" | ADR-005, ADR-020, same page | Verified in FLOW 04a; per-project compute and usage charges **not verified**; whether staging needs a second paid project **not verified** |
| Email provider | — | — | **Not verified** (ADR-008) |
| Domain | — | — | **Not verified** |
| GitHub Pages and Actions minutes for this repository | — | — | **Not verified** (depends on visibility and plan) |
| Static host alternative (ADR-018 B) | — | — | **Not verified** |

No expenditure is authorized by this document (APF decision policy). The minimum spend scenario is Free backend +
GitHub Pages without a custom domain + an email provider's free tier if one exists (not verified); it carries FM-01's
pause and no backups (RISK-001).

## 7. Monitoring

| Signal | Mechanism | Cadence | Alert to | Data |
| --- | --- | --- | --- | --- |
| App URL answers with the expected version stamp | Scheduled CI job (ADR-016), T-214 | Hourly (ADR-016) | Owner via the GitHub failed-workflow notification | URL, status code, version |
| Backend health | Same job calls a health function that reads no personal data | Hourly | Same | Status only |
| Function errors | Provider function logs (ids and error kinds only, `threat-model.md` §12) | Reviewed daily during the pilot (proposal) | Owner | Error kind counts |
| Sign-in failures | Provider auth logs (content not verified) | During the pilot, on report | Owner | — |
| Event-stream completeness | Operator view `measurement_event_gaps` (published notes, food entries and logged sessions without their event; `docs/flow-04/data-model.md` §6.5) (indeterminate rule [B:724]) | Weekly during the pilot | Pilot team | Counts only |
| Configuration drift | Compare dashboard auth settings with `supabase/config.toml` | Before each production release (checklist) | Owner | Settings |

No third-party monitoring, analytics or error reporter (ADR-016, ADR-021). No numeric alert thresholds are set beyond
"the check failed"; thresholds would be invented without pilot data.

## 8. Rollback design

| Layer | Rollback | Notes |
| --- | --- | --- |
| Client | Redeploy the previous verified sha through the same workflow (manual dispatch with the sha) | Installed clients see "A new version is ready — Reload"; a build older than `platform_min_client_version()` shows "Update required" and sends no command (D-428); the previous build must still match the schema (ADR-019 one-release compatibility) |
| Database schema | **Forward-only** (ADR-019): rollback means a new forward migration that reverses or fixes the change, or a restore (§9) | Migrations already applied to staging or production are never edited (QG-10) |
| Data damaged by a release | Forward-fix data migration from known-good state, or point restore | Restore loses writes since the backup (ADR-020) |
| Configuration (auth settings) | Re-apply the versioned config | Recorded in the release checklist |

Decision rule for a failed production smoke (T-209..T-213): client-only failure → client rollback; schema failure without
data loss → forward-fix migration with owner approval; data loss or exposure → restore and incident procedure. A
rollback is verified by rerunning the production smoke and the four-state check T-012.

## 9. Backup restore rehearsal (before the pilot, on staging)

1. Seed staging with the synthetic journal fixture set (FX-01..FX-06 in `test-matrix.md`).
2. Take a backup by the chosen method (OD-4: provider backup or logical dump).
3. Apply a deliberately damaging change on staging (delete one synthetic client's sessions).
4. Restore by the documented procedure; time the steps (recorded, not a target).
5. Verify: synthetic journals equal the seed (row counts and checksums of ids and values), the four-state tests pass
   (T-011), migrations list matches `main`, sign-in works.
6. Record run id, duration, issues; delete any dump used per LEG-07.

Test T-206 is this rehearsal; T-207 rehearses a client rollback; T-208 a forward-fix migration.

## 10. Release checklist hooks (consumed by FLOW 13/14)

- `verify` green on the release sha; staging checks green (T-011, T-205); dump taken if migrations (ADR-020, OA-07,
  reference recorded);
  owner approval recorded; production smoke green (T-209..T-213); evidence: run ids and sha.
- `VITE_CLIENT_BUILD` (G-132, D-450): both build workflows set it to their own run number. The minimum supported build
  follows the Pages workflow's run number (the build people use; owner decision 2026-12-14); the staging build's number is
  a separate sequence and is never written to `platform_min_client_version`. The release record names the Pages run number
  and, when the release raises the minimum, the value written. Unset, it is 0 and no client is ever asked to update. Pushed ≠ merged ≠ deployed ≠
  live-verified (FB practice, ER §D).
- Firm identity (ADR-027, owner 2026-12-15): the firm's legal name, fiscal code (CUI) and Trade Register number
  (Nr. Reg. Com.) are filled in, none a placeholder (the pre-release placeholders are the name `REPS`, the CUI `12344567` and the Reg. Com. text `în curs de înregistrare`, D-491), before the owner approves a production release; the release record
  names the values the build carries. No package or staging deploy waits on them. The values are the GitHub
  environment variables `VITE_CONTROLLER_NAME`, `VITE_CONTROLLER_CUI`, `VITE_CONTROLLER_REG_COM` and
  `VITE_CONTROLLER_CONTACT` (the controller's contact for rights requests, LEG-01), which both build workflows pass to
  the build (owner action OA-17; no code change). Unset, the app shows the placeholders of D-491 (legal name `REPS`, CUI
  `12344567`, Reg. Com. "în curs de înregistrare", contact pending) marked as provisional in the privacy notice and
  About (SCR-058, SCR-059, WP-083). Check: the built `index.html` carries `<html … data-controller="set">`;
  `data-controller="placeholder"` means at least one value is missing or still a placeholder, and the row is not met
  (T-295). A malformed value (a line break or other control character) stops the build and names the variable.

## 11. Owner actions (FLOW 09 RV4-010)

Actions, not decisions: each follows an OD and must be done by the owner (WP-001 forbids agents to create accounts).
Work packages that need one are blocked by its id as well as by the OD (FLOW 07 is aligned in FLOW 09 part B).

| ID | Action | After | Needed by | Evidence |
| --- | --- | --- | --- | --- |
| OA-01 | Create the provider projects `staging` and `production` in the chosen region and plan | OD-1 | E-STAGING, E-PROD | Project refs (no keys) in the release record |
| OA-02 | Store the staging and production database secrets and public settings (§2) in the GitHub environments | OA-01 | Deploy workflows | Settings list (names only) |
| OA-03 | Create GitHub environments `staging` and `production`, with the owner as required reviewer on `production` | — | ADR-019 approval gate | Environment settings screenshot or API output |
| OA-04 | Enable GitHub Pages (or the ADR-018 alternative) for the repository | OD-3 | Client deploy | Pages settings |
| OA-05 | Buy and configure the domain and DNS, if a custom domain is chosen | OD-3 | CSP origin, sender authentication | DNS records |
| OA-06 | Open the email-provider account, authenticate the sending domain, enter SMTP credentials in the backend | OD-2 | Sign-in (T-215) | Sender verification status |
| OA-07 | Pre-migration dump runbook: before each production migration, run `pg_dump --format=custom --no-owner` with the production connection from the operator's own machine; store the file in the owner's encrypted storage (location chosen in OD-4); compute its SHA-256; paste only the file name and hash into the release record; delete the file at the end of the retention period (LEG-07). Restore from a dump is rehearsed once on staging with synthetic data (T-206) | OD-4 | Every release with migrations (§3, §10) | File name and SHA-256; never the file |
| OA-08 | Create a test mailbox per environment for the synthetic smoke accounts and store its address and a read-only API credential as `staging`/`production` environment secrets; if no API is available, the release operator reads the code by hand and records "manual" in the run. A mailbox-access failure makes T-211/T-215 "inconclusive" and never triggers rollback | OD-2 | T-211, T-215, S7 | Secret names; run notes |
| OA-09 | Buy the backup plan chosen in OD-4 (and staging backups if chosen, RISK-023) | OD-4 | T-206, ADR-020 | Plan shown in the provider console |

## 12. Pilot instruments outside the app (FLOW 09 RV1-007)

Measures that no feature collects. Each needs a collection method and consent before the pilot; none is built by the
app. Definitions are fixed with OPEN-316 and OPEN-321.

| Instrument | Baseline | Owner | Collection | Data handling |
| --- | --- | --- | --- | --- |
| Daily check-in (Sheets-migration denominator) | [B:673-677] | Pilot team | Short message or form outside the app | Synthetic ids in analysis; responses deleted per LEG-07 |
| Paid-continuation evidence | [B:623-625] | Owner | Recorded answer at the end of the pilot | No payment data in the app |
| Timing the same entry in the participant's current tool before the pilot | [B:609] | Pilot team (observer) | Moderated session, observer protocol | Times only |
| Matched trainer-feedback benchmark with an observer | [B:698] | Pilot team | Moderated comparison | Times and counts only |
| Optional debrief | [B:663] | Pilot team | Interview notes | Consent per LEG-02 |
| Check-in response coverage | [B:692] | Pilot team | Count of answered check-ins | Counts only |

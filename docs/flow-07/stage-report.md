# FLOW 07 — Stage report

- Stage: RUN FLOW 07 (development operating model and implementation roadmap), run 2026-12-09. Only FLOW 07 was
  executed. FLOW 08 ran in a separate session at the same time (D-001: every ready stage runs); this stage did not
  modify its files.
- Review: one in-context analytical pass by the same agent, not an independent reviewer (APF line 5). All counts below
  come from scripts run in this session.
- Revision 2026-12-09 (FLOW 09, corrections-B): the plan was corrected for review passes 1-5
  (`docs/flow-09/corrections-B.md`): 66 packages and 139 edges (WP-029, WP-058, WP-059, WP-063, WP-064, WP-065 and
  WP-087 added; WP-050 and WP-060 split; WP-080 moved to Phase 4), owner actions as blockers (RV4-010, D-709),
  27 eligible features with F-090 built by WP-059 (RV1-001), 245 tests assigned, the readiness count recomputed
  (RV5-009), the Gate D wording made exact (RV5-021), the dashboard regenerated (RV4-027), D-704 superseded by D-713
  (RV5-022) and D-709..D-715 added. The validator is embedded below (RV5-007). Figures in the original sections are
  kept where they describe the first run and marked as such; the current figures are in _Re-validation_ and _Gate D_.

## Inputs inspected

| Input | Used for |
| --- | --- |
| `docs/apf/Reps-V1-APF.md` (FLOW 07 lines 108-118, dependency table line 39, decision policy) | Scope of the stage, Gate D, decision rules |
| `docs/apf/review.md` (D-001..D-008) | Parallel-stage deviations; D-005 (no application code before Gate E; automerge only for process artifacts) |
| `docs/flow-01/engineering-reference.md` (sections A-R, friction Q1-Q16) | Furniture Builder practices and their evidence classes; lessons applied in `operating-model.md` §8 and `skills.md` |
| `docs/flow-01/delivery-trace.md` | Demonstrated practices: squash merges, `verify` runs, deploys, review wait on #403, branch reuse, missing branch protection |
| `docs/flow-01/gap-register.md` | GAP-004 (owner feature selection) |
| All stage reports of FLOW 01-06 | Blockers and prerequisites carried forward |
| `docs/flow-02/features.json` | The 26 eligible features and their dependencies (27 after FLOW 09 made F-090 eligible, RV1-001) |
| `docs/flow-03/functional-specs.md`, `business-rules.md` | 122 ACs, BR and TV ids |
| `docs/flow-04/` ADR-000..ADR-022, `architecture.md`, `domains.md`, `contracts.md`, `data-model.md` (§6.3, §7) | Stack, layout, enforcement EN ids, contracts, migrations, OPEN-401..404 |
| `docs/flow-05/screens.md`, `components.md`, `ui-tests.md` | 35 screens, 106 UIACs, components |
| `docs/flow-06/test-matrix.md`, `quality-gates.md`, `environments-and-operations.md`, `risk-register.md` | 219 tests, CI stages S0-S9, QG-01..QG-27, deploy and rollback design, RISK ids |
| `scripts/check-docs.mjs`, `check-refs.mjs`, `check-features.mjs`, `.github/workflows/docs-check.yml`, `goals/reps-v1-flow.md` | Existing checks the outputs must pass |
| `docs/flow-09/review-pass-1-business.md` … `review-pass-5-hostile.md`; FLOW 03, 04 and 06 as corrected by FLOW 09 part A | Revision 2026-12-09: findings and the new ACs (137), UIACs (135 active), tests (T-001..T-245), contracts, decisions D-345..D-353 and owner actions OA-01..OA-09 |

## Source versions

sha256 prefixes (16 hex characters) of the inputs at the time of this run.

| Source | sha256 prefix |
| --- | --- |
| `docs/apf/Reps-V1-APF.md` | `757b8dd93a90e0e5` |
| `docs/apf/review.md` | `f4b114c9eb627297` |
| `docs/flow-01/engineering-reference.md` | `b3362180dee4533f` |
| `docs/flow-01/delivery-trace.md` | `a4e7e69c8a749424` |
| `docs/flow-02/features.json` | `37e079c538a1eecf` |
| `docs/flow-03/functional-specs.md` | `7da5685d60274dde` |
| `docs/flow-04/architecture.md` | `5cdbaf8405b1eddc` |
| `docs/flow-04/domains.md` | `03f2299f271cdc54` |
| `docs/flow-04/contracts.md` | `bd485a55761f925e` |
| `docs/flow-04/data-model.md` | `3aec4539fb9b6ec7` |
| `docs/flow-05/screens.md` | `56b5cc807d3bcb0d` |
| `docs/flow-05/components.md` | `8a4ab5c767cf8fbd` |
| `docs/flow-06/test-matrix.md` | `39cc27ddd846bfab` |
| `docs/flow-06/quality-gates.md` | `1a9035cf9035b694` |
| `docs/flow-06/environments-and-operations.md` | `606f0ff4e046b114` |
| `docs/flow-06/risk-register.md` | `30c4b7a69a9b68fc` |

## Outputs

| File | Content |
| --- | --- |
| `docs/flow-07/operating-model.md` | Precedence and one-source rule; roles; the 20-step lifecycle with Furniture Builder evidence per step; branching, pull requests and merge policy; CI and the gate-to-package map (all 27 gates); release and evidence ladder; modes and stop conditions; practice adoption register; D-701..D-715 |
| `docs/flow-07/skills.md` | Specification of `CLAUDE.md` and `AGENTS.md` (sections and size discipline; the 120-line and 8 KB cap of the first run was dropped, D-713) and of seven skills (build, architecture-validation, test, feature, review, documentation, release), each with trigger, context, preconditions, sequence, permitted decisions, prohibitions, verification, failure behaviour and outputs. All files described are to be created by WP-010 |
| `docs/flow-07/roadmap.md` | Phases 0-6 with entry and exit criteria; Mermaid diagrams for the lifecycle, CI/CD, deployment and the package dependency graph (generated from the JSON); critical path; parallel streams; estimation rationale |
| `docs/flow-07/work-packages.json` | The executable backlog: 66 packages (59 in the first run) with objective, justification, dependencies, decisions, boundaries, modules (to be created), contracts, tests, acceptance ids, evidence, risks, rollback, docs, parallelism, size and blockers |
| `docs/flow-07/work-packages.md` | Rendering of the JSON with totals, register, blockers, coverage and per-package detail |
| `docs/flow-07/change-management.md` | Revision tracking, id versioning, classes C0-C5, impact analysis, ADR and traceability updates, regression, research versus scope, baseline changes after the freeze |
| `docs/flow-07/stage-report.md` | This file |

## Decisions and defaults

All decisions are defined in `operating-model.md` §9; each is above 80% confidence and reversible.

| ID | Summary | Confidence |
| --- | --- | --- |
| D-701 | Phase 1 packages are process artifacts under D-005 and may start before Gate E (recorded deviation from the APF dependency table) | 82% |
| D-702 | The stage's validator becomes the work-package and coverage checks (QG-24) | 88% |
| D-703 | ADR register stays in `docs/flow-04/adr/`; next number ADR-023; revisions until implemented, then supersede | 85% |
| D-704 | Superseded by D-713 (RV5-022). Root instruction file capped at 120 lines and 8 KB (adopted convention, not a measurement) | 82% |
| D-705 | Seven skills; small curated agent set; no wholesale import | 85% |
| D-706 | Two modes, normal and `auto` | 85% |
| D-707 | Squash only; `verify` required; auto-merge only where §4.3 allows | 85% |
| D-708 | One short-lived branch and pull request per package | 85% |
| D-709 | Owner actions OA-n are `blockedBy` entries like OD and OPEN items (RV4-010) | 85% |
| D-710 | Owner approval at merge only for ADR, authentication or authorization, and non-additive migration packages (RV4-011) | 82% |
| D-711 | Environment protection where the plan offers it, else the written approval is the substitute and WP-090 proceeds (RV4-028) | 82% |
| D-712 | Without branch protection, the orchestrator checks `verify` before merge and auto-merge is off (RV4-032) | 82% |
| D-713 | No numeric cap on the instruction file; structural limits instead (RV5-022) | 82% |
| D-714 | Local S3 SQL tests only where Docker is available, else CI only (RV4-016) | 80% |
| D-715 | T-202, T-204, T-205 pass vacuously with a recorded reason at the first release (RV4-022) | 85% |

Defaults used, not decisions: sizes S/M/L as relative weights 1/2/3 only for computing the critical path; package
numbering in blocks of ten per phase with gaps left for later packages.

## Unresolved blockers

Current, after the FLOW 09 revision (generated from `work-packages.json` by the validator below):

| Blocker | Owner | Packages directly blocked |
| --- | --- | --- |
| GAP-004 scope selection (Gate E) | Owner, after FLOW 08 and FLOW 09 | WP-005, and through it every Phase 2-6 package |
| OD-1 backend provider (ADR-005 Proposed) | Owner | WP-001, WP-080, WP-084, WP-090 |
| OD-2 email sender | Owner | WP-001, WP-081, WP-084, WP-090 |
| OD-3 hosting | Owner | WP-001, WP-080, WP-084, WP-090 |
| OD-4 backups and dump storage | Owner | WP-001, WP-084, WP-086, WP-087, WP-090 |
| OD-5 legal and privacy | Owner | WP-001, WP-065, WP-083, WP-084, WP-092 |
| OPEN-304, OPEN-316, OPEN-321 (pilot facts and metrics) | Owner or pilot | WP-002 (OPEN-304, OPEN-321), WP-092 |
| OPEN-305 invitation expiry | Owner | WP-002, WP-053 |
| OPEN-312 export format | Owner | WP-002, WP-062, WP-092 |
| OPEN-314 privacy item | Owner | WP-002, WP-083 |
| OA-01, OA-02, OA-03, OA-10 (provider projects, secrets, GitHub environments, GitHub plan) | Owner | WP-080, and WP-090 for OA-01..OA-03 |
| OA-04, OA-07, OA-08, OA-09, OA-15 (host, dump runbook, smoke mailbox, backup plan, production approval) | Owner | WP-090; OA-08 also WP-081; OA-09 also WP-086 |
| OA-06 email-provider account | Owner | WP-081 |
| OA-11 branch protection or the D-712 fallback | Owner | WP-084 |
| OA-13 privacy notice approval | Owner | WP-083 |
| OA-14 test devices | Owner | WP-085 |
| OA-16 roster, zone, kickoff, observers | Owner | WP-092 |

15 packages carry a direct blocker. 55 of 66 packages are not blocked by OD-1..OD-5, directly or through a dependency;
only 7 of 66 are free of any owner input (no OD, OPEN, GAP-004 or OA item, directly or inherited): WP-003, WP-004,
WP-010..WP-014 (RV5-009; `roadmap.md` §6.1). The first run's sentence "50 of 59 are not blocked by any owner decision"
counted only OD items and is replaced by these two figures. OPEN-404 no longer blocks WP-077: the values are set in
WP-003, on which WP-077 depends. The owner actions are listed with their full text in `roadmap.md` §8.

First run, kept as history: items for FLOW 09 (in WP-004): 17 name drifts between stages, D-318 against ADR-007, RISK-015 and D-611 (event-write
failure, needed by WP-075), CMP-132, P-01..P-06, D-610, and a new finding of this stage: `features.json` dependencies
omit the foundations F-002, F-003 and F-013 that `architecture.md` §6 says every journal feature needs, so a scope
closure computed from `features.json` alone would miss them. The packages already depend on those foundations
(WP-020..WP-028), so the plan is not affected; the resolver input is.

Also observed: the existing `.github/workflows/docs-check.yml` uses tag-pinned actions and Node 22, unlike QG-08 and
QG-14 (SHA pins, Node 24). WP-012 replaces it; this stage did not edit it.

## Skipped or substituted

| Item | Reason | Unblocked by | Cost |
| --- | --- | --- | --- |
| Independent reviewer for this stage | No separate reviewer agent was run; one in-context pass and scripted checks instead (APF line 5) | A reviewer agent in a later run | S |
| Creating `CLAUDE.md`, `AGENTS.md`, `.claude/` files | Out of stage scope: FLOW 11 creates them (WP-010) | FLOW 11 | M |
| Rendering the Mermaid diagrams | No Mermaid renderer was run; syntax written to the standard flowchart grammar, not render-checked (unverified) | A render check in CI or by viewing on GitHub | S |
| Hours or calendar estimates | Not allowed by the brief; relative sizes only | — | — |
| Merging FLOW 08 output | FLOW 08 ran concurrently; its outputs were not inputs to this plan beyond noting `src/scope/resolver.mjs` | Gate E (WP-005) uses FLOW 08 and FLOW 09 output | S |

## Validation evidence

Commands run in this session from `/home/user/REPS`:

| Check | Command | Result |
| --- | --- | --- |
| Work-package validator (scratch script, 29 checks) | `node <scratchpad>/validate.mjs` | 29 PASS, 0 FAIL |
| JSON parses | same | 59 packages |
| Ids unique; schema keys exact; sizes S/M/L; phases 0-6 | same | PASS |
| `dependsOn` ids exist, acyclic, never on a later phase | same | 117 edges, PASS |
| Feature coverage | same | 26 of 26 eligible features; no ineligible feature |
| Acceptance coverage | same | 122 of 122 ACs; 106 of 106 UIACs; all acceptance ids defined |
| Test coverage | same | 219 of 219 T ids assigned; each in exactly one package; none undefined |
| Contracts, risks, OPEN, ADR and D ids | same | All defined; contract names match `contracts.md` |
| Blockers | same | Only OD-n, OPEN-xxx or GAP-004; none in Phase 1-2; no Phase 1-2 dependency on WP-001/WP-002 |
| Modules | same | Every expected path marked "(to be created)" |
| `work-packages.md` totals equal JSON | same | Packages 59; phases 5/5/9/25/6/7/2; sizes S 23, M 27, L 9; tests 219 |
| Quality gates mapped | node one-liner over the JSON and `operating-model.md` §5.1 | 21 gates cited by packages; the other 6 (QG-09, QG-15, QG-21, QG-22, QG-23, QG-25) are applied by skills at named lifecycle steps; 27 of 27 mapped |
| Critical path | `roadmap.mjs` and validator | Weight 38 over 17 packages; longest unweighted chain 18 |
| Repository reference check | `node scripts/check-refs.mjs` | `refs: all resolve (AC=122 BR=47 TV=33 OPEN=25 SCR=35 UIAC=106 CMP=81 T=219 TH=47 QG=27 RISK=21 WP=59 F=89)` |
| Repository docs check | `node scripts/check-docs.mjs` | `docs check: all pass` |
| Feature check | `node scripts/check-features.mjs` | `features: 89 valid, scores and graph consistent` |
| Resolver tests (FLOW 08, run by `docs-check.yml`) | `node --test tests/*.test.mjs` | 7 pass, 0 fail |
| Dashboard freshness (FLOW 08, run by `docs-check.yml`) | `node scripts/build-dashboard.mjs --check` | **FAIL: dashboard is stale.** The dashboard reads `docs/flow-07/work-packages.json`, which this stage wrote. Regenerating writes `docs/flow-08/dashboard.html`, outside this stage's write scope, so it was not run; it must be regenerated before the docs-check workflow can pass |

### Re-validation 2026-12-09 (FLOW 09)

The first-run table above describes 59 packages and is superseded by this run. Commands run from `/home/user/REPS`
after the corrections:

| Check | Command | Result |
| --- | --- | --- |
| Work-package validator (37 checks, embedded below) | `node validate-wp.mjs` | 37 PASS, 0 FAIL |
| Packages, sizes, phases | same | 66 packages; S 27, M 32, L 7; phases 5/5/10/30/7/7/2 |
| Graph | same | 139 edges, acyclic, no dependency on a later phase; longest chain 19 packages; critical path weight 39 over 18 packages |
| Coverage | same | 27 of 27 eligible features; 137 of 137 ACs; 135 of 135 active UIACs; 245 of 245 T ids, each in exactly one package |
| Owner actions | same | 15 OA ids used as blockers, all listed in `roadmap.md` §8 |
| Placeholders | same | No unrendered double-brace placeholder in `roadmap.md` or `work-packages.md` (RV4-019, RV5-008) |
| Repository reference check | `node scripts/check-refs.mjs` | `refs: all resolve (AC=137 BR=48 TV=38 OPEN=30 SCR=35 UIAC=136 CMP=81 T=245 TH=48 QG=27 RISK=23 WP=66 D=126 KA=89 LEG=25 GAP=6 OD=5 ADR=23 F=90)` |
| Repository docs check | `node scripts/check-docs.mjs` | `docs check: all pass` |
| Dashboard | `node scripts/build-dashboard.mjs`, then `--check` | Regenerated; output at `docs/flow-08/dashboard.html`; `--check` reports it up to date (RV4-027; result in `docs/flow-09/corrections-B.md`) |

The validator, as run (it reads the JSON, the FLOW 03, 04, 05 and 06 registries and the two rendered files):

```js
import { readFileSync } from 'node:fs';
const R = (p) => readFileSync('/home/user/REPS/' + p, 'utf8');
const wps = JSON.parse(R('docs/flow-07/work-packages.json'));
const out = []; let fail = 0;
const check = (name, ok, detail = '') => { out.push(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ': ' + detail : ''}`); if (!ok) fail++; };
const ids = wps.map((w) => w.id);
check('JSON parses, array', Array.isArray(wps), `${wps.length} packages`);
check('WP ids unique', new Set(ids).size === ids.length);
const keys = ['id','phase','featureIds','objective','justification','dependsOn','decisions','boundaries','expectedModules','contracts','tests','acceptance','evidence','risks','rollback','docs','parallelizable','size','blockedBy'];
check('every package has exactly the schema keys', wps.every((w) => JSON.stringify(Object.keys(w)) === JSON.stringify(keys)));
check('size in S/M/L', wps.every((w) => ['S','M','L'].includes(w.size)));
check('phase 0..6', wps.every((w) => Number.isInteger(w.phase) && w.phase >= 0 && w.phase <= 6));
const byId = Object.fromEntries(wps.map((w) => [w.id, w]));
const missingDeps = wps.flatMap((w) => w.dependsOn.filter((d) => !byId[d]).map((d) => `${w.id}->${d}`));
check('dependsOn ids exist', missingDeps.length === 0, missingDeps.join(', '));
// cycles
const col = {}; const cyc = [];
const visit = (id, path) => { if (col[id] === 1) { cyc.push([...path, id].join('>')); return; } if (col[id] === 2) return; col[id] = 1; for (const d of byId[id].dependsOn) visit(d, [...path, id]); col[id] = 2; };
ids.forEach((i) => visit(i, []));
check('dependsOn acyclic', cyc.length === 0, cyc.join(' | '));
const backPhase = wps.flatMap((w) => w.dependsOn.filter((d) => byId[d].phase > w.phase).map((d) => `${w.id}(p${w.phase})->${d}(p${byId[d].phase})`));
check('no package depends on a later phase', backPhase.length === 0, backPhase.join(', '));
// features
const feats = JSON.parse(R('docs/flow-02/features.json'));
const elig = feats.filter((f) => ['foundational','v1-standalone','v1-prereq'].includes(f.classification)).map((f) => f.id);
const covF = new Set(wps.flatMap((w) => w.featureIds));
const nonElig = [...covF].filter((f) => !elig.includes(f));
check('every eligible feature in >=1 package', elig.every((f) => covF.has(f)), `${elig.filter((f)=>covF.has(f)).length}/${elig.length}`);
check('no non-eligible feature in a package', nonElig.length === 0, nonElig.join(','));
// ACs
const spec = R('docs/flow-03/functional-specs.md');
const acs = [...new Set([...spec.matchAll(/^\s*- (AC-F\d{3}-\d{2}):/gm)].map((m) => m[1]))];
const acc = new Set(wps.flatMap((w) => w.acceptance));
const missAC = acs.filter((a) => !acc.has(a));
check('every AC in >=1 acceptance list', missAC.length === 0, `${acs.length - missAC.length}/${acs.length} ${missAC.join(',')}`);
const blockedAC = wps.filter((w) => w.blockedBy.length).flatMap((w) => w.acceptance.filter((a) => a.startsWith('AC-')).map((a) => `${a}@${w.id}[${w.blockedBy.join('+')}]`));
// UIAC
const scr = R('docs/flow-05/screens.md');
const uiacs = [...new Set([...scr.matchAll(/^\s*- (UIAC-SCR\d{3}-\d{2}): (?!\*\*Retired)/gm)].map((m) => m[1]))];
const retiredU = [...scr.matchAll(/^\s*- (UIAC-SCR\d{3}-\d{2}): \*\*Retired/gm)].map((m) => m[1]);
const missU = uiacs.filter((u) => !acc.has(u));
check('every UIAC in >=1 acceptance list', missU.length === 0, `${uiacs.length - missU.length}/${uiacs.length} ${missU.join(',')}`);
const unknownAcc = [...acc].filter((a) => !acs.includes(a) && !uiacs.includes(a));
check('no retired UIAC assigned', retiredU.every((u) => !acc.has(u)), retiredU.filter((u) => acc.has(u)).join(','));
check('acceptance ids all defined', unknownAcc.length === 0, unknownAcc.join(','));
// tests
const tm = R('docs/flow-06/test-matrix.md');
const tdefs = [...new Set([...tm.matchAll(/^\| (T-\d{3}) \|/gm)].map((m) => m[1]))];
const tcount = {}; wps.forEach((w) => w.tests.forEach((t) => (tcount[t] = (tcount[t] || 0) + 1)));
const missT = tdefs.filter((t) => !tcount[t]); const extraT = Object.keys(tcount).filter((t) => !tdefs.includes(t));
check('every T-### assigned to >=1 package', missT.length === 0, `${tdefs.length - missT.length}/${tdefs.length} ${missT.join(',')}`);
const multiT0 = Object.entries(tcount).filter(([, n]) => n > 1).map(([t]) => t);
check('every T-### assigned exactly once', multiT0.length === 0, multiT0.join(','));
check('no undefined T-### in packages', extraT.length === 0, extraT.join(','));
const multiT = Object.entries(tcount).filter(([, n]) => n > 1).map(([t]) => t);
// contracts
const con = R('docs/flow-04/contracts.md');
const cdefs = Object.fromEntries([...con.matchAll(/^\| (C-[A-Z]+-\d{2}) \| `([^|]+)` \|/gm)].map((m) => [m[1], m[2].replace(/`/g, '')]));
const badC = wps.flatMap((w) => w.contracts.filter((c) => { const m = c.match(/^(C-[A-Z]+-\d{2}) (.+)$/); return m ? cdefs[m[1]] !== m[2] : !/^Shared kernel/.test(c); }).map((c) => `${w.id}:${c}`));
check('contract ids and names match contracts.md', badC.length === 0, badC.join(' | '));
// risks / OPEN / ADR / blockedBy
const rr = R('docs/flow-06/risk-register.md'); const rdefs = new Set([...rr.matchAll(/^\| (RISK-\d{3}) \|/gm)].map((m) => m[1]));
const badR = wps.flatMap((w) => w.risks.filter((x) => !rdefs.has(x)));
check('risk ids defined', badR.length === 0, badR.join(','));
const allText = ['docs/flow-03/decisions.md','docs/flow-04/data-model.md'].map(R).join('\n');
const opens = wps.flatMap((w) => [...w.decisions, ...w.blockedBy]).filter((d) => d.startsWith('OPEN-'));
const badO = [...new Set(opens)].filter((o) => !new RegExp(`^\\| ${o} \\|`, 'm').test(allText));
check('OPEN ids defined', badO.length === 0, badO.join(','));
const adrs = new Set(wps.flatMap((w) => w.decisions).filter((d) => d.startsWith('ADR-')));
const { readdirSync } = await import('node:fs');
const adrFiles = readdirSync('/home/user/REPS/docs/flow-04/adr').map((f) => f.slice(0, 7));
const badA = [...adrs].filter((a) => !adrFiles.includes(a));
check('ADR ids exist', badA.length === 0, badA.join(','));
const dDefs = new Set([...['docs/flow-03/decisions.md','docs/flow-04/data-model.md','docs/flow-06/stage-report.md','docs/apf/review.md'].map(R).join('\n').matchAll(/^\| (D-\d{3}) \|/gm)].map((m) => m[1]));
const om = R('docs/flow-07/operating-model.md');
const sevenDefs = new Set([...om.matchAll(/^\| (D-7\d\d) \|/gm)].map((m) => m[1]));
const badD = [...new Set(wps.flatMap((w) => w.decisions).filter((d) => /^D-/.test(d)))].filter((d) => !dDefs.has(d) && !sevenDefs.has(d));
check('D ids defined (FLOW 03/04/06/review or D-70x of this stage)', badD.length === 0, badD.join(','));
const rm = R('docs/flow-07/roadmap.md');
const oaDefs = new Set([...rm.matchAll(/^\| (OA-\d+) \|/gm)].map((m) => m[1]));
const badB = wps.flatMap((w) => w.blockedBy.filter((b) => !/^(OD-[1-5]|OPEN-\d{3}|GAP-004)$/.test(b) && !oaDefs.has(b)));
check('blockedBy values are OD-n, OPEN-xxx, GAP-004 or an OA-n defined in roadmap.md', badB.length === 0, badB.join(','));
const usedOA = new Set(wps.flatMap((w) => w.blockedBy).filter((b) => b.startsWith('OA-')));
check('every OA-n used as a blocker is listed in roadmap.md', [...usedOA].every((o) => oaDefs.has(o)), `${usedOA.size} used, ${oaDefs.size} listed`);
const p12 = wps.filter((w) => w.phase <= 2 && w.phase >= 1 && w.blockedBy.length);
check('no phase 1-2 package blocked by an owner decision', p12.length === 0, p12.map((w) => w.id).join(','));
const p12dep = wps.filter((w) => w.phase >= 1 && w.phase <= 2).flatMap((w) => w.dependsOn.filter((d) => ['WP-001','WP-002'].includes(d)).map((d) => w.id + '->' + d));
check('no phase 1-2 package depends on the owner-decision packages WP-001/WP-002', p12dep.length === 0, p12dep.join(','));
check('expectedModules all marked "(to be created)" or "(changed)"', wps.every((w) => w.expectedModules.every((m) => m.endsWith('(to be created)') || m.endsWith('(changed)'))));
const noUi = wps.filter((w) => !w.expectedModules.some((m) => m.includes('tests/find-it/') || m.includes('/ui/') || m.startsWith('src/app/routes')) && /find-it files pass/.test(w.evidence));
check('no find-it evidence on a package without UI modules (RV4-023)', noUi.length === 0, noUi.map((w) => w.id).join(','));
const phx = R('docs/flow-07/roadmap.md'); const ph2 = /\{\{[A-Z_0-9]+\}\}/.test(phx) || /\{\{[A-Z_0-9]+\}\}/.test(R('docs/flow-07/work-packages.md'));
check('no unrendered {{NAME}} placeholder in roadmap.md or work-packages.md', !ph2);
// transitive blockers
const trans = {}; const tb = (id) => { if (trans[id]) return trans[id]; const s = new Set(byId[id].blockedBy); for (const d of byId[id].dependsOn) tb(d).forEach((x) => s.add(x)); return (trans[id] = s); };
ids.forEach(tb);
// critical path (weighted S1 M2 L3)
const wt = { S: 1, M: 2, L: 3 }; const memo = {};
const lp = (id) => { if (memo[id]) return memo[id]; let best = { len: 0, path: [] }; for (const d of byId[id].dependsOn) { const r = lp(d); if (r.len > best.len) best = r; } return (memo[id] = { len: best.len + wt[byId[id].size], path: [...best.path, id] }); };
let crit = { len: 0 }; ids.forEach((i) => { const r = lp(i); if (r.len > crit.len) crit = r; });
// unweighted longest chain
const memo2 = {}; const lc = (id) => memo2[id] ?? (memo2[id] = 1 + Math.max(0, ...byId[id].dependsOn.map(lc)));
// md totals
const md = R('docs/flow-07/work-packages.md');
const mdIds = [...md.matchAll(/^\| (WP-\d{3}) \|/gm)].map((m) => m[1]);
check('md table lists the same package ids as JSON', JSON.stringify([...new Set(mdIds)].sort()) === JSON.stringify([...ids].sort()), `${new Set(mdIds).size} vs ${ids.length}`);
const fc = md.match(/Eligible features covered: (\d+) of (\d+)/); check('md eligible-feature total equals JSON', fc && +fc[1] === elig.filter((f) => covF.has(f)).length && +fc[2] === elig.length, fc && fc[0]);
const tot = md.match(/Packages: (\d+)/); check('md "Packages:" total equals JSON', tot && Number(tot[1]) === wps.length, tot && tot[1]);
const bySize = { S: 0, M: 0, L: 0 }; wps.forEach((w) => bySize[w.size]++);
const byPhase = {}; wps.forEach((w) => (byPhase[w.phase] = (byPhase[w.phase] || 0) + 1));
const sz = md.match(/Sizes: S (\d+), M (\d+), L (\d+)/); check('md size totals equal JSON', sz && +sz[1] === bySize.S && +sz[2] === bySize.M && +sz[3] === bySize.L);
const ph = md.match(/By phase: 0: (\d+), 1: (\d+), 2: (\d+), 3: (\d+), 4: (\d+), 5: (\d+), 6: (\d+)/);
check('md phase totals equal JSON', ph && [0,1,2,3,4,5,6].every((p, i) => +ph[i + 1] === (byPhase[p] || 0)));
const tt = md.match(/Test assignments: (\d+) distinct tests/); check('md test total equals JSON', tt && +tt[1] === Object.keys(tcount).length);
const ed = md.match(/Dependency edges: (\d+)/); check('md edge total equals JSON', ed && +ed[1] === wps.reduce((a, w) => a + w.dependsOn.length, 0));
const rp = rm.match(/(\d+) packages, (\d+) dependency edges/); check('roadmap package and edge totals equal JSON', rp && +rp[1] === wps.length && +rp[2] === wps.reduce((a, w) => a + w.dependsOn.length, 0), rp && rp[0]);
console.log(out.join('\n'));
console.log(JSON.stringify({ packages: wps.length, bySize, byPhase, eligibleCovered: elig.filter((f)=>covF.has(f)).length, acs: acs.length, acsCovered: acs.length - missAC.length, uiacs: uiacs.length, uiacCovered: uiacs.length - missU.length, tests: tdefs.length, testsAssigned: tdefs.length - missT.length, testsInTwoPackages: multiT, blockedAC, blockedPackages: wps.filter((w)=>w.blockedBy.length).map((w)=>`${w.id}:${w.blockedBy.join('+')}`), transitivelyBlocked: ids.filter((i)=>trans[i].size).length, unblockedByOD: ids.filter((i)=>![...trans[i]].some((x)=>x.startsWith('OD-'))).length, critical: crit, longestChain: Math.max(...ids.map(lc)), edges: wps.reduce((a,w)=>a+w.dependsOn.length,0) }, null, 1));
process.exit(fail ? 1 : 0);
```

## Gate D

Gate D (APF line 118): work packages actionable, quality gates specified, ordering validated.

| Criterion | Evidence | Verdict |
| --- | --- | --- |
| Work packages actionable | Every package has objective, dependencies, modules, contracts, acceptance ids or a process deliverable, evidence, rollback and size. Every feature package has tests except WP-045 (composition of SCR-010, proven by its UIACs) and WP-065 (conditional on OD-5; its tests are written if OD-5 requires it); the process packages WP-001..WP-005, WP-010, WP-014 and WP-087 have none by nature (RV5-021). 51 packages have no direct blocker; every direct blocker of the other 15 is a named OD, OPEN, OA or GAP item | Met |
| Quality gates specified | All 27 gates of `quality-gates.md` are mapped to the package that builds them or the skill that applies them, with the lifecycle step (`operating-model.md` §5.1); the required check `verify` and the merge rules are fixed (§4.3) | Met |
| Ordering validated | 139 dependency edges, acyclic, no dependency on a later phase; critical path computed; Phase 1-2 free of owner-decision blockers (re-validation 2026-12-09) | Met |

**Gate D: passes** for the plan, as checked by this session's scripts and reviewed by one in-context pass, not an
independent reviewer. Passing Gate D does not start implementation: Phase 2 and later remain behind Gate E (GAP-004,
WP-005) and review D-005. The APF says the stage stops here and waits.

## Readiness

- Ready now, without owner input: Phase 0 packages WP-003 and WP-004 (FLOW 09 input) and, under D-701, Phase 1
  (WP-011, WP-013, then WP-012, WP-014, WP-010) as process artifacts in FLOW 11.
- Waiting on the owner: Gate E (WP-005), then OD-1 and OD-3 and owner actions OA-01, OA-02, OA-03 and OA-10 before
  staging (WP-080), and OD-1..OD-5 with the owner actions of `roadmap.md` §8 before production and the pilot.
- D-701 is a deviation from the APF dependency table and is reversible; if the owner rejects it, Phase 1 waits for Gate
  E and the critical path gains that wait.

## Prerequisites for later stages

| Stage | Needs from FLOW 07 | Needs from elsewhere |
| --- | --- | --- |
| FLOW 08 | Nothing new; the `features.json` dependency finding above affects its resolver input | — |
| FLOW 09 | The reconciliation list in WP-004 | FLOW 03-06 artifacts |
| FLOW 10 | Package ids per feature for the scope manifest; change classes for post-freeze changes | Owner selection (GAP-004) |
| FLOW 11 | `skills.md` (instruction file and skills), WP-010..WP-014, D-701..D-715 | Gate E for anything beyond Phase 1 |
| FLOW 12 | Phase 2-4 packages in dependency order; lifecycle and merge rules | Gate E; FLOW 09 reconciliation |
| FLOW 13-14 | Phase 5-6 packages; release skill; Gate F checklist (WP-084) | OD-1..OD-5; the `production` environment protected (RISK-017) |

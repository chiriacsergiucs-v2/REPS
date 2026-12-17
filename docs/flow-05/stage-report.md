# FLOW 05 — UI engineering: stage report

Stage: RUN FLOW 05 (senior UI engineering) for Reps. Date: 2026-12-09. Scope: the 26 eligible features of
`docs/flow-02/features.json`, specified in `docs/flow-03/functional-specs.md` (27 since FLOW 09 added F-090). Deferred
features get no screens.

## Revision 2026-12-09 (FLOW 09)

FLOW 09 part B applied the review findings RV3-001..RV3-032 (except those decided otherwise), RV1-001 (F-090), RV2-003,
RV2-016, RV2-017, RV2-018, RV2-026, RV2-027, RV2-028, RV5-003, RV5-005, RV5-007 and RV5-020 to every FLOW 05 file. Each
decision, with its evidence, is in `docs/flow-09/corrections-B.md`. What changed in this report:

- **Inputs (RV5-020):** `features.json` is `docs/flow-02/features.json`; the baseline is `docs/baseline/Reps-baseline.md`.
- **Counts now:** 35 screens; 136 UIAC ids (135 live, UIAC-SCR003-01 retired); 137 FLOW 03 ACs, 118 mapped and 19
  unmapped; 448 copy keys (438 proposed, 10 baseline-observed); 54 contrast rows; 31 routes; UI-D01..D29 (UI-D01
  revised, UI-D21..D29 added).
- **Blockers closed:** "D-318 vs ADR-007" (FLOW 04 settled it on D-318 with no role column, D-414; the UI has no
  capability gate, RV3-009, RV5-005) and "CMP-132" (the trainer list shows no count, RV3-002, D-353).
- **Validation (RV5-007):** the FLOW 05 `validate.mjs` cited below was overwritten in the scratchpad by a FLOW 07 script
  of the same name and can no longer be run. It is replaced by three scripts embedded in full under _Validation
  evidence_ › _Re-validation 2026-12-09_, so the numbers can be reproduced from this file alone.
- **Gate C wording (RV3-016):** the claim that every screen defines every state was not true for the timeout
  (unconfirmed) state of several server writes; the gate text below is corrected.
- **Name drift (RV3-010):** every screen's data dependencies now use the `contracts.md` names; the four calls missing
  there were added by FLOW 04 in the same FLOW 09 run (`getConnection` C-CO-12, `setDraftSessionDate` C-ST-25,
  `normalizeExerciseName` C-ST-26, `suggestExactMatches` C-TR-09).

## Inputs inspected

- `docs/baseline/Reps-baseline.md` (the screen descriptions and copy cited as `[B:n]`; corrected from `docs/flow-01` by
  FLOW 09 RV5-020), the APF prompt and the review notes.
- `docs/flow-02/features.json` (corrected from `docs/flow-03/features.json`, RV5-020); `docs/flow-03/functional-specs.md`, `business-rules.md`, `decisions.md`, `journeys.md` and
  `state-models.md`.
- `docs/flow-04/domains.md`, plus ADR-002, ADR-011, ADR-012, ADR-014 and ADR-022, in full.
- `docs/flow-04/data-model.md` and `contracts.md`. These were written in parallel by another agent and were read only
  at the end, to reconcile names.
- Furniture Builder `docs/ui-design.md`, `tests/find-it/setup.tsx` and the `tools/*/find-it.mjs` pattern, as a
  read-only engineering reference. Nothing in that repo was modified.

## Source versions

The first 16 hex characters of each file's sha256:

| Source                         | sha256 (16)        |
| ------------------------------ | ------------------ |
| baseline                       | `296dccef2d216d64` |
| APF prompt                     | `757b8dd93a90e0e5` |
| review                         | `f4b114c9eb627297` |
| features.json                  | `37e079c538a1eecf` |
| functional-specs.md            | `7da5685d60274dde` |
| business-rules.md              | `9ebb9a95348e76fa` |
| decisions.md                   | `b67c802f8dbc3907` |
| journeys.md                    | `2e5de11bd70d1bcb` |
| state-models.md                | `0f97e999e1a3256a` |
| domains.md                     | `03f2299f271cdc54` |
| data-model.md (FLOW 04)        | `3aec4539fb9b6ec7` |
| contracts.md (FLOW 04)         | `bd485a55761f925e` |
| ADR-002                        | `6ad4bdc35b7b1549` |
| ADR-011                        | `9b35af14cabb44a7` |
| ADR-012                        | `7d6267b58cbde697` |
| ADR-014                        | `4b0f0afe80e16e26` |
| ADR-022                        | `b9a6621e29b383e0` |
| engineering-reference          | `b3362180dee4533f` |
| Furniture Builder HEAD (git)   | `007b68ac83b67b4821af0436349e2b2cf787c973` |

## Outputs

All outputs are under `/home/user/REPS/docs/flow-05/`.

| File               | Lines | Content                                                                                                     |
| ------------------ | ----- | ----------------------------------------------------------------------------------------------------------- |
| `navigation.md`    | 323   | App shell; 4 navigation destinations plus the account entry; 31 routes (RT-01..31); 8 dialogs; role handling; deep links; Mermaid route map; UI-D01..D06 |
| `screens.md`       | 2445  | 35 screens (27 pages, 8 dialogs), each with all states; 106 UIAC; AC coverage table; copy register of 426 keys; UI-D07..D14 |
| `design-system.md` | 278   | Light and dark tokens; 52 contrast pairs; type, spacing, motion, icons, components and focus rules; UI-D15..D20 |
| `components.md`    | 609   | 80 component contracts (CMP), 25 of them shared, with TypeScript props, layer rules, data hooks and test policy |
| `ui-tests.md`      | 152   | Test layers, per-screen find-it map, journeys UIJ-01..10, accessibility A-01..14, theme T-01..04, browser smoke B1..B8 |
| `stage-report.md`  | —     | This report                                                                                                 |

## Decisions and defaults

- UI-D01..D20 are recorded in their files with reasons. The ones that matter most:
  - UI-D01 follows D-318. `canInvite` is true for every account, and the "Clienții mei" section appears only once the
    account has a client or a pending invitation.
  - UI-D02: cross-domain composition happens in `src/app` through slots, so strength never imports coaching.
  - UI-D08: save buttons use `aria-disabled` and stay focusable. Each save carries an operation id (BR-019).
  - No toasts disappear on a timer. There are no charts in V1. Inputs are 16 px. Motion drops to 0 under reduced motion.
- Onboarding is minimal: there is no questionnaire. Sign-in leads straight to Jurnal, and questions appear only on the
  action that needs them, for example the rest timer.
- No physical fact or default value was invented. Plate sets, bar weight, rest durations and serving sizes are user
  input or come from FLOW 03 rules. Where a rule is missing, the screen shows an empty or "set it" state instead of a
  number.
- Romanian copy:
  - The table has 426 keys: 10 baseline-observed (`[B:n]`) and 416 marked `[P]` (proposed copy), each with its English
    meaning.
  - Sample data in wireframes is marked as illustrative and is not copy.
- Name reconciliation with FLOW 04 `contracts.md`:
  - Already applied: `elapsedMs`, `recordNoteDisplayed(noteId)` (C-CH-04) and D-318 for invitations.
  - The remaining drift is listed under _Prerequisites for later stages_ for FLOW 09.

## Unresolved blockers

These are carried from FLOW 03 and FLOW 04. None blocks Gate C for the FLOW 05 scope, but each limits what a screen
can promise.

| Id                        | Effect on UI                                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| OPEN-304                  | The invitation scope text `k:inv.scope` must match the scope the server grants. The copy is proposed and unconfirmed. |
| OPEN-305                  | Labels for expired and valid invitations. AC-F020-06 and AC-F067-02 are proved only once the wording and rule are fixed. |
| OPEN-312                  | The export file format. AC-F060-04 is unmapped.                                                                       |
| OPEN-313                  | Resolved by ADR-007. The UI does not enforce a code length.                                                           |
| OPEN-314                  | Account deletion has no screen in V1.                                                                                 |
| OPEN-318                  | There is no "disconnect" action. Only "Retrage accesul" (revoke) exists.                                              |
| D-318 vs ADR-007          | **Closed 2026-12-09 (FLOW 09 RV3-009, RV5-005):** FLOW 04 settled it on D-318 with no role column (D-414); the UI reads no capability. |
| CMP-132                   | **Closed 2026-12-09 (FLOW 09 RV3-002):** the trainer variant shows the date and exercise names and no count (BR-025, D-353). |
| Licences                  | The icon package and the accessibility checker are unnamed. FLOW 11 must check their licences.                        |
| UI-D20                    | Romanian diacritics (ș, ț) in the system font stack must be checked on real devices.                                  |
| OD-1..OD-5                | Owner decisions open in ADR-000.                                                                                      |

## Skipped or substituted

- **Independent reviewer:** none was run. A self-review pass in context replaced it. Blocker: scope of a single-agent
  stage. Cost: S.
- **FLOW 04 contracts:** read at the end instead of before design, because the agent wrote them in parallel. Some
  name drift remains (listed below). Cost: S.
- **Code and tests:** no code was written or run. `ui-tests.md` is a plan. The test runs belong to the build stages.
- **Romanian copy review:** a native-speaker review under ADR-014 is still pending for the 416 proposed strings.
- **Measured visual checks:** there are no screenshots, because no UI exists yet. Contrast was computed, not measured
  on a rendered page.
- **Unmapped ACs:** 18 ACs have no screen proof. Each has a reason in `screens.md`: server-only, no UI, or blocked by
  an OPEN item. The 18 are F001-03, F002-04, F003-01/02/03/05, F004-02/03, F006-02, F013-01..04, F018-07, F060-03/04
  and F068-02/04.

## Validation evidence

The numbers below come from node scripts run in this session. The scripts live in
`/tmp/claude-0/s/622340385658/scratchpad/`.

- `validate.mjs`: 22 checks, 22 PASS, 0 FAIL.
  - Screens: 35 unique SCR ids.
  - UIAC: 106 unique, and each appears in `ui-tests.md`.
  - Components: 80 CMP contracts, and every CMP reference is defined.
  - Routes: 31, all mapped. Every page has a route. There are 8 dialogs. Every screen appears in the Mermaid map.
  - ACs: 122 in total. 104 are mapped and 18 are unmapped, with no overlap. The coverage table matches every Proves line.
  - Features: 25 of 26 eligible features have a screen. F-013 has no UI by design. No screen exists for a
    non-eligible feature.
- `copy.mjs`: 426 keys, 0 conflicts and 0 undefined keys. 416 are proposed and 10 are baseline-observed.
- `contrast.mjs`: 52 of 52 pairs pass WCAG 2.2 AA.
  - The lowest body-text pair is light error on errorSoft, at 5.38:1.
  - The lowest secondary-text pair is 6.70:1.

### Re-validation 2026-12-09 (FLOW 09)

Run from the repository root on 2026-12-09 after the FLOW 09 corrections. Output:

- `node validate05.mjs .`: 13 checks, 13 PASS, 0 FAIL (35 screens; 135 live and 1 retired UIAC, each live one in
  `ui-tests.md`; every CMP reference defined; 31 routes; 137 ACs, 118 mapped and 19 unmapped, each exactly once; the
  coverage table equals the Proves lines; screens only for eligible features and every eligible feature except F-013
  has one; no token in a path or `next`; no capability gate).
- `node copy.mjs`: keys 448, conflicts 0, undefined 0; 438 proposed, 10 baseline. `node copy.mjs write` regenerates the
  copy register in `screens.md`.
- `node contrast-check.mjs docs/flow-05/design-system.md`: 54 rows, 54 pass, 0 fail, 0 mismatches.

`validate05.mjs`:

```js
// FLOW 05 validator (FLOW 09 revision). Usage: node validate05.mjs <repo root>
import fs from 'node:fs';
const root = process.argv[2] || '.';
const rd = p => fs.readFileSync(`${root}/${p}`, 'utf8');
const S = rd('docs/flow-05/screens.md'), N = rd('docs/flow-05/navigation.md'), C = rd('docs/flow-05/components.md');
const U = rd('docs/flow-05/ui-tests.md'), FS = rd('docs/flow-03/functional-specs.md');
const feats = JSON.parse(rd('docs/flow-02/features.json'));
const list = Array.isArray(feats) ? feats : feats.features;
const eligible = new Set(list.filter(f => ['v1-standalone', 'v1-prereq', 'foundational'].includes(f.eligibility ?? f.classification)).map(f => f.id));
const res = []; const ok = (name, cond, detail = '') => res.push([cond ? 'PASS' : 'FAIL', name, detail]);
const scr = [...S.matchAll(/^## (SCR-\d{3})/gm)].map(m => m[1]);
ok('SCR ids unique', new Set(scr).size === scr.length, `${scr.length} screens`);
const secs = new Map(S.split(/\n## /).slice(1).filter(s => /^SCR-\d{3}/.test(s)).map(s => [s.slice(0, 7), s]));
const uiacDef = [...S.matchAll(/^  - (UIAC-SCR\d{3}-\d{2}): (.*)$/gm)];
const live = uiacDef.filter(m => !m[2].startsWith('**Retired')).map(m => m[1]);
const retired = uiacDef.filter(m => m[2].startsWith('**Retired')).map(m => m[1]);
ok('UIAC ids unique', new Set(uiacDef.map(m => m[1])).size === uiacDef.length, `${live.length} live, ${retired.length} retired`);
const uiTable = new Set([...U.matchAll(/UIAC-SCR\d{3}-\d{2}/g)].map(m => m[0]));
ok('every live UIAC in ui-tests.md', live.every(u => uiTable.has(u)), live.filter(u => !uiTable.has(u)).join(' '));
ok('no retired UIAC in ui-tests.md table', retired.every(u => !uiTable.has(u)));
const cmpDef = new Set([...C.matchAll(/(?:^\| |\*\*)(CMP-\d{3})/gm)].map(m => m[1]));
cmpDef.add('CMP-027'); // recorded as not assigned in components.md § 2
const cmpRef = new Set([...(S + N + C).matchAll(/CMP-\d{3}/g)].map(m => m[0]));
ok('every CMP reference defined', [...cmpRef].every(c => cmpDef.has(c)), [...cmpRef].filter(c => !cmpDef.has(c)).join(' '));
const rt = [...N.matchAll(/^\| (RT-\d{2}) \|/gm)].map(m => m[1]);
ok('31 unique routes', rt.length === 31 && new Set(rt).size === 31, `${rt.length}`);
const acAll = new Set([...FS.matchAll(/^\s*- (AC-F\d{3}-\d{2}):/gm)].map(m => m[1]));
const cov = S.slice(S.indexOf('### Mapped criteria'), S.indexOf('## Decisions of this document'));
const mappedPart = cov.slice(0, cov.indexOf('### Unmapped'));
const unmappedPart = cov.slice(cov.indexOf('### Unmapped'));
const mapped = [...mappedPart.matchAll(/^\| (AC-F\d{3}-\d{2}) \| ([^|]*)\|/gm)];
const unmapped = [...unmappedPart.matchAll(/^\| (AC-F\d{3}-\d{2}) \|/gm)].map(m => m[1]);
const both = [...mapped.map(m => m[1]), ...unmapped];
ok('every FLOW 03 AC mapped or unmapped exactly once', both.length === acAll.size && [...acAll].every(a => both.includes(a)) && new Set(both).size === both.length,
  `${acAll.size} ACs, ${mapped.length} mapped, ${unmapped.length} unmapped; missing ${[...acAll].filter(a => !both.includes(a)).join(' ')}; extra ${both.filter(a => !acAll.has(a)).join(' ')}`);
const proves = new Map();
for (const [id, sec] of secs) { const pm = sec.match(/^- \*\*Proves:\*\*((?:.*)(?:\n  .*)*)/m);
  for (const a of pm ? pm[1].matchAll(/AC-F\d{3}-\d{2}/g) : []) { if (!proves.has(a[0])) proves.set(a[0], new Set()); proves.get(a[0]).add(id); } }
const bad = [];
for (const [, ac, list] of mapped) { const t = new Set(list.match(/SCR-\d{3}/g)); const p = proves.get(ac) || new Set();
  if (t.size !== p.size || [...t].some(x => !p.has(x))) bad.push(`${ac}: table ${[...t]} proves ${[...p]}`); }
ok('coverage table equals Proves lines', bad.length === 0, bad.join('; '));
ok('no unmapped AC is in a Proves line', unmapped.every(a => !proves.has(a)), unmapped.filter(a => proves.has(a)).join(' '));
const idx = [...S.matchAll(/^\| (SCR-\d{3}) \|[^|]*\|[^|]*\|[^|]*\| ([^|]*)\|/gm)];
const used = new Set(idx.flatMap(m => m[2].match(/F-\d{3}/g) || []));
ok('screens only for eligible features', [...used].every(f => eligible.has(f)), [...used].filter(f => !eligible.has(f)).join(' '));
ok('every eligible feature except F-013 has a screen', [...eligible].filter(f => f !== 'F-013').every(f => used.has(f)), `${eligible.size} eligible; missing ${[...eligible].filter(f => f !== 'F-013' && !used.has(f)).join(' ')}`);
const tokenLeak = /\/invitatie\/(:token|<token>)|next=\/invitatie\/</.test(S + N + U);
ok('no invitation token in a path or next (D-410)', !tokenLeak);
ok('no capability gate left (RV3-009)', !/capability\?:|\| T \||\[trainer capability\]/.test(S + N + C));
for (const r of res) console.log(r.join(' | '));
const fails = res.filter(r => r[0] === 'FAIL').length;
console.log(`${res.length} checks, ${res.length - fails} PASS, ${fails} FAIL`);
process.exit(fails ? 1 : 0);
```

`copy.mjs` (paths are absolute to this checkout; change `f` and the navigation path to run elsewhere):

```js
import fs from 'fs';
const f='/home/user/REPS/docs/flow-05/screens.md';
let s=fs.readFileSync(f,'utf8');
const flat=s.replace(/\n\s+/g,' ');
const re=/`k:([A-Za-z0-9_.]+)` "([^"]*)" \(([^)]*)\) \[(P|B:[\d-]+)\]/g;
const map=new Map();let m,conf=[];
while((m=re.exec(flat))){const [,k,ro,en,src]=m;if(map.has(k)){const o=map.get(k);if(o.ro!==ro)conf.push(k)}else map.set(k,{ro,en,src})}
// all referenced keys
const refs=new Set([...flat.matchAll(/`k:([A-Za-z0-9_.]+)`/g)].map(x=>x[1]));
const undef=[...refs].filter(k=>!map.has(k));
// also navigation.md defs
const nav=fs.readFileSync('/home/user/REPS/docs/flow-05/navigation.md','utf8').replace(/\n\s+/g,' ');
while((m=re.exec(nav))){const [,k,ro,en,src]=m;if(!map.has(k))map.set(k,{ro,en,src,from:'navigation.md'});else if(map.get(k).ro!==ro)conf.push(k)}
const navrefs=[...nav.matchAll(/`k:([A-Za-z0-9_.]+)`/g)].map(x=>x[1]);
const undef2=[...new Set([...undef,...navrefs])].filter(k=>!map.has(k));
console.log('keys',map.size,'conflicts',conf,'undefined',undef2);
const P=[...map.values()].filter(v=>v.src==='P').length;console.log('proposed',P,'baseline',map.size-P);
if(process.argv[2]==='write'){
const rows=[...map.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([k,v])=>`| \`${k}\` | ${v.ro.replace(/\|/g,'\\|')} | ${v.en.replace(/\|/g,'\\|')} | ${v.src==='P'?'proposed copy':v.src}${v.from?' (defined in navigation.md)':''} |`);
const block=`<!-- COPY-REGISTER:START -->\n\n| Key | Romanian | English meaning | Source |\n| --- | --- | --- | --- |\n${rows.join('\n')}\n\nTotal: ${map.size} keys; ${P} proposed copy, ${map.size-P} observed in the baseline.\n\n<!-- COPY-REGISTER:END -->`;
s=s.replace(/<!-- COPY-REGISTER:START -->[\s\S]*<!-- COPY-REGISTER:END -->/,block);fs.writeFileSync(f,s);}
```

`contrast-check.mjs`:

```js
// FLOW 05 contrast check (FLOW 09 revision): recomputes every row of design-system.md "Contrast ratios (computed)".
// Usage: node contrast-check.mjs docs/flow-05/design-system.md
import fs from 'node:fs';
const L = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
  .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const rows = fs.readFileSync(process.argv[2], 'utf8').split('\n')
  .filter(l => /^\| (light|dark) \| `[A-Za-z0-9]+` #[0-9A-F]{6} \| `[A-Za-z0-9]+` #[0-9A-F]{6} \|/.test(l));
let bad = 0, pass = 0;
for (const l of rows) {
  const c = l.split('|').map(s => s.trim());
  const [f, b] = [c[2], c[3]].map(s => s.match(/#[0-9A-F]{6}/)[0]);
  const got = ratio(f, b).toFixed(2), claimed = c[5].replace(':1', ''), min = Number(c[6].replace(':1', ''));
  const result = Number(got) >= min ? 'pass' : 'fail';
  if (got !== claimed || result !== c[7]) { bad++; console.log('MISMATCH', l, '->', got, result); }
  if (result === 'pass') pass++;
}
console.log(`${rows.length} rows, ${pass} pass, ${rows.length - pass} fail, ${bad} mismatches`);
process.exit(bad ? 1 : 0);
```

## Gate C

**Gate C: PASS for the FLOW 05 scope, with the blockers above isolated** (re-stated 2026-12-09 after the FLOW 09
corrections; the original claim about screen states was too broad, see the second bullet).

- Functional rules and journeys are complete, as the FLOW 03 stage report shows. FLOW 05 changed no rule.
- Screen states are complete. Every one of the 35 screens defines the empty, loading, error, offline or not-allowed,
  and success states. At FLOW 05 the timeout (unconfirmed) state was missing for several server writes (SCR-022
  comments, SCR-024, SCR-026, SCR-027, SCR-028, SCR-043) and for a finished workout; FLOW 09 added it to each and a
  shared rule in `screens.md` › Conventions (RV3-016, RV3-003).
- Acceptance criteria are complete for the UI. Every AC that can be seen in the UI is mapped to a UIAC and a find-it
  test. The 18 unmapped ACs each carry a stated reason.
- What Gate C does not cover: the copy and behaviour that depend on OPEN-304, OPEN-305 and OPEN-312. Those screens show
  provisional text and are flagged in `screens.md`.

## Readiness

Ready for FLOW 06 (test design) and for implementation of every screen except these, whose final wording or behaviour
waits on a decision:

- the invitation scope text (OPEN-304)
- the expired-invitation labels (OPEN-305)
- the export format (OPEN-312)

## Prerequisites for later stages

- **FLOW 06:**
  - ~~Review CMP-132 against AC-F003-04.~~ Closed by FLOW 09 RV3-002.
  - Turn UIAC and UIJ-01..10 into test cases.
  - Confirm the find-it harness at 390 and 1280 px.
- **FLOW 09:** settle D-318 vs ADR-007, then reconcile these names (FLOW 05 name → `contracts.md` name). **Done
  2026-12-09** (RV3-010): the table is kept as history; the full list of renamed calls, including the ones review pass 3
  found missing here, is in `docs/flow-09/corrections-B.md` under RV3-010.

| FLOW 05                                        | contracts.md                                                     |
| ---------------------------------------------- | ---------------------------------------------------------------- |
| `deleteFoodEntry` / `restoreFoodEntry`         | `undoDeleteFoodEntry`                                            |
| `editSessionSet`                               | `reviseWorkoutSession`                                           |
| `getPrefillSource` / `selectPrefill`           | `getResumePrefill` / `selectResumeSet`                           |
| `listExercises`                                | `searchExercises`                                                |
| `getInvitationForAcceptance`                   | `previewInvitation`                                              |
| `listMyTrainers` / `listMyClients`             | `listMyConnections`                                              |
| `saveSessionComment`                           | `addSessionComment`                                              |
| `getRestTimerSetting` / `saveRestTimerSetting` | `getRestTimers` / `setRestTimer`                                 |
| `getReminder` / `saveReminder`                 | `getExerciseReminders` / `saveExerciseReminder`                  |
| `getEquipmentInventory`                        | `getEquipment` / `saveEquipment`                                 |
| `previewImport` / `confirmImport`              | `getImportCandidates` / `buildImportPreview` / `importWorkouts`  |
| `exportWorkoutsCsv`                            | `exportWorkouts`                                                 |
| `discardWorkout`                               | `discardDraft`                                                   |
| `plateBreakdown`                               | `computePlateBreakdown`                                          |
| `setDisplayName`                               | `updateDisplayName`                                              |
| `createInvitation` retry (`secretsWithheld`)   | not found in contracts.md                                        |
| `resolveInvitationCode`                        | not found in contracts.md                                        |

- **FLOW 11:** check the licences of the icon package and the accessibility checker.
- **Copy owner:** a native-speaker review of the 416 proposed strings (ADR-014).
- **Device check:** test the diacritic glyphs on real devices (UI-D20).
- **FLOW 04 (from FLOW 09):** a client-side "new trainer note" indicator for RV3-014 (deferred until a contract
  returns it).

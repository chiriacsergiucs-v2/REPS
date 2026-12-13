# Goal report: implement every open item that needs no owner input

Date: 2026-12-13. Goal file `goals/no-input-chains.md`; state file `goals/no-input-chains.state.json`. Branch
`claude/no-input-chains-goal-1797190046` (PR #55).

The owner stopped the run on 2026-12-13, then asked for the work already started to be finished. Items not yet started
stay `pending` in the state file, and the next run picks them up. The S01 inventory and S02 order are in
`docs/research/work/no-input-chains-items.md`.

## Done: merged into `main`

Each pull request was squash-merged with `verify` green on its head sha. A separate review agent read every one of
them in this session before it merged. Where the result is recorded:

- **In the PR body's Review section:** #59, #60, #61, #62, #64, #65 and #66. #66 had a blocker (a route chunk lost
  focus), which was fixed and checked again.
- **Only in this session's transcript:** #53, #54, #56, #57, #58 and #63. Their PR bodies still describe the author's
  own in-context pass (#57 and #63) or give no review record (#53, #54, #56, #58). #54 had a conditional blocker
  (quote the owner's approval), resolved before merge.

| Item | PR | Merge sha | Class | What it did |
| --- | --- | --- | --- | --- |
| G-120, P4/P5 | #53 | 1c8d091 | owner decision | Workspace drawer: Close is the same as browser Back; an unsaved priority reads as unassigned |
| LEDGER-17-18 | #58 | 0e51fae | ledger | Cites the merge commits of PR #17 and #18; WP-021 and WP-043 move to Done |
| G-119 | #54 | 5321e96 | matrix revision 1 (owner approved) | One network door for the dashboard (`network.ts`), WS-AC-04-05 and WS-T-04-05, ESLint rule |
| G-008 | #56 | 46f332a | C2 | BR-037 owner moves to transfer |
| G-041 | #57 | b818b3e | C2 | contracts.md §3 names the strength read functions as built; WP-042 Done |
| G-039 | #59 | c991b90 | C2 | C-ST-26 matches D-416 and the code (`lower(NFC(trim(name)))`); opened G-122 |
| G-029 | #60 | 5e29372 | C2 | `dayMonth` date style; the rule for showing the year is stated in screens.md |
| G-026 | #61 | 2f38f87 | C2 | Equality filter on the backend door's `query`; food day reads filter on `journal_date` |
| G-057 | #62 | a024d31 | C2 | CMP-170 SharingSummary on SCR-030 and SCR-042; two panes from 1024 px on SCR-042, SCR-044 and SCR-022 |
| G-076 | #65 | 3b44f60 | C2 | SCR-053 preview is shown as cards below 600 px; Playwright check at 390 px (workflow run 49156973214 on 6d8fc50; the merged head 0e73f4b passed S5 again) |
| G-038 | #63 | c98f1e2 | C2 | CSV export (C-TR-07, C-TR-08, SCR-055, RT-31) moves to the transfer domain |
| G-007 | #64 | 4963333 | C2 | OPEN-301 resolved: keep D-302, no kJ↔kcal conversion (D-610 evidence) |
| G-012, G-092 | #66 | 9c6e852 | C2 | Backend SDK loads on first use; route modules load lazily; the bundle report marks start-up files; opened G-123 |


## New gaps found during the run

- **G-122:** whitespace differs between the server's exercise-name key (`btrim`, U+0020 only) and the device's
  (`String.prototype.trim`). It is reachable only through a direct RPC call on the owner's own rows. Size S. No owner
  input needed.
- **G-123:** the domain screens are still in the start chunk. The app may reach a domain only through its `index.ts`
  (EN-3), so moving the screens out needs either lazy exports in `index.ts` (C2) or an ADR to change EN-3.

## Blocked: needs the owner

| Item | Question |
| --- | --- |
| G-056 (C3) | The client revokes workouts while the trainer's page is open and the server confirms. Should the workouts section show (a) `k:error.denied` "Nu mai ai acces la aceste date." (this revises AC-F090-05, F-090 E1 and T-241), or (b) `k:client.workoutsNotShared` "Antrenamentele nu sunt partajate." (this revises UIAC-SCR042-03, the code and the e2e test)? |
| G-051 (copy) | Which button labels should the discard prompts for `k:note.discard.title` (SCR-044) and `k:form.discardText` (SCR-043) use: (a) new generic keys "Renunță" / "Continuă editarea", (b) the existing `food.form.*` keys, or (c) other wording? |
| G-116, G-117, G-121, OD-1, release | These were deferred by the owner and never attempted. G-121 is to be asked again when the production release is prepared. |
| Product chain WP-025 onwards | Blocked by owner gaps G-009, G-010, G-021, G-022, G-027, G-028, G-040, G-052, G-053, G-070, G-072..G-075, G-080..G-082 and G-091. |

## Not started: the owner stopped the run

These items still need no owner input:

- **G-050:** now unblocked by PR #61. It needs a design choice, because C-FO-06 carries no account id.
- **Other gaps:** G-015, G-002, G-005, G-122, G-123.
- **Packages:** WP-075, WP-022.
- **Delivery packages:** DP-02 remainder, DP-03 (the part needing no input), DP-05 / WS-18. DP-05 is size L, so the
  §7.3 choice is needed first.

## Left unrun or unverified

- **SQL and Playwright tests were not run locally**, because there is no Docker daemon and no Playwright browsers.
  They ran in CI stages S3 and S5 on each merged head.
- **Some CI failures were infrastructure, not code**, so they were not re-run: new pushes produced fresh runs:
  - Port 54322 was already in use on the runner (PR #59 and PR #64).
  - The Playwright browser install got a 403 from packages.microsoft.com (PR #66, twice).
  - A one-off T-04 e2e failure on PR #62 at 5512209 did not reproduce on the next head.
- **Research snapshots are stale.** `docs/research/work/ritm-current-state.md` still lists G-007, G-038, G-039, G-057
  and G-076 as open. It is generated, so it was left as is.
- **The G-029 archive row** in `docs/gaps-archive.md` still read "PR #60 (not merged; …)"; this PR corrects it to
  the merge sha.
- **This is an interim stop report.** S03 still has pending sub-steps, so S04 stays `pending`. The next run writes
  the final report.
- **Minor review findings not applied**, all recorded in the PR's Review section where it has one:
  - PR #61: narrow the `equals` key type.
  - PR #62: add a `CategorySet` alias and a CMP-170 component test.
  - PR #64: the TV-009 row in business-rules.md still says "not re-verified".
  - PR #63: give the D-408 decimal helper a shared home.

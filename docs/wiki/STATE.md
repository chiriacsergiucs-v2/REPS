# State

At most 60 lines: a session reads this page after a compaction. Remove what is no longer true. A fact owned by a ledger
or an ADR is linked, not copied.

## Decisions in force

- Decisions: the ADR index, [`docs/adr/ADR-000-index.md`](../adr/ADR-000-index.md), and the D- ids it and `docs/flow-07/` cite.
- Agent tooling uses free tools only (user, 2026-12-30): this wiki instead of a hosted memory server, and no
  Supercompress, which sends session content to a paid service.
- CI checks only what a change affects, and a merge its pull request already verified is not checked again: D-736 in
  [`operating-model.md`](../flow-07/operating-model.md).
- `maker` has its picks checked by `maker-counter` when it assigns agents to three or more tasks of a goal (user,
  2026-12-31). The check suggests; `maker` decides; nobody edits an agent file from its log without the user's approval.

- The look is the Watercolor designs Bărbat and Femeie (ADR-062); what the drawings have and Reps does not is in Tasks
  1049-1055 of [`planning/tasks.json`](../../planning/tasks.json).
- Every account, existing ones included, gets the setup wizard once, on web and phone; skipping counts (owner,
  2027-01-01; [ADR-063](../adr-done/ADR-063-stored-body-profile.md)).

## Failed approaches

- RTK rewrites `pnpm lint` and `npm run lint` to its own ESLint call, which is not the repository's check.
  `.claude/hooks/rtk.mjs` keeps lint, format, type-check, build and diffs away from it.
- Expo's lazy bundling (`expo start`) fails on the first lazy screen with `Requiring unknown module`, which the app shows as
  "Fără conexiune". Start the phone app locally with `EXPO_NO_METRO_LAZY=1`.

## Next steps

- Ready-task iterations run by [`goals/ready-2026-12-30.md`](../../goals/ready-2026-12-30.md) until nothing is buildable.
- Tasks: [`planning/tasks.json`](../../planning/tasks.json). Live goals: [`goals/README.md`](../../goals/README.md).
- Confirm in a session opened on this repository alone that the hooks and `.mcp.json` servers load. They were only run by
  hand (2026-12-30).

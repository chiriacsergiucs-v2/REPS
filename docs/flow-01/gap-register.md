# FLOW 01 — Gap register

> **Frozen on 2026-12-15 (owner decision).** The planning store in `planning/` is canonical; this file is kept unchanged as the source of its migrated records. Do not edit it: change `planning/` instead.

| ID | Type | Description | Affects | Blocker | Unblocks with | Cost |
| --- | --- | --- | --- | --- | --- | --- |
| GAP-001 | Access | **Resolved 2026-12-08:** the owner uploaded the baseline. It had been unreadable (SRC-01). | FLOW 01 knowledge audit, FLOW 02–09 | claude.ai project knowledge is not reachable from Claude Code | Owner commits `Ritm-baseline.md` to `RitM/docs/baseline/` or pastes it into the session | S (owner) |
| GAP-002 | Access | Other Ritm project knowledge (SRC-02: the Sites prototype, the pitch, the comparator pages) cannot be read. The baseline embeds the findings it relies on. | FLOW 01 inventory, FLOW 02 | Same as GAP-001 | Same as GAP-001 | S (owner) |
| GAP-003 | Process | No writable versioned store is defined for the baseline (APF-R03). | FLOW 09 integration | APF does not specify one | Owner decides: the repository holds the baseline (recommended, D-002) or an export/import step is defined | S |
| GAP-004 | Scope | **Resolved 2026-12-09:** the owner selected every eligible feature (FLOW 10, `docs/flow-10/selection.json`). There had been no owner feature selection. | FLOW 10–14 | Needs FLOW 09 output plus the owner's selection | Owner selection after FLOW 08/09 | M |
| GAP-006 | Version | The uploaded baseline carries no revision number, so whether it is the latest library revision is unverified. | FLOW 09 integration | Library not reachable | Owner confirms that the upload is current, or re-uploads before FLOW 09 | S (owner) |
| GAP-005 | Access | Production hosting target and credentials are unknown. | FLOW 14 | Not defined anywhere reachable | Owner decision (FLOW 04/06) | M |

## Knowledge audit status

Performed after the owner uploaded the baseline: see `knowledge-audit.md`.

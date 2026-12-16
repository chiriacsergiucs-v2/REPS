# ADR-015: Configuration: build-time public settings, server-held secrets, compile-time feature selection, no end-user configuration

- Status: Accepted (autonomous, confidence 84%)
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass

## Problem

Separate developer configuration from end-user configuration [APF:15] and let the owner-selected V1 scope compose
optional features [APF:80] without deploying unapproved scope [APF:14].

## Constraints

- No secret in the client bundle; only the backend's public key and URL (FB ADR-131 decision; FB `deploy.yml:51-56`
  public build variables; ER §D).
- Owner selects features later (GAP-004); eligibility is not approval [APF:14].
- End-user setup must stay minimal [APF:15]; the only user choices are those the features need (for example sharing
  categories [B:472]).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. `VITE_*` public build settings per environment; server secrets only in the backend's secret store; a typed `features.ts` listing enabled feature ids, read at build time, so disabled features are not routed or bundled | Unselected scope is absent from production; no runtime flag service | Rebuild to change scope |
| B. Runtime remote feature flags | Toggle without deploy | A runtime dependency and request; a flag service is telemetry-adjacent |
| C. No flags; branch per scope | Simple | Long-lived branches |

## Decision

Option A. Each feature id (F-nnn) that has UI or server commands is registered in `src/app/features.ts`; the app shell
mounts only enabled feature routes. Server functions for disabled features are not deployed (their migrations still
create tables only when the feature is selected). End users configure nothing except personal choices inside features
(units, sharing, optional notification opt-in).

## Rationale

Keeps unapproved scope out of production mechanically and needs no extra service.

## Consequences

- The scope resolver (FLOW 08/10) output maps directly to `features.ts`.

## Risks

- Dead code for disabled features; tree-shaking plus a bundle test (FB `tests/bundle-boundary.test.ts` pattern).

## Reversibility

High.

## Verification

A build with a feature disabled contains none of its route modules (bundle test); a grep test finds no service key in
`src/` or `dist/` (FB ADR-131 pattern).

## Dependencies

ADR-004, ADR-022.

## Revision 2026-12-08 (FLOW 04 second pass, reconciliation with ADR-019)

- **Migrations and feature selection (R-13).** "Migrations create tables only when the feature is selected" is made
  compatible with ADR-019's single forward-only series: migrations are grouped by feature; the approved scope (FLOW 10)
  decides which groups enter the series before the first production deploy; selecting a feature later appends its
  group; deselecting a feature revokes its functions and never drops its tables (`data-model.md` §6.3).
- Source: `docs/flow-04/reconciliation.md` R-13. Status and confidence unchanged.

## Revision 2026-12-09 (FLOW 09, corrections-A)

- Migrations are one file per feature group, each granting its own functions (D-438, RV2-012); a deselected group's
  file is simply not in the series. F-090 (coaching) is the trainer's read path: deselecting it removes the trainer
  read screens and, through `dependsOn`, F-022 (RV2-016). Status and confidence unchanged.

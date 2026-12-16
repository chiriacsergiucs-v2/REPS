# ADR-001: One web client and one managed backend, organized as a modular monolith

- Status: Accepted (autonomous, confidence 88%)
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass (decisions and domain boundaries)
- Citation form: `[B:n]` baseline line, `KA-n` knowledge audit, `ER §x` `docs/flow-01/engineering-reference.md`,
  `FB path:line` Furniture Builder at `007b68ac`, `[APF:n]` APF line.

## Problem

Ritm needs an overall system shape before any other technical choice: how many deployable units exist, and how the
code is divided. The APF asks to evaluate a modular monolith against alternatives and not to assume distributed
deployment [APF:80], and to avoid premature microservices [APF:16].

## Constraints

- Multi-user with server-side authorization on every protected request [B:32], [B:36-47]; a client and a trainer act on
  the same journal [B:28-30]. Some server component is therefore required (unlike Furniture Builder's offline core, ER §P).
- Pilot size: 5 trainers × 3 clients = 15 clients for four weeks [B:609]. No load evidence justifies horizontal scaling.
- Minimal operational complexity and cohesive domain-bundled code [APF:15-16].
- Feature domains are already identified in `docs/flow-02/features.json` (consent, food, strength, coaching, import,
  measurement, platform; discovery and commerce deferred).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Modular monolith: one client application (domain folders) plus one managed backend (database with server-side policies and a few server functions) | One build, one deploy pipeline, one schema; boundaries enforced by lint and tests; matches team size | Discipline needed to stop domains leaking into each other; one backend vendor |
| B. Microservices per domain (food, strength, consent, coaching) | Independent deploys and scaling | Several deploys, cross-service authorization, distributed transactions for a 15-client pilot; contradicts [APF:16] |
| C. Client-only app with device storage and file sharing (Furniture Builder's core model, FB `docs/adr-done/ADR-002…`) | No server operations | Cannot enforce revocation server-side [B:32]; cannot give a trainer current data |

## Decision

Option A. The system is one client application, organized by domain (`domains.md`), and one managed backend (ADR-005) whose
tables, policies and server functions are grouped by the same domains. No domain is deployed separately.

## Rationale

The authorization requirement rules out C; the pilot size and [APF:16] rule out B. A modular monolith keeps the domain
boundaries that later extraction would need, at the cost of a single deploy unit.

## Consequences

- Boundaries are logical, so they must be enforced mechanically (ADR-022, `domains.md` › Enforcement).
- Deferred discovery and commerce (F-076 to F-089) join as new domain folders, not new services.

## Risks

- Domain leakage through shared tables or a shared "utils" folder. Mitigated by ADR-022's boundary tests and by giving
  every table one owning domain.

## Reversibility

High. A domain with clean public contracts can later move behind its own service; nothing in this decision prevents it.

## Verification

FLOW 11: the repository has one client build and one backend migration set; the boundary test (ADR-022) passes; the
domain dependency graph computed from imports matches `domains.md`.

## Dependencies

None. Constrains ADR-005, ADR-006, ADR-022.

# WS-02 owner authorization design and local test plan

Status is proposed for review. WS-00 is complete. WS-02 design and local test planning are authorized. Implementation of the physical authorization contract requires approval. Live owner binding remains a Workspace activation requirement. See [the Workspace specification](../workspace-specification.md), [ADR-023](../../../flow-04/adr/ADR-023-workspace-execution-control-plane.md), and [ADR-009](../../../flow-04/adr/ADR-009-authorization-model.md).

## Proposed contract

Use the existing Supabase passwordless identity flow. A validated session identifies the requester by its immutable Auth subject. A private, environment-local binding determines whether that subject owns the Workspace. An absent binding, an absent subject, or a revoked binding denies access. Email addresses, browser state, URL parameters, and client-supplied role flags have no authority over the decision.

Store one active binding per deployment in an unexposed planning schema. Retain the identity of the subject and explicit active or revoked state. Allow binding and revocation only through a separately authorized operator procedure. Authenticated browser callers cannot inspect or modify the binding. Enforce the single-owner invariant in the database, including when two operators attempt a change concurrently.

Keep private tables outside PostgREST's exposed schemas. Revoke default function execution and table privileges explicitly. Enable row-level security on private planning tables as defense in depth. Expose only reviewed, operation-specific RPCs to authenticated callers. Each RPC checks the current binding inside the same transaction before accessing planning state. Use qualified relation names and a fixed empty search path for privileged functions. Use a dedicated, minimally privileged execution role with access to the required planning objects only. Give it no journal grants. Confirm the role and policy behavior with local SQL before selecting a physical implementation.

A committed revocation must apply to the next request even if the caller still has a valid token. An operation that started before revocation may already be in flight. Any stronger ordering guarantee must be defined and tested at the command boundary before the corresponding operation ships. Report denied operations without exposing the bound subject or the existence of planning records. The dashboard can reflect denial in its UI, while the database remains the enforcement point.

## Package boundary

WS-02 establishes the authorization contract. WS-03 owns planning schema and command contracts. Validate the WS-02 guard and privilege model using isolated synthetic planning fixtures in local tests. Repeat the direct API assertions for each real read and mutation when its contract lands. Keep test-only endpoints and synthetic bindings out of deployable artifacts.

The current public dashboard can continue reading its static source snapshot. Any new private request must pass through the approved dashboard network adapter. Retain the product API allowlist, existing journal grants and policies, and existing product sign-in behavior. Proposed changes to migration signatures, grants, exposed schemas, or session handling require review before implementation.

## Local verification

Use a fresh local Supabase stack and synthetic Auth subjects for the Workspace owner and an unrelated account. Exercise direct PostgREST requests with real local sessions as well as SQL checks under the application roles. Record expected status and typed error with the approved RPC contract. Assert final state separately for every denied mutation.

| Test                | Verification                                                                                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| WS-T-02, WS-T-02-01 | Send anonymous direct reads and mutations. Private tables and the binding are inaccessible and exposed protected operations deny the request.                   |
| WS-T-02-02          | Repeat authenticated as the unrelated subject. Attempt a request containing owner-like input and confirm that the verified session subject controls the result. |
| WS-T-02-03          | Bind the synthetic owner. Confirm the approved planning operation succeeds and the same session cannot access raw planning tables or alter the binding.         |
| WS-T-02-04          | Revoke the binding, replay the next request with the same unexpired token and verify denial for reads and mutations. Repeat with no binding.                    |
| WS-T-02-05          | Exercise journal access with the owner before and after the binding. Compare grants and observed behavior, including cross-account denial.                      |
| WS-T-SEC-01         | Exercise the full caller matrix over the direct API. Check function grants, private-schema exposure and denial without changes to planning rows.                |
| WS-T-SEC-02         | Run the existing four-state journal authorization regression and API allowlist checks. Review the schema and RPC exposure diff for unintended public access.    |

After an implementation is approved, run its local pgTAP suite with the repository's Supabase CLI and the integration suite through `pnpm test:integration`. Record the reviewed migration revision, the local test results, and remaining activation checks in the execution ledger. All tests above are planned.

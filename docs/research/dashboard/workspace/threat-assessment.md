# Workspace threat assessment (proposed)

Trust zones: public browser/Pages; authenticated owner; Supabase private control plane; GitHub signed event intake; trusted dispatcher; isolated untrusted agent runner; trusted publisher; repository CI/release. No agent-to-production or agent-to-privileged-publisher credential path. Risk ratings qualitative; no residual-risk acceptance yet.

| Risk    | Threat                                        | Control                                                                 | Verification | Residual gate                       |
| ------- | --------------------------------------------- | ----------------------------------------------------------------------- | ------------ | ----------------------------------- |
| WS-R-01 | Owner impersonation                           | Server subject binding, deny default, revoke                            | WS-T-SEC-01  | Independent auth review             |
| WS-R-02 | Journal privilege expansion                   | Private schema, narrow RPCs, no cross-grants                            | WS-T-SEC-02  | SQL policy proof                    |
| WS-R-03 | Webhook spoof/replay                          | Raw HMAC, repo allowlist, delivery receipt                              | WS-T-OPS-01  | Secret provisioning review          |
| WS-R-04 | Stale snapshot dispatch                       | Atomic pointer, live main check, fail closed                            | WS-T-OPS-02  | Sync failure tests                  |
| WS-R-05 | Duplicate run or stale fence                  | Global lock, durable intent, reconcile ambiguity                        | WS-T-OPS-03  | Concurrency proof                   |
| WS-R-06 | Agent prompt injection                        | Pinned trusted context, untrusted text treated as data                  | WS-T-OPS-04  | Isolation review                    |
| WS-R-07 | Credential leakage                            | Least privilege, separate runner/publisher, no secrets in logs          | WS-T-OPS-04  | Provider credential isolation proof |
| WS-R-08 | Malicious artifact/path escape                | Validate archive and patch paths, digest, no publisher script execution | WS-T-OPS-04  | Adversarial fixtures                |
| WS-R-09 | Cost runaway or quota exhaustion              | Disabled until verified limits; one run; no paid fallback               | WS-T-OPS-06  | Account policy proof                |
| WS-R-10 | False terminal state or canceled still active | Observe external evidence, retain lock                                  | WS-T-OPS-06  | Provider cancellation proof         |
| WS-R-11 | False completion or unauthorized deploy       | Ledger authority, exact CI SHA, existing merge/release gates            | WS-T-OPS-07  | CI/deploy regression                |
| WS-R-12 | Private data in public assets                 | Public snapshot excludes private state, sanitized event metadata        | WS-T-OPS-08  | Privacy review                      |
| WS-R-13 | Free-tier pause or data loss                  | Read-only fallback, reconcile after recovery, approved backups          | WS-T-REL-01  | Recovery policy and rehearsal       |
| WS-R-14 | Provider outage or unsupported auth           | Disable adapter; manual handoff without automatic billing               | WS-T-OPS-05  | Entitlement confirmation            |

# Workspace delivery ledger

This ledger tracks active delivery packages. The original WS ledger preserves requirement-level evidence.

| ID    | Item                                                                | Status      | Evidence / blocker                                                                                                                                           |
| ----- | ------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| DP-01 | Private planning foundation and shared store                        | Not started | Historical prerequisites complete                                                                                                                            |
| DP-02 | Unified read-only Workspace and readiness                           | In progress | Public hierarchy, URL filters, sorting, source detail and milestone links implemented. Views requiring private data and live readiness evidence remain open. |
| DP-03 | Complete planning MVP and owner journeys                            | Blocked     | Awaiting DP-01, DP-02                                                                                                                                        |
| DP-04 | Planning productivity and dependency exploration                    | Blocked     | Awaiting DP-03                                                                                                                                               |
| DP-05 | Repository synchronization and verified progress                    | Blocked     | Awaiting DP-03                                                                                                                                               |
| DP-06 | Authorized execution control plane and manual handoff               | Blocked     | Awaiting DP-01, DP-02, DP-05                                                                                                                                 |
| DP-07 | Both isolated agent provider integrations                           | Blocked     | Awaiting DP-06                                                                                                                                               |
| DP-08 | Run lifecycle, evidence reconciliation and operational verification | Blocked     | Awaiting DP-03, DP-05, DP-06, DP-07                                                                                                                          |

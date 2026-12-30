<!-- contracts.md; number the ids -->
| C-DI-? | `createShareLink` | command | signed-in | `{ excludedFields: string[] }` → `{ linkId, token, excludedFields }` | `Invalid<'excludedFields'>`, transport | Own link | operation id | `discovery_create_share_link`; `discovery_share_links` | Task 1024 |
| C-DI-? | `continueFromShare` | command | signed-in | `token` → `{ counted }` | `NotFound`, transport | Signed in; own link not counted | operation id | `discovery_continue_from_share`; `discovery_share_attributions` | Task 1024 |
<!-- query / view list: add view `consent_sharing_by_recipient` (Task 1039): client only; relationship, trainer name, category, state, version, changed_at, window columns -->

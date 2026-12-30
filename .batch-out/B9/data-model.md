`20261231830000_coaching_plans.sql`, additive (Task 1019). `coaching_plans` (trainer, name, revision),
`coaching_plan_versions` (append-only, `content` object), `coaching_plan_assignments` (one row per assigned workout;
accepted pair; immutable `original_due_date`; generated `counted_week`, the Monday of its week; `due_date`, `moved_at`,
`moved_by`). Pair-only reads, no client write.

`20261231830100_discovery_share_links.sql`, additive (Task 1024). `discovery_share_links` (owner, random token,
excluded fields; no journal value) and `discovery_share_attributions` (one row per link and visitor account). Cascade with
either account.

`20261231830200_consent_sharing_by_recipient.sql`, additive (Task 1039). Invoker view; no table change.

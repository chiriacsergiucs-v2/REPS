docs/flow-04/data-model.md, after the body_measurement_entries paragraph:

`20261231510000_body_calorie_targets.sql`, additive. `body_calorie_targets`: client, effective date, value, unit
(`kcal`, `kJ`), source (`manual`, `suggested`), proposed, accepted and declined times, revision, operation id.
Owner-only select policy with current health consent; no client write grant; commands `body_propose_calorie_target`,
`body_accept_calorie_target` and `body_decline_calorie_target`.
`20261231510100_body_measurement_range.sql` adds the security invoker read `body_measurements_between(from, to)`.
`20261231510200_body_calorie_targets_delete_all.sql` adds `body_delete_all_calorie_targets` (hard delete, also without consent).

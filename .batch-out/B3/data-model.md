<!-- Task 1032 -->
#### Trainer food templates (Task 1032, ADR-060)

`20261231600000_food_trainer_templates.sql`, additive. `food_trainer_templates`: one food per row (trainer, name, basis,
energy, optional macros, optional default portion, revision). `food_trainer_template_sends`: template, relationship,
client, trainer; deleted with the template or the relationship. Reads: the trainer, and a client with a send whose
relationship is accepted. No client write; no grant is read. A saved copy is a `food_personal_foods` row.

<!-- Task 502 -->
`20261231600100_discovery_inquiries.sql`, additive. `discovery_inquiries`: inquirer (`account_id`), trainer, message (1 to
2000), status (`sent`, `declined`), created and changed times. No client grant; those two accounts read through the view
`discovery_my_inquiries` (`id`, `profile_id`, `sent`, message, status, times; no account id). Cascade with either account.

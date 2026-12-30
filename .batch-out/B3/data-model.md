<!-- Task 1032 -->
#### Trainer food templates (Task 1032, ADR-060)

`20261231600000_food_trainer_templates.sql`, additive. `food_trainer_templates`: one food per row (trainer, name, basis,
energy, optional macros, optional default portion, revision). `food_trainer_template_sends`: template, relationship,
client, trainer; deleted with the template or the relationship. Reads: the trainer, and a client with a send whose
relationship is accepted. No client write; no grant is read. A saved copy is a `food_personal_foods` row.

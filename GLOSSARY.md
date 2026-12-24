# Reps glossary

The words the code and docs already use, with the Romanian word on screen where there is one. One line per term; the
data model (`docs/flow-04/data-model.md`), contracts (`docs/flow-04/contracts.md`) and domain table
(`docs/flow-04/domains.md`) stay the source of the rules (`docs/agents/domain.md`).

## People and sharing

| Term             | Romanian                        | Meaning                                                                          |
| ---------------- | ------------------------------- | -------------------------------------------------------------------------------- |
| Account, Profile | Cont                            | The one account type; `identity_profiles`, one per person (ADR-007)              |
| Client           | client                          | The person whose journal it is. Product text also says athlete                   |
| Trainer          | antrenor                        | A position in an accepted relationship, not an account type or role              |
| Relationship     | Conexiune                       | A client and trainer pair, `consent_relationships`                               |
| Invitation       | Invitație                       | A trainer's code or link that a client accepts                                   |
| Category         | categorie                       | What can be shared: `workouts`, `nutrition`                                      |
| Grant (version)  | partajare                       | The client's `shared` or `not_shared` state for one category of one relationship |
| Health consent   | Acord pentru datele de sănătate | Versioned consent needed for journal reads and new entries (ADR-028, ADR-044)    |

## Food

| Term                     | Romanian              | Meaning                                                                                         |
| ------------------------ | --------------------- | ----------------------------------------------------------------------------------------------- |
| Food entry               | intrare               | One eaten item on a journal date, `food_entries`                                                |
| Journal date             | ziua                  | The civil date the client confirmed; never derived from the save time                           |
| Portion                  | Porția mâncată        | The amount eaten or planned: grams, mL or servings; grams of cooked food for a recipe           |
| Serving                  | Porție măsurată       | A named gram or mL amount of one own food, `food_personal_servings`                             |
| Label values             | valori de pe etichetă | Energy and nutrients per the basis (100 g, 100 mL, a serving or a whole portion), in kcal or kJ |
| Own food (personal food) | Alimente proprii      | A food the client saved, `food_personal_foods`                                                  |
| Catalog product          | din catalog           | A shared catalog food, `food_catalog_products`                                                  |
| Recipe                   | Rețetă                | Ingredient lines of own foods and a cooked batch weight, `food_recipes`                         |
| Library recipe           | Rețetă                | A recipe published for everyone, `food_library_recipes`                                         |
| Meal slot                | masă                  | A named meal of the day, `food_meal_slots`                                                      |
| Saved meal               | Mese salvate          | A group of entries saved to log again                                                           |
| Meal plan                | Plan săptămânal       | A Monday to Sunday week of planned items, `draft` or `active` (ADR-034)                         |
| Grocery list             | Cumpărături           | One list per client of things to buy                                                            |
| Day review               |                       | A mark that the client checked a day; any change to the day lapses it (ADR-037)                 |
| Fast                     | Post                  | A started and ended fasting period, `food_fasts`                                                |
| Goal, target             | Obiectiv, țintă       | Obiectiv is the daily energy goal; țintă is a nutrient or per-meal amount                       |

## Strength

| Term                        | Romanian               | Meaning                                                         |
| --------------------------- | ---------------------- | --------------------------------------------------------------- |
| Exercise                    | Exercițiu              | An exercise the client owns                                     |
| Workout session             | Antrenament            | One performed workout with its sets, `strength_sessions`        |
| Performed set               | set                    | Exercise, load, repetitions, in order                           |
| Load                        | greutate               | Amount and unit, `kg` or `lb`                                   |
| Draft                       |                        | The unfinished workout kept on the same device (ADR-010)        |
| Plate calculator, inventory | Discuri                | Which plates to put on each side; the plates the client has     |
| Rest timer                  | Cronometru de pauză    | The countdown between sets                                      |
| Training schedule           | Program de antrenament | Which days are training days, with one-off overrides            |
| Activity entry              | Activitate             | A non-strength activity with an estimated energy burn (ADR-030) |

## Coaching and data moves

| Term             | Romanian            | Meaning                                                                |
| ---------------- | ------------------- | ---------------------------------------------------------------------- |
| Week tag         | etichetă            | A trainer's private tag on a client for one week, `coaching_week_tags` |
| Session note     | Notiță              | A trainer's note on a client's shared workout                          |
| Comment          | Comentariu          | The client's comment on a workout                                      |
| Preparation note | Notiță de pregătire | A trainer-only note about a client                                     |
| Import batch     | Import              | One CSV import with mapping, preview and duplicate protection          |
| Export           | Exportă             | The client's own records as a file                                     |

## Technical

| Term         | Meaning                                                                                                               |
| ------------ | --------------------------------------------------------------------------------------------------------------------- |
| Domain       | An owning area with a `packages/domain-*` package: identity, measurement, consent, food, strength, coaching, transfer |
| Command      | A write through a named database function with an operation id (ADR-006)                                              |
| Operation id | Made once per intended action; a retry returns the first result (ADR-010)                                             |
| Revision     | A row's version number; a write on an old one answers `stale_revision`                                                |
| Network door | `@reps/backend`, the only code that talks to the server                                                               |
| Pilot event  | An ids-only record written with a command (ADR-016)                                                                   |

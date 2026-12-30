<!-- Task 1032 -->
| `saveTrainerTemplate` (`food_save_trainer_template`) | `{ templateId?, baseRevision?, name, basis, energyUnit, energyValue, proteinPerBasis?, fatPerBasis?, carbohydratePerBasis?, defaultPortion? }` | `TrainerTemplate` | `Invalid`, `NotFound`, `StaleRevision`, `consent_required`, transport | Own templates only | operation id | `food_trainer_templates` | Task 1032 |
| `deleteTrainerTemplate` (`food_delete_trainer_template`) | `templateId` | `{ templateId }` | `NotFound`, transport | Own templates; no health consent needed | operation id | both tables | Task 1032 |
| `sendTrainerTemplate` (`food_send_trainer_template`) | `templateId, clientId` | `{ templateId, clientId }` | `NotFound` (not own template, not own client alike), `consent_required`, transport | Accepted relationship; no grant | operation id | `food_trainer_template_sends` | Task 1032 |
| `unsendTrainerTemplate` (`food_unsend_trainer_template`) | `templateId, clientId` | `{ templateId, clientId }` | `NotFound`, transport | Own sends; no health consent needed | operation id | `food_trainer_template_sends` | Task 1032 |
| `copyTrainerTemplate` (`food_copy_trainer_template`) | `{ templateId, entryZone }` | `PersonalFood` | `Invalid`, `NotFound`, `consent_required`, transport | Sent to the caller, relationship accepted | operation id | `food_personal_foods` | Task 1032 |
Exposed functions (§3): `food_save_trainer_template`, `food_delete_trainer_template`, `food_send_trainer_template`, `food_unsend_trainer_template`, `food_copy_trainer_template` (Task 1032).
<!-- Task 502 -->
| `sendInquiry` (`discovery_send_inquiry`) | `profileId, message` | `{ inquiryId, status }` | `Invalid` (message required, too_long), `NotFound` (absent, unpublished, own), transport | Signed in | operation id | `discovery_inquiries` | Task 502 (1) to (5) |
| `declineInquiry` (`discovery_decline_inquiry`) | `inquiryId` | `{ inquiryId, status }` | `NotFound`, transport | The inquiry's trainer | operation id | `discovery_inquiries` | Task 502 (1), (4) |
| `listMyInquiries` (view) | — | `{ id, profileId, sent, message, status, createdAt, updatedAt }` | transport | Inquirer or trainer; no account id | — | view `discovery_my_inquiries` | Task 502 (1) |
Exposed functions (§3): `discovery_send_inquiry`, `discovery_decline_inquiry` (Task 502).

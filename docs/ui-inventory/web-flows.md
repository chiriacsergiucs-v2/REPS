# Web flows (2026-12-30)

Flows of `apps/web`, read from `apps/web/src/app/routes*.ts`. Mobile is not covered; it is realigned later.

Status `works` means: the routes loaded in Chromium against the local stack as the demo athlete and the demo trainer
(no console error, no HTTP error, no horizontal scroll at 390 px), and the unit, UI and browser tests pass. It does not
mean every failure path was read; see "Not reviewed".

Baseline: unit and UI 5209 tests, integration 14, SQL 4258 (on a fresh database), browser specs; web line coverage
93.9%.

| Flow | Features | Routes | Status | Tests (folders under `tests/find-it`, specs under `e2e`) |
| --- | --- | --- | --- | --- |
| Sign in, account, consent, legal | F-001 | `/autentificare`, `/cont`, `/cont/acord`, `/confidentialitate`, `/despre` | works | identity; sign-in, sign-in-link, onboarding |
| Admin | F-001 | `/admin` | works, fixed (Task 999); only the refusal was loaded in the browser | identity |
| Home dashboard, journal | F-017, F-018, F-098 | `/jurnal` | works, fixed (Tasks 996, 1009, 1010) | app; dashboard-layout |
| Week, history, progress | F-017, F-018 | `/saptamana`, `/istoric`, `/progres` | works, fixed (Tasks 1002, 1005) | app |
| Food day, add, edit, energy only | F-006, F-014, F-017, F-032, F-033 | `/mancare`, `/mancare/adauga`, `/mancare/energie`, `/mancare/intrare/:id` | works | food; food-day, pending-command |
| Search, scan, compare | F-005, F-015, F-101 | `/mancare/cauta`, `/mancare/scaneaza`, `/mancare/compara` | works, fixed (Task 1004); camera itself unverified | food; scan-decoder, scan-fallback |
| Goals, reports, trends, analysis | F-093, F-094, F-095, F-125 | `/mancare/obiective`, `/mancare/raport`, `/mancare/analiza`, `/mancare/tendinte` | works | food; trends (Task 1001) |
| Recipes, saved meals, own foods, ideas, grocery | F-099, F-115, F-117, F-118, F-128 | `/mancare/mese`, `/mancare/alimente-proprii`, `/mancare/retete`, `/mancare/idei`, `/mancare/cumparaturi` | works | food; recipe-builder |
| Meal plan, prep, share | F-109 to F-114, F-129, F-137 | `/mancare/plan` and below, `/partajare` | works | food |
| Workouts, session, history | F-018, F-019, F-048, F-055 | `/antrenamente`, `/activ`, `/sesiune/:id`, `/exercitiu/:id` | works, fixed (Task 1014) | strength; strength-workout, strength-recovery |
| Calendar, activity, places, schedule, reassign | F-045, F-052, F-054, F-108 | `/antrenamente/calendar`, `/activitate`, `/locuri`, `/program`, `/muta-seturi` | works | strength; activity-screens, training-places |
| Connections, invitations, sharing | F-020, F-021, F-067 | `/conexiuni`, `/invita`, `/invitatii`, `/invitatie` | works, fixed (Tasks 1000, 1008, 1011) | consent; coaching-invite, invite-accept-read |
| Trainer reads a client, notes, comments | F-022, F-069, F-090 | `/conexiuni/panou`, `/conexiuni/client/:id` | works, fixed (Tasks 995, 998) | coaching, app |
| Import, export, activity files | F-023, F-060, F-126 | `/cont/import`, `/cont/export`, `/cont/activitati` | works, fixed (Tasks 997, 1003, 1006, 1007, 1012, 1013); wizard steps 2 to 5 not loaded by URL (they redirect) | transfer |
| Notifications, reminders | F-009, F-040 | `/setari/notificari`, `/setari/mementouri` | works; delivery unverified | identity |
| Friends and groups | F-139 | `/cont/prieteni` | works; group page not loaded (no demo group) | social |
| Trainer profile | F-076 | `/cont/profil-antrenor`, `/antrenor/:profilId` | built (Task 499); not loaded in a browser | discovery |

## Missing

Selected in the scope with no code: F-122 Home-screen widget, F-132 Nutritionist or specialist collaboration, F-134
Priority customer support, F-136 Realtime trainer-client chat with photos and video, F-138 Cross-platform Premium
entitlement (`NOT_BUILT_FEATURES`). Their own tasks plan them; this run does not build them.

## Not reviewed

Three failure-path reviews covered most screens above (fixes: Tasks 995 to 1000 and 1002 to 1014). Still not read: the
stylesheets; the shared dashboard layout logic and the layout file import; the import columns step, the activity import
screens and import undo; the circle, connections and feeding screens; the sparkline drawing; most domain models; most
SQL functions; the identity, coaching and social data adapters. Visual design, the camera and notification delivery
were not checked.

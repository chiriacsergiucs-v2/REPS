# Build prompt: Reps new-account setup wizard

Paste everything below into a new session opened on `chiriacsergiucs-v2/REPS`.

## Objective

Plan, then build, a skippable setup wizard shown to a new account. It pre-configures the app: calories and macros,
starter meal plan, starter workouts, water target, reminders, home screen, units, design. Follow `CLAUDE.md`.

## Sources (read first)

- Screens: [Reps setup wizard](https://claude.ai/artifact/Qozgo7DV2EoJ4sb8KQsLzV) (public artifact; `read_artifact` does
  not read it, use `list_files` then `read_file`). The notes on the canvas say what each step unlocks.
- Content draft: `docs/flow-02/wizard-starter-content.md` (calorie rule, programs, diet templates, screening).
- Pull request: [#606](https://github.com/chiriacsergiucs-v2/REPS/pull/606), branch
  `ops_i_did_it_again/gracious-johnson-q6wgiw` (content draft, Legal 60, this prompt). Check whether it is merged.
- Design: [design system](https://claude.ai/artifact/PDKGqo7fV63W57ZjSthVmw) (Watercolor; it wins over the repo tokens).
- Origin session: https://claude.ai/code/session_011zkdKSwuxZhkSuerEssWP9

## Discussion so far (2027-01-01)

1. Owner asked for a proposal: at registration, a wizard pre-configures the app to the user's needs. Examples given:
   male or female; mostly diet or exercise; target; heavy weightlifting or athletic training; default workouts; default
   calorie needs. "Go through the app and compile the questions and what they define."
2. Answer listed 12 question groups: sex, age, height, weight; activity (5 levels); lose, maintain, gain; focus; training
   days; experience; style; gym or home and equipment; units; meals; water and reminders; cycle tracking.
3. Three approaches: full (profile, calories, starter content); settings plus calories (body data discarded);
   preferences only. Owner chose **Full, in phases**.
4. Starter content author: owner answered "You do the deep research, compile a list and add them".
5. Owner asked for an artifact with the setup screens and a note per screen on what it unlocks. Nine screens drawn.
6. Owner accepted the legal warning: **add a legal item**. Added as Legal 60 (related: Legal 48).
7. Starter content researched and written as a draft.
8. Health screening: **one yes/no question, reason not stored**. Yes means no automatic calories or programs.
9. Reviewer of the content: "You, based on a deep research, no first source stopping". Second multi-source pass done.
   It is not a dietitian's, doctor's or coach's review.
10. Skipping the screening question **counts as yes**.
11. Owner asked to change screens: **shorter flow** and **dark mode**. Now 6 steps, light and dark.
12. Owner: "At the last step, add multiple checkboxes... this information will help us to pre-fill, to get you going
    with a few workout presets, dietary calibrations and so on. You do the wording."
13. Owner chose **draw the blocked state** (6b). Then asked for this prompt.
14. Earlier the owner chose "APL + FLOW" as next step; hence the staged form below.

## Decided flow

1. Welcome and health screening (after the existing health consent; replaces the three info slides).
2. About you: sex, age, height, weight, activity (5 levels).
3. Goal (lose, maintain, gain) and what to see first (food, training, both).
4. Training: experience, style (strength, athletic, general), days, gym or home, equipment.
5. Preferences: kg/lb, kcal/kJ, meals per day (3-5), reminders. Female only: cycle question, own consent (noted, not
   drawn).
6. "Hai să-ți dăm un start bun": one checkbox per preset, all ticked by default: Calorii și macronutrienți; Plan
   alimentar de început; Antrenamente gata făcute; Ținta de apă; Memento-uri; Ecran principal personalizat. Intro: "Cu
   răspunsurile tale pregătim primele lucruri pentru tine. Bifează ce vrei să primești." Footnote: "Sunt doar puncte de
   plecare. Le poți schimba sau șterge oricând." Button: "Pregătește-mi contul".

6b. Screening yes or skipped: calories, meal plan and workouts unticked and disabled ("Indisponibil pentru acum"), with
"Pentru siguranța ta, nu propunem calorii, plan alimentar sau antrenamente. Cere sfatul unui medic. Jurnalul
funcționează normal."

Every step can be skipped. Only ticked presets are created, on confirm. A trainer's goals are never overwritten.
Everything stays editable. The checkboxes choose presets; they are not the health data consent.

## Facts about the code (verify before relying on them)

- Specs forbid a questionnaire: `docs/flow-03/journeys.md:20` and `:143`, `docs/flow-05/screens.md:293`.
- Onboarding today: `apps/web/src/app/OnboardingGate.tsx`, `OnboardingSheet.tsx` (three slides, collects nothing).
- Calculator (Mifflin-St Jeor, factors 1.2, 1.375, 1.55, 1.725, 1.9), saves nothing:
  `packages/domain-body/src/model/body-stats.ts`.
- No sex, age, height or weight stored on the account. No deficit, surplus or macro rule in code.
- No workout programs or diet plans ship. `food_plan_templates` exists and is empty.
- Exist already: water and nutrient targets, meal slots, units, training places, equipment tags, weekly schedule,
  training-aware carb scaling, dashboard layouts, reminders, cycle tracking with consent.
- No age check (LEG-19). Health consent gate: `apps/web/src/app/HealthConsent.tsx`.

## Not decided: ask the owner, never guess

1. Calorie rule, floors (1200 / 1500 kcal) and deficit (500 kcal): draft, not approved.
2. **Conflict:** screens and code use factors 1.2-1.9 (example 2 759 kcal); the content draft uses bands 1.40-2.00. Pick
   one.
3. Sex not answered: recommended manual calorie entry.
4. Minimum age: block under 18 at the wizard or at sign-up.
5. Beginners asking for 4-5 days: cap at 3, or warn.
6. Presets created as editable copies (recommended yes).
7. Dietitian and coach review before release (recommended yes).
8. Screening text differs: the screen lists three cases, the content draft also lists chest pain, fainting and medical
   advice to limit effort. Pick one.
9. Femeie colours are not in the design tokens; only Bărbat light and dark are drawn.

## Flow

Stages are independently runnable ("RUN FLOW 02"). Stop after each and report.

- **FLOW 01 Decide:** ask items 1-9 in one batch with the picker, recommended option first.
- **FLOW 02 Specs:** change the specs that forbid a questionnaire, add the feature, ADR for stored body data, planning
  epic and tasks. No code.
- **FLOW 03 Data:** forward-only migration with RLS for the profile, screening yes/no and wizard state; SQL tests.
- **FLOW 04 Wizard:** steps 1-6b in web, Romanian through `t()`, writing to existing settings.
- **FLOW 05 Presets:** calorie and macro proposal the user accepts; seed approved programs and meal plans; apply only
  ticked ones.
- **FLOW 06 Close:** mobile app parity decision, tests, consent and privacy wording, Legal 48 and 60 review, release
  only with owner approval.

Done when a new account can finish or skip the wizard, gets only the ticked presets, a "yes" or skipped screening gets
no calories, meal plan or workouts, and CI `verify` is green.

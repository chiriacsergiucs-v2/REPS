# FLOW 05 — Navigation, app shell and routes

- Stage: RUN FLOW 05 (senior UI engineering), run 2026-12-08. Baseline `docs/baseline/Reps-baseline.md`, sha256
  `296dccef2d216d64406132a728ce7784bf63672d1a1f35545c257da7cbfbc0c7`.
- Inputs: `docs/flow-03/*` (functional specs, rules, journeys, state models, decisions), `docs/flow-04/domains.md`,
  `docs/adr/*`, `docs/flow-02/features.json` (26 eligible features). FLOW 04 data model and contracts were being
  written in parallel and were not read at the time; since the FLOW 09 revision the use-case names follow
  `docs/flow-04/contracts.md`.
- Citation form: `[B:n]` baseline line; `F-nnn` feature; `AC-…`, `BR-…`, `D-3xx`, `OPEN-3xx` from FLOW 03; `ADR-0NN` from
  FLOW 04; `SCR-…`, `CMP-…`, `UI-D…` from this stage. Copy keys (`k:…`) are defined in `screens.md` › Copy register.
- **Revision 2026-12-09 (FLOW 09).** Applied review findings RV3-001 (invitation token in the URL fragment), RV3-007
  ("Înapoi" rule, UI-D22), RV3-008 (draft relaunch, UI-D23 in `screens.md`), RV3-009 (no capability gate, UI-D01
  revised), RV3-017 and RV3-018 (navigation labels and active indicator), RV3-027(c) (UI-D24), RV3-030 (SCR-003 with
  navigation when signed in), RV3-031 (shell wireframe), RV2-016 and RV2-017 (trainer read routes owned by `src/app`
  for F-090), RV5-003. Details: `docs/flow-09/corrections-B.md`.
- Scope: only the 27 eligible features (26 at FLOW 05 plus F-090, added by FLOW 09 RV1-001). Deferred, conditional and blocked features get no route, no screen and no
  placeholder. Eligibility is not approval: a route whose feature is not selected by the owner is not mounted (ADR-015,
  `src/app/features.ts`).

## 1. App shell

```text
Phone, 390 px                                   Desktop, 1280 px
┌──────────────────────────────┐               ┌───────────┬──────────────────────────────────────────┐
│ [CMP-002 TopBar]             │               │ CMP-003   │ [CMP-002 TopBar: Cont]                   │
│ reps.                   Cont │               │ NavRail   ├──────────────────────────────────────────┤
├──────────────────────────────┤               │ reps.     │ [CMP-004 StatusBanner: offline/expired]  │
│ [CMP-004 StatusBanner]       │               │ Jurnal    │                                          │
├──────────────────────────────┤               │ Mâncare   │  <main id="main"> screen content,        │
│ <main id="main">             │               │ Antrena-  │  max width 720 px for forms and lists,   │
│  screen content, one column  │               │  mente    │  two panes only where a screen says so   │
│                              │               │ Conexiuni │                                          │
├──────────────────────────────┤               │           │                                          │
│ [CMP-003 NavBar] 4 items     │               │           │                                          │
│ Jurnal Mâncare Antrena- Cone-│               │           │                                          │
│                mente    xiuni│               │           │                                          │
└──────────────────────────────┘               └───────────┴──────────────────────────────────────────┘
Full labels on the phone bar; a label may wrap to two lines (UI-D29).
```

- `CMP-001 AppShell` owns: the skip link `k:shell.skip` "Sari la conținut" (Skip to content) [P]; the top bar with the
  wordmark "reps." [B:885] (a link to `/jurnal` named `k:shell.homeLink` "reps. — Jurnal" (reps. — Journal) [P]) and the account button `k:nav.account` "Cont" (Account) [P]; the status banner; the primary
  navigation; the toast region (`CMP-015`, one `aria-live="polite"` region); the route outlet.
- The screen title lives only in `main` as the `h1`; the top bar holds the wordmark and "Cont" (RV3-031).
- Signed-out routes (`/autentificare`, and the not-found page for a signed-out visitor) render the shell **without** the
  navigation and the account button; a signed-in visitor sees the not-found page inside the full shell (RV3-030).
- The active workout route `/antrenamente/activ` keeps the navigation visible; leaving it does not end the workout
  (the draft is on the device, D-316), and the `Jurnal` and `Antrenamente` screens show "Continuă antrenamentul".
- Primary navigation, 5 destinations, the same for every account (one account type, ADR-007; "Progres" added by the
  owner 2026-12-25, ADR-053):

| Order | Label (copy key) | Path | Screen | Icon (bundled SVG) |
| --- | --- | --- | --- | --- |
| 1 | `k:nav.journal` "Jurnal" (Journal) [B:873] | `/jurnal` | SCR-010 | notebook |
| 2 | `k:nav.food` "Mâncare" (Food) [P] | `/mancare` | SCR-011 | bowl |
| 3 | `k:nav.workouts` "Antrenamente" (Workouts) [P] | `/antrenamente` | SCR-020 | dumbbell |
| 4 | `k:nav.progress` "Progres" (Progress) [P] | `/progres` | SCR-117 | chart |
| 5 | `k:nav.connections` "Conexiuni" (Connections) [P] | `/conexiuni` | SCR-030 | people |

- Phone (< 1024 px): a bottom `NavBar` with 5 items of equal width (78 px each at 390 px); label under the icon,
  never truncated; a label may wrap to two lines and the bar height follows its content, so 200 % text still fits
  (UI-D29, RV3-017). Desktop (≥ 1024 px): a left `NavRail` 200 px wide with icon and label in a row.
- The current destination is marked by a 3 px `--primary` bar (top edge of the item on the phone bar, left edge in the
  rail) plus weight 600; `--primary` on `--surface` is 7.85:1 light and 8.53:1 dark, above the 3:1 needed for a state
  indicator (UI-D28, RV3-018). The `--primary-soft` pill stays as decoration only (1.23:1, not relied on).
- The current destination has `aria-current="page"`; matching is by path prefix (`/mancare/2026-12-07` keeps
  "Mâncare" current; `/conexiuni/client/…` keeps "Conexiuni" current).

## 2. Navigation hierarchy

```text
/ ─► redirect: signed in → /jurnal ; signed out → /autentificare
Signed out
└── /autentificare ........................ SCR-001 Sign in (email + code)
Signed in (any account)
├── /jurnal ............................... SCR-010 Journal today (hub)
├── /mancare ─► redirect /mancare/<today>
│   ├── /mancare/:data .................... SCR-011 Food day
│   ├── /mancare/adauga ................... SCR-012 Label entry (new; ?data= ?copiaza= ?inlocuieste=)
│   ├── /mancare/obiective ................ SCR-056 Goals and targets
│   ├── /mancare/raport ................... SCR-064 Nutrition report (Task 135)
│   ├── /mancare/mese ..................... SCR-066 Saved meals (Task 149; ?data=)
│   ├── /mancare/analiza .................. SCR-067 Nutrient analysis (Task 154)
│   ├── /mancare/rutine ................... SCR-068 Routine items (Task 197; ?rutina=)
│   ├── /mancare/energie .................. SCR-013 Energy only (?data=)
│   ├── /mancare/intrare/:id .............. SCR-014 Entry detail
│   └── /mancare/intrare/:id/editeaza ..... SCR-012 Label entry (edit mode)
├── /partajare ............................ SCR-114 Share a day or meal as an image (Task 473; ?data=)
├── /antrenamente ......................... SCR-020 Workouts (start/continue, history)
│   ├── /antrenamente/activ ............... SCR-021 Active workout
│   ├── /antrenamente/activitate .......... SCR-062 Activity (Task 88, ADR-030)
│   ├── /antrenamente/rutine ............. SCR-152 Personal routines (Task 767, ADR-042)
│   │   └── /noua, /:id .................. SCR-153 Routine editor (Task 767)
│   ├── /antrenamente/exercitiu/:id ....... SCR-060 Exercise history
│   │     dialogs: SCR-024 exercise picker, SCR-025 plates, SCR-026 rest timer, SCR-027 reminder, SCR-028 rename
│   ├── /antrenamente/sesiune/:id ......... SCR-022 Session (client)
│   └── /antrenamente/calendar/:luna ...... SCR-023 Calendar (luna = YYYY-MM; /antrenamente/calendar → current month)
│         dialog on SCR-020/SCR-010: SCR-029 continue or discard
├── /saptamana ............................ SCR-063 Weekly summary (Task 221)
├── /istoric .............................. SCR-065 History (Task 218)
├── /conexiuni ............................ SCR-030 Connections (my trainers; my clients once any exist)
│   ├── /conexiuni/antrenor/:relatieId .... SCR-033 Sharing with a trainer (dialog SCR-034 confirm change)
│   ├── /conexiuni/invita ................. SCR-040 Invite a client            [trainer role]
│   ├── /conexiuni/invitatii .............. SCR-041 Pending invitations        [trainer role]
│   └── /conexiuni/client/:relatieId ...... SCR-042 Client page (dialog SCR-043 preparation note) [trainer of it, F-090]
│       ├── …/sesiune/:sesiuneId .......... SCR-044 Client session (trainer view, notes)  [trainer of it, F-090]
│       └── …/mancare/:data ............... SCR-045 Client food day (trainer view)        [trainer of it, F-090]
├── /invitatie ............................ SCR-031 Enter invitation code (no fragment)
├── /invitatie#<token> .................... SCR-032 Invitation acceptance (deep link; token in the fragment, D-410)
└── /cont ................................. SCR-002 Account
    ├── /cont/acord ....................... SCR-057 Health consent (before the first journal use, WP-065)
    ├── /admin ............................ SCR-061 Admin: appearance defaults (Task 694, ADR-031; admins only)
    ├── /cont/import ...................... SCR-050 Import 1/5: file and format
    │   ├── /cont/import/coloane .......... SCR-051 Import 2/5: column mapping
    │   ├── /cont/import/exercitii ........ SCR-052 Import 3/5: exercise links
    │   ├── /cont/import/previzualizare ... SCR-053 Import 4/5: preview
    │   └── /cont/import/rezultat ......... SCR-054 Import 5/5: result
    └── /cont/export ...................... SCR-055 Export workouts CSV
Signed in or signed out
├── /confidentialitate .................. SCR-058 Privacy notice (WP-083)
└── /despre ............................. SCR-059 About (WP-083)
*  (no match) ............................. SCR-003 Page not found
```

## 3. Route table

Path segments are Romanian without diacritics (URL-safe ASCII); visible labels keep diacritics. `:data` is an ISO civil
date `YYYY-MM-DD` (ADR-013); `:luna` is `YYYY-MM`. An invalid `:data` or `:luna` renders SCR-003. Auth: **S** = signed
in, **O** = signed out only (a signed-in visit redirects to `/jurnal`). There is no capability gate (D-318, D-414;
RV3-009): trainer routes are open to any signed-in account and the server answers only for relationships where the
account is the trainer (`canRead`, C-CO-10).
Feature gate = the feature ids that must be enabled in `src/app/features.ts` (ADR-015) for the route to be mounted.

| ID | Path | Screen | Auth | Role | Feature gate | Owner (ui folder) | URL state |
| --- | --- | --- | --- | --- | --- | --- | --- |
| RT-01 | `/` | redirect | — | — | F-001 | app | — |
| RT-02 | `/autentificare` | SCR-001 | O | any | F-001 | identity | `?next=` (same-origin path only) |
| RT-03 | `/cont` | SCR-002 | S | any | F-001 | identity | — |
| RT-04 | `*` | SCR-003 | — | — | — | app | — |
| RT-05 | `/jurnal` | SCR-010 | S | any | F-017 or F-018 | app (composes food, strength, consent) | — |
| RT-06 | `/mancare` | redirect to `/mancare/<today>` | S | client | F-017 | food | — |
| RT-07 | `/mancare/:data` | SCR-011 | S | client | F-017 | food | `:data` |
| RT-08 | `/mancare/adauga` | SCR-012 | S | client | F-014 (copy mode F-032; replace mode F-033) | food | `?data=`, `?copiaza=<entryId>`, `?inlocuieste=<entryId>` |
| RT-09 | `/mancare/energie` | SCR-013 | S | client | F-033 | food | `?data=` |
| RT-10 | `/mancare/intrare/:id` | SCR-014 | S | client | F-017 | food | `:id` |
| RT-11 | `/mancare/intrare/:id/editeaza` | SCR-012 | S | client | F-014 | food | `:id` |
| RT-12 | `/antrenamente` | SCR-020 | S | client | F-018 | strength | — |
| RT-13 | `/antrenamente/activ` | SCR-021 | S | client | F-018 | strength | — (draft from device store) |
| RT-14 | `/antrenamente/sesiune/:id` | SCR-022 | S | client | F-018 | strength (composes coaching) | `:id` |
| RT-15 | `/antrenamente/calendar` | redirect to current month | S | client | F-045 | strength | — |
| RT-16 | `/antrenamente/calendar/:luna` | SCR-023 | S | client | F-045 | strength | `:luna` |
| RT-17 | `/conexiuni` | SCR-030 | S | any | F-020 | consent | — |
| RT-18 | `/conexiuni/antrenor/:relatieId` | SCR-033 | S | client of that relationship | F-021 | consent | `:relatieId` |
| RT-19 | `/conexiuni/invita` | SCR-040 | S | trainer | F-020 | consent | — |
| RT-20 | `/conexiuni/invitatii` | SCR-041 | S | trainer | F-067 | consent | — |
| RT-21 | `/conexiuni/client/:relatieId` | SCR-042 | S | trainer of that relationship | F-090 (pinned note slot F-068) | app (composes consent, strength, food link, coaching slot) | `:relatieId` |
| RT-22 | `/conexiuni/client/:relatieId/sesiune/:sesiuneId` | SCR-044 | S | trainer of that relationship | F-090 (note and comment slot F-022, F-069) | app (composes strength, coaching slot) | `:relatieId`, `:sesiuneId` |
| RT-23 | `/conexiuni/client/:relatieId/mancare/:data` | SCR-045 | S | trainer of that relationship | F-090, F-017 | food | `:relatieId`, `:data` |
| RT-24 | `/invitatie` (no fragment, no held secret) | SCR-031 | S (signed out → RT-02 with `next=/invitatie`) | client | F-020 | consent | — |
| RT-25 | `/invitatie#<token>`, or `/invitatie` with a secret held in tab session storage | SCR-032 | S (signed out → RT-02 with `next=/invitatie`; the secret is held first) | client | F-020 | consent | fragment, read once by `readInvitationSecret` (C-CO-11) and removed with `history.replaceState` (UI-D25) |
| RT-26 | `/cont/import` | SCR-050 | S | client | F-023 | transfer | — |
| RT-27 | `/cont/import/coloane` | SCR-051 | S | client | F-023 | transfer | — |
| RT-28 | `/cont/import/exercitii` | SCR-052 | S | client | F-023 | transfer | — |
| RT-29 | `/cont/import/previzualizare` | SCR-053 | S | client | F-023 | transfer | — |
| RT-30 | `/cont/import/rezultat` | SCR-054 | S | client | F-023 | transfer | — |
| RT-31 | `/cont/export` | SCR-055 | S | client | F-060 | transfer | — |
| RT-32 | `/mancare/obiective` | SCR-056 | S | client | F-093, F-095 | food | — |
| RT-33 | `/cont/acord` | SCR-057 | S | any | F-001 | identity | — |
| RT-34 | `/confidentialitate` | SCR-058 | any (S or signed out) | any | F-001 | app | — |
| RT-35 | `/despre` | SCR-059 | any (S or signed out) | any | F-001 | app | — |
| RT-36 | `/antrenamente/exercitiu/:id` | SCR-060 | S | client | F-055, F-096, F-097 | strength | `:id` |
| RT-37 | `/admin` | SCR-061 | S | any (the database asks `identity_is_admin`; a non-admin sees SCR-003) | F-001 | app | — |
| RT-38 | `/antrenamente/activitate` | SCR-062 | S | client | F-018 | strength | — |
| RT-39 | `/saptamana` | SCR-063 | S | client | F-017, F-018 | app | — |
| RT-40 | `/mancare/raport` | SCR-064 | S | client | F-017 | food | — |
| RT-41 | `/istoric` | SCR-065 | S | client | F-017, F-018 | app | — |
| RT-42 | `/mancare/mese` | SCR-066 | S | client | F-017 | food | — |
| RT-43 | `/mancare/analiza` | SCR-067 | S | client | F-017, F-094 | food | — |
| RT-44 | `/mancare/rutine` | SCR-068 | S | client | F-017, F-031 | food | — |
| RT-45 | `/conexiuni/panou` | SCR-069 | S | trainer | F-098, F-090 | app (composes consent, coaching, strength, food) | — |
| RT-46 | `/antrenamente/exercitiu/:id/muta-seturi` | SCR-070 | S | client | F-054 | strength | `:id` |
| RT-70 | `/setari/notificari` | SCR-111 | S | any signed-in | F-009 | app (composes identity) | — |
| RT-71 | `/setari/mementouri` | SCR-112 | S | client | F-009, F-040 | app (composes food, identity) | — |
| RT-47 | `/cont/activitati/import` | SCR-099 | S | client | F-126 | transfer | — |
| RT-48 | `/cont/activitati` | SCR-099 | S | client | F-126 | transfer | — |
| RT-49 | `/mancare/alimente-proprii` | SCR-072 | S | client | F-099 | food | — |
| RT-50 | `/mancare/idei` | SCR-090 | S | client | F-117, F-017 | food | — |
| RT-72 | `/antrenamente/program` | SCR-081 | S | client | F-108, F-018 | strength | — |
| RT-73 | `/partajare` | SCR-114 | S | client | F-137, F-017 | food | — |
| RT-74 | `/mancare/cauta` | SCR-116 | S | client | F-005, F-014 | food | — |
| RT-75 | `/mancare/scaneaza` | SCR-071 | S | client | F-015, F-005, F-014 | food | — |
| RT-76 | `/mancare/compara` | SCR-074 | S | client | F-101, F-005, F-017 | food | — |
| RT-77 | `/mancare/tendinte` | SCR-098 | S | client | F-125, F-017 | food | — |
| RT-78 | `/antrenamente/locuri` | SCR-110 | S | client | F-052, F-018 | strength | — |
| RT-79 | `/mancare/plan` | SCR-082 | S | client | F-109 | food | — |
| RT-80 | `/mancare/plan/revizuire` | SCR-086 | S | client | F-109, F-113 | food | — |
| RT-81 | `/mancare/reteta/:id` | SCR-088 | S | client | F-115, F-017 | food | `:id` |
| RT-82 | `/mancare/cumparaturi` | SCR-091 | S | client | F-118 | food | — |
| RT-83 | `/mancare/reteta/:id/link` | SCR-092 | S | client | F-119, F-115, F-017 | food | `:id` |
| RT-84 | `/progres` | SCR-117 | S | client | F-018 | app | — |
| RT-85 | `/mancare/plan/pregatire` | SCR-087 | S | client | F-114, F-109, F-115, F-017 | food | — |
| RT-86 | `/mancare/reteta/:id/gatit` | SCR-100 | S | client | F-127, F-115, F-017 | food | `:id` |
| RT-87 | `/mancare/plan/obiectiv` | SCR-102 | S | client | F-109, F-129 | food | — |
| RT-88 | `/mancare/plan/sloturi` | SCR-085 | S | client | F-109, F-112 | food | — |
| RT-89 | `/mancare/plan/automat` | SCR-083 | S | client | F-109, F-110 | food | — |
| RT-92 | `/cont/prieteni` | SCR-118 | S | client | F-139 | social | — |
| RT-93 | `/cont/prieteni/cerere` | SCR-119 | S | client | F-139 | social | — |
| RT-94 | `/cont/prieteni/grup/:grupId` | SCR-120 | S | client | F-139 | social | `:grupId` |
| RT-95 | `/mancare/retete` | SCR-101 | S | client | F-099, F-128 | food | — |
| RT-96 | `/cont/profil-antrenor` | SCR-121 | S | any signed-in | F-076 | discovery | — |
| RT-97 | `/antrenor/:profilId` | SCR-122 | S | any signed-in | F-076 | discovery | `:profilId` |
| RT-98 | `/cont/ciclu` | SCR-123 | S | client | F-140 | health | — |
| RT-99 | `/cont/masuratori` | SCR-124 | S | client | F-141 | body | — |
| RT-100 | `/cont/masuratori/adauga` | SCR-125 | S | client | F-141 | body | — |
| RT-101 | `/cont/masuratori/intrare/:masuratoareId` | SCR-125 | S | client | F-141 | body | `:masuratoareId` |
| RT-102 | `/comunitate` | SCR-148 | S | public | PF-059 (switched off) | discovery | — |
| RT-103 | `/comunitate/postare/:postareId` | SCR-149 | S | public | PF-059 (switched off) | discovery | `:postareId` |
| RT-104 | `/comunitate/scrie` | SCR-150 | S | any signed-in | PF-059 (switched off) | discovery | — |
| RT-105 | `/comunitate/scrie/:postareId` | SCR-150 | S | any signed-in | PF-059 (switched off) | discovery | `:postareId` |
| RT-106 | `/antrenori` | SCR-151 | S | any signed-in | F-077 (switched off) | discovery | — |
| RT-107 | `/cont/cereri` | SCR-145 | S | any signed-in | F-076, F-078 | discovery | — |
| RT-110 | `/jurnal/lista` | SCR-146 | S | client | F-109 | composition | — |
| RT-111 | `/cont/calculator-corporal` | SCR-147 | S | client | F-141 | body | — |
| RT-126 | `/conexiuni/planuri` | SCR-126 | S | any signed-in | F-020, F-011 | coaching | — |
| RT-127 | `/conexiuni/planuri/:planId/atribuie` | SCR-126 | S | trainer | F-020, F-011 | coaching | `:planId` |
| RT-128 | `/conexiuni/antrenamente-primite` | SCR-126 | S | client | F-020, F-011 | coaching | — |
| RT-129 | `/mancare/sabloane` | SCR-132 | S | client | F-044, F-020, F-099 | food | — |
| RT-130 | `/mancare/sabloane/trimise` | SCR-132 | S | trainer | F-044, F-020, F-099 | food | — |
| RT-131 | `/antrenamente/rutine` | SCR-152 | S | client | F-010 | strength | — |
| RT-132 | `/antrenamente/rutine/noua` | SCR-153 | S | client | F-010 | strength | — |
| RT-133 | `/antrenamente/rutine/:id` | SCR-153 | S | client | F-010 | strength | `:id` |
| RT-134 | `/rutina/:token` | SCR-155 | S | any signed-in | F-066, F-018 | coaching | `:token` |
| RT-135 | `/mancare/plan/sabloane` | SCR-156 | S | client | F-144, F-109 | food | — |
| RT-150 | `/legatura/:token` | SCR-128 | S | any | F-026 | discovery | `:token` |
| RT-151 | `/conexiuni/partajare` | SCR-137 | S | client | F-064, F-020, F-021 | consent | — |

Dialog screens (no route, opened over a parent route; they push one history entry so the system Back closes them,
section 6):

| ID | Dialog | Parent screens | Feature |
| --- | --- | --- | --- |
| DL-01 | SCR-024 Choose an exercise | SCR-021 | F-007 |
| DL-02 | SCR-025 Plates per side | SCR-021 (from the load field) | F-051 |
| DL-03 | SCR-026 Rest timer | SCR-021 (exercise options) | F-048 |
| DL-04 | SCR-027 Personal reminder | SCR-021 (exercise options) | F-056 |
| DL-05 | SCR-028 Rename exercise | SCR-021 (exercise options) | F-007 |
| DL-06 | SCR-029 Continue or discard | SCR-010, SCR-020 | F-008 |
| DL-07 | SCR-034 Confirm sharing change | SCR-033 | F-021 |
| DL-08 | SCR-043 Preparation note | SCR-042 | F-068 |
| DL-09 | SCR-154 Keep workout changes in the routine | SCR-021 (after a confirmed finish) | F-058 |

"Role" is the role the actor plays on that route; it is not an account type. "client" routes are open to every signed-in
account because every account owns its own journal (F-001 AC-F001-01).

## 4. Client role and trainer role (one account type, ADR-007)

- Every account is a client of its own journal and may invite clients (D-318). There is **no trainer capability flag**:
  FLOW 04 settled the drift on D-318 with no role column (D-414, `contracts.md` C-CO-01), so the UI reads none
  (FLOW 09 RV3-009, RV2-018).
- **UI-D01 (revised 2026-12-09, FLOW 09):** trainer entry points follow progressive disclosure, not a flag. A trainer
  route opened by an account with no matching relationship renders the screen's not-found or denied state from the
  server answer (`canRead`, C-CO-10); it never confirms data exists.
  - Every account sees "Invită un client" as a secondary button on `Conexiuni`; the "Clienții mei"
    section and the "Invitații în așteptare" link appear only once the account has at least one client relationship or
    pending invitation, so a person who only logs their own journal never sees trainer lists (J-05: the trainer area
    appears when the account issues a first invitation).
- The server remains the authority: hiding an entry point is convenience, not protection. Every trainer read still
  passes `can_access` (ADR-009); a denial renders the screen's denied state.
- The same person can be a client (of their own journal, and of a trainer) and a trainer (of other clients). The
  `Conexiuni` screen shows "Antrenorii mei" always and "Clienții mei" once the account has a client relationship or a
  pending invitation. No role switcher exists.
- **Trainer home (F-098, Question 770):** SCR-069 at `/conexiuni/panou` (RT-45) follows UI-D01: its link on SCR-030
  appears only with a client relationship or a pending invitation, and "Conexiuni" stays current by path prefix. The
  navigation keeps its 4 destinations.
- **UI-D24:** the navigation label stays "Conexiuni" rather than the prototype's "Antrenori" [B:874], because the
  same tab lists the account's trainers and, for a trainer, their clients (RV3-027(c)); the native-speaker review that
  ADR-014 requires covers it.

## 5. Cross-domain transitions

| From | Action | To | Domains crossed | Data passed | Notes |
| --- | --- | --- | --- | --- | --- |
| SCR-010 | "Adaugă mâncare" | add-food menu (CMP-104) → SCR-012 or SCR-013 | app → food | `?data=<today>` | |
| SCR-010 | "Începe antrenamentul" | SCR-021, or SCR-029 if a draft exists | app → strength | — | BR-022 |
| SCR-010 | connected banner | SCR-033 | app → consent | `relatieId` | J-01 step 4 |
| SCR-001 | "Am un cod de invitație" | SCR-031 after sign-in | identity → consent | `?next=/invitatie` | J-01 step 1, code path (RV3-013) |
| SCR-032 | "Accept invitația" succeeds | SCR-010 with banner | consent → app | `relatieId` via query cache | J-01 |
| SCR-032 | "Refuz" | SCR-010 | consent → app | — | J-01 decline path |
| SCR-001 | sign-in succeeds | `next` path or SCR-010 | identity → any | `?next=` | AC-F001-04 |
| any S route | session expired (401) | SCR-001 with `next` = current path | any → identity | `?next=` | draft kept, BR-021 |
| SCR-020 | first-workout import card | SCR-050 | strength → transfer | — | J-05 |
| SCR-054 | "Vezi antrenamentele" | SCR-020 | transfer → strength | invalidates session queries | |
| SCR-022 | note and comment list | in place | strength composes coaching (`coaching/index.ts`) | `sessionId` | strength ui may not import coaching (domains.md: strength → coaching is forbidden) — **composition happens in `src/app`**: the route element for RT-14 renders strength's `SessionDetail` with a `coachingSlot` filled by coaching's `SessionCoachingPanel` |
| SCR-042 | session row | SCR-044 | app (F-090) composes strength read components and a coaching slot | `relatieId`, `sesiuneId` | composition in `src/app`, so F-090 works with coaching deselected (RV2-016) |
| SCR-042 | "Jurnal de mâncare" | SCR-045 | app → food (route link only) | `relatieId`, `data` | food owns SCR-045 |
| SCR-030 | trainer row | SCR-033 | consent | `relatieId` | |
| SCR-030 | client row | SCR-042 | consent → app (route link only) | `relatieId` | link built in `src/app/routes.ts`, no import |
| SCR-014 | "Copiază" | SCR-012 copy mode | food | `?copiaza=<id>` | F-032 |
| SCR-014 | "Înlocuiește cu valorile de pe etichetă" | SCR-012 replace mode | food | `?inlocuieste=<id>&data=` | F-033 A1 |
| SCR-021 | "Încheie antrenamentul" confirmed | SCR-022 of the new session | strength | `sessionId` | replace history entry, so Back does not reopen the finished draft |

Rule **UI-D02**: links between domains are built from route constants in `src/app/routes.ts`; a domain `ui/` never
imports another domain's screen. Composition of two domains on one screen happens only in `src/app` route elements
through slots (render props). This keeps `domains.md` EN-1/EN-3 green (strength must not import coaching).

## 6. Back behaviour

**UI-D22 (FLOW 09 RV3-007; amended by the owner, 2027-01-01, UI audit F08/A2):** the in-app "Înapoi" control calls
`history.back()` when there is a previous in-app history entry, so it returns to where the person came from; on a direct
load it navigates to the screen's parent route with `replace: true`. It never pushes a new entry. The parent of each
child route is its path prefix in section 2.

| Situation | System Back / in-app "Înapoi" | Rule |
| --- | --- | --- |
| Top-level destination (RT-05, RT-07 today, RT-12, RT-17, RT-03) | Leaves the app (browser default) | No artificial history entries |
| Food day of another date | Previous history entry (the day navigator uses `replace`, so stepping through 10 days does not stack 10 entries) | UI-D03 |
| SCR-012 / SCR-013 with unsaved input | Opens `k:food.form.discard.title` "Renunți la această intrare?" (Discard this entry?) [P]; "Renunță" leaves, "Continuă editarea" stays | F-014 cancellation |
| SCR-012 / SCR-013 untouched | Leaves; nothing stored | AC-F032-01 |
| SCR-021 active workout | Leaves to the previous screen; the draft stays on the device; nothing is discarded | D-316 |
| Any dialog open | Closes the dialog only (the dialog pushed one history entry on open and removes it on close) | UI-D04 |
| Dialog with typed text (SCR-027, SCR-043, note composer) | First asks to discard the text | F-022, F-056, F-068 cancellation |
| SCR-044 note composer with text | `k:note.discard.title` "Renunți la notiță?" (Discard the note?) [P] | F-022 cancellation |
| Import wizard step n > 1 | Step n − 1, choices kept (wizard state lives in the wizard container while `/cont/import/*` is mounted) | SM-5 back edges |
| Import wizard step 1 with a file chosen | Asks `k:import.cancel.title` "Anulezi importul? Nu s-a salvat nimic." (Cancel the import? Nothing was saved.) [P] | SM-5 Cancelled |
| After finish (SCR-021 → SCR-022) | SCR-020 (the finish replaced the active route) | |
| After accept (SCR-032 → SCR-010) | Leaves the app or the previous page; the token was already removed from the URL on load (UI-D25) | token used once |
| Deep-linked import step without wizard state | Redirect to `/cont/import` | no state in URL by design |

## 7. Modals and overlays

| Overlay | Kind | Focus on open | Close | Blocks background |
| --- | --- | --- | --- | --- |
| Dialog screens SCR-024..029, 034, 043 | `CMP-012 Dialog` (native `<dialog>` modal); full-screen sheet below 600 px, centred 480 px panel at ≥ 600 px | First field, else the dialog heading (`tabindex=-1`) | Escape, "Închide" button, system Back | Yes (inert background) |
| Confirmation (delete, discard, revoke, cancel invitation, unpin) | `CMP-013 ConfirmDialog` | The **safe** button (Cancel) | Escape = cancel | Yes |
| Add-food menu | `CMP-104 AddFoodMenu` (menu button with 2 items) | First item | Escape, outside click | No |
| Exercise options | `CMP-121 ExerciseMenu` (menu button) | First item | Escape, outside click | No |
| Toast | `CMP-015 ToastRegion` | Not moved (polite live region); an Undo toast stays until the screen is left or another change happens (D-342), no timer | "Anulează ștergerea" or navigation | No |
| Status banner | `CMP-004 StatusBanner` | Not moved | Disappears when the condition ends | No |

One overlay can open after sign-in: the setup wizard sheet, once per account (existing accounts included), on the web and
the phone app; it can be skipped or closed at every
step (J-01, Task 1057; revision 2027-01-01, owner decision). There is no onboarding carousel or tour.

## 8. Deep links

| Link | Format | Signed out | Signed in | Preview bots | Feature |
| --- | --- | --- | --- | --- | --- |
| Invitation link | `<origin><base>/invitatie#<token>` (D-410, `contracts.md` C-CO-11) | The fragment is read once into tab session storage and removed with `history.replaceState`, then redirect to `/autentificare?next=/invitatie`; after sign-in SCR-032 opens from the held secret (AC-F001-04, RV3-001) | SCR-032 | The page is static; the app requests invitation details only from a signed-in, foreground view, so a preview fetch changes nothing and records no "opened" event (BR-026, AC-F013-04, AC-F020-03) | F-020 |
| Invitation code | Typed in SCR-031 | Same as above via `/invitatie` | SCR-031 → SCR-032 for that invitation | — | F-020 |
| Sign-in `next` | `?next=<path>` | — | — | — | F-001 |

- `next` accepts only a same-origin path that starts with `/` and matches a route in section 3; anything else is
  ignored (open-redirect guard, for FLOW 06).
- The token is never shown on screen, never logged, never put in a path, a query or `next`, and never sent to any
  origin except the backend in a request body (ADR-016, ADR-021, D-410). A fragment is not sent to the static host, so
  the host's access logs never hold it. **UI-D25:** the app reads the fragment once on load, keeps the secret in memory
  and tab session storage (cleared on accept, decline or sign-out), and replaces the history entry with `/invitatie`
  so Back, history and sharing the address bar do not carry it. The page also sets `<meta name="referrer"
  content="no-referrer">` (recorded for FLOW 06). UIAC-SCR032-07 checks that no request URL holds the token (RV5-003).
- Static hosting (ADR-018, proposed GitHub Pages) needs a single-page-app fallback so `/invitatie` and other deep paths
  load the app; the mechanism (404 fallback page or host rewrite) is a FLOW 11 choice and does not change the route.
- Attributable links (Stories, F-026) use RT-150 (Task 1025; scope C5 of 2026-12-30).
- No other deep link exists in V1. Food days and sessions are linkable by URL for the signed-in owner only.

## 9. Route map

```mermaid
flowchart TD
  ROOT["/"] -->|signed out| AUTH["/autentificare SCR-001"]
  ROOT -->|signed in| JOUR["/jurnal SCR-010"]
  AUTH -->|code ok| JOUR
  AUTH -->|code ok + next| INVT
  JOUR --> FDAY["/mancare/:data SCR-011"]
  JOUR -->|Adaugă mâncare| FADD["/mancare/adauga SCR-012"]
  JOUR -->|Adaugă mâncare| FEN["/mancare/energie SCR-013"]
  JOUR -->|Începe / Continuă| ACT["/antrenamente/activ SCR-021"]
  JOUR -.->|draft exists| DL6(["SCR-029 dialog"])
  FDAY --> FADD
  FDAY --> FEN
  FDAY --> FDET["/mancare/intrare/:id SCR-014"]
  FDET -->|Editează| FEDIT["/mancare/intrare/:id/editeaza SCR-012"]
  FDET -->|Copiază| FADD
  FDET -->|Înlocuiește| FADD
  WK["/antrenamente SCR-020"] --> ACT
  WK -.-> DL6
  WK --> SES["/antrenamente/sesiune/:id SCR-022"]
  WK --> CAL["/antrenamente/calendar/:luna SCR-023"]
  CAL --> SES
  ACT -.-> DL1(["SCR-024 exercise picker"])
  ACT -.-> DL2(["SCR-025 plates"])
  ACT -.-> DL3(["SCR-026 rest timer"])
  ACT -.-> DL4(["SCR-027 reminder"])
  ACT -.-> DL5(["SCR-028 rename"])
  ACT -->|finish confirmed| SES
  CON["/conexiuni SCR-030"] --> SHR["/conexiuni/antrenor/:relatieId SCR-033"]
  SHR -.-> DL7(["SCR-034 confirm"])
  CON --> CODE["/invitatie SCR-031"]
  CODE --> INVT["/invitatie#token SCR-032"]
  INVT -->|accept or decline| JOUR
  CON -->|trainer| INV["/conexiuni/invita SCR-040"]
  CON -->|trainer| PEND["/conexiuni/invitatii SCR-041"]
  CON -->|trainer| CLI["/conexiuni/client/:relatieId SCR-042"]
  CLI -.-> DL8(["SCR-043 preparation note"])
  CLI --> TSES["…/sesiune/:sesiuneId SCR-044"]
  CLI --> TFD["…/mancare/:data SCR-045"]
  ACC["/cont SCR-002"] --> IMP1["/cont/import SCR-050"]
  IMP1 --> IMP2["/cont/import/coloane SCR-051"] --> IMP3["/cont/import/exercitii SCR-052"] --> IMP4["/cont/import/previzualizare SCR-053"] --> IMP5["/cont/import/rezultat SCR-054"]
  IMP5 --> WK
  WK -->|import card| IMP1
  ACC --> EXP["/cont/export SCR-055"]
  ACC -->|Ieși din cont| AUTH
  NF["* SCR-003"]
```

Every route in section 3 appears in the map; dashed arrows are dialogs (section 3, dialog table). Validation:
`stage-report.md` › Validation evidence.

## 10. Global states handled by the shell

| State | Trigger | Shell behaviour | Copy |
| --- | --- | --- | --- |
| Offline | `navigator.onLine === false` or a request fails with a network error | `CMP-004` shows a persistent banner; queries keep their last data; writes show the per-screen refusal | `k:banner.offline` "Fără conexiune — se afișează ultimele date încărcate" (Offline — showing last loaded data) [P] |
| Session expired | Backend returns "not authenticated" | Redirect to SCR-001 with `next`; banner on SCR-001 | `k:auth.expired` "Sesiunea a expirat. Intră din nou în cont." (Your session expired. Sign in again.) [P] |
| Unhandled fault | React error boundary per route | The route area shows an error panel; the navigation stays usable | `k:error.generic` "Ceva nu a funcționat. Încearcă din nou." (Something went wrong. Try again.) [P] + `k:action.retry` "Încearcă din nou" (Try again) [P] |
| Draft at launch | The device store holds a recoverable draft of this account and the launch path is `/` or `/jurnal` | Open SCR-021 directly with "reluat" (UI-D23, F-019 step 1, RV3-008) | see SCR-021 |
| Draft unconfirmed at launch | Device store holds a finish marked unconfirmed (D-317) | Strength retries finish once with the same operation id on launch, silently; until an answer SCR-021 shows the read-only unconfirmed state (UI-D21) | see SCR-021 |
| Different account signs in on a device with a draft | Draft account id ≠ current account | Draft is not shown, not uploaded, not deleted (F-019 E2) | none |

## 11. Decisions of this document

| ID | Decision | Alternatives | Rationale | Confidence | Reversible |
| --- | --- | --- | --- | --- | --- |
| UI-D01 | Revised 2026-12-09 (FLOW 09 RV3-009): no capability flag; trainer lists appear once the account has a client relationship or a pending invitation, and "Invită un client" is offered to every account (D-318, D-414). Originally: trainer UI only when `account.canInvite` is true | A `canInvite` flag | FLOW 04 kept D-318 with no role column; the server decides every read | 85% | Yes |
| UI-D02 | Cross-domain composition only in `src/app` through slots; links via route constants | Domain ui imports another domain's components | `domains.md` forbids strength → coaching; keeps EN-1..EN-3 passing | 90% | Yes |
| UI-D03 | Day and month steppers replace the history entry | Push an entry per step | Back returns to where the person came from, not through every day | 85% | Yes |
| UI-D04 | A dialog pushes one history entry; system Back closes it | Back leaves the route under the dialog | Phone users expect Back to close a sheet; no data is lost by accident | 85% | Yes |
| UI-D05 | Four destinations: Jurnal (today hub), Mâncare, Antrenamente, Conexiuni; account in the top bar | Five items with a separate "Clienți" tab; a Jurnal tab with an inner switch | Fits 390 px without truncation (97.5 px per item); J-01 needs both first actions on the landing screen; one layout for both roles | 85% | Yes |
| UI-D06 | URL paths are Romanian ASCII words; labels keep diacritics | English paths | Readable shared links for a Romanian UI (ADR-014); ASCII avoids percent-encoding | 85% | Yes |
| UI-D22 | "Înapoi" = `history.back()` when there is an in-app previous entry, else replace-navigate to the parent (owner, 2027-01-01) | A link that pushes the parent | A pushed entry makes system Back reopen the child | 85% | Yes |
| UI-D24 | Keep the label "Conexiuni" for the fourth destination (FLOW 09 RV3-027(c)) | The prototype's "Antrenori" [B:874] | One tab serves both the client's trainers and the trainer's clients | 75% | Yes |
| UI-D25 | The invitation secret is read from the fragment once, held in memory and tab session storage, and the URL is replaced with `/invitatie` (FLOW 09 RV3-001) | Token in the path; token in `next` | D-410 puts the token in the fragment so it never reaches the host or logs; `next` would copy it into a query | 90% | Yes |

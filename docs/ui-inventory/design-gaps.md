# Design gaps

Gaps between the Stitch drawings and the built screens. Columns: Screen | Platform | Drawing | Gap | What was done.

## Auth restyle

| Screen | Platform | Drawing | Gap | What was done |
| --- | --- | --- | --- | --- |
| Creează cont (sign-up, part of SCR-001 Sign in) | web, mobile | Stitch "Creează cont (Watercolor)", project 9898912887621357857, screen 878e5651bd424fd5bdf0c307e8c0f483 (780×1768, mobile) | No sign-up route or screen in repo. Sign-up is one step inside the sign-in screen (apps/web/src/domains/identity/ui/SignInScreen.tsx:1; apps/mobile/src/features/identity/SignInScreen.tsx). Route table has only /autentificare (apps/web/src/app/routes.ts:21). Drawing fields not extracted: its HTML download was not reachable here. | Logged only. No route, page or auth logic added. No restyle done. Needs owner decision: restyle the sign-in screen to this drawing, or add a separate route. |
| Cod de invitație | Web | Cod de invitație (Watercolor) | Drawing has a back control; the screen takes no back callback | Not added: needs a navigation prop (logic change). Open |
| Cod de invitație | Web | Cod de invitație (Watercolor) | Drawing placeholder "Ex: REPS-2025" (sample code, no data source) | Skipped: invented sample. |
| Cod de invitație | Web | Cod de invitație (Watercolor) | Drawing bottom nav bar, "Reps" top brand and profile button | Skipped: app shell, not this screen. |
| Cod de invitație | Web | Cod de invitație (Watercolor) | Painting, centred title, form card, gradient "Continuă" | Already matches (no change). |
| Cod de invitație | Mobile | Cod de invitație (Watercolor) | Painting and title were not centred | Painting and title centred (`apps/mobile/src/features/consent/InvitationCodeScreen.tsx`). |
| Cod de invitație | Mobile | Cod de invitație (Watercolor) | Drawing placeholder "Ex: REPS-2025" (sample code, no data source) | Skipped: invented sample. |
| Cod de invitație | Mobile | Cod de invitație (Watercolor) | Drawing bottom nav bar and top brand bar | Skipped: app shell, not this screen. |
| Invitație (Acceptă invitația) | Web | Acceptă invitația (Watercolor), Stitch 9898912887621357857 | Drawing shows an envelope painting above the title; none in `packages/tokens/art/` for this view. | Reused `cod-de-invitatie.jpg` (same envelope painting). No new painting generated. |
| Invitație (Acceptă invitația) | Web | Acceptă invitația (Watercolor) | Drawing shows Accept and Refuz as full-width stacked pills. | Added `consent__actions--stacked` (`apps/web/src/domains/consent/ui/consent.css`); Accept primary, Refuz secondary unchanged. |
| Invitație (Acceptă invitația) | Mobile | Acceptă invitația (Watercolor) | Mobile used switch toggles; drawing and web use checkboxes. | Replaced `ToggleRow` with `Checkbox` in a `Card` titled "Nimic nu se partajează dacă nu bifezi."; still unticked by default, same handlers and `locked` state. |
| Invitație (Acceptă invitația) | Mobile | Acceptă invitația (Watercolor) | Drawing has no back control; mobile screen has one (`BackControl`). | Kept the existing back control; not removed (restyling removes nothing). |
| Invitație de la … | Web, Mobile | Stitch list: no separate "Invitație de la …" drawing; its title and sample name match the view above. | Drawn sample name "Andrei Pop" and email "andrei@exemplu.ro" are mock content. | Not shipped; the app shows the stored trainer name and email via `inv.title` / `inv.identity`. |
| SCR-001 Intră în cont, code step | Web | Intră în cont — Cod e-mail (Watercolor), project 9898912887621357857 | Thumb painting above the title not drawn: the drawn envelope carries baked-in text ("Intră în cont", "Cod e-mail") and is too small to crop clean | Code step fields in one white card (`card signin__card`), code centred with letter spacing. Painting to be regenerated via Stitch (watercolor-screen steps 2–5) |
| SCR-001 Intră în cont, code step | Mobile | same | Same painting gap | Code step fields in one `Card`. Painting to be regenerated (same as web) |
| SCR-001 Intră în cont, code step | Web | same | Drawing title "Intră în cont"; app key `auth.title` is "Intră în cont sau creează unul" | Kept `auth.title`. No copy change, no new key |
| SCR-001 Intră în cont, code step | Mobile | same | Same title difference | Kept `auth.title` |
| SCR-001 Intră în cont, code step | Web | same | Drawing has no privacy link, invitation context line, "Am un cod de invitație" link, error or alert areas | Kept all. Not drawn, nothing removed |
| SCR-001 Intră în cont, code step | Mobile | same | Drawing has no privacy link, invitation context, or error areas | Kept all. Not drawn, nothing removed |
| SCR-001 Intră în cont, code step | Web | same | Drawing placeholder "000000" and `maxlength` 6 have no i18n key | Not added. Needs key `auth.code.placeholder` in `packages/i18n/src/ro.ts` |
| SCR-001 Intră în cont, code step | Mobile | same | Code field centring and letter spacing not verified on the native `TextField` | Not applied. Needs a check of `TextField` props in `@reps/ui-native` |
| SCR-001 Intră în cont, code step | Web | same | Drawing stacks "Trimite alt cod" and "Schimbă adresa" in a column; app keeps the existing centred wrap | Kept existing `signin__secondary` layout |

Cod de invitație: open 1, skipped 4, fixed 1.
| Intră în cont (SCR-001 sign-in) | Web | Intră în cont (Watercolor), d628eadb7cc841dd9b641b5c25e7c72d | Drawing's email placeholder "nume@exemplu.ro" has no data source (no i18n key) | Skipped, no placeholder added |
| Intră în cont (SCR-001 sign-in) | Web | Intră în cont (Watercolor) | Drawn title "Intră în cont" differs from app key auth.title "Intră în cont sau creează unul" | Kept app copy; no text change |
| Intră în cont (SCR-001 sign-in) | Web | Intră în cont (Watercolor) | Drawn illustration is 144 px; layout rule puts a thumb above the title | Thumb 88 px per watercolor-rules. Painting cropped from the drawing's own screenshot to a 312 px square (below the ~512 px target). Usage rights unverified: owner to confirm (legal item) |
| Intră în cont (SCR-001 sign-in) | Mobile | Intră în cont (Watercolor) | Drawn email placeholder has no data source | Skipped, no placeholder added |
| Intră în cont (SCR-001 sign-in) | Mobile | Intră în cont (Watercolor) | Drawn link "Am un cod de invitație" is not on the mobile sign-in; route /invitation-code exists elsewhere | Not added: it would add a behaviour. Owner to decide |
| Intră în cont (SCR-001 sign-in) | Mobile | Intră în cont (Watercolor) | Subtitle auth.product was absent on mobile; drawn | Added with the existing key auth.product |
| Intră în cont (SCR-001 sign-in) | Mobile | Intră în cont (Watercolor) | Same painting and size gap as web | Same art file (intra-in-cont) as web; thumb 88 px |
| Intră în cont (SCR-001 sign-in) | Mobile | Intră în cont (Watercolor) | Privacy link was a bordered button; drawn as blue text link | TextButton (link tone), same action |

## Tab restyle

| Screen | Platform | Drawing | Gap | What was done |
|---|---|---|---|---|
| Progres (progress tab, SCR-117) | web | Stitch "Progres (Watercolor)", project 9898912887621357857, screen 589137cf7bf2477182b270243ac0f180 (802×3968, mobile) | Drawn hero eyebrow "Performanță & Ritm" and its gradient overlay: no source field, no i18n key. | Skipped, not drawn. |
| Progres (progress tab, SCR-117) | web | same | Drawn "+5 kg în perioadă" chip on the exercise card and "Azi (92 kg)" axis label: only in the drawing; widget data is not changed. | Skipped. Widget internals kept as they are. |
| Progres (progress tab, SCR-117) | web | same | Drawn hero trending icon chip: no source. | Skipped. |
| Progres (progress tab, SCR-117) | web | same | Drawn section gap 32px, card padding 24px, heading 18px 600 Plus Jakarta Sans: tokens already set, not measured in a browser here. | One column via `.progress-hub` (apps/web/src/app/dashboard/dashboard.css); ProgressHub route class `progress-hub`. Sizes unchanged. |
| Progres (progress tab, SCR-117) | mobile | same | Drawn hero eyebrow and trending icon chip: no source. | Skipped. |
| Progres (progress tab, SCR-117) | mobile | same | Drawn card padding 24px and section gap 32px; code used 16px and 8px. Design gap 32px has no token: space6 (24px) used. | One column and 24px card padding and gap for this screen only (apps/mobile/src/features/dashboard/PresetList.tsx, `column` prop from screens.tsx). |
| Progres (progress tab, SCR-117) | mobile | same | Drawn heading 18px 600 Plus Jakarta Sans; card header uses AppText body bold. | Not changed. Needs a headline token in packages/tokens; not added here. |
| Conexiuni (SCR-030) | web | Stitch "Conexiuni (Watercolor)", project 9898912887621357857, screen c6e88374f51849d1bc922b71831fe0f4 (800×2446, mobile); HTML read | Kicker chip "Comunitate & Antrenament": no data source | Skipped, not drawn. |
| Conexiuni (SCR-030) | web | same | Demo trainer "Antrenor Demo" and demo clients "Client 1", "Client 2": mock content | Skipped; real connection rows kept. |
| Conexiuni (SCR-030) | web | same | Drawn single-column stack; web uses two panes on wide screens | Kept two panes (layout, not a design change). Phone stacks. No change. |
| Conexiuni (SCR-030) | web | same | Drawn bottom navigation bar | Not on this screen; app shell, out of scope. |
| Conexiuni (SCR-030) | mobile | same | "Am un cod de invitație" drawn as primary pill; web has it as a row | Made a row with chevron (navigation, same route). Primary kept for "Invită un client". |
| Conexiuni (SCR-030) | mobile | same | "Invită un client" was secondary; no primary button on screen | Now the one primary button. |
| Conexiuni (SCR-030) | mobile | same | Pending-invitations row stood bare, outside a card | Wrapped in a card. |
| Conexiuni (SCR-030) | mobile | same | Drawn "Vezi tot ce partajezi" ghost link | Not added: the existing overview row (SCR-137, flag-gated) already opens it. |
| Antrenamente (workout tab, SCR-020) | web | Stitch "Antrenamente (Watercolor)", project 9898912887621357857, screen 1e180f52bb334985b8626d2b297f5d97 (800×2932, mobile; the taller variant) | Drawing's hero picture is an external image URL. Not loaded: the app loads no image from another origin (QG-08). | Kept bundled art `antrenamente`. Import offer moved above the navigation list, as drawn. Navigation rows wrapped in one card. History stays one card with dividers. |
| Antrenamente (workout tab, SCR-020) | mobile | same | No CSV import row or card on mobile: the mobile workouts screen has no import feature. | Logged only. No import added. |
| Antrenamente (workout tab, SCR-020) | mobile | same | No CSV export row on mobile: the mobile workouts screen has no export route. | Logged only. No export added. |
| Antrenamente (workout tab, SCR-020) | mobile | same | "Notiță nouă" tag on history rows: web shows it from unread notes (useUnreadNotes); mobile does not read notes here. | Logged only. No logic added. |
| Antrenamente (workout tab, SCR-020) | web, mobile | same | Drawing's top bar, avatar, bottom navigation and "Nu acum" link style are app shell, not this screen. | Skipped. Existing shell kept. |
| Antrenamente (workout tab, SCR-020) | mobile | same | Navigation and history sit in cards: history title now card title, rows in one card. | Restyled: navigation in a Card, history in a Card with title "Istoric". Every state, row and the load-more button kept. |
| Jurnal (home, SCR-010) | web | Stitch "Jurnal (Watercolor)", project 9898912887621357857, screen ef02557b57214723849a7fdca50fcdc7 (780×1820, mobile) | Drawing row "Istoric" has no matching label: route HISTORY_HREF shows `charts.title` = "Grafice" (packages/i18n/src/ro-history.ts). Not changed: needs owner decision on the label. | Date moved under the title (journal__head stacked). Banner painting added (original-b/f-today, theme by data-theme). Cards, rows and actions kept. |
| Jurnal (home, SCR-010) | mobile | same | Same "Istoric" vs "Grafice" label gap (features/dashboard/screens.tsx). Drawing's date line had no mobile equivalent. | Date line under the title added (same format as web). Banner painting added (theme via useDesign). Cards, rows and actions kept. |
| Jurnal (home, SCR-010) | web, mobile | same | Drawing shows no painting in the Antrenament card; existing banner (original-b/f-work) kept, not removed. | Not changed. |
| Jurnal (home, SCR-010) | mobile | same | Drawing section headings are 18px 600; mobile widget titles use the body role header (features/dashboard/Host.tsx). Not restyled in this pass. | Not changed. |
| Mâncare (food day, SCR-011) | web, mobile | Stitch "Mâncare (Canonic)", project 9898912887621357857, screen caf29350f3274a7c980077d6631c1bf1 (804×4042, mobile) | Header painting (bowl, greens): no art in packages/tokens/art for this screen; painting not generated. | Not done. Needs owner decision: generate the painting (watercolor-screen steps 1-6) or leave the header without art. |
| Mâncare | web, mobile | same | Eyebrow "Jurnal zilnic": no i18n key in packages/i18n/src/ro-food.ts. | Added `food.day.eyebrow` to ro-food.ts; shown above the title on web and mobile. |
| Mâncare | web, mobile | same | Calorie ring "70%", "720 kcal rămase", "din 2.400 kcal": no remaining-energy value on this screen; goal text exists only inside GoalSlot (web) and GoalLines (mobile). | Not added. Needs owner decision on the source of "remaining" kcal. |
| Mâncare | web, mobile | same | Macro gram bars with targets ("112 / 150 g"): drawn by TargetSlot / TargetProgress, not by this screen's markup. | Not restyled here. |
| Mâncare | web | same | Water and fasting cards in a 2-column grid: markup is in WaterSection.tsx and FastingSection.tsx. | Not restyled here. |
| Mâncare | web, mobile | same | Quick links as a 2-column tile grid: links come from slot components (MoreLinks, save meal, ideas, trends, plan, own foods, report, analysis, share) with differing markup. | Kept as the existing list card. |
| Mâncare | web | same | Date row in a card. DateStepper is shared ui-kit. | Wrapped in .food__stepper (food.css, scoped to .food--day). ui-kit untouched. |
| Mâncare | web | same | Meal icon buttons (search, barcode, plus) at least 44 px; macros stacked; add button full width. | Done in food.css under .food--day. |
| Mâncare | mobile | same | Day totals and goal block in one card. | Done: Card from @reps/ui-native in apps/mobile/src/features/food/DayScreen.tsx. |


## Batch restyle

| Screen | Platform | Drawing | Gap | What was done |
| --- | --- | --- | --- | --- |
| Program de antrenament | Web | Program de antrenament (Watercolor), project 9898912887621357857, two variants (screens 2afbe80db18a4e3b8b0ffa0749ac1713 and d99b6b6270e240398297f52777322e73); variant 2afbe… used, not compared with d99b… | Drawing shows one card per day; app showed all days as rows in one card. | One card per day: `strength__days` and `li[data-daytype]` styles in `apps/web/src/domains/strength/ui/strength.css`; `ScheduleScreen.tsx` list gets `strength__days`. Logic unchanged. |
| Program de antrenament | Web | same | Drawing week pill with chevrons and bottom sheet preview card. App uses `DateStepper` and a bottom sheet. | Skipped: component change, not a restyle of this screen. Open. |
| Program de antrenament | Web | same | Drawn week range "12 – 18 ianuarie" and day dates. | Not changed: app computes dates from `formatCivilDate`. |
| Program de antrenament | Web | same | Drawn top brand bar, profile button, bottom nav bar. | Skipped: app shell. |
| Program de antrenament | Mobile | same | Drawing per-day cards with type badge and "Schimbă" button; app already has a `Surface` per day with badge and change control. | Already matches. No change. |
| Activitate | Web | Activitate (Watercolor) | Drawing puts the runner painting in a 96px card with the title. App shows the painting as a thumb beside the title. | Not changed in this batch. Open. |
| Activitate | Web | same | Drawn sample entries "Alergare · 30 min · 5.000 m" and "Ritm constant în parc". | Skipped: sample content, no data source. |
| Activitate | Web | same | Drawn date stepper "Miercuri, 14 Mai". | Not changed: app uses its own date control. |
| Activitate | Mobile | same | Not compared in this batch. | Not verified. Open. |
| Import CSV | Web | Import CSV (Watercolor) | Drawn "Importuri anterioare" card with "Desfă importul" button. No past-import list on the file step. | Skipped: no data source on this screen. Open. |
| Import CSV | Web | same | Drawn note "Confirmă fiecare alegere separat." and "Continuă" pill. | Not verified against `FileScreen.tsx`. Open. |
| Import CSV | Web | same | Hero painting, file picker, three choice groups, header checkbox, preview table. | Already present (`FileScreen.tsx`, `HeroImage` `import-csv`). No change. |
| Import CSV | Mobile | same | Not compared in this batch. | Not verified. Open. |
| Lista de azi (Watercolor) | Web | Stitch `c2a177301dc24ad5951e32dfc929680e` | Eyebrow chip "Planul tău zilnic" and intro "Organizează-ți mesele…" have no data source; not in code | Skipped, not drawn |
| Lista de azi (Watercolor) | Web | same | Drawing places a painting beside the title; app had a banner above it | Painting moved beside the title (`screen-header`, thumb). Add button primary |
| Lista de azi (Watercolor) | Web | same | Drawing's checkboxes, "Editează"/"Șterge" as text links; app uses done/skipped and edit/delete buttons | Kept app buttons (they carry the state and actions); not restyled to text links |
| Lista de azi (Watercolor) | Mobile | same | Same as web: banner above title in app | Painting moved beside the title (thumb row). Not built in this batch: no change to buttons |
| Săptămâna (Watercolor) | Web | Stitch `b635357021aa40cd860e40fd1b9a402d` | Eyebrow chip "Rezumat săptămânal" and the lock note "De luni până duminică, doar datele tale. Le vezi doar tu." have no code element | Skipped, not drawn. Privacy line not added (copy would be new consent wording) |
| Săptămâna (Watercolor) | Web | same | Drawing places a painting beside the title; app had a banner | Painting moved beside the title. "Salvează ca imagine" primary |
| Săptămâna (Watercolor) | Mobile | same | Drawing's painting beside title; app had a banner | Painting moved beside the title. "Salvează ca imagine" primary |
| Istoric (Watercolor) | Web | Stitch `b37195b841c641febd86165d8d748b0b` | Drawing's banner, 7/30/90 chips, charts and tables already present | No change (already matches) |
| Istoric (Watercolor) | Mobile | same | Same as web | No change (banner, range choice and series already present) |
|---|---|---|---|---|
| Ștergi intrarea (Watercolor) | web | Stitch "Ștergi intrarea (Watercolor)", project 9898912887621357857, screen 00347bdbee0b48ad944aac5f51b04d33 | Drawn confirm dialog (red "Șterge", outline "Anulează", subtitle "laurt natural · 186 kcal"). Code uses the shared `ConfirmDialog` in FoodDayScreen.tsx:477 and FoodEntryScreen.tsx:351; restyling it changes every confirm in the app. | Skipped. Needs owner decision on a shared dialog restyle. |
| Ștergi intrarea (Watercolor) | mobile | same | Code uses native `Alert.alert` (apps/mobile/src/features/food/DayScreen.tsx:250, EntryDetailScreen.tsx:165). Native alert cannot take the drawn layout. | Skipped. |
| Calendar (Watercolor) | web | Stitch "Calendar (Watercolor)", screen c596ca01184e4d5c8352f682edb76c8b | Drawn day dots in two colours (blue, green). No data field says what each colour means. | Skipped colour variant. One dot kept (`strength__dot`). |
| Calendar (Watercolor) | web | same | Drawn day-list heading outside the card and the list inside it. | Done: list wrapped in `card` (apps/web/src/domains/strength/ui/CalendarScreen.tsx). |
| Calendar (Watercolor) | mobile | same | Drawn two-colour day dots. No data field. | Skipped colour variant. One dot kept (DOT_MARK). |
| Calendar (Watercolor) | mobile | same | Drawn calendar grid and day list each in a white card. Code had no card. | Done: grid and list wrapped in `Surface` with space4 padding (apps/mobile/src/features/strength/CalendarScreen.tsx). |
| Calendar (Watercolor) | mobile | same | 44 px touch target of day cells: `MIN_TARGET` used, not measured on device. | Not measured here. |
| Locuri de antrenament (Watercolor) | web | Stitch "Locuri de antrenament (Watercolor)", screen 7242caf54c4043c887291d5a9b6c1485 | Drawn places list in a card. Code had a bare list. | Done: list wrapped in `card` (apps/web/src/domains/strength/ui/PlacesScreen.tsx). |
| Locuri de antrenament (Watercolor) | web | same | Icon buttons (pencil, trash) at 44 px: `btn--icon` size not checked in a browser. | Not measured here. |
| Locuri de antrenament (Watercolor) | mobile | same | Drawn places list in a card. Code had a bare `List`. | Done: list wrapped in `Surface` with space4 padding (apps/mobile/src/features/strength/PlacesScreen.tsx). |
| Locuri de antrenament (Watercolor) | mobile | same | Drawn banner painting: code uses `locuri-de-antrenament` art, banner variant. Matches. | None. |
| Tendințe (SCR-098) | Web | Tendințe (Watercolor), Stitch 9898912887621357857 | Drawn range chips "30 de zile / 90 de zile / 12 luni": app offers 7, 30, 90 and one year ("12 luni" wording from the drawing not used). | Not changed. Chip set and labels kept as the app defines them. |
| Tendințe (SCR-098) | Web | same | Drawn flame and target icons on the chart cards: no icon in `packages/tokens/src/icons.ts`, no data source for a chart icon. | Skipped. |
| Tendințe (SCR-098) | Web | same | Drawn "Vezi valorile ca tabel" as a ghost link; app uses a `details` summary. | Not changed. Already a blue text control; no behaviour change. |
| Tendințe (SCR-098) | Web | same | Drawn "Zile înregistrate" card, sparkline with moving average, "Media mobilă" row: already in the app. | No change needed. |
| Tendințe (SCR-098) | Mobile | same | Drawn icons (flame, target) and chart legend: same as web. | Skipped. |
| Tendințe (SCR-098) | Mobile | same | Drawn "Vezi valorile ca tabel" and cards: app already uses `Card`, `TextButton` and `StatTile`. | No change needed. |
| Plan săptămânal (SCR-082) | Web | Plan săptămânal (Watercolor), variant ba21…, 804×4756 (most complete of two) | Drawn thumb painting of a planner book with baked-in text "PLAN SĂPTĂMÂNAL"; no painting in `packages/tokens/art/` for the meal plan. | Skipped. Painting to be regenerated via Stitch (watercolor-screen steps 2–5); no crop shipped because the text is baked in. |
| Plan săptămânal (SCR-082) | Web | same | Drawn "Ciornă" tag inside the header card; app shows a `StatusTag` under the title. | Not moved. Tag kept where it is. |
| Plan săptămânal (SCR-082) | Web | same | Drawn two buttons in one row ("Revizuiește planul", "Salvează planul") and "Activează planul" as full-width primary. App makes Save primary and Activate secondary. | Not changed: which action is primary is a behaviour-facing choice; owner to decide. |
| Plan săptămânal (SCR-082) | Web | same | Drawn day blocks each as one card. | Each day row is now `card food__plan-day-card`; 24px card padding and 24px gap between days (`apps/web/src/domains/food/ui/food.css`). |
| Plan săptămânal (SCR-082) | Mobile | same | Drawn day blocks as cards. App day blocks were `Section` (no surface). | Day blocks now `SectionCard` (`apps/mobile/src/features/food/PlanScreen.tsx`). Add-meal form unchanged. |
| Plan săptămânal (SCR-082) | Mobile | same | Drawn thumb painting: same gap as web. | Skipped. |
| Plan săptămânal (SCR-082) | Both | same | Drawn add form as inline fields; app uses a dialog (web) or inline form (mobile). | Not changed. Kit dialog kept (web); no flow change. |
| Alimente proprii (SCR-072) | Web | Alimente proprii (Watercolor), variant 0a57…, 800×2630 | Drawn "Alimente de la antrenor" link at the bottom: not checked against the web tabs in this batch. | Not changed. |
| Alimente proprii (SCR-072) | Web | same | Drawn painting "Alimente proprii" thumb with baked-in caption text. | Existing `alimente-proprii.jpg` already used; no new art shipped. |
| Alimente proprii (SCR-072) | Web | same | Drawn "Arată mai multe" full-width secondary and "Alimente de la antrenor" link. | Kept the app's existing "show more" control. |
| Alimente proprii (SCR-072) | Mobile | same | Drawn thumb painting: already rendered with `alimente-proprii` art. | No change needed. |
| Alimente proprii (SCR-072) | Mobile | same | Drawn number and unit segmented controls for "Cantitate de referință" and "Unitate": app uses ChoiceGroup. | No change needed. |
| Caută un produs (Watercolor) | web | Search field, filter checkboxes and primary "Caută" in one card | Filter checkboxes stay outside the card (shared component order kept). | Search form is a `card` and the two lists are titled cards, via `framed` prop on CatalogSearch (apps/web/src/domains/food/ui/CatalogSearch.tsx); only CatalogSearchScreen passes it. |
| Caută un produs (Watercolor) | mobile | Same card layout | Search field and "Caută" button not inside a card; filter checkboxes outside. | Lists are titled `Card`s via `framed` prop (apps/mobile/src/features/food/CatalogSearch.tsx); only CatalogSearchScreen passes it. |
| Scanează codul de bare (Watercolor) | web | Camera card titled "Imaginea camerei" with "Activ" badge | Drawn "Scanează din nou" primary pill while scanning: existing action `food.scan.again` shows only after an own-food match. Not added. | Camera view in a `Card` titled with `food.scan.video`; badge `food.scan.active` as card action (apps/web/src/domains/food/ui/BarcodeScanScreen.tsx). |
| Scanează codul de bare (Watercolor) | mobile | Camera card titled "Imaginea camerei" with "Activ" badge | Drawn "Activ" badge not added on mobile. Drawn "Scanează din nou" primary pill: same as web, not added. | Camera view in a `Card` titled with `food.scan.video` (apps/mobile/src/features/food/ScanScreen.tsx). |
| Scanează codul de bare (Watercolor) | both | Result row with thumbnail and chevron for found product | No source: a found code opens the label form directly; no result row exists. Skipped. | Nothing. |
| Detalii intrare (Watercolor) | web | Heading "Detalii nutriționale" above the details list | No existing i18n key for this heading in the food domain; not added. | Details list wrapped in a `card` (apps/web/src/domains/food/ui/FoodEntryScreen.tsx); "Editează" is `btn--primary`. |
| Detalii intrare (Watercolor) | mobile | Heading "Detalii nutriționale" above the details list | Same missing key. | Details wrapped in `Surface` (apps/mobile/src/features/food/EntryDetailScreen.tsx); "Editează" is primary. |
| Raport de nutriție (SCR-064) | web | Stitch "Raport de nutriție (Watercolor)", project 9898912887621357857, screen 8b769abb1a6a4eda8838f1e8611ec5e3 | Drawn "14 zile" count badge on the Zile card: data exists (report days) but no i18n key in the domain file and not built in this batch. | Skipped. |
| Raport de nutriție (SCR-064) | web | same | Drawn eyebrow-less heading "Valori nutriționale în perioadă" and average list rows: existing table footer and nutrient list kept; no new heading text added. | Kept existing structure. |
| Raport de nutriție (SCR-064) | web | same | Drawn "Tipărește sau salvează PDF" and note text: existing keys, unchanged. | Kept. Wrapped controls, days table and nutrients list in `.card` (kit.css). |
| Raport de nutriție (SCR-064) | mobile | same | Drawn "14 zile" count badge: same as web. | Skipped. |
| Raport de nutriție (SCR-064) | mobile | same | Drawn date picker card and nutrient rows: existing DateField and nutrient rows kept. | Range controls wrapped in `Card`; nutrient list moved into `Card` with its existing heading as title. |
| Analiza nutrienților (SCR-067) | web | Stitch "Analiza nutrienților (Watercolor)", screen 6be75edc514b48769568e1120ce0b19c | Drawn eyebrow "ALIMENTAȚIE" above the title: static label, no data field. | Skipped, not drawn. |
| Analiza nutrienților (SCR-067) | web | same | Drawn row "necunoscut" in italics and "N intrări" counts: existing "necunoscut" text and count column kept; no style change to values. | Kept. Date card and result table wrapped in `.card`. |
| Analiza nutrienților (SCR-067) | mobile | same | Drawn eyebrow "ALIMENTAȚIE": no data field. | Skipped, not drawn. |
| Analiza nutrienților (SCR-067) | mobile | same | Drawn nutrient table (columns Total / count): app shows rows as list rows, not a table. | Kept list rows; range controls and list wrapped in `Card`. |
| Distribuie ca imagine (SCR-114) | web | Stitch "Distribuie ca imagine (Watercolor)", screen fc21db88b55c46a6bae79171e03a0c74 | Drawn "Intrarea distribuită" card with date and kcal line and chevron: code has only an entry choice group, no day-date row. | Skipped. Entry choice kept. |
| Distribuie ca imagine (SCR-114) | web | same | Drawn "4:5 • HD" label and "Previzualizare imagine" caption: no existing key for this text. | Skipped. |
| Distribuie ca imagine (SCR-114) | web | same | Drawn "Ce distribuie" and "Ce apare în imagine" card titles: existing legends kept as the ChoiceGroup and field legend. | Kept. Kind choice, entry choice and preview wrapped in `.card`; field list in `.card`. |
| Distribuie ca imagine (SCR-114) | mobile | same | Drawn "Intrarea distribuită" row and "4:5 • HD" label: same as web. | Skipped. |
| Distribuie ca imagine (SCR-114) | mobile | same | Drawn "Descarcă imaginea" secondary button: code has no download on mobile (`sharePicture` only). | Not added. Share button kept. |
| Distribuie ca imagine (SCR-114) | mobile | same | Drawn fields card title: existing header text kept as card title. | Field list in `Card` with that title. |
| Discuri pe fiecare parte (Watercolor) | web | Stitch 30e722abfdd2444483719e0561ee18d2 | Dialog only (no standalone route). Unit, bar, collars, plate pairs, target, result line and footer already match the drawing. | Pairs block is a card (strength__card); pair remove button 44px. |
| Discuri pe fiecare parte (Watercolor) | mobile | Stitch 30e722abfdd2444483719e0561ee18d2 | Not restyled: PlatesPanel (apps/mobile/src/features/strength/ExercisePanels.tsx) still plain. | Not changed. |
| Plan pe obiectiv (Watercolor) | web | Stitch 74312678009c48adb9ecce186bdfdbc1 | Not restyled: PlanBuilderScreen goal variant (apps/web/src/domains/food/ui/PlanBuilderScreen.tsx). Drawing's day-type, recipe and proposal blocks not mapped to data yet. | Not changed. |
| Plan pe obiectiv (Watercolor) | mobile | Stitch 74312678009c48adb9ecce186bdfdbc1 | Not restyled: apps/mobile/src/features/food/PlanBuilderScreen.tsx. Same data mapping open as web. | Not changed. |
| Ținte pe mese (Watercolor) | web | Stitch 6123f3f5f03242da991b2c59891138c1 | Drawing's back link and page title belong to GoalsScreen shared with other sections: not changed. | Section is a card (food__section--meal-targets); title 18px 600; disclosure 44px. |
| Ținte pe mese (Watercolor) | mobile | Stitch 6123f3f5f03242da991b2c59891138c1 | Section heading is not yet the 18px 600 role; body uses the shared Card. | Wrapped in Card with the title; fields and actions kept. |
| Doar energie (F-006 energy-only form, SCR-013) | Web | Doar energie (Watercolor), Stitch 9898912887621357857, screen c65da9238ff44701a395b482c68ce625 (800×2202, mobile) | Drawing placeholder "Ex: Shake proteic după antrenament" has no i18n key | Form fields in one `card` (`apps/web/src/domains/food/ui/EnergyOnlyScreen.tsx`). Placeholder not added: needs key in `packages/i18n/src/ro-food.ts`. Open |
| Doar energie (F-006 energy-only form, SCR-013) | Web | Doar energie (Watercolor) | Drawing bottom nav bar, "Reps" brand and profile button | Skipped: app shell, not this screen. |
| Doar energie (F-006 energy-only form, SCR-013) | Mobile | Doar energie (Watercolor) | Energy-only fields were not in a card; meal and time fields (`EntryDetailsFields`) sit above them, outside the card | Energy-only manual fields wrapped in `Card` (`apps/mobile/src/features/food/EntryScreen.tsx`, `Frame`). Meal and time stay above the card: moving them inside needs a restructure. Open |
| Doar energie (F-006 energy-only form, SCR-013) | Mobile | Doar energie (Watercolor) | Drawing placeholder "Ex: Shake proteic după antrenament" has no i18n key | Skipped: same as web. Open |
| Doar energie (F-006 energy-only form, SCR-013) | Mobile | Doar energie (Watercolor) | Drawing bottom nav bar and top brand bar | Skipped: app shell, not this screen. |
| Obiective (SCR-056 Goals and targets) | Web | Obiective (Watercolor), Stitch 9898912887621357857, screen 1221e9ed6c044451b5cc058a7799df4d (800×3632, mobile) | Drawing subtitle "Configurează țintele zilnice de energie și nutrienți" has no i18n key | Not added: needs key in `packages/i18n/src/ro-food.ts`. Open |
| Obiective (SCR-056 Goals and targets) | Web | Obiective (Watercolor) | Sections `TargetsSection` (nutrient targets) and `MealTargetsSection` not in a card; drawing shows each block as a card | Not changed: files not in this batch's read set. Open |
| Obiective (SCR-056 Goals and targets) | Web | Obiective (Watercolor) | Drawing row "Fibre: 30 g · În fiecare zi" summary with check icon | Not added: no separate summary field read for this batch. Open |
| Obiective (SCR-056 Goals and targets) | Web | Obiective (Watercolor) | Own-goal and budget sections: card in drawing | `GoalSection` and `BudgetSection` `food__section` now also `card` (`apps/web/src/domains/food/ui/GoalSection.tsx`, `BudgetSection.tsx`). |
| Obiective (SCR-056 Goals and targets) | Mobile | Obiective (Watercolor) | Goal fields and save button not in a card | Goal fields, status text and save button wrapped in `Card` (`apps/mobile/src/features/food/GoalsScreen.tsx`). |
| Obiective (SCR-056 Goals and targets) | Mobile | Obiective (Watercolor) | `TargetsSection`, `MealTargetsSection`, `BudgetSection` not in a card on the phone | Not changed: files not in this batch's read set. Open |
| Obiective (SCR-056 Goals and targets) | Web, Mobile | Obiective (Watercolor) | Drawing shows "Salvează ținta mesei" and "Adaugă ținta" buttons with different wording from app keys | Not changed: wording is app text; no copy change in this batch. Open |
| Antrenament încheiat (SCR-022 Session) | Web | Antrenament încheiat (Watercolor), Stitch 9898912887621357857, screen debc1d0cf3ea4cf3a2f4602a9376aa86 (800×4144, mobile) | Route name in the drawing list does not match the screen: the drawing is a session detail (exercise blocks, trainer notes, comments) | Mapped to `apps/web/src/domains/strength/ui/SessionScreen.tsx`. Exercise blocks `strength__block` and the date field now `card`. Open: check the rest of the drawing |
| Antrenament încheiat (SCR-022 Session) | Web | Antrenament încheiat (Watercolor) | Drawing "Notițele antrenorului" and "Comentariile tale" cards | Not changed: coaching slot is rendered by the route, outside this screen's file. Open |
| Antrenament încheiat (SCR-022 Session) | Web, Mobile | Antrenament încheiat (Watercolor) | Drawing "Șterge antrenamentul" as a red text link, app uses danger button | Kept the danger button. |
| Antrenament încheiat (SCR-022 Session) | Mobile | Antrenament încheiat (Watercolor) | Date field and its stepper not in a card | Wrapped in `Card` (`apps/mobile/src/features/strength/SessionScreen.tsx`). Exercise groups were already `List` cards. |
| Antrenament încheiat (SCR-022 Session) | Mobile | Antrenament încheiat (Watercolor) | Drawing bottom nav bar and top brand bar | Skipped: app shell, not this screen. |
| Cumpărături (SCR-091 Grocery list) | web, mobile | Stitch "Cumpărături (Watercolor)", project 9898912887621357857, screen 66cd86bca28e4d38b7305f7d07799907 (780×1768, mobile) | Drawing shows 1px dividers between rows inside the card; not added. | Logged only. Rows kept as before, inside the card. |
| Cumpărături (SCR-091 Grocery list) | web, mobile | same | Drawing shows no buttons for plan, diary or recipe build on an empty list; code keeps them. | Kept. No element removed. |
| Cumpărături (SCR-091 Grocery list) | mobile | same | Drawing "Golește lista" is blue text; mobile keeps its danger button. | Kept danger button (destructive cue). Logged. |
| Cumpărături (SCR-091 Grocery list) | web | same | Drawing and copy match (intro, section titles, "Adaugă un articol", "Golește lista"). | Restyled: each list section is a card (web `card` class). |
| Cumpărături (SCR-091 Grocery list) | mobile | same | Drawing and copy match. | Restyled: each list section is a Card with its title. |
| Adaugă un ingredient (recipe builder sheet) | web | Stitch "Adaugă un ingredient (Watercolor)", project 9898912887621357857, screen ab852fad61ca49cb92c2681f91fe8200 (780×1768, mobile) | Drawing matches: food select, grams with "g" suffix, hint, primary add, text cancel. | No change needed. |
| Adaugă un ingredient (recipe builder sheet) | mobile | same | Drawing shows "Anulează" as blue text; code had a secondary pill. | Restyled: cancel is a TextButton. Action and behaviour kept. |
| Antrenament în desfășurare, dialog (SCR-029 ResumeOrDiscard) | web | Stitch "Antrenament în desfășurare, dialog (Watercolor)", project 9898912887621357857, screen af766c0c01d342a58aebe39af696d581 (780×1768, mobile) | Drawing is a centred card; shared kit Dialog is a full-screen sheet below 600 px. Kit not changed (shared by other screens). | Partly restyled: painting, centred text, primary above outlined discard with full-width actions. Dialog shape left as the kit's. |
| Antrenament în desfășurare, dialog (SCR-029 ResumeOrDiscard) | mobile | same | Drawing is a centred card; app uses a bottom sheet. No centred dialog in ui-native. | Kept bottom sheet. Painting, text, primary and outlined discard already match. |
| Antrenament în desfășurare, dialog (SCR-029 ResumeOrDiscard) | web, mobile | same | Drawing has no cancel button; code has a close control (web) and "Anulează" (mobile). | Kept. No element removed. |

Batch restyle: open 11, skipped 3, fixed 3, kept 1.
| Cronometru de pauză (Pickers) | Web | Cronometru de pauză (Pickers), project 9898912887621357857 | Drawn sheet title "Cronometru de pauză · Genuflexiuni" with the exercise name. `RestTimerCountdown` gets only `run` (exerciseId, no name); `timer.title` not used. | Skipped: no exercise name in the component's props or data. Open. |
| Cronometru de pauză (Pickers) | Web | same | Drawn "Durata pauzei" card with presets 30 s, 60 s, 90 s, 2 min, 3 min. App has no preset-duration behaviour. | Not built: new behaviour. Open (owner decision). |
| Cronometru de pauză (Pickers) | Web | same | Drawn stepper pair "− 15 s / + 15 s" inside the duration card. Same behaviour as the ±15 pills above. | Not duplicated: existing ±15 pills kept and restyled. |
| Cronometru de pauză (Pickers) | Web | same | Drawn checkbox "Pornește cronometrul după fiecare set nou". App has no such setting (`timer.enable` key only). | Not built: new setting. Open (owner decision). |
| Cronometru de pauză (Pickers) | Web | same | Drawn "Pauză" label above the big mm:ss. App renders one line, `timer.running` ("Pauză {time}"). | Not split: single text key kept. Styled as heading size, tabular numbers, centred. |
| Cronometru de pauză (Pickers) | Mobile | Cronometru de pauză (Pickers), project 9898912887621357857 | Drawn sheet title with the exercise name. `RestCountdown` gets only `run` (exerciseId, no name). | Skipped: no exercise name in props or data. Open. |
| Cronometru de pauză (Pickers) | Mobile | same | Drawn "Durata pauzei" card with presets 30 s to 3 min. App has no preset-duration behaviour. | Not built: new behaviour. Open (owner decision). |
| Cronometru de pauză (Pickers) | Mobile | same | Drawn stepper pair "− 15 s / + 15 s" inside the duration card. | Not duplicated: existing ±15 buttons kept and restyled. |
| Cronometru de pauză (Pickers) | Mobile | same | Drawn checkbox "Pornește cronometrul după fiecare set nou". No such setting in the app. | Not built: new setting. Open (owner decision). |
| Cronometru de pauză (Pickers) | Mobile | same | Drawn "Pauză" label above the big mm:ss. App renders one line, `timer.running`. | Not split: single text key kept. Title variant, centred. Tabular numbers not applied (AppText has no style prop). |
Batch restyle (this batch's rows): open 10, skipped 3, fixed 3, kept 1.

# Eat & Track (EAT & TRACK S.R.L., Cluj-Napoca) — UI components and dashboard customization

Scope: only the S.R.L. app (not Campbell Ventures "Eat and Track"). Feature research is not redone; see `docs/research/competitor-research.md` ch. 2 and `docs/research/work/parts/eat-track-srl.md`.
Convention: every claim ends with a source in brackets, or is tagged [VERIFY]. "Inference" = my reading, not stated by a source. Romanian translated to English by me.
Method note: official-site pages were read through a fetch tool that summarises HTML. I downloaded the site's marketing screenshots myself and viewed two of them directly (S1, S2). These are the developer's own promo images, not in-app captures I made.

## Sources
Accessed 2026-12-18 (all).
- S0: https://eatntrack.ro/mobileapp — app landing page. Free list, PRO list, 11 screenshot alt texts.
- S1: https://eatntrack.ro/images/mobile/center-img.webp — hero screenshot (iPhone frame, Romanian UI).
- S2: https://eatntrack.ro/images/mobile/journal.webp — "Rezumatul zilei" (day summary) screenshot. The date strip shows Nov 2026.
- S3: https://eatntrack.ro/images/mobile/premium_journal_image.webp — PRO "meal photos" crop.
- S4: https://eatntrack.ro/blog/de_ce_merita_sa_achizitionezi_eat_and_track_pro — blog "21 reasons for PRO". Not dated in my fetch.
- S5: https://eatntrack.ro/abonamente — subscription page. Platform screenshots and app alt texts.
- S6: https://apps.apple.com/ro/app/eat-track/id1482365282 — App Store (RO). Text only; screenshots have no text description.
- S7: https://eatntrack.ro/blog/primii-pasi-in-monitorizarea-alimentatiei-cu-eat--track-ghid-pentru-incepatori — beginner guide. Little UI detail.
- S8: https://sites.google.com/view/eatntrack-manual-de-utilizare/acasa — user manual. Covers the web platform for specialists only.
- Tried and failed: Google Play page (content truncated), appwisp.com mirror (HTTP 503), web searches for widget/colours/dark mode (nothing relevant beyond S6).

## Navigation
- Bottom tab bar with 5 items, left to right: Jurnal (Journal), Rețete (Recipes), PRO, Specialiști (Specialists), Profil (Profile) [S1][S2].
- PRO is the centre tab, drawn as a raised circular medal icon that overlaps the bar. Active tab is shown in purple with a filled icon; the others are grey [S1] (inference on "raised": the circle rises above the bar line in the image).
- Top app bar is solid purple. Title "Azi" (Today) is centred. An Excel-style export icon sits left and a shopping-cart icon right (inference: the cart opens the shopping list; the site lists a shopping list built from the journal [S0]) [S1][S2].
- Round purple floating "+" button, bottom right, above the tab bar [S1][S2].
- Per-meal card header has a camera icon, which matches the PRO "photos on meals" feature [S1][S2][S0] (inference on the link).
- Day navigation: a week strip (Lun–Dum, Mon–Sun) of circular day buttons. A month/year label ("Noiembrie 2026") and a calendar icon top right, which is presumably a date-picker entry (inference) [S2].
- To buy PRO: open the app, go to the PRO menu, tap "Vreau PRO", choose a plan [S4].

## Main screen: Journal ("Azi")
Order of cards from top to bottom in the screenshots:
1. Month header, streak chip, calendar icon, week strip [S2].
2. Share icon and "Raport" (report) link [S2].
3. Summary card: Obiectiv (goal) 2531 kCal with an "Obiective" edit link; Consumat (eaten) 1864; Activități fizice 226. Ring "667 kCal rămase" (remaining). Three macro bars (Proteine, Carbohidrați, Grăsimi) showing eaten / goal. A gear "Opțiuni" at the card's top right [S2].
4. One card per meal (e.g. "Mic Dejun", "Cina"): title, camera icon, ring with kCal plus three macro columns (% and grams), the food list, "+ Adaugă alimente" and a "…" overflow menu [S1][S2].
5. "Aport apă" (water intake) card with a gear icon, below the meals [S1] (partly cut off in the image).

## Component inventory
| component | where | variants/states | source |
|---|---|---|---|
| Bottom tab bar (5 tabs, centre raised PRO) | global | active (purple, filled) / inactive (grey) | [S1][S2] |
| Top app bar, solid purple, centred title | Journal | title "Azi"; left export icon, right cart icon | [S1][S2] |
| Floating action button "+" | Journal | single state seen; floats over cards and tab bar | [S1][S2] |
| Week-strip date selector | Journal | day ring colours: green, red, orange, partly-filled grey/green (today, bold with dot) | [S2] |
| Day-ring colour meaning | Journal | not explained in any source; inference: progress vs goal. [VERIFY] | [S2] |
| Calendar icon button (date picker) | Journal header | picker UI not seen. [VERIFY] | [S2] |
| Streak chip (flame icon + "11") | Journal header | one state seen. Meaning (consecutive days) is inference. [VERIFY] | [S2] |
| Text links with icon ("Raport", "Obiective", "Opțiuni", share icon) | Journal | link, with leading icon | [S2] |
| Day summary card with ring chart | Journal | green arc over grey track; centre text "667 kCal rămase" | [S2] |
| Linear macro progress bars (3) | summary card | teal (protein), red (carbs), red/dark red (fat); label + "eaten / goal g" | [S2] |
| Meal card | Journal | title; camera icon; ring + macro columns (%, g); food rows; "+ Adaugă alimente"; "…" menu | [S1][S2] |
| Meal card, alternate summary | Journal, PRO meal photos | compact 4-column row (kCal, Prot., Carb., Grăsimi), clock time "8:20", large photo, food rows with icon-based macros. A second layout, not the ring layout. Whether it is a PRO variant is inference | [S3][S0] |
| Food list row | meal card | thumbnail or emoji-style icon, name (wraps to 2 lines), "grams · kCal" with kCal in purple, macros as coloured letters P / C / G / F (F = fibre, inference) | [S1] |
| Macro colour coding | everywhere | protein green, carbs red, fat orange | [S1][S2] |
| Water card ("Aport apă") | Journal | droplet icon, gear icon; contents not seen | [S1] |
| Barcode scanner | add-food flow | in the free list; UI not seen | [S0] |
| Search | add-food flow | UI not seen. [VERIFY] | — |
| Recipes tab (list) | Rețete tab | UI not seen. [VERIFY] | — |
| Meal-ideas screen | PRO | promo image exists ("Idei de mese"); I did not view it | [S0] |
| Favorites list | PRO | promo image exists; not viewed | [S0] |
| Measurements report | PRO | promo image exists; not viewed | [S0] |
| Progress photos | PRO | promo image exists; not viewed | [S0] |
| Friends | PRO | promo image exists; not viewed | [S0] |
| Excel export | PRO | email export; promo image exists | [S0] |
| Chat, client feedback, meal plan, measurements, shopping list screens | with a specialist / free | listed as app screenshot captions: "Chatul cu specialistul", "Feedback-ul clientului", "Planul alimentar", "Măsurătorile", "Lista de cumpărături" | [S5] |
| Paywall / PRO entry | PRO tab, "Vreau PRO" button, plan choice | price "89.99 RON / an" on the site; App Store shows several prices (monthly 24.99 lei, 6-month and annual 64.99, "PRO" 89.99 as listed in my fetch) | [S4][S0][S6] |
| Inline PRO banners or locked-card states in the journal | — | none seen in the screenshots. [VERIFY] | [S1][S2] |
| Empty / loading / error states | — | not found in any public source | — |
| Dark mode | — | not mentioned in any source. [VERIFY] | [S6] |
| Modals / bottom sheets | — | not seen (no screenshot of an open sheet) | — |
| Input forms (onboarding) | onboarding | fields: sex, date of birth, activity level, height, current weight; TDEE computed. Control types not described | [S7] |

## Customization
Official PRO wording (translated): "App personalization: 16 colours, journal meals, different goals on different days" [S0] ("Personalizarea aplicației: 16 culori, mesele din jurnal, obiective diferite pe zile").
- Confirmed: all three items are PRO-only, listed under "And many more" [S0]. The free tier is described as "you keep everything in the free version and get the features below" [S0].
- 16 colours: the blog says you can change the app's theme and "choose from 16 available colours" ("poți alege din 16 culori disponibile") [S4]. The 16 values, whether they colour the app bar/accents only, and any picker UI are not documented. The purple in the screenshots is presumably the default (inference) [S1].
- Journal meals: you "configure the number of meals you want to appear in the journal and their names" [S4]. This is the closest thing to configuring dashboard cards: meal cards can be added/removed and renamed (inference from "number of meals" and "names").
- Journal sections: the blog says PRO lets you "customise the sections that appear in your journal", and it also mentions how journal data is displayed and fasting options [S4]. Exactly which sections can be shown or hidden is not itemised. [VERIFY]
- Per-day goals: "set different goals depending on the days of the week" [S4][S0]. Free users edit one goal through the "Obiective" link on the summary card [S2] (inference that this single goal is free; not stated).
- "Journal parameters": PRO reason 2, a daily summary of key nutrients shown in the journal [S4]. Not tied to a specific UI element.
- Reordering, resizing, drag-and-drop of cards or meals: no source mentions any of these. Not found.
- Adding arbitrary widgets/cards to the journal: not found.
- Meal-card contents are not configurable per source (e.g. ring vs compact row). The two layouts in S1/S3 may be PRO vs free or just different views. [VERIFY]

## Home-screen widgets
- Confirmed to exist and be PRO: "Widget-ul Eat & Track pe ecranul telefonului" ("The Eat & Track widget on your phone's home screen") [S0]. Reason 19 in the blog: it shows a clear summary of daily intake [S4].
- Content per blog: calories, macros (protein, carbs, fat) and fibre without opening the app [S4]. That list comes from a summarising tool reading the page; treat the exact nutrient list as lightly confirmed.
- Platform: site says the app is for Android and iOS [S0]; it does not say whether the widget exists on both. [VERIFY]
- Sizes, number of widgets, configurability, tap actions, refresh behaviour, appearance: not found. [VERIFY]
- Not in the App Store description or version history (no widget entry in the entries my fetch returned) [S6]. A user once requested a quick-add widget on 16 Dec 2022 (from the earlier research, not re-checked) — see `docs/research/work/parts/eat-track-srl.md`.
- Result of the earlier [VERIFY]: the PRO "home-screen widget" and "16 colours, journal meals, per-day goals" are now confirmed from the official site and blog [S0][S4]. The earlier source label "site only" holds: neither store listing mentions them [S6].

## Not confirmed
- Widget: sizes, platforms (iOS vs Android), content options, whether it is interactive.
- The 16 colours: which, where applied, picker UI, whether dark mode exists or is tied to colour choice.
- Whether any card or section can be hidden, reordered or resized (no evidence; the blog only says "sections" and "meals").
- Meaning of day-ring colours and the flame number in the week strip.
- Date-picker, search, add-food, recipe list, bottom sheet, dialog, empty/loading/error UI: no public images or text.
- Paywall design inside the app (banners, locked cards, trial). Only the PRO tab and "Vreau PRO" button are described [S4].
- Whether the screenshots are the current live app or a demo account (dates show Nov 2026; the app bar is purple [S2]).
- Google Play page content (not retrievable) and any user reviews on UI/widget (not searched beyond one pass).
- Screenshots of PRO screens (meal ideas, favourites, friends, measurements report, progress photos, workouts) were not viewed, only their alt texts.

## Counts
Confirmed items: roughly 25 (counted by hand, not exact). Items tagged [VERIFY]: 14 (grep count), plus the unlisted gaps in "Not confirmed".

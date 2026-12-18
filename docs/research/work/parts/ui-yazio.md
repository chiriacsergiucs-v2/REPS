# YAZIO — UI components and dashboard customization

Accessed: 2026-12-18. Scope: UI/components only (features are in yazio.md). Public sources only. Result: evidence is thin. The help center (help.yazio.com), Medium and the feature-voting board returned HTTP 403 to direct fetch, so their content is known only through search-engine snippets. Those are marked "snippet". No screenshots were seen. Every UI claim below that is not backed by a text source is tagged [VERIFY].

## Sources

- S1 App Store listing (US) https://apps.apple.com/us/app/id946099227 — read directly; no screenshot captions; release notes mention "Liquid Glass" (v26.32.1, 26.33.1) and a banner "Brand-new: Daily insights".
- S2 YAZIO iOS page https://www.yazio.com/en/ios-app — read directly.
- S3 Apple App Store story https://apps.apple.com/us/story/id1444619476 — read directly.
- S4 Help center: Pro feature "Customize your diary" (search snippet only; page 403): https://help.yazio.com/hc/en-us/articles/360002401317 and https://help.yazio.com/hc/articles/208847005 (snippet sources; which of the two carries the text is [VERIFY]).
- S5 Help center, tutorial https://help.yazio.com/hc/en-us/articles/11804776635281-Tutorial-of-the-YAZIO-app (snippet only; 403). Snippet says dashboard shows consumed/remaining/burned calories.
- S6 Help center, "How do I edit a diary entry" https://help.yazio.com/hc/en-us/articles/208555189 and move-between-meals text (snippet only; 403).
- S7 Medium case study "Putting YAZIO in shape" https://medium.com/@miguelbonales/putting-yazio-in-shape-ec4c135bc784 (snippet only; 403). Date and whether it is an unofficial redesign are unknown [VERIFY].
- S8 Competitor blog Nutrola, widgets comparison https://nutrola.app/en/blog/best-calorie-tracking-app-with-home-screen-widgets-2026 — read directly. Competitor source, low reliability.
- S9 Feature voting board https://yazioen.featureupvote.com/?tag=Diary (snippet only; 403).
- S10 Reviews summary pages (Trustpilot / App Store reviews) via search: https://www.trustpilot.com/review/yazio.com?page=5 and https://apps.apple.com/UA/app/id946099227 (snippets only).
- Google Play listing https://play.google.com/store/apps/details?id=com.yazio.android — not readable (per yazio.md); not used.

## Navigation

- Bottom tab bar: names and count NOT confirmed. The tab list "Diary, Recipes, Profile" was only a guess in my own query; no source confirms it. [VERIFY]
- A "Diary tab" exists: help text says "Open your Diary tab ... choose the new meal category" to move an entry [S6, snippet]. Confirmed that a tab called Diary exists.
- Profile access: the Medium case study snippet says profile access moved from the bottom bar to the top bar, upper right corner [S7, snippet]. Date and whether this is the current app: [VERIFY].
- Settings (login data, calorie and macro goals, app features) are described in the tutorial [S5, snippet]; entry point (profile vs tab) [VERIFY].
- FAB / "+" button, drawer: not found. [VERIFY]
- Navigation complaints: reviewers report recent navigation changes and that the layout "no longer feels logical" [S10, snippet]; one reviewer says meals must now be opened to see their contents, where before they were shown on the page [S10, snippet]. User reports only.
- Main screen: help text calls the overview a "dashboard" showing consumed, remaining and burned calories during the day [S5, snippet, Russian-language page]. Whether Diary and Dashboard are one screen or two tabs: [VERIFY].
- Visual refresh: iOS 26 "Liquid Glass" support announced in release notes [S1].
- "Daily insights" (personalized daily tips) promoted as a banner/feature in the listing [S1]. Placement in the UI [VERIFY].

## Component inventory

Only components with a text source are listed as confirmed. Components common in calorie trackers but with no source are in "Not confirmed".

| Component | Where | Variants/states | Source |
| --- | --- | --- | --- |
| Meal sections in diary (meal categories) | Diary tab | Categories can be renamed and reordered (Pro); entries can be moved between categories; meals can be opened to see their contents | [S4][S6][S10] |
| Colour-coded diary values (red/green) | Diary | Help article "What do the red and green colors in my Diary mean"; meaning of the colours not read | https://help.yazio.com/hc/en-us/articles/360002407218-What-do-the-red-and-green-colors-in-my-Diary-mean (title only) |
| Calorie overview (consumed / remaining / burned) | Dashboard | Shape (ring vs bar vs number) [VERIFY] | [S5] |
| Water tracker | App; also in iOS widget | Reminders exist | [S1][S3] |
| Fasting timer | App; fasting widget mention | Plans 16:8, 5:2 etc. | [S1]; widget mention [S8] |
| Calendar/date navigation | Diary | Not confirmed [VERIFY] | — |
| Food search + barcode scanner | Logging flow | Barcode confirmed; search UI details [VERIFY] | [S1] |
| Portion size / unit picker | Entry edit | Help article exists: "How can I change portion sizes and units of measurement" | https://help.yazio.com/hc/en-us/articles/360000539077-How-can-I-change-portion-sizes-and-units-of-measurement (title only) |
| Edit-entry screen | Diary entry | Edit/delete entries; help articles exist | [S6] https://help.yazio.com/hc/ru/articles/360002407038-How-can-I-delete-entries-in-my-Diary (title only) |
| Favorites list | Logging | Delete a food favorite (help article) | https://help.yazio.com/hc/en-us/articles/208230949-How-can-I-delete-a-food-favorite (title only) |
| Meals (saved meals) | Logging | "What are meals" help article | https://help.yazio.com/hc/en-us/articles/360000620798-What-are-meals (title only) |
| "Diamond" feature | Unknown | Help article exists: "How does the diamond feature work"; purpose not read [VERIFY] | https://help.yazio.com/hc/en-us/articles/35433790313617-How-does-the-diamond-feature-work (title only) |
| Recipe cards + cooking mode | Recipes | Step-by-step cooking mode | [S1] |
| Grocery list | Recipes/plan | List UI [VERIFY] | [S1] |
| Charts / history insights | Insights | "Visual history insights"; long-term trends are Pro | [S1] |
| Paywall / Pro upsell | Pro features | Plan names "12 Months", "3 Months", "Semi-Annual", "YAZIO PRO" (store IAP names); paywall layout not seen [VERIFY] | [S1] |
| Ads | Free tier | Ad-free is Pro; placement not seen | [S1] |
| Promo banner | Listing / app | "Brand-new: Daily insights" banner on the store listing; in-app banner [VERIFY] | [S1] |
| Siri shortcut logging, Apple Watch complications | OS integrations | Log food, view reports from wrist | [S2][S3] |

## Customization

Confirmed:
- Pro feature "Customize your diary": arrange diary elements as preferred and rename meal categories [S4, snippet]. This is the only official layout-customization statement found. It is Pro-gated [S4, snippet].
- Per-entry move to another meal category is available from the Diary tab [S6, snippet]. Tier [VERIFY].
- A reviewer says renaming meal categories is not enough; they want to change meal types, icons and order. The developer replied the team would look at it [S10, snippet]. Inference: at that time, ordering and icons were not freely editable, or the reviewer was on Free. [VERIFY]

Not confirmed (empty answers are valid):
- Edit-mode entry (long press, "Edit" button, handles): not found.
- Hide/add dashboard cards or sections: not found.
- Resize cards: not found; no source suggests it.
- Limits (max items, fixed sections): not found.
- A feature-board request about moving weight tracking higher on the main dashboard [S9, snippet; exact title not read]. Inference: dashboard order of cards is not user-controllable, at least at the time of that request. Date unknown. [VERIFY]
- Whether "arrange diary elements" means meal sections only or also dashboard cards: [VERIFY]. Inference: it most likely means diary sections, since the same sentence mentions meal categories.

Overall: there is no evidence of a widget-style dashboard (add/resize/reorder) in YAZIO. Closest thing: Pro rename/reorder of diary elements.

## Home-screen widgets

- iOS: iPhone widgets show calories and nutrients "in real time" [S2]. Widget can be placed on the Home Screen or Today View to show daily calorie, nutrient and water intake [S3] (2018-era story, may be outdated, date [VERIFY]).
- iOS sizes: "Medium, Large" per a competitor table; widget shape is a bar-style progress indicator, not a ring; Lock Screen support "limited"; no StandBy, no interactive widgets, no water tracking or quick-log button [S8]. Competitor claims, low reliability. Small size absent from that table, [VERIFY].
- Fasting-timer widgets mentioned [S8] and in a 2020 iOS 14 roundup https://www.idropnews.com/apps/eager-to-check-out-some-new-widgets-here-are-14-apps-that-are-already-ready-for-ios-14/143248/5 (snippet: fasting countdown, water, steps, calories burned, recipe suggestions; date 2020).
- Android: no official page describing Android widgets found. Competitor claims "partial Material You support" and "Partial" resizing [S8].
- Configurability (choose metrics, theme): not found [VERIFY].
- Apple Watch complications: log food and view reports [S3].
- Quality reports: a user says widgets help log a meal quickly; others say widgets are broken or stuck loading, and the developer acknowledged widget loading issues [S10, snippet; App Store reviews, https://apps.apple.com/UA/app/id946099227].
- Free vs Pro for widgets: not found [VERIFY].

## Not confirmed

1. Bottom tab names, count and order; FAB; drawer. [VERIFY]
2. Dashboard vs Diary: one screen or two. Layout, card list, ring vs bar. [VERIFY]
3. Edit mode for the diary customization: entry, handles, limits. [VERIFY]
4. Dashboard card hide/add/resize. Nothing found.
5. Date picker, search bar, bottom sheets, modals, empty/loading/error states, paywall layout: no source read.
6. Current (2026) widget sizes and configurability, Android widgets, Pro gating of widgets.
7. Meaning of the "diamond" feature.
8. Medium case study content (403), help center full text (403), Google Play page (unreadable), feature-board entries (403).
9. Suggested next step: capture screenshots in-app (free + Pro account) or use the App Store screenshot images, which the fetch tool could not read as text.

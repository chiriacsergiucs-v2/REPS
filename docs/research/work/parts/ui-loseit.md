# Lose It! (FitNow) — UI components and home/dashboard customization

Accessed: 2026-12-18. Public sources only. Result: official help center and Google Play were not readable, so most UI detail is thin. Rule: confirmed = backed by a URL; unconfirmed = [VERIFY]. Inferences are labelled "inference". Feature research is not repeated (see `docs/research/competitor-research.md` ch. 9 and `docs/research/work/parts/lose-it.md`).

## Sources

- S1 App Store US listing, release notes (v18.6.701): https://apps.apple.com/us/app/lose-it-calorie-counter/id297368629 (fetched OK)
- S2 App Store reviews page: https://apps.apple.com/us/app/lose-it-calorie-counter/id297368629?see-all=reviews (seen in search snippets only)
- S3 Personal review blog with screenshot captions (Lemon8, single user, not official): https://www.lemon8-app.com/experience/lose-it-app-food-log-screen?region=us
- S4 Best Nutrition Apps review: https://best-nutrition-apps.com/reviews/lose-it/
- S5 Amy Food Journal review: https://www.amyfoodjournal.com/blog/lose-it-app-review
- S6 Trustpilot reviews of loseit.com (user opinions, Dec 2025 to Aug 2026): https://www.trustpilot.com/review/www.loseit.com
- S7 Search-engine snippet of a LinkedIn profile of a person claiming a Home screen redesign (author unverified, undated; page itself returned HTTP 999): https://cy.linkedin.com/in/sergeyshevch
- S8 2014 app update news (v6.0, "My Day" with calorie dial; outdated): https://appadvice.com/appnn/2014/12/lose-it-weight-loss-app-updated-to-version-6-0-with-new-design-and-features (search snippet only, not opened)
- Not readable: help center https://loseit.zendesk.com/hc/en-us (HTTP 403 for search pages); help.loseit.com (fetch blocked); Google Play listing (content truncated); loseit.com (domain not accessible to search tool).
- Only one help-center page appeared in search: https://loseit.zendesk.com/hc/en-us/articles/47773393810196-Resolving-App-Performance-Issues. It is not about UI or widgets. Not opened by me; known from a search summary only.

## Navigation

- Bottom tab bar: names, number and order of tabs are NOT confirmed. Candidate tabs from sources: a "Log" tab where the user taps "+" to add food (search-engine summary of a third-party guide, source page not opened [VERIFY]); a "social tab" mentioned in a user review [S2, via search snippet]. Searches for "Goals" and "Me" tab labels found nothing. [VERIFY]
- Quick-action menu: a screenshot caption in S3 lists these actions: "record weight, log exercise, log food, scan barcodes, edit the home screen, share the app, and require Face ID." The caption does not say how the menu is opened (FAB, "+", or other) [S3]. How to open it: [VERIFY].
- Top bar, drawer: not confirmed. [VERIFY]
- Main screen: a day view with a summary header and meals below. Header shows "Budget, Food, Exercise, Net, and Under"; meals are "Breakfast, Lunch, Dinner" (snacks sometimes added), each with "suggested calories" [S3]. Single-blogger source.
- Home screen redesign (date unknown, probably 2025): S7 snippet says the new Home screen shows the day's average Nutrition Score, logged meals, a log-meals button and the user's place in the eating or fasting window; initially English iOS only [S7]. Authorship and date unverified [VERIFY].
- A circle showing "only your calories and up to three nutrients for the day" replaced the old header, per a Dec 2025 user review [S6]. Weekly summary "seems to be gone" per the same reviewer [S6]. User opinion, not a vendor statement.
- Older history: v6.0 (2014) redesigned "My Day" with a calorie dial [S8, snippet]. Outdated.

## Component inventory

| component | where | variants/states | source |
|---|---|---|---|
| Daily summary header (Budget / Food / Exercise / Net / Under) | Top of the log/day screen | Five values; "Under" treated as the day's score by the reviewer. Example budgets 1,413 / 1,561 / 1,663 | S3 |
| Calorie budget bar | Daily view | "Simple bar that shrinks as you log food"; shows remaining calories, not a deficit. Not confirmed to be a ring | S4 |
| Calories + up to 3 nutrients circle (new header) | Top of the new layout | Circle with calories and up to three nutrients; users complain that more than three macros cannot be seen | S6 |
| Meal sections (Breakfast/Lunch/Dinner/Snacks) | Day log | Each shows suggested calories; meal names customizable per App Store text (meal planning "customize your meal names and snacks") (search summary of S1/listings [VERIFY]) | S3 |
| Home screen cards: Nutrition Score, logged meals, log-meals button, eating/fasting window | New Home screen | Single claim from an unverified source | S7 [VERIFY] |
| Food search + recent foods list | Add-food flow | "Recent foods prominently displayed"; search then pick entry, set serving size, confirm | S4, S5 |
| Barcode scanner | Add-food flow | Premium per store listing; "Moving to Premium; varies by account" per S5 | S1, S5 |
| Photo logging, voice logging entries | Add-food flow | Premium | S1 |
| Restaurant food search | Add-food flow | Present | S3 |
| Quick-action menu | Not located | See Navigation | S3 |
| Weight logging with progress view | Progress/weight screen | Trend line and milestones | S3 |
| Charts / reports | Not located | "Clean charts"; Premium adds "advanced reports" | S4 |
| Fasting timer | Fasting feature | Example 16-hour fast; Premium | S3, S1 |
| Nutrient targets list | Settings/targets | Protein, carbs, fat, fiber, sugar, sodium; example 80 g protein | S3 |
| Streaks / achievements | Not located | Present; location unknown | S3, S2 |
| "Done Logging" button | Logging flow | A reviewer says it moved to the middle of the screen in the update | S6 |
| Paywall / upsell | Not located | Premium auto-renewing subscription; ads in free tier per Google Play snippet in earlier research | S5, lose-it.md |
| Date picker, bottom sheets/modals, empty/loading/error states | — | Not found in any source | [VERIFY] |

## Customization

- Evidence of an "edit the home screen" action exists in one screenshot caption of a personal blog [S3]. Entry point, handles, list of cards, limits and free vs Premium gate: not found. [VERIFY]
- Reordering, hiding, adding or resizing dashboard cards: no source confirms any of these. A search for such features (reorder cards, customize dashboard) found nothing for Lose It! [search of 2026-12-18].
- A reviewer rates the app "Limited personalization compared to adaptive apps like MacroFactor" [S4]. Does not say what is customizable.
- User complaints say the macros shown on the header are capped at three [S6]. Inference: this suggests the header is not freely configurable beyond a limited choice, but no source states how nutrients are chosen.
- A reviewer wish (Dec 2024) to reorder items within a meal implies that was not supported then [S2, via search summary, review text not opened [VERIFY]].
- Nutrient goals are a Premium feature per S4 ("nutrient goals"); this is a goal setting, not dashboard layout.
- Face ID lock appears in the same menu as home screen editing [S3].

## Home-screen widgets (iOS / Android)

- Not found. The App Store text fetched (S1) mentions no widget; searches of the help center and web for Lose It! iOS or Android widgets returned nothing. [VERIFY]
- S1 does list Siri suggestions on the lock screen per a search summary [VERIFY]; Apple Watch, Mac and Vision builds exist per the earlier research.
- Sizes, content and configurability of any widget: not confirmed. [VERIFY]

## Not confirmed

1. Tab names, count and order of the bottom navigation (both platforms). [VERIFY]
2. How the quick-action menu is opened and what the "edit the home screen" action does. [VERIFY]
3. Whether the home screen is customizable at all (reorder/hide/add/resize), and whether it is Premium-gated. [VERIFY]
4. Date and rollout of the new Home screen / circle header, and whether Android has it. [VERIFY]
5. Existence and specs of OS home-screen/lock-screen widgets. [VERIFY]
6. Date picker, sheets/modals, empty/loading/error states, paywall placements. [VERIFY]
7. Official help-center articles (blocked with 403) and Google Play screenshots (truncated). Needs a hands-on session or screenshots.
8. S3, S6, S7 are single-person or unverified sources; treat all claims drawn from them as weak.

Counts: confirmed (with URL, incl. weak single-source) 17; [VERIFY] 22 (approx., see list above).

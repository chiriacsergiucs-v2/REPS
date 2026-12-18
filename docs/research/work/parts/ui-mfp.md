# MyFitnessPal (MFP): UI components and home/dashboard customization

Accessed: 2026-12-18. Scope: UI of the main screens and dashboard customization. Feature research is not repeated (see competitor-research.md ch. 7 and myfitnesspal.md).

**Evidence quality warning.** Direct fetches of MFP help-center, MFP blog and Apple App Store pages failed (HTTP 403/429), and the Wayback Machine is blocked in this environment. Statements attributed to official help-center pages come from search-engine summaries of those pages, not from reading the pages themselves. They are marked "(via search summary)". Nothing here was verified in the live app, and no screenshots were seen. Rule: items with a URL are sourced; items tagged [VERIFY] are unconfirmed; "inference" is my reasoning.

## Sources

| ID | URL | Type | How read |
|---|---|---|---|
| S1 | https://support.myfitnesspal.com/hc/en-us/articles/39985611667341-Your-Today-tab | MFP help: Today tab / FAQ (title varies: "Introducing the brand new Today tab") | 403 on fetch; search summary only |
| S2 | https://support.myfitnesspal.com/hc/en-us/articles/45246617814669-Introducing-Progress-Overview-Your-Progress-Personalized | MFP help: Progress Overview | 403; search summary only |
| S3 | https://support.myfitnesspal.com/hc/en-us/articles/360032272532-Customize-your-Nutrient-Dashboard-with-MyFitnessPal-Premium | MFP help: Customize Nutrient Dashboard | 403; search summary only |
| S4 | https://support.myfitnesspal.com/hc/en-us/articles/6886354417165-How-to-add-a-Widget-to-mobile-Home-Screen | MFP help: widgets | 403; search summary only |
| S5 | https://support.myfitnesspal.com/hc/en-us/articles/360032271112-How-do-I-install-Android-MyFitnessPal-Widget | MFP help: Android widget | 403; search summary only |
| S6 | https://prnewswire.com/news-releases/myfitnesspal-launches-new-customizable-dashboard-for-an-instant-snapshot-of-what-matters-most-301830189.html | MFP press release, 2023-05-22 | Read |
| S7 | https://www.mycallie.app/en/blog/myfitnesspal-new-update-today-screen | Competitor blog (Callie) summarizing S1 | Read; secondary |
| S8 | https://piunikaweb.com/2026/04/24/myfitnesspal-new-update-complaints/ | News, 2026-04-24 | Read; secondary |
| S9 | https://mwm.ai/articles/app-updates/myfitnesspal-v26-16-0-replaces-diary-with-new-ui-sparking-rating-drop-in-april-2026 | Market intelligence, v26.16.0 | Only seen in search results (fetch of an older URL returned 410); snippet-level |
| S10 | https://www.gholami.design/projects/mfp-all/ | Designer's case study "Navigation and Product Improvements" (undated; claims it shipped) | Read; secondary |
| S11 | https://blog.myfitnesspal.com/myfitnesspal-today-screen-progress-tab-update/ | MFP blog: Today screen & Progress tab | 403; title/snippet only |
| S12 | https://blog.myfitnesspal.com/reasons-youll-love-your-new-dashboard/ and https://blog.myfitnesspal.com/coming-soon-to-your-apps-home-screen/ | MFP blog: 2023 Dashboard | 403; title/snippet only |
| S13 | https://community.myfitnesspal.com/en/discussion/10959834/tip-tuesday-add-a-widget-for-quick-tracking | MFP community "Tip Tuesday: widget" | Title only (body not returned) |
| S14 | https://nutrola.app/en/blog/best-calorie-tracking-app-with-home-screen-widgets-2026 | Competitor blog (biased) | Search snippet only |
| S15 | https://ntro.it.com/how-to-edit-myfitnesspal-dashboard-for-optimal-tracking | Third-party how-to (unofficial) | Search snippet only |

## Navigation

Context: the layout changed in 2026. Everything below describes the post-redesign app unless marked "old".

- **Redesign scope:** The Diary tab was replaced by a "Today" screen that is the new home screen [S8][S7]. It applies to app version 26.16.0 and later, English language, in US, UK, IE, CA, AU, NZ [S2 via search summary][S7]. Announced 2026-02-20 [S1 via search summary, per a search result that dates a blog post]. The FAQ was updated 2026-04-24 [S1 via search summary].
- **Bottom navigation bar (confirmed items):**
  - "Today" button in bottom navigation [S1 via search summary].
  - "Progress" tab with its icon at the bottom of the screen [S2 via search summary].
  - "More" menu (•••) at the bottom. If it is not visible, use the profile icon at the top right of the Today tab [S3 via search summary].
  - Plans tab, for Premium+ users: in the bottom bar to the left of the plus (+) button; Progress to the right of the plus button. This comes from one search summary of the help center [S1 via search summary]. A second search summary found no "Plans" tab [VERIFY].
  - Order, labels and exact count of tabs: not confirmed [VERIFY]. A plausible bar from the evidence is Today, Plans (Premium+), +, Progress, More (inference).
- **Floating action / center button:** a blue "plus" button starts logging [S7]. Whether it is a centered bar item or a floating button over content: [VERIFY]. Because the help center places Plans and Progress either side of it, it is probably a center item in the bar (inference).
- **Top bar:** a profile icon at top right of the Today tab [S3 via search summary]. Other top-bar items: [VERIFY].
- **Drawer:** none found. "More" is a bottom-bar item [S3 via search summary].
- **Old navigation (pre-2026):** a designer case study states MFP reorganized around four destinations (Home, Diary, Progress, Me) with a bottom bar [S10]. Date and whether this matches any shipped version: not stated [VERIFY]. A 2023 blog says the old home screen stayed reachable via a "Newsfeed" icon at the bottom while the new Dashboard rolled out gradually [S12, search summary].
- **Reception:** users complain about extra taps and the diary being buried behind "View All" [S8]; a rating drop is reported in [S9] (figures unverified [VERIFY]). MFP says there is no option to revert and calls Today "the path forward" [S8][S7].

### Main screen: Today (v26.16.0+)

Top to bottom, as summarized from the help FAQ [S7] (secondary, not seen in the live app):
1. Food-logging streak counter at the top. Streaks cannot be hidden [S7].
2. Calories consumed and remaining, plus a macro summary [S7]. Tapping the Calories or Macros cards opens pie charts [S7].
3. Meals (Breakfast, Lunch, other meals), each with a Log button; a "View All" button above the meals opens a single list of everything logged that day [S7]. Diary entries appear as large cards [S8].
4. "Healthy Habits" section: water, exercise, steps [S7][S1 via search summary].
5. Latest weight at the bottom [S7].
6. Blue plus button to start logging [S7].
- Macro card has swipeable views ("tap the arrows on your macro card to move through your views") [S3 via search summary].
- Other items named in news coverage: meal-planning shortcuts and a Premium AI coach [S8]. Placement: [VERIFY].
- Hint: the FAQ says many features moved but remain reachable by scrolling the Today tab [search result snippet of S1; not read in full] [VERIFY].

### Progress tab

- Opens a weekly "Overview" snapshot built from logged data [S2 via search summary].
- Contents: calories vs goal, a weight trend chart, macros vs targets [S2 via search summary]. Macro tips are Premium/Premium+ only [S2 via search summary].
- Also holds nutrient and calorie views by day or week, and "custom nutrients" moved here [S7].

## Component inventory

Only components named in sources are listed. "Variants/states seen" is limited to what sources state; no screenshots were inspected.

| Component | Where | Variants / states | Source |
|---|---|---|---|
| Bottom navigation bar | Global | Items: Today, Progress, More (confirmed); Plans (Premium+, one source); center plus button | [S1][S2][S3 via search summaries] |
| Add/log button (plus) | Bar or Today | Blue plus; opens logging | [S7] |
| Top-right profile icon | Today | Fallback entry to More menu | [S3 via search summary] |
| Summary card: Calories | Today | Consumed + remaining; tappable, opens pie chart | [S7] |
| Macro card (carousel) | Today | Free: macros as % of calories. Premium/Premium+: grams consumed, grams remaining, or percent; plus one extra view (Heart Healthy or Carb Conscious); arrows to move between views | [S7][S3 via search summary] |
| Pie chart | Calories / Macros detail | Opened by tapping the cards | [S7] |
| Streak counter | Top of Today | Not hideable | [S7] |
| Meal sections / meal cards | Today | Breakfast, Lunch, others, each with Log button; large card style | [S7][S8] |
| "View All" button + full-day list | Today > meals | Opens list of the day's logged foods | [S7] |
| Meal three-dot menu | Meal card | Copy whole meal into another meal (items and whole days cannot be copied) | [S7] |
| Swipe-to-repeat | Below meal name | Swipe brings forward foods last logged in that meal | [S7] |
| Healthy Habits section | Today | Water, exercise, steps | [S7][S1 via search summary] |
| Weight entry/summary | Today bottom | Latest weight | [S7] |
| Weight trend chart | Progress > Overview | Line chart (chart type is inference from "trend chart") | [S2 via search summary] |
| Calories-vs-goal and macros-vs-targets views | Progress > Overview | Visual form (bars/rings): [VERIFY] | [S2 via search summary] |
| Search bar | Log flow | Quick Add sits below the search bar | [S7] |
| Quick Add | Log flow | One screen deeper than before | [S7] |
| Nutrient goal cards (old dashboard, 2023) | Old Dashboard | 16 card options; two custom goals highlighted; Premium | [S6] |
| "Edit" button | Old Dashboard top right | Opens card options (2023) | [S6] |
| Settings list: Diary Settings > Customize Nutrient Dashboard | More > Settings | 3 choices: Macros-focused, Macros + Heart Healthy, Macros + Carb Conscious | [S3 via search summary] |
| Premium upsell/paywall banners | Various | Premium AI coach and Premium macro views are gated; banner form: [VERIFY] | [S8][S3] |
| Date picker | Today/Diary | [VERIFY] (not found in 2026 sources) | n/a |
| Modals/bottom sheets | Logging | [VERIFY] | n/a |
| Empty/loading/error states | Any | [VERIFY] (none found) | n/a |
| Text inputs, toggles | Settings, logging | [VERIFY] | n/a |
| Progress bars | Diary/Today | [VERIFY]. The old iOS/Android diary showed "calories remaining" math and not a bar [VERIFY] | n/a |

## Customization

### Today tab (2026): what is configurable

Confirmed (secondary, via help-center summaries):
- **Macro card display:** Premium/Premium+ choose grams consumed, grams remaining, or percentage; free users see percentage only [S7].
- **Nutrient Dashboard view:** More (•••) > Settings > Diary Settings > Customize Nutrient Dashboard; choose Macros-focused, Macros + Heart Healthy (adds saturated fat, sodium, fiber) or Macros + Carb Conscious (adds carbs, sugar, fiber). This adds a fourth view to the macro card; Premium/Premium+ only [S3 via search summary].
- The pre-2026 "custom nutrients" option was retired with the old dashboard; the help text points to Progress or Nutrition > Nutrients [S3 via search summary][S7].
- **Not configurable (per sources):** streaks cannot be hidden [S7]; no way to return to the old layout [S7][S8].

**Reordering, hiding, adding or resizing Today sections/cards: not found.** No source describes edit mode, drag handles, resize, or hide for the 2026 Today tab. The April 2026 article lists no customization options [S8]. Treat as "not available" in public docs, not as confirmed absent from the app [VERIFY in app].

### Old Dashboard (2023 to early 2026)

- Launched 2023-05-22 for Premium members: "add and highlight two custom goals" as nutrient goal cards; 16 card options (7 named: carbohydrate, fat, potassium, protein, monounsaturated fat, saturated fat, trans fat) [S6].
- Entry: an "Edit" button at the top right of the dashboard screen [S6].
- A third-party guide says Premium users can tap Edit (top right) to select and reorder nutrient cards [S15, unofficial, snippet]. Reorder is not in the press release [S6]. Reorder: [VERIFY].
- Limits: press release says two custom goals [S6]; an older help article reportedly allowed up to three nutrients plus calories remaining [search snippet, source unread] [VERIFY].
- Web: a "Custom Summary" under the macro card lets users pick 3 nutrients via "Change Nutrients" [S3 via search summary].
- Free vs premium: nutrient cards are Premium [S6]. Free users saw a fixed dashboard [inference].
- Card resizing: no evidence ever existed [VERIFY].

### Takeaway for a widget-style dashboard (inference)

MFP does not offer an Android-style editable home dashboard in its main app: the 2026 redesign moved toward a fixed, opinionated Today layout with a handful of display toggles, gated by Premium. The only drag/reorder claim is an unofficial source for the older Dashboard.

## Home-screen widgets (OS)

All via search summaries of help pages [S4][S5] unless stated.

| Platform | Widget | Content / config | Requirements |
|---|---|---|---|
| Android | Single widget, added from the Android widget menu | Can show Calories Consumed and/or Macros Consumed (user selects) | App 22.11.0+. Resizing needs Android 13 or later: touch and hold, drag highlighted handles (one summary said Android 12; two summaries conflict [VERIFY]) |
| iOS | Today's Calories | Content: calories (details [VERIFY]) | App 22.11.0+ |
| iOS | Today's Macros | Content: macros (details [VERIFY]) | App 22.11.0+ |
| iOS | Water (interactive) | Log water from the widget; entries show in the diary | iOS 18 or later per support page summary (one earlier summary said iOS 17; conflict [VERIFY]) |

- Widget **sizes** (small/medium/large, grid spans): not found [VERIFY].
- Lock Screen widgets on iOS: claimed by a competitor blog [S14, snippet]; not in the help summary [VERIFY].
- Android Material You theming absent: claimed by a competitor blog [S14, snippet] [VERIFY].
- A community thread titled "Where has the iOS widget gone?" exists [https://community.myfitnesspal.com/en/discussion/10863145/where-has-the-ios-widget-gone] (title only; reason unknown [VERIFY]). A community "Tip Tuesday: Add a Widget for Quick Tracking" exists [S13] (body not read).
- Wear OS app exists [https://support.myfitnesspal.com/hc/en-us/articles/4407940713869-How-to-use-the-MyFitnessPal-Wear-OS-app] (title only; out of scope).
- Free vs Premium gate for widgets: not found [VERIFY].
- Widget count: iOS 3 types plus 1 Android type, from summaries only.

## Not confirmed

1. Full 2026 bottom-bar composition and order; whether Plans is shown to non-Premium+ users; whether the plus is a bar item or floating [VERIFY].
2. Any edit mode (drag handles, hide, resize, add) on Today in 2026: nothing found [VERIFY in app].
3. Visual component specs: ring vs bar for calories, card style, colors, typography, spacing. No screenshots were inspected (App Store page returned 429; help and blog pages returned 403).
4. Date picker, search UI details, sheets/modals, empty/loading/error states, paywall banner layouts: not found in public text.
5. Android navigation differences vs iOS (Material components): only a designer's claim that Android was aligned with Material Design [S10], undated [VERIFY].
6. Widget sizes, OS grid spans, tier gating, refresh behavior.
7. Primary-source reading of S1 to S5 and S11/S12: pages could not be fetched directly. Re-read them in a browser to upgrade the "via search summary" items.
8. Rating-drop figures in [S9] (unverified, snippet-level).

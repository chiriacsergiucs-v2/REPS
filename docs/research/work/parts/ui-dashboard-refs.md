# UI dashboard references: customizable widget dashboards

Accessed: 2026-12-18. Method: official docs fetched live; npm registry JSON for library facts. Facts end with a source in brackets or are tagged [VERIFY]. "Inference" marks my own reasoning, not a sourced fact.

## Sources

- S1 Android widget sizing and responsive layouts: https://developer.android.com/develop/ui/views/appwidgets/layouts
- S2 AppWidgetProviderInfo reference: https://developer.android.com/reference/android/appwidget/AppWidgetProviderInfo
- S3 Glance widget configuration: https://developer.android.com/develop/ui/compose/glance/configuration
- S4 Android widget design, sizing: https://developer.android.com/design/ui/mobile/guides/widgets/sizing
- S5 Apple WidgetFamily (via developer.apple.com JSON API): https://developer.apple.com/documentation/widgetkit/widgetfamily
- S6 Apple HIG Widgets (via JSON API): https://developer.apple.com/design/human-interface-guidelines/widgets
- S7 Apple, Making a configurable widget: https://developer.apple.com/documentation/widgetkit/making-a-configurable-widget
- S8 iPhone User Guide, widgets: https://support.apple.com/guide/iphone/add-edit-and-remove-widgets-iphb8f1bf206/ios
- S9 Apple Support, widget stacks: https://support.apple.com/en-us/118610
- S10 iPhone User Guide, Health Summary pinning: https://support.apple.com/guide/iphone/view-your-health-data-iphe3d379c32/ios
- S11 Samsung Health, manage trackers: https://www.samsung.com/us/support/answer/ANS10001351/
- S12 Notion columns: https://www.notion.com/help/columns-headings-and-dividers
- S13 Grafana create dashboard: https://grafana.com/docs/grafana/latest/visualizations/dashboards/build-dashboards/create-dashboard/
- S14 Grafana JSON model: https://grafana.com/docs/grafana/latest/visualizations/dashboards/build-dashboards/view-dashboard-json-model.md
- S15 Home Assistant sections view: https://www.home-assistant.io/dashboards/sections/
- S16 Home Assistant cards: https://www.home-assistant.io/dashboards/cards/
- S17 WCAG 2.2 Understanding 2.5.7: https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html
- S18 dnd-kit accessibility: https://dndkit.com/guides/accessibility
- S19 dnd-kit keyboard sensor: https://dndkit.com/api-documentation/sensors/keyboard
- S20 dnd-kit touch sensor: https://dndkit.com/api-documentation/sensors/touch
- S21 reanimated-dnd accessibility guide: https://reanimated-dnd-docs.vercel.app/docs/guides/accessibility
- S22 npm registry, e.g. https://registry.npmjs.org/react-grid-layout (one JSON per package; URLs in the Libraries table)
- S23 react-native-sortables README: https://raw.githubusercontent.com/MatiPl01/react-native-sortables/main/README.md

## Reference comparison (table)

| Reference | Grid model | Size options | Resize | Edit mode | Per-widget config | Non-drag reorder |
|---|---|---|---|---|---|---|
| Android home screen | Launcher grid of cells; phones often 5x4, tablets larger [S1] | Per widget: default `targetCellWidth/Height`, min/max resize in dp; `resizeMode` none, horizontal, vertical or both [S1][S2] | By launcher handles (user-side flow) [VERIFY] | Launcher-owned [VERIFY] | Optional configure activity; Reconfigure on long-press [S3] | [VERIFY] |
| iOS home screen | Fixed system families, no free resize [S5][S6] | systemSmall, Medium, Large; ExtraLarge on iPad only [S6] | None: user picks a size when adding [S8] | Touch and hold background until icons jiggle, tap Edit [S8] | Edit Widget / Edit Stack, options from App Intents [S7][S8] | [VERIFY] |
| Apple Health Summary | Vertical list of pinned categories [S10] | n/a | n/a | Summary > Edit next to Pinned [S10] | Pin / unpin per category [S10] | Drag handle only is documented [S10] |
| Samsung Health Home | List of trackers [S11] | n/a | n/a | Swipe up, tap Edit home [S11] | Add via plus, remove via red minus [S11] | Touch-and-hold drag documented; no alternative [S11] |
| Notion | Free columns by dropping a block beside another [S12] | Column width by dragging shared edge [S12] | Drag edge [S12] | Always on, via the drag handle [S12] | n/a | Slash commands for columns [VERIFY, from 2022 release note seen in search snippet only] |
| Grafana | 24 columns, row unit 30 px [S14] | Custom layout: any w 1 to 24; Auto grid: uniform, max 10 columns [S13][S14] | Drag lower-right corner [S13] | Mode drop-down: Editing / Viewing [S13] | Per-panel editor [VERIFY] | Not documented on pages fetched [VERIFY] |
| Home Assistant sections | Sections on a grid; `max_columns` default 4; phones stack [S15] | Card size such as "6 columns x 2 rows", changed by grid size picker [S16] | Layout tab, grid size picker [S16] | Edit button, top right [S15] | Config, Visibility, Layout tabs [S16] | Touch: hold card, then move; no alternative documented [S15] |

## Android

- Grid: the home screen is a grid of cells that "can vary by device"; many handsets offer 5x4 [S1]. Cell size on a Pixel 4 portrait: n cells wide = (73n - 16) dp; m cells tall = (118m - 16) dp [S1]. Landscape: (142n - 15) x (66m - 15) [S1]. The page says the table is a rough estimate from one device [S1].
- Widget size options: `targetCellWidth` / `targetCellHeight` give the default size in cells (API 31+); if set they replace `minWidth` / `minHeight` [S1][S2]. `minResizeWidth/Height` and `maxResizeWidth/Height` bound resizing [S1]. A widget "can be larger than" maxResize values in some cases [S1].
- `resizeMode` values: RESIZE_NONE, RESIZE_HORIZONTAL, RESIZE_VERTICAL, RESIZE_BOTH [S2].
- Responsive layouts (API 31+): the app supplies a small map of `SizeF` to `RemoteViews`, each valid for a size range; this avoids waking the app on each size change [S1]. Alternative: exact layouts via `onAppWidgetOptionsChanged` and `OPTION_APPWIDGET_SIZES`, which depends on the launcher and may be empty [S1].
- Material guidance: design adaptive widgets with breakpoints, not fixed sizes; the widget must fill its grid bounds edge to edge, because misalignment is a main reason users remove widgets [S4].
- Per-widget configuration: a configure activity is declared with `android:configure` and launched by the host with `ACTION_APPWIDGET_CONFIGURE`; by default only once, right after adding [S3]. Cancel flow: set `RESULT_CANCELED` first, so the host does not add the widget if the user backs out; end with `RESULT_OK` plus the widget id [S3]. Android 12+ flags: `reconfigurable` (long-press, Reconfigure button) and `configuration_optional` (skip first-time setup, use defaults) [S3][S2].
- Persistence: the widget id is the key; the configure activity writes choices to storage such as DataStore or a database [S3].
- Add/remove, drag and resize gestures, edit-mode entry: the pages fetched cover developer APIs only, not the launcher's user flow [VERIFY].
- Accessibility alternative to drag: not found in fetched pages [VERIFY].
- Inference: the "provider declares min/default/max, host owns the grid" split fits a widget registry for Ritm: each widget type declares default span, min span, max span and allowed resize axes.

## iOS

- Families: system small, medium, large, extra large, extra large portrait; accessory circular, corner, rectangular, inline [S5]. On iPhone, extra large is not supported; extra large portrait is visionOS-only per the HIG table [S6].
- Sizes are chosen by the user from the widget gallery: "swipe through the size and style options", tap Add Widget [S8]. Apple says widget sizes "may vary across devices" and content should be flexible, avoiding fixed values [S5].
- HIG: offer multiple sizes when it adds value; do not just enlarge a small widget's content to fill a larger area [S6].
- Edit mode entry: touch and hold the Home Screen background until apps jiggle, tap the add control, then Add Widget; move the widget while jiggling, then tap Done [S8]. App icon can become a widget through the icon's pop-up menu [S8].
- Per-widget configuration: touch and hold the widget, tap Edit Widget (or Edit Stack) [S8]. Developer side: `AppIntentConfiguration` with a `WidgetConfigurationIntent`; parameters render the editing UI automatically (String shows text entry, Int shows number pad, AppEnum shows a list); parameter order sets the order in the editor [S7]. Nonoptional parameters need defaults [S7]. Before iOS 17 SiriKit Intents were used [S7].
- Stacks: drag a widget onto another; up to 10 widgets; Edit Stack allows drag reorder and Smart Rotate on/off; iOS 14+ [S9]. In a Smart Stack you can reorder by dragging, drag a widget out to the Home Screen, or remove via the corner control [S8].
- HIG advice on configuration: choose between auto-displayed content and user customization; example: Stocks needs selection, Podcasts auto-shows recent content [S6].
- Interactivity: tapping items inside widgets can complete tasks without opening the app (Reminders, Podcasts examples) [S8].
- Persistence: handled by the OS; app-side data is the intent parameters [S7]. Storage details [VERIFY].
- Accessibility: HIG says to avoid rasterized text so VoiceOver can speak the content [S6]. Non-drag way to move widgets: [VERIFY].

## Others

- Apple Health Summary: Summary > Edit next to Pinned; pin and unpin per category; reorder by dragging the reorder control; finish with Done-style control [S10]. Also "Pin to Summary" from a category screen (search snippet of Apple Support; [VERIFY] exact wording). A second list, Quick Log, is editable the same way on iOS 27.3+ [S10].
- Samsung Health: Home tab, Favorite category, swipe up, Edit home; touch and hold then drag to move; red minus to remove; plus Add to add; Back to finish [S11]. Separate "Rearrange Home categories" action [S11].
- Google Fit home customization: not found in sources I fetched [VERIFY].
- Notion: the six-dot handle "is your handle for drag and drop"; blue guides show the drop position; dropping beside a block makes a column; drop full-width to remove columns; an empty column is deleted through the handle menu [S12]. Mobile apps do not support multiple columns (FAQ on that page) [S12]. Inference: a dense drag-column layout was judged unworkable on phones, a useful signal for Ritm's phone-first dashboard.
- Grafana: width divided into 24 columns, w is 1 to 24, each height unit is 30 px, and gravity is vertical (panels move up into empty space) [S14]. Layout types: Custom (position and size each panel) and Auto grid (uniform, max 10 columns, no manual sizing) [S13]. Resize by dragging the lower-right corner; move by dragging the title; Save with optional change note [S13]. Edit mode: dashboard mode drop-down Editing / Viewing [S13]. Persistence: a JSON model with `gridPos` {x, y, w, h} per panel [S14]. Mobile or keyboard behaviour: [VERIFY].
- Home Assistant sections view: sections on a grid; `max_columns` default 4; phones stack sections [S15]. Edit button top right; Add card inside a section; hold and move to drag cards [S15]. Per-card Layout tab sets grid size (example "6 columns x 2 rows", precise mode, fit height, full width) [S16]. Config tab has live preview; Visibility tab has conditions (user, screen, time, entity state) [S16]. Sections can be Manual, Automatic or pasted [S15]. Inference: Visibility conditions are a candidate pattern for "show widget only when..." in Ritm.
- Persistence in HA (YAML or UI config) beyond `column_span` and `max_columns`: [VERIFY].

## Libraries (table)

Registry data from https://registry.npmjs.org/<package> on 2026-12-18. GitHub star counts: not retrievable, GitHub API access was denied in this session [VERIFY].

| Library | Target | Latest (registry) | Licence | What it does | Keyboard / screen reader (documented) | Mobile touch notes |
|---|---|---|---|---|---|---|
| react-grid-layout | React web | 3.1.0, 2026-12-17 | MIT | Draggable, resizable grid; responsive breakpoints; layout serialization; static items; add/remove [S22] | README has no mention of keyboard or accessibility (0 matches); only `aria-*` on placeholder props [S22] | v3 notes touch tracking and `touchcancel` fixes [S22]; real-device limits [VERIFY] |
| gridstack | Web, wrappers for Angular, React, Vue | 14.1.1, 2026-11-17 | MIT | Dashboard grid, drag, resize, multi-column responsive, no dependencies [S22] | README: no keyboard or accessibility mentions (0 matches) [S22] | "v6+ now support mobile out of the box" with native touch events [S22] |
| @dnd-kit/core | React web | 6.3.1, 2024-12-05 | MIT | Drag and drop primitives [S22] | Keyboard sensor on by default: Space/Enter pick up and drop, Esc cancel, arrows move 25 px [S18][S19]; off-screen instructions and live announcements; `role="button"`, `aria-roledescription="draggable"` [S18] | Touch sensor: delay or distance, with tolerance; recommends `touch-action` (usually `manipulation`) [S20] |
| @dnd-kit/sortable | React web | 10.0.0, 2024-12-04 | MIT | Sortable lists and grids on top of core [S22] | Inherits core [S18] | As core |
| @dnd-kit/react (new API) | React 18/19 | 0.5.4, 2026-12-12 (0.x) | MIT | Rewrite of dnd-kit [S22] | Docs not checked [VERIFY] | [VERIFY] |
| react-native-reanimated-dnd | React Native, Expo | 2.0.0, 2026-03-16 | MIT | Draggable, droppable, sortable lists, 2D sortable grids [S22] | Guide: set accessibility label/hint/role; provide up/down buttons or a "Move to..." menu; admits full screen reader support for drag is "complex" [S21] | Needs Reanimated >=4.2, Gesture Handler >=2.28, RN >=0.80 (peer deps) [S22] |
| react-native-sortables | React Native, Expo | 1.10.1, 2026-09-26 | MIT | Sortable Grid and Flex, mixed item sizes, auto-scroll, haptics [S23] | README: not mentioned [VERIFY] | Built on Reanimated and Gesture Handler; Expo compatible [S23] |
| react-native-draggable-flatlist | React Native | 4.0.3, 2025-05-06 | MIT | Reorderable FlatList [S22] | README: 0 accessibility matches [S22] | Last release about 7 months before access date (registry date) [S22] |
| react-native-draglist | React Native | 3.11.0, 2026-07-28 | MIT | Draggable list [S22] | Not checked [VERIFY] | Not checked [VERIFY] |

- Licences: all listed packages report MIT in the registry [S22]. MIT permits use in closed-source commercial software with the notice retained; that is general licence knowledge, not from a fetched page [VERIFY with legal].
- Gap (inference from the docs read): none of the React Native entries documents resizing a widget across grid cells; only reordering. react-grid-layout and gridstack document resize but target the web. A cross-platform dashboard would need a shared layout model (x, y, w, h) with platform-specific renderers.
- Inference: `react-grid-layout` has no documented keyboard path; pairing it with explicit "Move" and "Resize" buttons covers WCAG 2.5.7 and keyboard in one control set.

## Accessibility

- WCAG 2.2 SC 2.5.7 Dragging Movements, Level AA: "All functionality that uses a dragging movement for operation can be achieved by a single pointer without dragging." Exceptions: dragging is essential, or the user agent controls it and the author has not changed it [S17].
- Compliant patterns listed by W3C: sortable list with up/down buttons after selecting an item; task board with a pop-up menu to move items between columns; slider that also responds to a click on the track [S17].
- Keyboard support does not satisfy 2.5.7 by itself unless the keyboard path also offers pointer-activated controls; keyboard is separate (2.1.1, 2.1.3). Swipe-only alternatives fail 2.5.1 [S17].
- What references offer: dnd-kit gives keyboard dragging plus announcements [S18] but still needs tap controls for 2.5.7 (inference from S17). reanimated-dnd explicitly recommends up/down buttons and a "Move to..." menu as the "most impactful" improvement [S21]. Apple Health, Samsung Health and Home Assistant documentation describes only drag for reordering [S10][S11][S15]; whether they have hidden alternatives: [VERIFY].
- Inference, design pattern for Ritm: in edit mode every widget shows a toolbar with Move up, Move down, Size (menu of allowed spans), Configure and Remove; drag is an enhancement only. Announce each change through a live region (web) or `AccessibilityInfo.announceForAccessibility` (React Native) [S21].
- Touch targets in the RN guide: 44x44 pt (Apple) or 48x48 dp (Material) [S21].
- Reduced motion: check `AccessibilityInfo.isReduceMotionEnabled()` on RN [S21].

## Not confirmed

- Android user-side flow: long-press to add, drag, resize handles, edit mode entry, and any non-drag alternative [VERIFY].
- Google Fit home customization (service may no longer be the product to cite) [VERIFY].
- Apple widget points sizes per family and device (HIG page has a table; not extracted) [VERIFY].
- iOS non-drag way to move widgets (for example VoiceOver actions) [VERIFY].
- GitHub stars and last-commit dates for every library (GitHub API denied); registry release dates used instead [VERIFY].
- @dnd-kit/react, react-native-sortables, react-native-draglist: accessibility behaviour [VERIFY].
- Known mobile touch limits of react-grid-layout and gridstack (real-device scroll conflicts, long-press): no documentation read [VERIFY].
- Notion keyboard shortcuts for columns: only from a 2022 release note in a search snippet [VERIFY].
- Grafana and Home Assistant persistence format beyond `gridPos`, `column_span`, `max_columns` [VERIFY].
- Competitor food apps (MFP, YAZIO, Lose It!, Eat & Track): not covered in this part.
- Legal sign-off on licences [VERIFY].

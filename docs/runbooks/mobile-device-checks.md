# Mobile device checks after the 2026-12-22 audit

Manual checks for what could not be verified in the cloud (no simulator or device). None has been run. The findings are
rows of `goals/reports/audit-mobile-2026-12-22.md`; the build steps are in `docs/runbooks/mobile-build.md`.

Run each check on one iPhone and one Android phone, with a test account. Write `ok` or what you saw in the last two
columns.

## Do first: these can block the user

| # | Do | Expect | iPhone | Android |
| --- | --- | --- | --- | --- |
| 1 | In an active workout open the `⋯` menu, then each of: edit set, rest timer, reminder, rename | Each panel appears after the menu closes, and works with the keyboard open (L-47) | | |
| 2 | In one of those panels type a value, then tap outside it | The panel stays open and keeps the value; Android back still closes it | | |
| 3 | Delete a set and an entry from their `⋯` menus | On iPhone the confirmation appears after the menu closes (L-46) | | |
| 4 | Change a food entry form, then leave with Android back or the iOS swipe | The app asks before discarding; confirming leaves (L-25) | | |
| 5 | Open the app cold and signed in, then sign out and sign in again | You land on the journal, never "Unmatched Route" (L-6) | | |
| 6 | Signed out, open an invitation link, then sign in | The invitation opens once; reopening the app lands on the journal | | |
| 7 | Cancel a CSV import at step 3 and at step 4 | You leave the import and are not sent back into it (L-30) | | |

## Screen reader (VoiceOver, then TalkBack)

| # | Do | Expect | iPhone | Android |
| --- | --- | --- | --- | --- |
| 8 | Submit a form with an error, and save something successfully | The error and the result are read aloud, once (L-9, L-13) | | |
| 9 | Swipe through a journal entry row and its menu button | Title and details are read; the menu button is reachable (L-10) | | |
| 10 | Open the add-widget sheet on the dashboard and close it | The close control or the escape gesture closes it (L-11) | | |
| 11 | Move through choice groups, toggles, calendar headers and screen titles | Selected state and names are read; titles are announced as headings (L-34, L-36, L-87) | | |
| 12 | Move through rows with repeated buttons (two equal water amounts) | Each button has a different name (L-35) | | |

## Display

| # | Do | Expect | iPhone | Android |
| --- | --- | --- | --- | --- |
| 13 | Look at the five tabs in all four themes | No placeholder glyph; labels are readable (L-14, L-44) | | |
| 14 | In both light themes check the active tab, selected choices, field and checkbox edges | Text and edges are clearly visible; selection does not rely on colour (L-12, L-32, L-33) | | |
| 15 | Open import steps and the row dialog on a phone with a notch | Nothing sits under the notch or the home indicator (L-15, L-89) | | |
| 16 | Set the largest text size; open dialogs, sheets, the date sheet, the welcome screen and button rows | Every button can be reached; rows wrap (L-38, L-39) | | |
| 17 | Focus the lowest field on a long form and inside a sheet | The keyboard does not cover the field or the save button (L-52) | | |
| 18 | Turn on Reduce Motion, open a sheet and the import row dialog | They fade instead of sliding (L-42) | | |
| 19 | Look at cards in the glass themes on iPhone | The shadow is drawn and the blur stays inside the corners (L-70) | | |
| 20 | Import a CSV file with a few thousand rows | The preview scrolls without stalling (L-31) | | |

## After the checks

Report each failure with the row number. A row that passes removes its matching line in `planning/test-gaps.md` only if
that line asks for a device check and nothing else.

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

Cod de invitație: open 1, skipped 4, fixed 1.

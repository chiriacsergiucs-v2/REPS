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

Cod de invitație: open 1, skipped 4, fixed 1.

# Design gaps

## Auth restyle

| Screen | Platform | Drawing | Gap | What was done |
|---|---|---|---|---|
| Creează cont (sign-up, part of SCR-001 Sign in) | web, mobile | Stitch "Creează cont (Watercolor)", project 9898912887621357857, screen 878e5651bd424fd5bdf0c307e8c0f483 (780×1768, mobile) | No sign-up route or screen in repo. Sign-up is one step inside the sign-in screen (apps/web/src/domains/identity/ui/SignInScreen.tsx:1; apps/mobile/src/features/identity/SignInScreen.tsx). Route table has only /autentificare (apps/web/src/app/routes.ts:21). Drawing fields not extracted: its HTML download was not reachable here. | Logged only. No route, page or auth logic added. No restyle done. Needs owner decision: restyle the sign-in screen to this drawing, or add a separate route. |

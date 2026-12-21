# Browser check, 2026-12-21

Task D7 of `goals/design-critique-2026-12-21.md`, run on the build of the branch after the focus, banner, week-mark,
glass and safe-area changes, before any rebuild of the web CSS (Task 890).

Command: `pnpm --filter @reps/web build` then `pnpm exec playwright test e2e/layout.spec.ts e2e/a11y.spec.ts --grep-invert "signed in" --trace off` (Chromium, `pnpm preview`).

Result: 3 passed, 4 failed, 4 skipped (4.0 min). Signed-in specs need the local Supabase stack and were not run (`not run: no local stack`).

| Spec | Result | Cause |
| --- | --- | --- |
| `a11y.spec.ts` T-196, signed out, 390 px: no target under 24 × 24 px | failed | unstyled buttons and links: no CSS rule for `.btn`, `.nav*`, `.field*` (Task 890) |
| `a11y.spec.ts` T-196, signed out, 1280 px | failed | same |
| `layout.spec.ts` A-10, signed out, 390 px, coarse pointer: no target under 44 × 44 px | failed | same |
| `layout.spec.ts` A-12, signed out, reduced motion: every transition lasts 0 s | failed | the base rule in `apps/web/src/ui-kit/tokens.css` sets 0.01 ms, the spec reads 0.00001 s; `.link::after` and `.toast-region` also report it. Spec and rule disagree; not changed by this goal |
| three other specs | passed | |

Tasks 758, 759 and 214 stay open: they need the rebuilt shell and the local stack (Task 894).
Not verified: a render with a screen reader, the four themes by eye, a device.

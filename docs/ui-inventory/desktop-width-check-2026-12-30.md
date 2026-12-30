# Desktop width check (Task 136), 2026-12-30

Method: reading the CSS and the existing tests only. No browser, end-to-end or test run was made (owner rule for this
work). Task 136 stays partly done.

## Acceptance criteria

| # | Criterion | State |
| - | --------- | ----- |
| 1 | Keyboard and accessibility scan passes on the main routes at desktop width | not run (e2e: `e2e/a11y.spec.ts` T-191, T-192) |
| 2 | No horizontal page scroll at 320 CSS px is still true | not run (e2e: `e2e/a11y-routes.spec.ts` T-195) |
| 3 | The result names which routes were checked | below |
| 4 | The supported-device list is an owner item | planning question 866 |
| 5 | A defect becomes a separate task | none found by reading |

## Read in code

| What | Routes it covers | Finding |
| ---- | ---------------- | ------- |
| Shell, `apps/web/src/ui-kit/shell.css` | every route with navigation | from 1024 px a 240 px side rail; main column at most 960 px (`--content-width-wide`) |
| `apps/web/src/ui-kit/screens.css` | `/conexiuni/client/:relatieId` and its session | two panes from 1024 px, `minmax(0, …)` columns |
| `apps/web/src/domains/health/ui/health.css` | `/cont/ciclu`, the cycle section of the client page | no fixed widths; action rows wrap; long words break |

Other main routes (`/jurnal`, `/antrenamente`, `/mancare/:data`, `/progres`, `/cont`) were read for the shell rules only;
their own CSS was not reviewed.

## Component tests (exist, not run here)

`tests/find-it` renders screens at 390 and 1280 px (`tests/find-it/setup.tsx`, `WIDTHS`) with axe after each test;
`tests/find-it/health.test.tsx` covers `/cont/ciclu` at both. jsdom does no layout, so neither proves overflow, sizes or
visible focus.

## Remaining

- Run T-191, T-192, T-195 and T-196 in a browser at 1280 px and 320 px.
- `docs/flow-05/screens.md` (Responsive rule) says the 1280 px column is at most 720 px; the CSS uses 960 px. One of the
  two needs correcting.
- Supported-device list: question 866.

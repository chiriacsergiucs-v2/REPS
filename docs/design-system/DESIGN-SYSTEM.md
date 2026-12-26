# Design system

The default look, **Reps**, is defined by the design-system artifact (see `CLAUDE.md` › Design source) and built into
`packages/tokens/src/web.css` and `native.ts`. Three further themes lay their values over it (ADR-053).

| Layer | Web | Expo |
| --- | --- | --- |
| Base tokens | `packages/tokens/src/web.css` | `packages/tokens/src/native.ts` |
| Theme values | `packages/tokens/src/themes.css` (generated) | `applyDesign()` in `themes.ts` |
| Materials (gradients, grain, serif) | `apps/web/src/ui-kit/designs.css` | not built |
| Components | `apps/web/src/ui-kit` | `packages/ui-native` |

Change a colour or radius in `packages/tokens/src/themes.ts`, then run `pnpm tokens:generate` and `pnpm tokens:check`.
Never edit `themes.css` by hand.

Not built: a separate semantic token list per theme beyond the existing token names, a per-theme typography scale, and
native gradient, grain and blur materials.

See [THEMES](THEMES.md), [WIDGETS](WIDGETS.md), [LAYOUTS](LAYOUTS.md), [CONFIGURATION](CONFIGURATION.md),
[TESTING](TESTING.md).

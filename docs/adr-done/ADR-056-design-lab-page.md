# ADR-056 Design lab as a separate page with shadcn/ui

- **Status:** Accepted (owner, 2026-12-26)
- **Tasks:** 920. **Relates to:** ADR-021 (content security policy), ADR-032 (workspace), ADR-055 (outline surface).

## Context

The owner asked for the design system generator (shadcn/ui components, a seeded style randomizer, a preview of Reps
screens and a token export) to be part of the Reps repository, linked from the account screen.

## Owner choices (2026-12-26)

1. A page inside Reps, linked from the account screen.
2. Every signed-in user sees the link.

## Decision

1. The page is a second Vite build (`apps/web/vite.design.config.ts`, sources in `apps/web/design/`), written to
   `dist/design/`. The app's bundle, its dependencies at run time and its start budget do not change.
2. shadcn/ui sources, Radix, Tailwind and their helpers are development dependencies of `@reps/web`, used only by this
   build.
3. The page runs under the app's content security policy without a backend origin. Its dialog uses a plain overlay,
   because Radix's overlay injects a `<style>` element the policy blocks.
4. Its copy is Romanian, in `apps/web/design/src/strings.ts` rather than `@reps/i18n`, which the app bundle carries.
   The lint rule against text literals applies to it.
5. It is a preview only: it reads `@reps/tokens`, stores nothing, calls nothing and does not change the app's theme.
6. It is not precached, and the service worker does not answer its navigations with the app shell.

## Alternatives

- A React route inside the app: rejected, Tailwind and Radix would enter the app bundle and fight `ui-kit` styles.
- A committed single HTML file: rejected, an unreviewable build output that would drift from its sources.

## Consequences

- The link is shown to signed-in users, but the page is static and public: anyone with its address can open it. It
  holds no personal data.
- The page needs a connection.

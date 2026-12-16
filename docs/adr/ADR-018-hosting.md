# ADR-018: Hosting: static client on GitHub Pages (recommended) with the managed backend in the EU

- Status: Accepted (owner decision, 2026-12-09: "Accept all defaults"); the recommended option below is the decision. Paying, account creation and secrets stay owner actions (OA-xx).
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass

## Problem

Where the client is served from (GAP-005).

## Constraints

- The client is a static build (ADR-002, ADR-004); the backend is ADR-005.
- Furniture Builder deploys to GitHub Pages after CI on the `main` tip, building the verified sha (FB `deploy.yml:4-45`;
  ER §D). GitHub Pages cannot set response headers, so the CSP is a meta tag (FB ADR-131 decision).
- Whether GitHub Pages is available for the RitM repository depends on its visibility and the owner's GitHub plan (not
  verified in this session).
- Email links and sign-in work best on a domain the owner controls (ADR-008).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. GitHub Pages (project site or custom domain) | Same pipeline as Furniture Builder; no new provider | No custom headers (CSP via meta); availability depends on repo visibility/plan (not verified) |
| B. A static host with header control (for example Cloudflare Pages or Netlify) | Real CSP and security headers; preview deploys | New provider account and terms; pricing not verified |
| C. Supabase-hosted static files | One provider | Not a documented primary use; not verified |

## Decision (accepted by the owner, 2026-12-09)

Option A, with a custom domain if the owner provides one, and the CSP as a meta tag listing only the backend origin
(FB ADR-131 pattern). If the owner wants header-level security controls or the repository stays private on a plan
without Pages, choose B.

## Rationale

Zero new providers and a proven pipeline.

## Consequences

- `base` path and PWA scope follow the chosen URL.

## Risks

- Meta-tag CSP cannot set `frame-ancestors`; clickjacking protection is limited (FLOW 06 to assess).

## Reversibility

High: static files move between hosts.

## Verification

FLOW 14: the deployed URL serves the build for the verified sha and the browser console shows no CSP violation.

## Dependencies

ADR-002, ADR-004, ADR-005, ADR-021. Used by ADR-019.

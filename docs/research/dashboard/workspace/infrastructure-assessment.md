# Infrastructure and entitlement assessment

Owner-confirmed 2026-12-12: Claude Max 5×, public GitHub repository, Supabase Free; OpenAI billing unknown. Account dashboards not independently accessible. No additional spend or execution authorized.

Claude is preferred for initial activation investigation: official action documents subscription OAuth for eligible Max users (see https://github.com/anthropics/claude-code-action/blob/main/docs/setup.md). Verify supported unattended use, quota, extra usage disabled, credential isolation and terms before dispatch; no API-key fallback. Codex manual handoff retained; automatic WS-25 remains blocked pending supported unattended authentication and cost verification. See https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan and https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform . No assumption that ChatGPT subscription covers API charges.

Public standard hosted runners generally have free compute; storage, other resources and billing policies need review. See https://docs.github.com/en/actions/concepts/billing-and-usage . Supabase Free is suitable in principle for short control-plane requests, not long agent runs; verify live quota, project availability, pause/recovery and backups. See https://supabase.com/pricing and https://supabase.com/docs/guides/functions/limits . Free project pause means synchronization is best-effort, fail-closed when stale. No artificial keep-alive or paid upgrade.

Repository evidence: baseline CI successful; Pages builds against staging; local config exposes only public/graphql_public; branch protection administration query denied 403; standard branch endpoint confirms protection disabled and no required status checks; repository rulesets list is empty; environment listing unavailable. Existing staging ledger evidence is historical, not live verification. Production not assumed. Owner account identity, GitHub App permissions, supported auth/secret isolation, quotas, usage controls, backup retention and recovery need independent verification. Existing product ADR on backup/recovery must not silently be weakened by Free plan. No secret values requested or committed. Zero additional cost is a desired constraint, not a verified guarantee.

## Acknowledged release prerequisite

Owner disposition, 2026-12-13: defer GitHub branch protection configuration until before release. Main is unprotected and has no enforced required status checks. The owner acknowledges this risk; it does not block current authorized development. Before release, configure protection for main, require the `verify` status check, and verify enforcement. Until then, check CI before merging; this deferral does not waive Prettier, lint, tests or the `verify` gate. Do not mark the release prerequisite complete until enforcement is verified.

## Live staging verification (2026-12-13)

Authenticated Supabase management access confirmed `ritm-staging` is active and healthy, in eu-west-1, on the Free organization plan. Read-only SQL confirmed PostgreSQL 17.12, database size 13,055,667 bytes and administrative connection access. Migration inventory returned 22 applied migrations. No production RitM project appeared in the connected project inventory. No database changes, secret reads or user-data queries performed. Management access does not establish application owner-subject binding or agent credential isolation. Actual usage quotas, recovery and backup capability, provider entitlement and GitHub environment settings remain unverified; paid dispatch remains disabled.

## GitHub environment verification

Read-only GitHub API queries confirmed repository administration access for the current session, an unprotected `main` branch, a `github-pages` environment restricted to the `main` branch, and a `staging` environment without protection rules or deployment branch restrictions. This verifies repository access and environment policy. Application owner binding, agent credential isolation, usage limits and backup recovery remain open.

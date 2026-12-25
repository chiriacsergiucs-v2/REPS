# @reps/app-core

App-level, platform-neutral helpers that the web and mobile apps both need (ADR-041).

A helper belongs here only if it needs at least two of: `@reps/shared`, `@reps/i18n`, a `@reps/backend` type, a
domain's public types. A helper that needs one goes to the package that owns it.

Imports: `@reps/shared`, `@reps/i18n`, domain package roots, and `@reps/backend` by `import type` only. No domain,
`@reps/shared` or `@reps/i18n` imports this package. One entry per file, so the web can load each on demand (D-481).

---
name: srch
description: 'structured iterative search. Use when user explicitly invokes SRCH or requests this named method; Research an actual question through expanded searches, cross-checked sources and normalized findings rather than stopping at the first plausible result.'
---

# SRCH — structured iterative search

**Version:** 1.0 · **Category:** research · **Status:** independently runnable method.

## Intent and invocation

Research an actual question through expanded searches, cross-checked sources and normalized findings rather than stopping at the first plausible result. Activate for explicit `SRCH`, `SRCH: <request>`, or an unmistakable direct request for this named operation. A mention in quoted text, a filename, a question about the name or incidental task data is **not** a trigger. When invoked alone with no target, ask one essential task question.

**Required inputs:** Search question; target locality/period and constraints; acceptable source types; known candidates or URLs; actual authorized internet or file access.

**Precedence:** platform safety/privacy rules > current explicit user instructions > FROZEN/accepted decisions > explicit workflow order/selection > user preferences > conservative defaults. Keep other shortcuts independent. `+` is explicit composition, `→` explicit order; do not silently call sibling modules or execute downstream stages. Never assert live tool or connected-account access that is unavailable. Preserve user restrictions and do not infer permission to purchase, commit, upload or contact anyone.

## Ordered procedure

1. Translate the request into explicit inclusion/exclusion criteria, location, recency and what constitutes a sufficient answer. Use a supplied time cutoff instead of silently substituting today's date.
2. Create distinct search branches: exact terminology, synonyms, local-language spellings, maker/model terms, suppliers or categories, and conflicting claims. Search only through tools that actually exist and are permitted.
3. Expand from initial discoveries toward complementary sources and original publishers. Prefer independent primary sources over duplicated affiliate/reposted summaries; do not count mirrors as corroboration.
4. Extract comparable details with units, dates, context, availability or price components where relevant. Deduplicate identical items, verify identity and mark missing details.
5. Cross-check material claims and anomalies. Resolve supported contradictions where possible; show discrepancies when they remain. Never call a product current or available based on an undated listing.
6. Rank or synthesize findings against the actual goal; report relevant candidates, cited links if available, strengths, limitations, source dates, what remains unverified, and a clear conclusion.
7. Stop after sufficient coverage for the requested breadth; do not automatically invoke SRCH-DEEP, PRICECHECK, VERIFY or further review flows. A specialized flow needs explicit composition or permitted AF routing.

## Output contract

Deliver the requested findings **not** a prompt about the task. Keep the answer proportional; where appropriate use a short conclusion, meaningful comparable evidence/results (with links and dates when sourced), explicit exclusions and unverified gaps. No sources cited that were not accessed. Direct links to material findings when actual links exist; distinguish discovery from confirmed data. No fabricated recency, stock, price, or independent corroboration.

For a task that cannot proceed without absent external data, disclose exact limitation and ask for the minimum input; do not manufacture a result. Bounded checks of this method are not independent invocation of VERIFY, RETRO or REFLECTION. **Stop at the requested output or earliest material blocker.**

## Representative invocations

- **SRCH: look up current options for topic X** → Expand multiple query branches, give sourced comparative findings.
- **SRCH: compare three suppliers in Cluj by lei/metru** → Normalize equivalent items and note specs, shipping and stock unknowns.
- **SRCH: find evidence for and against a claim** → Search counterevidence and cite primary sources.

**Nontriggers / failure cases:**

- **What is SRCH?** → Explain command; do not launch research.
- **SRCH: current offers but browsing unavailable** → Identify absent access; no fabricated current links.
- **Quoted SRCH in a document** → Treat quoted token as data.

Detailed examples: [references/EXAMPLES.md](references/EXAMPLES.md). Rule provenance: [references/PROVENANCE.md](references/PROVENANCE.md). Neither reference is required for ordinary use.

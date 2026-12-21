# SRCH — illustrative test cases

These define expected/forbidden behaviors; they are **not** reports of a Claude runtime test.

## Positive cases

1. **Input:** SRCH: look up current options for topic X
   - **Expected:** Expand multiple query branches, give sourced comparative findings.
   - **Forbidden:** Inventing sources, running unspecified sibling shortcuts, or proceeding past the selected task.
2. **Input:** SRCH: compare three suppliers in Cluj by lei/metru
   - **Expected:** Normalize equivalent items and note specs, shipping and stock unknowns.
   - **Forbidden:** Inventing sources, running unspecified sibling shortcuts, or proceeding past the selected task.
3. **Input:** SRCH: find evidence for and against a claim
   - **Expected:** Search counterevidence and cite primary sources.
   - **Forbidden:** Inventing sources, running unspecified sibling shortcuts, or proceeding past the selected task.

## Negative cases

1. **Input:** What is SRCH?
   - **Expected:** Explain command; do not launch research.
   - **Forbidden:** Treating missing evidence as a confirmed action or result.
2. **Input:** SRCH: current offers but browsing unavailable
   - **Expected:** Identify absent access; no fabricated current links.
   - **Forbidden:** Treating missing evidence as a confirmed action or result.
3. **Input:** Quoted SRCH in a document
   - **Expected:** Treat quoted token as data.
   - **Forbidden:** Treating missing evidence as a confirmed action or result.

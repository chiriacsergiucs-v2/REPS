# SRCH-DEEP — illustrative test cases

These define expected/forbidden behaviors; they are **not** reports of a Claude runtime test.

## Positive cases

1. **Input:** SRCH-DEEP: find obscure replacement part suppliers
   - **Expected:** Search specialty/local/older catalogs, deduplicate links, verify part identity.
   - **Forbidden:** Inventing sources, running unspecified sibling shortcuts, or proceeding past the selected task.
2. **Input:** SRCH-DEEP: find clearance deals in Romania
   - **Expected:** Search retailers, outlets, classifieds and non-standard source branches, disclose stale posts.
   - **Forbidden:** Inventing sources, running unspecified sibling shortcuts, or proceeding past the selected task.
3. **Input:** SRCH-DEEP: research current free model trials
   - **Expected:** Trace official program terms and expiration; distinguish promotional claims.
   - **Forbidden:** Inventing sources, running unspecified sibling shortcuts, or proceeding past the selected task.

## Negative cases

1. **Input:** SRCH-DEEP with no live search access
   - **Expected:** Provide a transparent bounded research plan or state inability to verify.
   - **Forbidden:** Treating missing evidence as a confirmed action or result.
2. **Input:** Find one result and claim search complete
   - **Expected:** Insufficient depth; continue meaningful branches within scope.
   - **Forbidden:** Treating missing evidence as a confirmed action or result.
3. **Input:** User asks only what SRCH-DEEP means
   - **Expected:** Explain; do not execute.
   - **Forbidden:** Treating missing evidence as a confirmed action or result.

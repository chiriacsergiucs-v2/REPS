# Goal: Competitor feature tree — Eat and Track and Mero

> **Frozen on 2026-12-15 (owner decision).** The planning store in `planning/` is canonical; this file is kept unchanged as the source of its migrated records. Do not edit it: change `planning/` instead.

## Context

The owner asked for deep research into every feature that two mobile apps offer, free and premium: **Eat and Track**,
and **Mero** limited to food and exercise tracking. The result is a tree of every existing feature, written as user
stories. This is research input only. It does not change Reps's scope (`docs/flow-10/scope-manifest.md`) or the
feature register (`docs/flow-02/feature-register.md`).

Hard rules: never invent a feature, tier, date, version or user opinion. Each one cites a source or carries `[VERIFY]`
(CLAUDE.md › Facts). Research needs web access; without it, stop and say what is blocked.

Output: `docs/research/competitor-features.md`.

### Task

Find the apps:

- Search Google Play and the Apple App Store by name, in any store region. For each app, record the store link,
  developer, category and the regions where you found it, on both stores.
- If several apps match, keep only those whose listing describes food or exercise tracking. If more than one still
  remains, list the candidates (name, developer, store link, region, short description) and stop for the owner to
  pick.
- If an app is on only one store, say so and go on. If no matching app is found in any region, say so and stop for
  that app.
- Known risk: the Mero we know of is a salon-booking app. Never substitute a different product.

Search these types of source:

1. Official: website, pricing or subscription page, help center or FAQ, terms.
2. App stores: Google Play and App Store listings, in-app purchase lists, "What's New" text and version history.
3. Version trackers: third-party sites that log store versions.
4. Announcements: company blog, press releases, newsletters, official social accounts, release notes.
5. User opinion: recent store reviews, Reddit and forums, Trustpilot or similar sites.
6. Independent: reviews, comparison articles, video walkthroughs.

Research in rounds:

1. Round 1 builds the feature inventory from source types 1, 2 and 6.
2. Each later round checks announcements, changelogs and version history (types 2–4). It adds the features found, the
   date and version each first appeared, and any feature that was removed. It then collects what users say about each
   new feature (type 5).
3. Stop researching when a round finds no new feature, or at the round cap.

Tiers and platforms:

- Tier is one of Free, Premium, or Free with limits (say what the limits are). With no source, write
  `Tier: unconfirmed`.
- If a feature differs between Android and iOS, or between regions, say which platform or region has it.

For each app, the output file has these sections in order:

- A. Identity: name, developer, Google Play and App Store links, regions where found, research date.
- B. Feature inventory table.
- C. Change timeline: platform, version, date, what changed, source.
- D. User appraisal of new features: per feature, overall sentiment, 1–2 short quotes or paraphrases with source,
  and the main complaint and main praise.
- E. Feature tree of user stories.
- F. Gaps and `[VERIFY]` items.
- G. A numbered source list, with URLs and the store region where relevant. The other sections cite these numbers.

No comparison between the apps and no recommendations for Reps.

### Defaults (change if needed)

- Round cap: 4 research rounds per app.
- Timeline window: the last 24 months, plus the launch version if it can be found.
- Inventory columns: Feature | Description | Tier | Platform (Android/iOS/both) | First seen (version/date) | Status
  (active/removed) | Sources.
- Tree grouping (story-map style): Theme (user goal or journey stage) → Epic → Feature → User story.
- User story: "As a <role>, I want <capability>, so that <benefit>" followed by [Tier] [Platform] [First seen]
  [Source #]. Use only roles the app actually serves, as the sources show them.
- Tree shape: an indented tree (`├─` `└─`) in a code block, one tree per app.
- Appraisal sample: at least 10 recent reviews per new feature where that many exist; otherwise state how many were
  found.
- Language: English. A quote in another language is translated, with its original language noted.

## Agents

| Step                      | Agent                   | Why                                         |
| ------------------------- | ----------------------- | ------------------------------------------- |
| Research Eat and Track    | general-purpose         | web search, runs in parallel with Mero      |
| Research Mero             | general-purpose         | web search, runs in parallel                |
| Page reads                | web-fetch               | store listings, changelogs, review pages    |
| Review                    | general-purpose (fresh) | independent of the writers; re-opens cites  |

## Checks

1. C1: Docs remain consistent, and the new file adds no unresolved ID or unrendered placeholder.
   - Command: `pnpm docs:check`
   - Fix agent: general-purpose
2. C2: The output is formatted.
   - Command: `pnpm format:check`
   - Fix agent: general-purpose
3. C3: Every user story in both trees cites a numbered source that exists in section G, or carries `[VERIFY]`. Every
   story has a tier, and sections A–G are present for each app.
   - Evidence: an independent reviewer's findings list is empty, or every finding is fixed and re-reviewed. The
     reviewer re-opens at least 10 cited URLs per app and confirms that each supports the story citing it.
   - Fix agent: general-purpose
4. C4: Research ended correctly for each app: the last round found no new feature, or the round cap was reached. The
   report says which.
   - Evidence: the per-round log in the report.
   - Fix agent: general-purpose

## Limits

Max loops: 3

## Report

goals/reports/competitor-features-YYYY-MM-DD.md

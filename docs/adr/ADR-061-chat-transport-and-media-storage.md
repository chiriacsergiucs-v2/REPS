# ADR-061: Chat transport, media storage and the EN-5 exception

- Status: Proposed (2026-12-31, Task 724; acceptance by the owner is required before Task 725 and later build on it).
  Nothing is built.
- Date: 2026-12-31 · Stage: decision record; change class C4 (a new connection behind the network door, stored media)
- Evidence: `docs/flow-02/features.json` F-136 Realtime trainer-client chat with photos and video;
  `docs/flow-10/scope-manifest.md` (F-136, selected); Questions 179, 180, 181 (answered) and 182 (open) in
  `planning/questions.json`; `docs/flow-04/domains.md` EN-5; ADR-009, ADR-010, ADR-016.

## Problem

A trainer and a client of one accepted connection exchange text, photos and video in realtime. The app has one network
door (EN-5) and its backend connection is request and response only. The only user media it stores are the
catalog-issue photos in the private bucket `food-catalog-issue-photos`, the pattern point 3 follows.

## Constraints

- Authorization is decided in the database, never in the client (ADR-009, QG-13). Default deny.
- Chat is allowed per consent category, stops when the connection ends, the sender can delete a message and either side
  can report (Question 181).
- A WebSocket (Supabase Realtime) may be added behind the one network door, with an ADR-016 / EN-5 amendment and a QG-08
  review of the new connection first (Question 180).
- No telemetry and no unlisted origin (QG-08, ADR-016); no message content in logs (QG-05).
- Legal basis, retention period and controller duties are not stated (Question 182, open).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Supabase Realtime (WebSocket) for new-message signals; media in private storage of the same provider | Realtime as asked; no new vendor | A long-lived connection; a CSP and EN-5 change; storage policies to write and test |
| B. Polling over the existing request path | No new connection type | Delay or constant requests; not realtime |
| C. A third-party chat service | Features ready made | A new processor and origin; authorization leaves the database |
| D. Media bytes in Postgres rows | One access path | Database size and request size; poor for video |
| E. Public storage links | Simple display | A bearer link outlives consent and connection; against ADR-009 |

## Decision (proposed)

Option A.

1. **Transport.** Messages are written by an idempotent command and read under row-level security (ADR-006). Supabase
   Realtime only delivers new messages of a conversation the reader may read; a reconnect reads again, so a missed signal
   loses nothing. A deleted message is
   signalled the same way, so an open screen reads again and drops it.
2. **Network door.** The WebSocket is opened only by `packages/backend`, which EN-5 already names as the one door. The
   EN-5 and ADR-016 amendment records this second kind of connection, and the CSP `connect-src` names the backend's
   WebSocket origin and no other.
3. **Media storage.** Private storage of the same backend provider. A file is readable only by the two parties of the
   connection, decided in the database under the same rule as its message; no public link. Whether files are served from
   the backend's origin or another host is open (below); any new origin is listed before use.
4. **Ending and deleting.** When the connection ends or the category is withdrawn, the database denies sending and
   reading through chat. Deleting a message removes its file as well. Stored data beyond that follows the answer to
   Question 182.
5. **Offline.** Online-first (ADR-010): no send and no upload without a connection, no queued outbox. The app shows a
   typed offline message and keeps the typed text in the field. No message or file is cached by the service worker.

## Rationale

The owner already allows the WebSocket behind the one door. Keeping writes as commands and reads under row-level
security leaves one authorization model; the realtime channel adds speed, not a second way to decide access.

## Consequences

- Before building: amend ADR-016 and EN-5, extend `tests/architecture/network.test.ts`, run the QG-08 review of the new
  connection, change the CSP.
- Realtime is off in the local stack (`supabase/config.toml`, `[realtime] enabled = false`).

## Risks

- A subscription could deliver a row after access ended. The database policy on the channel and a test of revocation
  during an open connection are required.
- Photos and video of a body and training are sensitive; real participant data waits for Question 182.

## Open questions

Owner or provider facts, not decided here:

1. Maximum length of a text message.
2. Maximum size of a photo and of a video, maximum video length, and the accepted file types.
3. The origin that serves stored media.
4. Provider plan limits for storage, traffic and realtime connections, and their cost.
5. Retention period, legal basis and controller duties (Question 182).
6. Which consent category allows a conversation, and what a message of a withdrawn category shows afterwards.
7. Where reports of a message go and who acts on them.

Task 724's acceptance asks for size and length limits and the storage origin, so it is met only in part until 1 to 3 are
answered.

## Reversibility

High before any message exists. After that, moving stored media or changing the transport needs a migration.

## Verification

Nothing to verify yet. When built: SQL policy tests for the two parties, a third account, an ended connection and a
withdrawn category, on rows, files and the realtime channel; the EN-5 architecture test.

## Dependencies

ADR-005, ADR-006, ADR-009, ADR-010, ADR-016, ADR-021.

# Goal: the phone app follows the latest web design

## Description

The latest Watercolor design on the web is compared with the phone app, each gap has a planning task, and the phone is
adapted. Done: one pull request with `verify` green.

## Context

Request (2027-01-02): "check the latest design updates on web panel and compare with what is on mobile apps. check if we
have tasks for those. start adapting mobile with what is on web. check the artifacts." The linked artifact lists 124
drawn pages; the full drawings are in the Stitch project `9898912887621357857`. Base: `main` after pull request 628.

## Asks

A1 compare web and phone. A2 check for tasks. A3 start adapting the phone. A4 check the artifact.

## Tasks

| ID   | What                                                        | Status |
| ---- | ----------------------------------------------------------- | ------ |
| 1065 | Kit: card padding, headings, side margin, disabled buttons  | built  |
| 1066 | Label form cards, plate pairs card, new trainer note tag    | built  |
| 1067 | Recipe library on the phone                                 | built  |
| 1068 | Body calculator on the phone                                | built  |
| 1069 | Trainer profile and inquiries on the phone                  | todo   |
| 1070 | Friends, groups and community on the phone                  | todo   |

## Checks

Static gate, typecheck, lint, format, boundary tests, affected phone and web tests, independent review. Not run (e2e):
Playwright, Maestro.

## Log

- Ruling: a disabled outline button stays transparent — the filled button must stand out — small difference from the web.
- Ruling: the sign-in invitation link is not added — it changes the sign-in flow and was left to the owner — one tap more.

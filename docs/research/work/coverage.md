# Phase A coverage: the two source files against the unified file

Output of step S13.coverage of `goals/ritm-feature-plan.md` (check C4, phase A). Counted on 2026-12-11 at commit `0d49963` (working tree clean at the start) against `docs/research/competitor-research.md` as it stood then (2203 lines). Every number below is the output of the script in section 5, run from the repository root with `node coverage-count.mjs`; the "before" side is the baseline in `docs/research/work/baseline.md` and the script recomputes it from the source files. Nothing here changes the approved scope.

## Result in short

- All 69 baseline sections are mapped to a region of the unified file. Before and after counts agree in every one of the 69 rows and in all 8 measures (table rows, stories, URLs, cites, list items, VERIFY, quote lines, conflict lines). The structural differences in section 1.2 carry none of the counted items, so no count needs a further explanation.
- The whole-file totals match: 378 rows, 146 stories, 200 URLs, 856 cites, 223 items, 330 VERIFY, 84 quote lines, 27 conflict lines, both as the sum of the 69 regions and as chapters 2 to 10 counted as one block plus the overview block.
- Losslessness: for every one of the 69 sections and for each of the 10 slots, the non-blank non-heading lines of the source equal those of the unified region, in order. 0 missing, 0 extra, 0 reordered (787 lines from the first file and 360 from the second).
- References to the two source files remain in 12 files (57 hit lines); section 4 says which must change before removal.

## 1. Coverage table

### 1.1 How the mapping was made

A baseline section is a heading line plus the lines up to the next heading (the rules in `docs/research/work/baseline.md`). The unified file keeps each app in a chapter with markers `<!-- SLOT: name BEGIN -->` and `END`. The script cuts each slot into regions the same way: region 0 is the text before the slot's first heading, and every later region is one heading plus the lines up to the next heading or the END marker. Region 0 corresponds to the baseline row of the app's parent heading (the intro row); the later regions correspond to the following baseline rows in order. The script stops if the number of regions in a slot differs from the number of baseline rows assigned to it (section 1.5 of `docs/research/competitor-research.md` gives the assignment), so the map cannot drift silently. Two exceptions: baseline row 1 of the first file (lines 1 to 17) lands in the fenced block of section 1.3, and in chapter 10 region 0 is empty and has no baseline row, so its three regions are rows 1 to 3 of the second file. Line ranges in the table are lines of the unified file; they move when later steps edit the file.

### 1.2 Structural differences between source and unified file

These are the only changes made while moving. None of them changes a counted measure (section 1.3 shows no difference):

- Parent headings are dropped because the chapter heading replaces them: the level 2 headings of rows 2, 12, 16, 24 and 41 of the first file, and "1. MyFitnessPal", "2. YAZIO" and "3. Lose It!" (rows 4, 10 and 16 of the second file). Their intro lines stay as region 0 of the slot ("merged, no heading" in the table).
- The level 1 heading of each source file is not repeated: the first file's title and intro lines are inside the copied block of section 1.3; the second file's title is replaced by the heading "Top apps feature trees — introduction" (row 1 of the second file), and its intro text is kept.
- Child headings are re-levelled and prefixed with the app name and an em dash (for example "A. Identity" becomes "Eat & Track (S.R.L.) — A. Identity"); the source text of each heading follows the prefix. In chapter 10 the two level 2 headings become level 3 with the prefix "Ranking rationale".
- Added lines outside the baseline regions: the status line under each chapter heading, the two slot markers and the blank lines around them. The status line and BEGIN marker sit before region 0 and the END marker after the last region, so they are in no row; section 2 confirms they add nothing, because counting chapters 2 to 10 as one block with those lines included gives the same totals.

Definition of the Rows column: data rows of a table, excluding the header and the separator line. A raw count of lines
starting with a pipe is higher by two per table (432 against 378 overall). Counting `[VERIFY` prefixes (for example
`[VERIFY: inferred]`) gives 379 in chapters 2 to 10, in the sources and in the unified file alike; the tables count the
exact tag `[VERIFY]` (330).

### 1.3 Table (before/after; one number means equal, **b/a** would mark a difference)

| # | Src | Row | Baseline heading | Landed in the unified file | Rows | Stories | URLs | Cites | Items | VERIFY | Quotes | Conflicts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | F1 | 1 | Competitor features: Eat & Track (1-17) | Chapter 1, section 1.3 (fenced block, lines 53-69) | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 0 |
| 2 | F1 | 2 | Eat & Track (18-23) | Chapter 2, slot `eat-track-srl` intro (merged, no heading), lines 137-141 | 0 | 0 | 0 | 2 | 0 | 2 | 2 | 0 |
| 3 | F1 | 3 | A. Identity (24-44) | Chapter 2, slot `eat-track-srl`, lines 142-162 | 16 | 0 | 4 | 15 | 0 | 1 | 1 | 0 |
| 4 | F1 | 4 | B. Feature inventory (45-115) | Chapter 2, slot `eat-track-srl`, lines 163-233 | 46 | 0 | 0 | 74 | 0 | 39 | 6 | 3 |
| 5 | F1 | 5 | C. Change timeline (116-154) | Chapter 2, slot `eat-track-srl`, lines 234-272 | 30 | 0 | 0 | 34 | 0 | 6 | 2 | 1 |
| 6 | F1 | 6 | D. User appraisal of new features (155-183) | Chapter 2, slot `eat-track-srl`, lines 273-301 | 4 | 0 | 0 | 11 | 10 | 4 | 8 | 0 |
| 7 | F1 | 7 | E. Feature tree of user stories (184-284) | Chapter 2, slot `eat-track-srl`, lines 302-402 | 0 | 39 | 0 | 65 | 0 | 2 | 0 | 0 |
| 8 | F1 | 8 | F. Gaps and [VERIFY] items (285-312) | Chapter 2, slot `eat-track-srl`, lines 403-430 | 0 | 0 | 0 | 30 | 22 | 8 | 3 | 3 |
| 9 | F1 | 9 | G. Sources (313-346) | Chapter 2, slot `eat-track-srl`, lines 431-464 | 0 | 0 | 27 | 3 | 28 | 0 | 1 | 0 |
| 10 | F1 | 10 | Research log (347-354) | Chapter 2, slot `eat-track-srl`, lines 465-472 | 0 | 0 | 0 | 10 | 5 | 0 | 0 | 0 |
| 11 | F1 | 11 | Review (C3) (355-362) | Chapter 2, slot `eat-track-srl`, lines 473-480 | 0 | 0 | 0 | 6 | 0 | 2 | 2 | 0 |
| 12 | F1 | 12 | Store disambiguation (from report) (363-372) | Chapter 3, slot `store-disambiguation` intro (merged, no heading), lines 488-496 | 0 | 0 | 0 | 0 | 0 | 2 | 2 | 0 |
| 13 | F1 | 13 | Disambiguation table (report) (373-381) | Chapter 3, slot `store-disambiguation`, lines 497-505 | 4 | 0 | 6 | 0 | 0 | 1 | 0 | 0 |
| 14 | F1 | 14 | Closing statement of the report (382-385) | Chapter 3, slot `store-disambiguation`, lines 506-509 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
| 15 | F1 | 15 | Excluded homonyms: sources (report, section G and works cited) (386-405) | Chapter 3, slot `store-disambiguation`, lines 510-529 | 10 | 0 | 10 | 2 | 0 | 0 | 0 | 0 |
| 16 | F1 | 16 | Eat and Track (Campbell Ventures LLC) (from report) (406-409) | Chapter 4, slot `eat-and-track-campbell` intro (merged, no heading), lines 537-539 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 |
| 17 | F1 | 17 | A. Identity (410-425) | Chapter 4, slot `eat-and-track-campbell`, lines 540-555 | 0 | 0 | 1 | 0 | 7 | 1 | 0 | 0 |
| 18 | F1 | 18 | B. Feature inventory (426-449) | Chapter 4, slot `eat-and-track-campbell`, lines 556-579 | 15 | 0 | 0 | 0 | 0 | 35 | 3 | 0 |
| 19 | F1 | 19 | C. Change timeline (450-465) | Chapter 4, slot `eat-and-track-campbell`, lines 580-595 | 9 | 0 | 0 | 0 | 0 | 11 | 2 | 0 |
| 20 | F1 | 20 | D. User appraisal of new features (466-469) | Chapter 4, slot `eat-and-track-campbell`, lines 596-599 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
| 21 | F1 | 21 | E. Feature tree of user stories (470-524) | Chapter 4, slot `eat-and-track-campbell`, lines 600-654 | 0 | 18 | 0 | 0 | 0 | 6 | 0 | 0 |
| 22 | F1 | 22 | F. Gaps and [VERIFY] items (525-534) | Chapter 4, slot `eat-and-track-campbell`, lines 655-664 | 0 | 0 | 0 | 0 | 4 | 5 | 1 | 0 |
| 23 | F1 | 23 | G. Sources (report) (535-575) | Chapter 4, slot `eat-and-track-campbell`, lines 665-705 | 31 | 0 | 31 | 0 | 0 | 1 | 1 | 0 |
| 24 | F1 | 24 | Mero: Macro Meal Planner (from report) (576-579) | Chapter 5, slot `mero-macro-meal-planner` intro (merged, no heading), lines 713-715 | 0 | 0 | 0 | 2 | 0 | 1 | 1 | 1 |
| 25 | F1 | 25 | A. Identity (580-595) | Chapter 5, slot `mero-macro-meal-planner`, lines 716-731 | 0 | 0 | 3 | 0 | 7 | 0 | 0 | 0 |
| 26 | F1 | 26 | B. Feature inventory (596-618) | Chapter 5, slot `mero-macro-meal-planner`, lines 732-754 | 12 | 0 | 0 | 0 | 0 | 7 | 1 | 0 |
| 27 | F1 | 27 | C. Change timeline (619-636) | Chapter 5, slot `mero-macro-meal-planner`, lines 755-772 | 11 | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
| 28 | F1 | 28 | D. User appraisal of new features (637-666) | Chapter 5, slot `mero-macro-meal-planner`, lines 773-802 | 0 | 0 | 0 | 0 | 13 | 3 | 3 | 0 |
| 29 | F1 | 29 | E. Feature tree of user stories (667-712) | Chapter 5, slot `mero-macro-meal-planner`, lines 803-848 | 0 | 13 | 0 | 0 | 0 | 7 | 1 | 0 |
| 30 | F1 | 30 | F. Gaps and [VERIFY] items (713-741) | Chapter 5, slot `mero-macro-meal-planner`, lines 849-877 | 0 | 0 | 0 | 27 | 18 | 7 | 4 | 2 |
| 31 | F1 | 31 | G. Sources (report) (742-812) | Chapter 5, slot `mero-macro-meal-planner`, lines 878-948 | 61 | 0 | 61 | 0 | 0 | 0 | 0 | 0 |
| 32 | F1 | 32 | Our research (our own web search, not from the report) (813-820) | Chapter 5, slot `mero-macro-meal-planner`, lines 949-956 | 0 | 0 | 0 | 5 | 0 | 1 | 2 | 1 |
| 33 | F1 | 33 | A. Identity (our research) (821-833) | Chapter 5, slot `mero-macro-meal-planner`, lines 957-969 | 8 | 0 | 3 | 13 | 0 | 3 | 1 | 0 |
| 34 | F1 | 34 | B. Feature inventory (our research) (834-859) | Chapter 5, slot `mero-macro-meal-planner`, lines 970-995 | 17 | 0 | 0 | 62 | 0 | 11 | 1 | 1 |
| 35 | F1 | 35 | C. Change timeline (our research) (860-879) | Chapter 5, slot `mero-macro-meal-planner`, lines 996-1015 | 11 | 0 | 0 | 13 | 0 | 3 | 0 | 1 |
| 36 | F1 | 36 | D. User appraisal of new features (our research) (880-888) | Chapter 5, slot `mero-macro-meal-planner`, lines 1016-1024 | 2 | 0 | 0 | 3 | 0 | 1 | 1 | 0 |
| 37 | F1 | 37 | E. Feature tree (our research) (889-933) | Chapter 5, slot `mero-macro-meal-planner`, lines 1025-1069 | 0 | 14 | 0 | 29 | 0 | 0 | 1 | 0 |
| 38 | F1 | 38 | F. Gaps and [VERIFY] items (our research) (934-946) | Chapter 5, slot `mero-macro-meal-planner`, lines 1070-1082 | 0 | 0 | 0 | 16 | 10 | 10 | 2 | 1 |
| 39 | F1 | 39 | G. Sources (our research) (947-960) | Chapter 5, slot `mero-macro-meal-planner`, lines 1083-1096 | 0 | 0 | 12 | 11 | 11 | 0 | 2 | 0 |
| 40 | F1 | 40 | Research log (our research) (961-970) | Chapter 5, slot `mero-macro-meal-planner`, lines 1097-1106 | 3 | 0 | 0 | 8 | 0 | 0 | 1 | 0 |
| 41 | F1 | 41 | Mero Aahar (softech Foundation / Shrijana Rijal) (from report) (971-974) | Chapter 6, slot `mero-aahar` intro (merged, no heading), lines 1114-1116 | 0 | 0 | 0 | 0 | 0 | 2 | 1 | 0 |
| 42 | F1 | 42 | A. Identity (975-984) | Chapter 6, slot `mero-aahar`, lines 1117-1126 | 0 | 0 | 1 | 0 | 7 | 6 | 1 | 0 |
| 43 | F1 | 43 | B. Feature inventory (985-988) | Chapter 6, slot `mero-aahar`, lines 1127-1130 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
| 44 | F1 | 44 | C. Change timeline (989-992) | Chapter 6, slot `mero-aahar`, lines 1131-1134 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 |
| 45 | F1 | 45 | D. User appraisal of new features (993-996) | Chapter 6, slot `mero-aahar`, lines 1135-1138 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 |
| 46 | F1 | 46 | E. Feature tree of user stories (997-1000) | Chapter 6, slot `mero-aahar`, lines 1139-1142 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
| 47 | F1 | 47 | F. Gaps and [VERIFY] items (1001-1005) | Chapter 6, slot `mero-aahar`, lines 1143-1147 | 0 | 0 | 0 | 0 | 2 | 3 | 0 | 0 |
| 48 | F1 | 48 | G. Sources (report) (1006-1018) | Chapter 6, slot `mero-aahar`, lines 1148-1161 | 6 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 49 | F2 | 4 | 1. MyFitnessPal (32-33) | Chapter 7, slot `myfitnesspal` intro (merged, no heading), lines 1169-1169 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 50 | F2 | 5 | A. Identity (34-43) | Chapter 7, slot `myfitnesspal`, lines 1170-1179 | 0 | 0 | 3 | 9 | 7 | 2 | 1 | 0 |
| 51 | F2 | 6 | B. Feature inventory (44-83) | Chapter 7, slot `myfitnesspal`, lines 1180-1219 | 33 | 0 | 0 | 86 | 0 | 30 | 0 | 0 |
| 52 | F2 | 7 | E. Feature tree (84-144) | Chapter 7, slot `myfitnesspal`, lines 1220-1280 | 0 | 23 | 0 | 34 | 0 | 16 | 0 | 0 |
| 53 | F2 | 8 | F. Gaps and [VERIFY] (145-155) | Chapter 7, slot `myfitnesspal`, lines 1281-1291 | 0 | 0 | 0 | 21 | 8 | 1 | 2 | 0 |
| 54 | F2 | 9 | G. Sources (156-167) | Chapter 7, slot `myfitnesspal`, lines 1292-1303 | 0 | 0 | 9 | 0 | 9 | 0 | 0 | 0 |
| 55 | F2 | 10 | 2. YAZIO (168-169) | Chapter 8, slot `yazio` intro (merged, no heading), lines 1311-1311 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 56 | F2 | 11 | A. Identity (170-180) | Chapter 8, slot `yazio`, lines 1312-1322 | 0 | 0 | 3 | 13 | 8 | 2 | 2 | 0 |
| 57 | F2 | 12 | B. Feature inventory (181-213) | Chapter 8, slot `yazio`, lines 1323-1355 | 26 | 0 | 0 | 51 | 0 | 12 | 3 | 2 |
| 58 | F2 | 13 | E. Feature tree (214-270) | Chapter 8, slot `yazio`, lines 1356-1412 | 0 | 18 | 0 | 42 | 0 | 5 | 0 | 2 |
| 59 | F2 | 14 | F. Gaps and [VERIFY] (271-284) | Chapter 8, slot `yazio`, lines 1413-1426 | 0 | 0 | 1 | 17 | 11 | 4 | 0 | 3 |
| 60 | F2 | 15 | G. Sources (285-297) | Chapter 8, slot `yazio`, lines 1427-1439 | 0 | 0 | 10 | 0 | 10 | 1 | 3 | 0 |
| 61 | F2 | 16 | 3. Lose It! (298-299) | Chapter 9, slot `lose-it` intro (merged, no heading), lines 1447-1447 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 62 | F2 | 17 | A. Identity (300-309) | Chapter 9, slot `lose-it`, lines 1448-1457 | 0 | 0 | 2 | 11 | 7 | 3 | 1 | 0 |
| 63 | F2 | 18 | B. Feature inventory (310-339) | Chapter 9, slot `lose-it`, lines 1458-1487 | 23 | 0 | 0 | 74 | 0 | 36 | 3 | 2 |
| 64 | F2 | 19 | E. Feature tree (340-403) | Chapter 9, slot `lose-it`, lines 1488-1551 | 0 | 21 | 0 | 43 | 0 | 8 | 0 | 1 |
| 65 | F2 | 20 | F. Gaps and [VERIFY] (404-417) | Chapter 9, slot `lose-it`, lines 1552-1565 | 0 | 0 | 0 | 14 | 11 | 8 | 3 | 2 |
| 66 | F2 | 21 | G. Sources (418-424) | Chapter 9, slot `lose-it`, lines 1566-1573 | 0 | 0 | 6 | 0 | 5 | 0 | 1 | 0 |
| 67 | F2 | 1 | Competitor features: top food and exercise trackers (feature trees) (1-5) | Chapter 10, slot `ranking-and-review`, lines 1582-1586 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 68 | F2 | 2 | How the three apps were chosen (6-24) | Chapter 10, slot `ranking-and-review`, lines 1587-1605 | 0 | 0 | 1 | 0 | 3 | 2 | 0 | 1 |
| 69 | F2 | 3 | Review status (25-31) | Chapter 10, slot `ranking-and-review`, lines 1606-1612 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
| | | | **Sum of 69 rows** | | 378 | 146 | 200 | 856 | 223 | 330 | 84 | 27 |

Differences found: none

## 2. Whole-file reconciliation

Totals before, from `docs/research/work/baseline.md`: 161680 bytes, 69 sections, 378 rows, 146 stories, 200 URLs, 856 cites, 223 items, 330 VERIFY, 84 quote lines, 27 conflict lines.

Chapters 2-10 = unified lines 132-1614; overview block = lines 53-69.

| Measure | Before (both files) | After: sum of 69 regions | After: chapters 2-10 as one region + overview block | Region sum minus before |
| --- | --- | --- | --- | --- |
| Table rows | 378 (script: 378) | 378 | 378 | 0 |
| User stories | 146 (script: 146) | 146 | 146 | 0 |
| URLs | 200 (script: 200) | 200 | 200 | 0 |
| Cites | 856 (script: 856) | 856 | 856 | 0 |
| List items | 223 (script: 223) | 223 | 223 | 0 |
| VERIFY tags | 330 (script: 330) | 330 | 330 | 0 |
| Quote lines | 84 (script: 84) | 84 | 84 | 0 |
| Conflict lines | 27 (script: 27) | 27 | 27 | 0 |

Bytes: before 124375 + 37305 = 161680; unified file 225887 (whole file, includes chapters 1, 11-13 and all new text).
Sections: 69.

The byte count of the unified file is not comparable with the sources, because it also holds chapters 1 and 11 to 13 (overview, cross-app tables, indexes, catalogue), which are new text; it is given only for the record.

## 3. Losslessness

Rule: a line counts when it is not blank and is not a heading outside a fenced block (the baseline's heading rule). The comparison is exact text, line by line. For row 1 of the first file the unified side is the interior of the fenced block in section 1.3 without its `# ` title line, because that block is a code fence in the unified file.

### 3.1 Non-blank, non-heading lines

| Check | Source lines | Unified lines | Equal in order | Missing | Extra | Reordered |
| --- | --- | --- | --- | --- | --- | --- |
| F1 row 1 | 12 | 12 | yes | 0 | 0 | 0 |
| F1 row 2 | 2 | 2 | yes | 0 | 0 | 0 |
| F1 row 3 | 18 | 18 | yes | 0 | 0 | 0 |
| F1 row 4 | 59 | 59 | yes | 0 | 0 | 0 |
| F1 row 5 | 34 | 34 | yes | 0 | 0 | 0 |
| F1 row 6 | 21 | 21 | yes | 0 | 0 | 0 |
| F1 row 7 | 97 | 97 | yes | 0 | 0 | 0 |
| F1 row 8 | 23 | 23 | yes | 0 | 0 | 0 |
| F1 row 9 | 29 | 29 | yes | 0 | 0 | 0 |
| F1 row 10 | 5 | 5 | yes | 0 | 0 | 0 |
| F1 row 11 | 5 | 5 | yes | 0 | 0 | 0 |
| F1 row 12 | 4 | 4 | yes | 0 | 0 | 0 |
| F1 row 13 | 6 | 6 | yes | 0 | 0 | 0 |
| F1 row 14 | 1 | 1 | yes | 0 | 0 | 0 |
| F1 row 15 | 15 | 15 | yes | 0 | 0 | 0 |
| F1 row 16 | 1 | 1 | yes | 0 | 0 | 0 |
| F1 row 17 | 7 | 7 | yes | 0 | 0 | 0 |
| F1 row 18 | 19 | 19 | yes | 0 | 0 | 0 |
| F1 row 19 | 12 | 12 | yes | 0 | 0 | 0 |
| F1 row 20 | 1 | 1 | yes | 0 | 0 | 0 |
| F1 row 21 | 50 | 50 | yes | 0 | 0 | 0 |
| F1 row 22 | 4 | 4 | yes | 0 | 0 | 0 |
| F1 row 23 | 36 | 36 | yes | 0 | 0 | 0 |
| F1 row 24 | 1 | 1 | yes | 0 | 0 | 0 |
| F1 row 25 | 7 | 7 | yes | 0 | 0 | 0 |
| F1 row 26 | 17 | 17 | yes | 0 | 0 | 0 |
| F1 row 27 | 14 | 14 | yes | 0 | 0 | 0 |
| F1 row 28 | 14 | 14 | yes | 0 | 0 | 0 |
| F1 row 29 | 41 | 41 | yes | 0 | 0 | 0 |
| F1 row 30 | 19 | 19 | yes | 0 | 0 | 0 |
| F1 row 31 | 66 | 66 | yes | 0 | 0 | 0 |
| F1 row 32 | 3 | 3 | yes | 0 | 0 | 0 |
| F1 row 33 | 10 | 10 | yes | 0 | 0 | 0 |
| F1 row 34 | 21 | 21 | yes | 0 | 0 | 0 |
| F1 row 35 | 15 | 15 | yes | 0 | 0 | 0 |
| F1 row 36 | 5 | 5 | yes | 0 | 0 | 0 |
| F1 row 37 | 42 | 42 | yes | 0 | 0 | 0 |
| F1 row 38 | 10 | 10 | yes | 0 | 0 | 0 |
| F1 row 39 | 11 | 11 | yes | 0 | 0 | 0 |
| F1 row 40 | 6 | 6 | yes | 0 | 0 | 0 |
| F1 row 41 | 1 | 1 | yes | 0 | 0 | 0 |
| F1 row 42 | 7 | 7 | yes | 0 | 0 | 0 |
| F1 row 43 | 1 | 1 | yes | 0 | 0 | 0 |
| F1 row 44 | 1 | 1 | yes | 0 | 0 | 0 |
| F1 row 45 | 1 | 1 | yes | 0 | 0 | 0 |
| F1 row 46 | 1 | 1 | yes | 0 | 0 | 0 |
| F1 row 47 | 2 | 2 | yes | 0 | 0 | 0 |
| F1 row 48 | 10 | 10 | yes | 0 | 0 | 0 |
| F2 row 4 | 0 | 0 | yes | 0 | 0 | 0 |
| F2 row 5 | 7 | 7 | yes | 0 | 0 | 0 |
| F2 row 6 | 36 | 36 | yes | 0 | 0 | 0 |
| F2 row 7 | 58 | 58 | yes | 0 | 0 | 0 |
| F2 row 8 | 8 | 8 | yes | 0 | 0 | 0 |
| F2 row 9 | 9 | 9 | yes | 0 | 0 | 0 |
| F2 row 10 | 0 | 0 | yes | 0 | 0 | 0 |
| F2 row 11 | 8 | 8 | yes | 0 | 0 | 0 |
| F2 row 12 | 29 | 29 | yes | 0 | 0 | 0 |
| F2 row 13 | 54 | 54 | yes | 0 | 0 | 0 |
| F2 row 14 | 11 | 11 | yes | 0 | 0 | 0 |
| F2 row 15 | 10 | 10 | yes | 0 | 0 | 0 |
| F2 row 16 | 0 | 0 | yes | 0 | 0 | 0 |
| F2 row 17 | 7 | 7 | yes | 0 | 0 | 0 |
| F2 row 18 | 26 | 26 | yes | 0 | 0 | 0 |
| F2 row 19 | 61 | 61 | yes | 0 | 0 | 0 |
| F2 row 20 | 11 | 11 | yes | 0 | 0 | 0 |
| F2 row 21 | 5 | 5 | yes | 0 | 0 | 0 |
| F2 row 1 | 2 | 2 | yes | 0 | 0 | 0 |
| F2 row 2 | 14 | 14 | yes | 0 | 0 | 0 |
| F2 row 3 | 4 | 4 | yes | 0 | 0 | 0 |

Per slot (all baseline rows of the slot concatenated vs all non-heading non-blank lines of the slot):

| Slot | Source lines | Unified lines | Equal in order | Missing | Extra | Reordered |
| --- | --- | --- | --- | --- | --- | --- |
| overview block | 12 | 12 | yes | 0 | 0 | 0 |
| eat-track-srl (F1) | 293 | 293 | yes | 0 | 0 | 0 |
| store-disambiguation (F1) | 26 | 26 | yes | 0 | 0 | 0 |
| eat-and-track-campbell (F1) | 130 | 130 | yes | 0 | 0 | 0 |
| mero-macro-meal-planner (F1) | 302 | 302 | yes | 0 | 0 | 0 |
| mero-aahar (F1) | 24 | 24 | yes | 0 | 0 | 0 |
| myfitnesspal (F2) | 118 | 118 | yes | 0 | 0 | 0 |
| yazio (F2) | 112 | 112 | yes | 0 | 0 | 0 |
| lose-it (F2) | 110 | 110 | yes | 0 | 0 | 0 |
| ranking-and-review (F2) | 20 | 20 | yes | 0 | 0 | 0 |

F1 whole file: 787 non-blank non-heading source lines; sum over its sections 787.

F2 whole file: 360 non-blank non-heading source lines; sum over its sections 360.

### 3.2 Headings

Every source heading text appears once in the unified file, behind the prefix, except these documented exceptions: the first file's title (row 1, kept inside the fenced block of section 1.3, not as a heading), the 5 parent headings of the first file (rows 2, 12, 16, 24, 41), the 3 parent headings of the second file (rows 4, 10, 16), and the second file's title (row 1, replaced by "Top apps feature trees — introduction"). The last column counts how often the full unified heading occurs in the file; it is 1 for every row that has one.

| Row | Source heading | Unified heading | Text kept | Occurrences of the unified heading in the file |
| --- | --- | --- | --- | --- |
| F1 1 | Competitor features: Eat & Track | (none: merged into the slot intro / block) | no | 0 |
| F1 2 | Eat & Track | (none: merged into the slot intro / block) | no | 0 |
| F1 3 | A. Identity | Eat & Track (S.R.L.) — A. Identity | yes | 1 |
| F1 4 | B. Feature inventory | Eat & Track (S.R.L.) — B. Feature inventory | yes | 1 |
| F1 5 | C. Change timeline | Eat & Track (S.R.L.) — C. Change timeline | yes | 1 |
| F1 6 | D. User appraisal of new features | Eat & Track (S.R.L.) — D. User appraisal of new features | yes | 1 |
| F1 7 | E. Feature tree of user stories | Eat & Track (S.R.L.) — E. Feature tree of user stories | yes | 1 |
| F1 8 | F. Gaps and [VERIFY] items | Eat & Track (S.R.L.) — F. Gaps and [VERIFY] items | yes | 1 |
| F1 9 | G. Sources | Eat & Track (S.R.L.) — G. Sources | yes | 1 |
| F1 10 | Research log | Eat & Track (S.R.L.) — Research log | yes | 1 |
| F1 11 | Review (C3) | Eat & Track (S.R.L.) — Review (C3) | yes | 1 |
| F1 12 | Store disambiguation (from report) | (none: merged into the slot intro / block) | no | 0 |
| F1 13 | Disambiguation table (report) | Store disambiguation — Disambiguation table (report) | yes | 1 |
| F1 14 | Closing statement of the report | Store disambiguation — Closing statement of the report | yes | 1 |
| F1 15 | Excluded homonyms: sources (report, section G and works cited) | Store disambiguation — Excluded homonyms: sources (report, section G and works cited) | yes | 1 |
| F1 16 | Eat and Track (Campbell Ventures LLC) (from report) | (none: merged into the slot intro / block) | no | 0 |
| F1 17 | A. Identity | Eat and Track (Campbell Ventures) — A. Identity | yes | 1 |
| F1 18 | B. Feature inventory | Eat and Track (Campbell Ventures) — B. Feature inventory | yes | 1 |
| F1 19 | C. Change timeline | Eat and Track (Campbell Ventures) — C. Change timeline | yes | 1 |
| F1 20 | D. User appraisal of new features | Eat and Track (Campbell Ventures) — D. User appraisal of new features | yes | 1 |
| F1 21 | E. Feature tree of user stories | Eat and Track (Campbell Ventures) — E. Feature tree of user stories | yes | 1 |
| F1 22 | F. Gaps and [VERIFY] items | Eat and Track (Campbell Ventures) — F. Gaps and [VERIFY] items | yes | 1 |
| F1 23 | G. Sources (report) | Eat and Track (Campbell Ventures) — G. Sources (report) | yes | 1 |
| F1 24 | Mero: Macro Meal Planner (from report) | (none: merged into the slot intro / block) | no | 0 |
| F1 25 | A. Identity | Mero: Macro Meal Planner — A. Identity | yes | 1 |
| F1 26 | B. Feature inventory | Mero: Macro Meal Planner — B. Feature inventory | yes | 1 |
| F1 27 | C. Change timeline | Mero: Macro Meal Planner — C. Change timeline | yes | 1 |
| F1 28 | D. User appraisal of new features | Mero: Macro Meal Planner — D. User appraisal of new features | yes | 1 |
| F1 29 | E. Feature tree of user stories | Mero: Macro Meal Planner — E. Feature tree of user stories | yes | 1 |
| F1 30 | F. Gaps and [VERIFY] items | Mero: Macro Meal Planner — F. Gaps and [VERIFY] items | yes | 1 |
| F1 31 | G. Sources (report) | Mero: Macro Meal Planner — G. Sources (report) | yes | 1 |
| F1 32 | Our research (our own web search, not from the report) | Mero: Macro Meal Planner — Our research (our own web search, not from the report) | yes | 1 |
| F1 33 | A. Identity (our research) | Mero: Macro Meal Planner — A. Identity (our research) | yes | 1 |
| F1 34 | B. Feature inventory (our research) | Mero: Macro Meal Planner — B. Feature inventory (our research) | yes | 1 |
| F1 35 | C. Change timeline (our research) | Mero: Macro Meal Planner — C. Change timeline (our research) | yes | 1 |
| F1 36 | D. User appraisal of new features (our research) | Mero: Macro Meal Planner — D. User appraisal of new features (our research) | yes | 1 |
| F1 37 | E. Feature tree (our research) | Mero: Macro Meal Planner — E. Feature tree (our research) | yes | 1 |
| F1 38 | F. Gaps and [VERIFY] items (our research) | Mero: Macro Meal Planner — F. Gaps and [VERIFY] items (our research) | yes | 1 |
| F1 39 | G. Sources (our research) | Mero: Macro Meal Planner — G. Sources (our research) | yes | 1 |
| F1 40 | Research log (our research) | Mero: Macro Meal Planner — Research log (our research) | yes | 1 |
| F1 41 | Mero Aahar (softech Foundation / Shrijana Rijal) (from report) | (none: merged into the slot intro / block) | no | 0 |
| F1 42 | A. Identity | Mero Aahar — A. Identity | yes | 1 |
| F1 43 | B. Feature inventory | Mero Aahar — B. Feature inventory | yes | 1 |
| F1 44 | C. Change timeline | Mero Aahar — C. Change timeline | yes | 1 |
| F1 45 | D. User appraisal of new features | Mero Aahar — D. User appraisal of new features | yes | 1 |
| F1 46 | E. Feature tree of user stories | Mero Aahar — E. Feature tree of user stories | yes | 1 |
| F1 47 | F. Gaps and [VERIFY] items | Mero Aahar — F. Gaps and [VERIFY] items | yes | 1 |
| F1 48 | G. Sources (report) | Mero Aahar — G. Sources (report) | yes | 1 |
| F2 4 | 1. MyFitnessPal | (none: merged into the slot intro / block) | no | 0 |
| F2 5 | A. Identity | MyFitnessPal — A. Identity | yes | 1 |
| F2 6 | B. Feature inventory | MyFitnessPal — B. Feature inventory | yes | 1 |
| F2 7 | E. Feature tree | MyFitnessPal — E. Feature tree | yes | 1 |
| F2 8 | F. Gaps and [VERIFY] | MyFitnessPal — F. Gaps and [VERIFY] | yes | 1 |
| F2 9 | G. Sources | MyFitnessPal — G. Sources | yes | 1 |
| F2 10 | 2. YAZIO | (none: merged into the slot intro / block) | no | 0 |
| F2 11 | A. Identity | YAZIO — A. Identity | yes | 1 |
| F2 12 | B. Feature inventory | YAZIO — B. Feature inventory | yes | 1 |
| F2 13 | E. Feature tree | YAZIO — E. Feature tree | yes | 1 |
| F2 14 | F. Gaps and [VERIFY] | YAZIO — F. Gaps and [VERIFY] | yes | 1 |
| F2 15 | G. Sources | YAZIO — G. Sources | yes | 1 |
| F2 16 | 3. Lose It! | (none: merged into the slot intro / block) | no | 0 |
| F2 17 | A. Identity | Lose It! — A. Identity | yes | 1 |
| F2 18 | B. Feature inventory | Lose It! — B. Feature inventory | yes | 1 |
| F2 19 | E. Feature tree | Lose It! — E. Feature tree | yes | 1 |
| F2 20 | F. Gaps and [VERIFY] | Lose It! — F. Gaps and [VERIFY] | yes | 1 |
| F2 21 | G. Sources | Lose It! — G. Sources | yes | 1 |
| F2 1 | Competitor features: top food and exercise trackers (feature trees) | Top apps feature trees — introduction | no | 1 |
| F2 2 | How the three apps were chosen | Ranking rationale — How the three apps were chosen | yes | 1 |
| F2 3 | Review status | Ranking rationale — Review status | yes | 1 |

Overall: all line sequences equal.

## 4. References to the two source files

Search: `grep -rnE "competitor-features\.md|top-apps-feature-trees\.md" . --exclude-dir=.git --exclude-dir=node_modules`. The hits are in 12 files; the two sources, `goals/` and `docs/research/` only. Nothing in `scripts/`, `.github/`, `.claude/`, `CLAUDE.md`, `AGENTS.md`, `package.json` or any other `docs/` folder. Hits on `goals/competitor-features.md` (the goal file of the first research run, which stays) are not references to the source file and are marked so. The checks `check:refs`, `check:ids`, `docs:check` and `check:coverage` look at ids, not paths, so removal does not fail them; a backticked path to a deleted file would only mislead a reader.

Hits (path:line), 57 lines in all (26 of them in the unified file itself), grouped by file. "Update" says whether the hit must change before the two files are removed in S13.remove-sources. Hits are listed as found; the unified file's line numbers are those of the run above.

| File:line | What it is | Update before removal? |
| --- | --- | --- |
| `goals/ritm-feature-plan.md:43`, `:45` | The Inputs list names both source files and says the unified file replaces them after S13 | Yes, reword so the input is `docs/research/competitor-research.md` (otherwise the goal points to files that no longer exist) |
| `goals/ritm-feature-plan.state.json:102`, `:114`, `:126`, `:181`, `:193` | Step texts of S07, S07, S07, S10, S10 cite source line ranges ("competitor-features.md:363-405" and similar) | No: historical step wording, and the state file is not edited by this sub-step; the parent decides |
| `goals/README.md:23` | Names `goals/competitor-features.md` (the goal file), not the source file | No (false positive of the pattern; the goal file stays) |
| `goals/competitor-features.md:13` | "Output: `docs/research/competitor-features.md`", the goal that produced the file | No, historical (optional: add a note that the output moved to the unified file) |
| `goals/reports/competitor-features-2026-12-11.md:6`, `:25`, `:37`, `:43` | Report of the run that produced the sources | No, historical report |
| `docs/research/competitor-research.md:12`, `:13` | Purpose paragraph names both sources and their line counts | No, provenance; it already says the unified file replaces them after S13. Optional: add "(removed in S13; last commit `0d49963`)" |
| `docs/research/competitor-research.md:33`-`:39` | Evidence column of the app table in 1.2: `path:line` cites into the two sources (7 rows) | Yes, or accept as provenance: after removal these cites resolve only through `git show 0d49963:<path>`; re-point them to the unified file (chapter and line) or note the commit |
| `docs/research/competitor-research.md:42`, `:43` | Two more `path:line` cites (store disambiguation, ranking rationale) | Same as lines 33-39 |
| `docs/research/competitor-research.md:47`, `:74` | Text around the copied block in 1.3 naming source lines 1-17 | No, provenance (the block is inside the unified file); same optional commit note |
| `docs/research/competitor-research.md:55` | Inside the verbatim copied block: "Produced by `goals/competitor-features.md`" (the goal file) | No, and it must stay unchanged because the losslessness check compares this line |
| `docs/research/competitor-research.md:107`-`:116` | Chapter map in 1.5: the "Source file" column (10 rows) | No, provenance and the basis of this coverage check; optional commit note |
| `docs/research/competitor-research.md:130` | Cite `top-apps-feature-trees.md:23` for the ranks 2 and 3 note | Same as lines 33-39 (a `path:line` cite) |
| `docs/research/competitor-research.md:1585` | Chapter 10, copied intro sentence: "Companion to `docs/research/competitor-features.md` (Eat & Track)" | No: verbatim source text counted in the losslessness check; changing it needs a documented exception |
| `docs/research/competitor-features.md:3` | The source file itself (names the goal file) | Removed with the file |
| `docs/research/top-apps-feature-trees.md:4` | The source file itself | Removed with the file |
| `docs/research/work/baseline.md:9`, `:10`, `:40`, `:97`, `:129`, `:155` | Baseline inventory naming the sources; the script default list | No, historical record (the "before" counts); the script default only matters if it is rerun |
| `docs/research/work/context.md:155`, `:166`, `:167`, `:207`, `:251`, `:298`, `:301`, `:329` | S01 context notes with cites into the sources | No, historical notes |
| `docs/research/work/analysis.md:105` | One mention in the analysis table | No, historical notes |
| `docs/research/work/parts/ranking-and-review.md:4` | Scratch copy of the chapter 10 part, same sentence as line 1585 of the unified file | Removed as a duplicate |

Not found: `scripts/`, `.github/`, `.claude/`, `CLAUDE.md`, `AGENTS.md`, `package.json`, `docs/flow-*`, `docs/baseline`, `docs/backlog.md`, `docs/gaps.md`. So nothing the CI runs depends on the two files.

## 5. Script

Save as `coverage-count.mjs` and run from the repository root. It reads the two source files as they stand, so it must run before they are removed (afterwards use copies from `git show 0d49963:<path>`). The copy used is in the session scratchpad, `/tmp/claude-0/s/748617228305/scratchpad/coverage-count.mjs`.

```js
// Usage (repo root): node coverage-count.mjs   -> prints coverage tables, totals and losslessness checks as markdown
// Reads the two source files (from git HEAD via `git show` when --git is not needed it reads the working tree) and the unified file.
import { readFileSync } from 'node:fs';

const SRC1 = 'docs/research/competitor-features.md';
const SRC2 = 'docs/research/top-apps-feature-trees.md';
const UNI = 'docs/research/competitor-research.md';
const COLS = ['rows', 'stories', 'urls', 'cites', 'items', 'verify', 'quotes', 'conflicts'];

function load(path) {
  const text = readFileSync(path, 'utf8');
  const lines = text.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  const info = lines.map((raw, i) => ({ n: i + 1, raw }));
  let inFence = false;
  let tableLine = 0;
  for (const l of info) {
    l.fence = /^\s*```/.test(l.raw);
    l.inFence = inFence || l.fence;
    if (l.fence) inFence = !inFence;
    l.heading = null;
    l.dataRow = false;
    if (l.inFence) { tableLine = 0; continue; }
    const h = /^(#{1,6})\s+(.*\S)\s*$/.exec(l.raw);
    if (h) l.heading = { level: h[1].length, text: h[2] };
    if (/^\s*\|/.test(l.raw)) {
      tableLine += 1;
      const isSep = /^\s*\|[\s:|-]+\|\s*$/.test(l.raw) && l.raw.includes('-');
      if (tableLine >= 3 || (tableLine === 2 && !isSep)) l.dataRow = true;
    } else tableLine = 0;
  }
  return info;
}
function count(l) {
  const r = l.raw;
  return {
    rows: l.dataRow ? 1 : 0,
    stories: (r.match(/\bAs an? /g) || []).length,
    urls: (r.match(/https?:\/\/[^\s)>\]|`]+/g) || []).length,
    cites: (r.match(/\[(?:O?\d+|WC\d+)\]/g) || []).length,
    items: !l.inFence && /^\s*(?:[-*+]|\d+\.)\s/.test(r) ? 1 : 0,
    verify: (r.match(/\[VERIFY\]/g) || []).length,
    quotes: /^\s*>/.test(r) || /"[^"]{10,}"|“[^”]{10,}”/.test(r) ? 1 : 0,
    conflicts: /conflict/i.test(r) ? 1 : 0,
  };
}
function sumLines(ls) {
  const t = {}; for (const c of COLS) t[c] = 0;
  for (const l of ls) { const c = count(l); for (const k of COLS) t[k] += c[k]; }
  return t;
}
// baseline sections of a source file (same rules as baseline-count.mjs)
function sections(info) {
  const starts = info.filter((l) => l.heading).map((l) => l.n);
  if (!starts.length || starts[0] !== 1) starts.unshift(1);
  return starts.map((s, k) => {
    const e = k + 1 < starts.length ? starts[k + 1] - 1 : info.length;
    const own = info[s - 1].heading;
    return { start: s, end: e, level: own ? own.level : 0, title: own ? own.text : '(unheaded intro)', lines: info.slice(s - 1, e) };
  });
}

const s1 = load(SRC1), s2 = load(SRC2), uni = load(UNI);
const b1 = sections(s1), b2 = sections(s2);

// unified: find a slot, split it into regions (region 0 = before the first heading in the slot)
function slot(name) {
  const b = uni.find((l) => l.raw === `<!-- SLOT: ${name} BEGIN -->`);
  const e = uni.find((l) => l.raw === `<!-- SLOT: ${name} END -->`);
  if (!b || !e) throw new Error('slot not found ' + name);
  const body = uni.slice(b.n, e.n - 1); // lines strictly between the markers
  const regions = [];
  let cur = { start: body.length ? body[0].n : b.n + 1, heading: null, lines: [] };
  for (const l of body) {
    if (l.heading) { regions.push(cur); cur = { start: l.n, heading: l.heading.text, lines: [] }; }
    cur.lines.push(l);
  }
  regions.push(cur);
  for (const r of regions) r.end = r.lines.length ? r.lines[r.lines.length - 1].n : r.start;
  return { name, begin: b.n, end: e.n, body, regions };
}
// map: [file(1|2), slot, first baseline row, last baseline row, skipRegion0]
const MAP = [
  [1, null, 1, 1], // overview 1.3 block
  [1, 'eat-track-srl', 2, 11, 'Chapter 2'],
  [1, 'store-disambiguation', 12, 15, 'Chapter 3'],
  [1, 'eat-and-track-campbell', 16, 23, 'Chapter 4'],
  [1, 'mero-macro-meal-planner', 24, 40, 'Chapter 5'],
  [1, 'mero-aahar', 41, 48, 'Chapter 6'],
  [2, 'myfitnesspal', 4, 9, 'Chapter 7'],
  [2, 'yazio', 10, 15, 'Chapter 8'],
  [2, 'lose-it', 16, 21, 'Chapter 9'],
  [2, 'ranking-and-review', 1, 3, 'Chapter 10', true],
];
const out = [];
const results = []; // {file,row,sec,region,landed,before,after,srcHeading,uniHeading}
const slotsChecked = [];
for (const [file, sname, r0, r1, chap, skip0] of MAP) {
  const bs = file === 1 ? b1 : b2;
  if (!sname) {
    // overview: lines inside the fenced block in 1.3
    const bi = uni.findIndex((l) => l.raw === '```text' && uni[uni.findIndex((x) => x.raw.startsWith('### 1.3'))].n < l.n);
    let ei = bi + 1; while (!uni[ei].fence) ei++;
    const ls = uni.slice(bi + 1, ei);
    results.push({ file, row: 1, sec: bs[0], landed: `Chapter 1, section 1.3 (fenced block, lines ${ls[0].n}-${ls[ls.length - 1].n})`, region: { lines: ls, heading: null }, slotName: 'overview' });
    continue;
  }
  const sl = slot(sname);
  let regs = sl.regions.slice();
  const unmapped0 = skip0 ? regs.shift() : null;
  const rows = []; for (let r = r0; r <= r1; r++) rows.push(r);
  if (regs.length !== rows.length) throw new Error(`${sname}: ${regs.length} regions vs ${rows.length} rows`);
  rows.forEach((r, i) => {
    const reg = regs[i];
    const what = i === 0 && !skip0 && reg.heading === null ? `${chap}, slot \`${sname}\` intro (merged, no heading)` : `${chap}, slot \`${sname}\``;
    results.push({ file, row: r, sec: bs[r - 1], landed: `${what}, lines ${reg.start}-${reg.end}`, region: reg, slotName: sname });
  });
  slotsChecked.push({ sl, unmapped0 });
}
for (const x of results) { x.before = sumLines(x.sec.lines); x.after = sumLines(x.region.lines); }

const cell = (b, a) => (b === a ? `${b}` : `**${b}/${a}**`);
console.log('## Coverage table (before/after; a single number means equal; **b/a** marks a difference)\n');
console.log('| # | Src | Row | Baseline heading | Landed in the unified file | Rows | Stories | URLs | Cites | Items | VERIFY | Quotes | Conflicts |');
console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
const esc = (s) => s.replace(/\|/g, '\\|');
let k = 0;
const diffs = [];
const tot = (o) => { const t = {}; for (const c of COLS) t[c] = 0; return t; };
const tb = tot(), ta = tot();
for (const x of results) {
  k++;
  const cells = COLS.map((c) => cell(x.before[c], x.after[c]));
  COLS.forEach((c) => { tb[c] += x.before[c]; ta[c] += x.after[c]; if (x.before[c] !== x.after[c]) diffs.push(`${x.file === 1 ? 'F1' : 'F2'} row ${x.row} (${x.sec.title}): ${c} ${x.before[c]} -> ${x.after[c]}`); });
  console.log(`| ${k} | F${x.file} | ${x.row} | ${esc(x.sec.title)} (${x.sec.start}-${x.sec.end}) | ${x.landed} | ${cells.join(' | ')} |`);
}
console.log(`| | | | **Sum of 69 rows** | | ${COLS.map((c) => cell(tb[c], ta[c])).join(' | ')} |`);
console.log('\nDifferences found: ' + (diffs.length ? '\n- ' + diffs.join('\n- ') : 'none'));

// whole-chapter reconciliation: chapters 2-10 as one region + overview block
const c2 = uni.find((l) => l.raw.startsWith('## Chapter 2.')).n;
const c11 = uni.find((l) => l.raw.startsWith('## Chapter 11.')).n;
const chapters = sumLines(uni.slice(c2 - 1, c11 - 1));
const ov = results[0].region.lines;
const ovc = sumLines(ov);
console.log(`\n## Whole-file reconciliation\n`);
console.log(`Chapters 2-10 = unified lines ${c2}-${c11 - 1}; overview block = lines ${ov[0].n}-${ov[ov.length - 1].n}.\n`);
console.log('| Measure | Before (both files) | After: sum of 69 regions | After: chapters 2-10 as one region + overview block | Region sum minus before |');
console.log('| --- | --- | --- | --- | --- |');
const BEFORE = { rows: 378, stories: 146, urls: 200, cites: 856, items: 223, verify: 330, quotes: 84, conflicts: 27 };
const NAMES = { rows: 'Table rows', stories: 'User stories', urls: 'URLs', cites: 'Cites', items: 'List items', verify: 'VERIFY tags', quotes: 'Quote lines', conflicts: 'Conflict lines' };
for (const c of COLS) {
  const whole = chapters[c] + ovc[c];
  console.log(`| ${NAMES[c]} | ${BEFORE[c]} (script: ${tb[c]}) | ${ta[c]} | ${whole} | ${ta[c] - BEFORE[c]} |`);
}
const wb = (f) => readFileSync(f).length;
console.log(`\nBytes: before ${wb(SRC1)} + ${wb(SRC2)} = ${wb(SRC1) + wb(SRC2)}; unified file ${wb(UNI)} (whole file, includes chapters 1, 11-13 and all new text).`);
console.log(`Sections: ${results.length}.`);

// losslessness
function lcs(a, b) {
  const n = a.length, m = b.length;
  let prev = new Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    const cur = new Array(m + 1).fill(0);
    for (let j = 1; j <= m; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
    prev = cur;
  }
  return prev[m];
}
const keep = (ls) => ls.filter((l) => l.raw.trim() !== '' && !l.heading).map((l) => l.raw);
console.log('\n## Losslessness (non-blank, non-heading lines)\n');
console.log('| Check | Source lines | Unified lines | Equal in order | Missing | Extra | Reordered |');
console.log('| --- | --- | --- | --- | --- | --- | --- |');
let allOk = true;
function cmp(label, a, b) {
  const eq = a.length === b.length && a.every((v, i) => v === b[i]);
  let missing = 0, extra = 0, reord = 0;
  if (!eq) {
    const l = lcs(a, b);
    missing = a.length - l; extra = b.length - l;
    reord = 0; // refined below by multiset test
    const ms = new Map(); for (const v of a) ms.set(v, (ms.get(v) || 0) + 1);
    let common = 0; for (const v of b) { if (ms.get(v) > 0) { ms.set(v, ms.get(v) - 1); common++; } }
    reord = common - l; missing = a.length - common; extra = b.length - common;
    allOk = false;
  }
  console.log(`| ${label} | ${a.length} | ${b.length} | ${eq ? 'yes' : 'NO'} | ${missing} | ${extra} | ${reord} |`);
  return eq;
}
// source 1 line 1 is the H1 heading (excluded); in the unified block it sits inside a fence, so drop its line there
const bySlot = new Map();
for (const x of results) {
  let a = keep(x.sec.lines);
  let b = x.slotName === 'overview' ? x.region.lines.filter((l) => l.raw.trim() !== '' && !/^# /.test(l.raw)).map((l) => l.raw) : keep(x.region.lines);
  if (!bySlot.has(x.slotName + x.file)) bySlot.set(x.slotName + x.file, { a: [], b: [], x });
  const e = bySlot.get(x.slotName + x.file); e.a.push(...a); e.b.push(...b);
  const ok = cmp(`F${x.file} row ${x.row}`, a, b);
  if (!ok) { /* details printed below */ const al = new Set(b); a.filter((v) => !al.has(v)).forEach((v) => console.log('  missing: ' + v.slice(0, 100))); }
}
console.log('\nPer slot (all baseline rows of the slot concatenated vs all non-heading non-blank lines of the slot):\n');
console.log('| Slot | Source lines | Unified lines | Equal in order | Missing | Extra | Reordered |');
console.log('| --- | --- | --- | --- | --- | --- | --- |');
for (const [key, e] of bySlot) {
  if (e.x.slotName === 'overview') { cmp('overview block', e.a, e.b); continue; }
  const sl = slotsChecked.find((s) => s.sl.name === e.x.slotName).sl;
  cmp(`${e.x.slotName} (F${e.x.file})`, e.a, keep(sl.body));
}
// per file: concatenation over slots
for (const f of [1, 2]) {
  const src = keep(f === 1 ? s1 : s2);
  let b = [];
  for (const [key, e] of bySlot) if (e.x.file === f) b.push(...e.b);
  // slot content order follows the unified chapter order (ch 3 before ch 4 differs from source order); compare as source-order concatenation of rows
  const a = []; for (const x of results.filter((r) => r.file === f)) a.push(...keep(x.sec.lines).concat([]));
  const srcOrder = f === 1 ? [] : [];
  void srcOrder; void a; void b;
  console.log(`\nF${f} whole file: ${src.length} non-blank non-heading source lines; sum over its sections ${results.filter((r) => r.file === f).reduce((t, r) => t + keep(r.sec.lines).length, 0)}.`);
}
// headings
console.log('\n## Headings\n');
console.log('| Row | Source heading | Unified heading | Text kept | Occurrences of the unified heading in the file |');
console.log('| --- | --- | --- | --- | --- |');
for (const x of results) {
  const sh = x.sec.title;
  const uh = x.region.heading;
  const occ = uh ? uni.filter((l) => l.heading && l.heading.text === uh).length : 0;
  const kept = uh ? (uh === sh || uh.endsWith(' — ' + sh)) : false;
  console.log(`| F${x.file} ${x.row} | ${esc(sh)} | ${uh ? esc(uh) : '(none: merged into the slot intro / block)'} | ${kept ? 'yes' : 'no'} | ${occ} |`);
}
console.log(`\nLosslessness overall: ${allOk ? 'all line sequences equal' : 'DIFFERENCES, see tables'}`);
```

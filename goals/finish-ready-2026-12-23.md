# Goal: finish the partly done tasks of the 2026-12-22 ready run

## Description

Owner request 2026-12-23: finish what is left from `goals/ready-2026-12-22.md`. One pull request per batch.

## Decisions (owner, 2026-12-23)

- Phone charts, save-as-picture and print (896, 897): add the needed libraries.
- 904: build the catalog search and barcode chain (248, 250 to 254).
- Story image (472): food names hidden by default; build the screen (473).
- 201 waits for F-057 (not selected). 881 keeps waiting for the SDK. 900 has nothing left (file import dropped).

## Tasks

| Batch | Tasks | Agent | Status |
| --- | --- | --- | --- |
| A | 194, 882, 885 | typescript-pro — small fixes across food, apps — .claude/agents | todo |
| B | 472, 473 | typescript-pro — domain and screens; review react-reviewer — .claude/agents | web merged (#456); phone (909) built with batch C, not merged |
| C | 896, 897 | expo-react-native-expert — native libraries — .claude/agents | built (896, 897, 909), not merged, not tried on a device |
| D | 248, 250 to 254, 904 | typescript-pro — migration, domain, screens; review security-reviewer — .claude/agents | built in part, not merged: phone scan, decoder and import job open |

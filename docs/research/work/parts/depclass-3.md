# Dependency classification, part 3 (PF-097 to PF-143)

Hard needs follow the S24 rule; soft relations are shown for completeness. Register line numbers are in `docs/flow-02/feature-register.md`.

| Entry | Hard needs | Soft relations | Reasons |
| --- | --- | --- | --- |
| PF-097 | PF-003, PF-001, PF-002 | none | PF-003: F-027 and F-035 depend on F-015 (register lines 37, 45), the scan it handles; PF-001: reuses food_search_catalog introduced there; PF-002: applies the picked product to the current food entry |
| PF-098 | PF-026 | PF-063, PF-002 | PF-026: extends the goals setting and its command food_set_goal; soft: PF-063 only the same owner-only handling; PF-002 day already exists |
| PF-099 | none | PF-002, PF-034, PF-100, PF-105 | soft: those journal commands write events in SQL (ADR-016) that already exists; they feed the log, the arrow points to this entry, not from it |
| PF-100 | PF-034 | PF-109, PF-125 | PF-034: F-019 depends on F-018 (register line 29), the workout sets the draft holds; soft: PF-109 shares operation id (mutual); PF-125 is a later extension of this draft |
| PF-101 | PF-034 | PF-049, PF-120, PF-104 | PF-034: F-023 depends on F-018 (register line 33), the sessions and exercises it writes; soft: PF-049 is the reverse file path; PF-120 follows this import; PF-104 helper is related but separate |
| PF-102 | PF-034 | none | PF-034: F-045 depends on F-018 (register line 55), the sessions on the grid |
| PF-103 | PF-034 | PF-092 | PF-034: F-048 depends on F-018 (register line 58), the set completion that starts the timer; soft: PF-092 only for an optional end-of-rest notification |
| PF-104 | PF-034 | PF-101, PF-119 | PF-034: F-051 depends on F-008 (register line 61), the load and set entities; soft: PF-101 related but separate function; PF-119 shares the equipment table (mutual) |
| PF-105 | PF-076, PF-108 | PF-127 | PF-076: F-067 depends on F-020 (register line 77), the invitation it lists; PF-108: Dependencies bullet of PF-108 names it as resting on the server read rule; soft: PF-127 closed connection needs a new invitation, which already exists in SQL (mutual) |
| PF-106 | PF-076, PF-108 | PF-107 | PF-076: F-068 depends on F-020 (register line 78), the trainer side of a pair; PF-108: client must never read the note, decided by the server read rule (PF-108 lists it); soft: shares the coaching slot of the session screen (mutual) |
| PF-107 | PF-034, PF-076, PF-108 | PF-106 | PF-034: F-069 depends on F-018 (register line 79), the completed workout commented; PF-076: F-069 depends on F-021 (line 79), the workout grant mapped by PF-076; PF-108: read rule (PF-108 lists it as resting on it); soft: shares the coaching slot (mutual) |
| PF-108 | none | PF-076, PF-097, PF-105, PF-106, PF-107, PF-115, PF-126, PF-127, PF-134 | soft: PF-076 and PF-097 are only examples named in its text; PF-105,106,107,115,126,127,134 rest on this entry so the arrow points to PF-108 |
| PF-109 | none | PF-100, PF-099, PF-002, PF-034 | soft: PF-100 shares operation id (mutual); PF-099 writes events in the same transaction (ADR-016, exists); PF-002 and PF-034 are users of the runner, arrow reversed |
| PF-110 | PF-002 | PF-003, PF-097 | PF-002: F-016 depends on F-014 (register line 26), the manual label form PF-002 maps; soft: PF-003 camera handling shared; PF-097 failed-scan fallback is a possible entry point [VERIFY] |
| PF-111 | PF-057, PF-070, PF-076, PF-079, PF-034 | none | PF-057: F-024 depends on F-011 (line 34), trainer-authored plans; PF-070: F-024 depends on F-011 (line 34), same register feature; PF-076: F-024 depends on F-022 (line 34), trainer read mapped by PF-076; PF-079: reads coaching_plans and coaching_plan_assignments that PF-079 describes; PF-034: compares against the performed session (F-018 mapped by PF-034) |
| PF-112 | PF-004 | PF-003, PF-001 | PF-004: F-028 depends on F-012 (line 38), the personal food screen and food_personal_foods table; soft: PF-003 scan path looks in own foods first (existing flow); PF-001 catalog fallback only |
| PF-113 | PF-004 | PF-002 | PF-004: F-030 depends on F-012 (line 40), the personal food screen; soft: PF-002 energy per 100 g in day totals, existing |
| PF-114 | PF-002 | PF-014, PF-004 | PF-002: F-031 depends on F-017 (line 41), the day view PF-002 maps; soft: PF-014 is an alternative entry path; PF-004 routine templates only resemble personal foods |
| PF-115 | PF-002, PF-076, PF-108 | none | PF-002: F-039 depends on F-017 (line 49), the food day it marks; PF-076: the coach reads the mark under nutrition sharing (F-021, F-090) introduced by PF-076; PF-108: read rule (PF-108 lists it as resting on it) |
| PF-116 | PF-034 | PF-117, PF-118, PF-100 | PF-034: F-046 depends on F-018 (line 56), sets and sessions; soft: same set row (mutual with PF-117, PF-118); the draft gains a field, PF-100 only recovers it |
| PF-117 | PF-034 | PF-116, PF-118, PF-123, PF-100 | PF-034: F-049 depends on F-018 (line 59), the sets; soft: same set row; PF-123 previous-set reference affected (mutual); draft stores the flag |
| PF-118 | PF-034 | PF-116, PF-117, PF-076 | PF-034: F-050 depends on F-018 (line 60), the sets; soft: same set row; PF-076 trainer view uses the existing authorization |
| PF-119 | PF-035 | PF-104, PF-034 | PF-035: F-052 depends on F-007 (line 62), the exercise library; soft: PF-104 shares the equipment table (mutual); PF-034 exercise picker already exists |
| PF-120 | PF-101 | PF-034 | PF-101: F-053 depends on F-023 (line 63), the import batch it undoes; soft: sessions it soft-deletes already exist |
| PF-121 | PF-034 | PF-035, PF-076 | PF-034: F-054 depends on F-018 (line 64), the sets and sessions; soft: exercise library and trainer notes are existing entities, only touched |
| PF-122 | PF-034 | none | PF-034: F-055 depends on F-018 (line 65), the stored sets |
| PF-123 | PF-037, PF-034 | PF-124, PF-117 | PF-037: F-057 depends on F-010 (line 67), the routine entity; PF-034: F-057 depends on F-018 (line 67), the sets; soft: PF-124 shares the routine entity (mutual); PF-117 warm-ups may count as previous (mutual) |
| PF-124 | PF-037, PF-057, PF-070, PF-034 | PF-123 | PF-037: F-058 depends on F-010 (line 68), the routine entity; PF-057: refusal for routines authored by a trainer needs trainer-authored plans (F-011); PF-070: same F-011 trainer-authored plans; PF-034: compares the performed session (F-018); soft: PF-123 shares the routine entity (mutual) |
| PF-125 | PF-100, PF-109, PF-034 | none | PF-100: extends the device draft store; PF-109: builds on pending commands and operation ids; PF-034: F-059 depends on F-018 (line 69), the finish command |
| PF-126 | PF-036, PF-034, PF-108 | none | PF-036: adds detail_level to transfer_imported_activities, PF-036 table; F-063 depends on F-061; PF-034: F-061 also mapped by PF-034, F-063 depends on F-061 (line 73); PF-108: field-level filtering decided server side (PF-108 lists it) |
| PF-127 | PF-076, PF-108 | PF-105 | PF-076: F-065 depends on F-020 (line 75), the relationship; PF-108: can_read must treat the ended state as deny (PF-108 lists it); soft: a new connection needs an invitation that already exists in SQL (mutual) |
| PF-128 | PF-092, PF-076 | PF-129 | PF-092: F-071 depends on F-009 (line 81), notification delivery; PF-076: F-071 depends on F-020 (line 81); soft: shares scheduler and email path (mutual) |
| PF-129 | PF-092, PF-076 | PF-128, PF-108 | PF-092: F-072 depends on F-009 (line 82); PF-076: F-072 depends on F-022 (line 82), mapped by PF-076; soft: PF-128 shares scheduler (mutual); PF-108 read rule existing |
| PF-130 | PF-076 | PF-108, PF-115 | PF-076: F-073 depends on F-020 (line 83), the pair; soft: PF-108 read rule existing; PF-115 another client-completed status, same pattern only |
| PF-131 | PF-057, PF-070, PF-079, PF-076 | none | PF-057: F-075 depends on F-011 (line 85); PF-070: F-075 depends on F-011 (line 85); PF-079: depends on the plan entities PF-079 names; PF-076: adds tags to the trainer client list (F-090) mapped by PF-076 |
| PF-132 | PF-088 | PF-134, PF-135 | PF-088: F-076 depends on F-001 (line 86), accounts; soft: later discovery rows use the profile, arrow reversed |
| PF-133 | PF-132 | none | PF-132: F-077 depends on F-076 (line 87), the profiles it searches |
| PF-134 | PF-132, PF-076, PF-108 | PF-105 | PF-132: F-078 depends on F-076 (line 88); PF-076: creates the invitation of F-020 when accepted; PF-108: read rule (PF-108 lists it as resting on it); soft: PF-105 invitation list only |
| PF-135 | PF-134 | PF-132, PF-136 | PF-134: F-079 depends on F-078 (line 89); soft: PF-132 is upstream only through PF-134; PF-136 extends this entry, arrow reversed |
| PF-136 | PF-135 | PF-134, PF-132 | PF-135: adds two columns to its availability table; F-080 depends on F-079 (line 90); soft: upstream only through PF-135 |
| PF-137 | PF-135, PF-132, PF-087 | PF-090, PF-091 | PF-135: F-083 depends on F-079 (line 93); PF-132: F-083 depends on F-076 (line 93); PF-087: link released after confirmed payment F-081 mapped by PF-087; soft: also map F-081, entitlement variants |
| PF-138 | PF-135, PF-132, PF-087 | PF-090, PF-091 | PF-135: F-084 depends on F-079 (line 94); PF-132: F-084 depends on F-076 (line 94); PF-087: payment F-081 mapped by PF-087; soft: also map F-081, entitlement variants |
| PF-139 | PF-132, PF-076, PF-087 | PF-128 | PF-132: F-085 depends on F-076 (line 95); PF-076: creates the coaching invitation via consent (F-020); PF-087: payment F-081 mapped by PF-087; soft: in-app channel has no entity; message entry is only the closest |
| PF-140 | PF-132, PF-083, PF-087 | PF-141 | PF-132: F-086 depends on F-076 (line 96); PF-083: F-086 depends on F-082 (line 96), content library mapped by PF-083; PF-087: F-082 depends on F-081 (line 92), payments mapped by PF-087; soft: shares the private-storage read (mutual) |
| PF-141 | PF-083, PF-087, PF-132 | PF-140 | PF-083: F-087 depends on F-082 (line 97); PF-087: payment confirmation calls the grant; PF-132: F-087 depends on F-076 (line 97); soft: shares the storage read (mutual) |
| PF-142 | PF-135, PF-140, PF-141, PF-137, PF-138, PF-087, PF-132 | none | PF-135: F-088 depends on F-079 (line 98); PF-140: F-088 depends on F-082 (line 98), course content; PF-141: F-088 depends on F-082 (line 98), video content; PF-137: the bundle references the service offer; PF-138: the bundle references the service offer; PF-087: payment F-081; PF-132: profile and offers |
| PF-143 | PF-132, PF-137, PF-138, PF-139, PF-087 | none | PF-132: F-089 depends on F-076 (line 99); PF-137: the offer a link points to; PF-138: the offer a link points to; PF-139: the offer a link points to; PF-087: F-081 payment mapped by PF-087 |

## Mutual pairs

Both directions are soft in these pairs (shared entity, screen or path, no single owner of the thing needed):

- PF-100 and PF-109
- PF-104 and PF-119
- PF-105 and PF-127
- PF-106 and PF-107
- PF-116 and PF-117
- PF-116 and PF-118
- PF-117 and PF-118
- PF-117 and PF-123
- PF-123 and PF-124
- PF-128 and PF-129
- PF-140 and PF-141

## Verification script

```python
import re
t=open('/home/user/REPS/docs/research/reps-feature-proposals.md').read()
allids=set(re.findall(r'(?m)^#### (PF-\d+)',t))
parts=re.split(r'(?m)^#### (PF-\d+)',t)
dep={}
for i in range(1,len(parts),2):
    m=re.search(r'(?ms)^- Dependencies:.*?(?=^- [A-Z])',parts[i+1])
    dep[parts[i]]=set(re.findall(r'PF-\d+',m.group(0))) if m else set()
rows={}
for l in open('/home/user/REPS/docs/research/work/parts/depclass-3.md'):
    if re.match(r'\| PF-\d+ \|',l):
        c=[x.strip() for x in l.strip().strip('|').split('|')]
        rows[c[0]]=(set(re.findall(r'PF-\d+',c[1])),set(re.findall(r'PF-\d+',c[2])))
assert len(rows)==47
nh=ns=0;g={}
for k,(h,s) in rows.items():
    assert k not in h|s, k
    assert (h|s)<=allids
    miss=dep[k]-(h|s)
    assert not miss,(k,miss)
    nh+=len(h);ns+=len(s);g[k]=h
print('rows',len(rows),'hard',nh,'soft',ns)
st={};cyc=False
def dfs(u):
    global cyc
    st[u]=1
    for v in g.get(u,()):
        if v in g:
            if st.get(v)==1: cyc=True
            elif v not in st: dfs(v)
    st[u]=2
for k in g:
    if k not in st: dfs(k)
print('cycle in range',cyc)
```

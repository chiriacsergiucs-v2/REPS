# Dependency classification, PF-001 to PF-048 (step S24, part 1)

Rule: HARD = the entry needs, builds on or extends the other PF, or reads or writes a table, column, function, screen or type that the other PF's Possible implementation introduces, or the other PF is the register-listed prerequisite of the same register feature. SOFT = shared existing screen or entity, possible merge, a later extension that follows this entry (recorded as hard on the other entry), an alternative, transitive reach, or background. Prerequisites that are not PF entries are ignored. Where the text names alternatives ("PF-001 or PF-004"), the catalog (PF-001) is taken as the hard edge and the other is soft.

| Entry | Hard needs | Soft relations | Reasons |
| --- | --- | --- | --- |
| PF-001 | none | PF-003, PF-006, PF-008, PF-010, PF-011, PF-013, PF-018 | soft: those entries read or extend the table PF-001 introduces, so the arrows point to PF-001, not from it |
| PF-002 | none | PF-022, PF-024, PF-026, PF-033 | soft: they reuse the `food_day_macro_totals` view that PF-002 introduces (they hold the hard edge) |
| PF-003 | PF-001 | none | PF-001: scan resolves a GTIN against the indexed `food_catalog_products.gtin` that PF-001 introduces |
| PF-004 | none | PF-001, PF-005, PF-008, PF-010, PF-016, PF-020 | soft: PF-001 is only one possible source for a recipe ingredient; the others reference or extend personal foods, so they follow PF-004 |
| PF-005 | none | PF-004, PF-012, PF-014 | soft: lines copy label values of `food_entries` (not a PF-004 table); PF-012 and PF-014 share the day view and add flow |
| PF-006 | PF-001 | PF-004, PF-010, PF-019, PF-020 | PF-001: adds grade columns to `food_catalog_products`, a table PF-001 introduces; soft: PF-004 is the alternative food source; PF-019 and PF-020 supply optional nutrient columns only if the grade is computed in Reps; PF-010 follows |
| PF-007 | PF-009, PF-013, PF-001 | PF-011 | PF-009: reuses the meal-photo table and storage PF-009 introduces; PF-013: reuses the draft entry and confirmation step PF-013 introduces; PF-001: food matching runs against the catalog PF-001 introduces; soft: PF-011 changes the same route check but PF-007 adds its own route value |
| PF-008 | PF-001 | PF-004, PF-018 | PF-001: `food_favourites` references `food_catalog_products`; register F-029 depends on F-005 (feature-register.md:39), the register feature of PF-001; soft: PF-004 is the alternative food reference; PF-018 shares the search screen and follows |
| PF-009 | none | PF-007, PF-044 | soft: they reuse the photo table, bucket or `src/platform/media/` that PF-009 introduces, so they follow it |
| PF-010 | PF-001 | PF-004, PF-006 | PF-001: reads `food_catalog_products` records; PF-004 is the alternative source; soft: PF-004 is an alternative food source; PF-006 matters only if a grade is shown |
| PF-011 | PF-001 | PF-005, PF-012, PF-014 | PF-001: the `catalog` route and `catalog_product_id` column point at `food_catalog_products` and the search path uses CatalogSearchScreen of PF-001; soft: they share the add screen or copy action; no new thing of PF-011 is needed |
| PF-012 | none | PF-005, PF-011, PF-032 | soft: they share the add and day screens or reuse `meal_slot`, so they follow PF-012 |
| PF-013 | PF-001 | PF-011, PF-015 | PF-001: matching step maps words to the catalog PF-001 introduces; soft: PF-011 shares the entry route; PF-015 reuses the draft list and follows |
| PF-014 | none | PF-005, PF-011 | soft: they share the copy action or add flow that already exists |
| PF-015 | PF-013 | PF-001 | PF-013: ends in the draft list and matching function PF-013 introduces; soft: reached only through PF-013 (transitive) |
| PF-016 | PF-001 | PF-004, PF-008 | PF-001: `food_ratings` references a food; the catalog table PF-001 introduces is taken as the base food source (PF-004 is the alternative); soft: PF-004 is the alternative food reference; PF-008 only shares the reference shape |
| PF-017 | PF-031 | PF-034 | PF-031: the combined view adds a weight card reading the body_weight_entries table PF-031 introduces; soft: exercise already exists in the journal-today composition; PF-034 activity is a later addition |
| PF-018 | PF-001 | PF-008 | PF-001: adds `verification` column and search argument to `food_catalog_products` and `food_search_catalog` that PF-001 introduces; soft: shares the search screen filter and follows |
| PF-019 | none | PF-002, PF-020, PF-021, PF-022, PF-028 | soft: PF-019 itself adds the nutrient columns and `food_day_nutrients` view; PF-002 and PF-022 share existing entries; PF-020, PF-021 and PF-028 extend it and so follow |
| PF-020 | PF-019, PF-001, PF-004 | PF-006, PF-021, PF-028 | PF-019: totals extend the `food_day_nutrients` view that PF-019 introduces; PF-001: adds the same nutrient columns to `food_catalog_products` that PF-001 introduces; PF-004: adds the same nutrient columns to `food_personal_foods` that PF-004 introduces; soft: they depend on its columns, so the arrow points to PF-020 |
| PF-021 | PF-020, PF-002 | PF-022 | PF-020: needs the fibre and sugar-alcohol columns PF-020 introduces; PF-002: needs carbohydrate totals from the `food_day_macro_totals` view PF-002 introduces and its day summary; soft: shares the carbohydrate totals that PF-002's view supplies |
| PF-022 | PF-002 | PF-019, PF-026 | PF-002: uses the `food_day_macro_totals` view that PF-002 introduces; soft: they reuse the view or breakdown and follow |
| PF-023 | none | PF-019 | soft: the catalogue says it may be the same feature (possible merge); nothing is designed |
| PF-024 | PF-002 | PF-022, PF-026, PF-033 | PF-002: reads per-date macro totals from the `food_day_macro_totals` view PF-002 introduces; soft: PF-022 shares the view and adds only a breakdown; PF-026 and PF-033 reuse the series and follow |
| PF-025 | PF-022 | PF-031, PF-041, PF-048 | PF-022: its macro half is the macro-breakdown entry PF-022; soft: health and body metrics overlap or share a body domain not yet placed |
| PF-026 | PF-002 | PF-022, PF-027, PF-028, PF-031, PF-032, PF-033 | PF-002: progress compares day totals, incl. macros, from the view PF-002 introduces; soft: PF-022 shares the totals; PF-027 and PF-031 feed only an optional calculator; PF-028, PF-032 and PF-033 extend the goals table and follow |
| PF-027 | none | PF-026, PF-029, PF-030, PF-031 | soft: they consume or reuse its results or weight input, so they follow |
| PF-028 | PF-026, PF-020 | PF-019, PF-022, PF-040 | PF-026: extends the goals files and screen PF-026 introduces; PF-020: progress needs the nutrient columns PF-020 introduces; soft: PF-019 and PF-022 only share totals; PF-040 reuses its table and follows |
| PF-029 | PF-027 | PF-026 | PF-027: reuses the pure calculator functions PF-027 introduces; soft: macro targets are only an input idea; nothing of PF-026 is read |
| PF-030 | PF-031 | PF-026, PF-027 | PF-031: reads body_weight_entries introduced by PF-031; soft: targets use their own table `body_calorie_targets`; PF-026 and PF-027 are related inputs, not read |
| PF-031 | none | PF-017, PF-027, PF-030, PF-041, PF-048 | soft: they share its body domain or read its weight, so they follow |
| PF-032 | PF-026, PF-012 | none | PF-026: extends goals files and screen of PF-026 with a per-slot section; PF-012: `food_meal_targets` uses the `meal_slot` column PF-012 introduces |
| PF-033 | PF-026 | PF-002 | PF-026: lives in the goals screen and goals files PF-026 introduces; soft: sums `food_day_totals`, which already exists; PF-002 is only background |
| PF-034 | none | PF-017, PF-036 | soft: PF-017 reuses the combined view; PF-036 shares the activity concept and follows |
| PF-035 | none | none | no PF prerequisite |
| PF-036 | none | PF-034, PF-039 | soft: share the activity or device ideas; PF-036 imports into its own tables |
| PF-037 | none | PF-038 | soft: PF-038 consumes the schedule and follows |
| PF-038 | PF-037 | none | PF-037: reads the training schedule PF-037 introduces |
| PF-039 | none | PF-036 | soft: shares the native-shell decision only |
| PF-040 | PF-028 | none | PF-028: a water goal reuses the nutrient-target table PF-028 introduces (goal part only) |
| PF-041 | none | PF-025, PF-031, PF-048 | soft: share the new body domain (placement undecided), a possible merge, or are overlaps |
| PF-042 | none | PF-012 | soft: shares the entry-time idea only |
| PF-043 | none | PF-045, PF-047, PF-048 | soft: share the new health domain folder (placement undecided) |
| PF-044 | none | PF-009, PF-031, PF-041 | soft: share bucket machinery, `src/platform/media/` or the body domain; PF-044 plans its own bucket and canvas resize |
| PF-045 | none | PF-002, PF-043, PF-047, PF-048 | soft: share the new health domain; the optional link uses existing `food_entries` and PF-002's day |
| PF-046 | PF-061 | PF-047, PF-057 | PF-061: is a variant of the training-aware meal plan; `food_plan_settings` is introduced by PF-061; soft: PF-057 only through PF-061 (transitive); PF-047 shares medication data (mutual) |
| PF-047 | none | PF-043, PF-045, PF-046, PF-048 | soft: share the health domain; PF-046 shares medication data (mutual) |
| PF-048 | none | PF-025, PF-041, PF-043, PF-045, PF-047 | soft: possible merge with body data or share the health domain |

## Mutual pairs

- PF-019 and PF-020: each names the other (PF-019 lists PF-020's nutrient columns; PF-020 extends PF-019's view). PF-019 itself introduces the columns and the `food_day_nutrients` view, so only PF-020 needs PF-019 (hard); PF-019 to PF-020 is soft.
- PF-046 and PF-047: each lists the other as sharing the medication data; neither introduces it before the other, so both directions are soft.
- PF-004 and PF-001: PF-004 says PF-001 may supply recipe ingredients, PF-001 says PF-004 follows it; no table of PF-001 is needed by PF-004, so both soft.
- PF-009 and PF-044, PF-031 and PF-041, PF-043 to PF-048 (shared new domain folders): each side only shares a domain folder or bucket machinery that has no owner yet, so these are soft both ways.
- PF-026 and PF-027 (and PF-030): each mentions the other as a possible input; neither reads a table of the other, so soft both ways.

## Verification script

```python
import re,sys
md=open(sys.argv[1]).read()
rows={}
for l in md.split('\n'):
    m=re.match(r'\| (PF-\d{3}) \| (.*?) \| (.*?) \| (.*) \|$',l)
    if m and m.group(1)!='Entry':
        rows[m.group(1)]=(m.group(2),m.group(3),m.group(4))
assert len(rows)==48 and list(rows)==[f"PF-{i:03d}" for i in range(1,49)],len(rows)
src=open('docs/research/reps-feature-proposals.md').read().split('\n')
idx=[i for i,l in enumerate(src) if re.match(r'#### PF-\d+',l)]
allids={re.match(r'#### (PF-\d+)',src[i]).group(1) for i in idx}
dep={}
for k,i in enumerate(idx):
    pid=re.match(r'#### (PF-\d+)',src[i]).group(1)
    s='\n'.join(src[i:idx[k+1] if k+1<len(idx) else len(src)])
    d=re.search(r'- Dependencies:(.*?)(?=\n- Conflicts:)',s,re.S)
    dep[pid]=set(re.findall(r'PF-\d+',d.group(1))) if d else set()
g={};hard=soft=0;bad=[]
for p,(h,s,r) in rows.items():
    H=set(re.findall(r'PF-\d+',h));S=set(re.findall(r'PF-\d+',s))
    for x in H|S:
        if x not in allids: bad.append((p,'missing id',x))
    if p in H|S: bad.append((p,'self'))
    if H&S: bad.append((p,'both',H&S))
    for x in dep[p]-H-S-{p}: bad.append((p,'unclassified',x))
    for x in H:
        if f"{x}:" not in r: bad.append((p,'no reason',x))
    g[p]=H;hard+=len(H);soft+=len(S)
print('rows',len(rows),'hard',hard,'soft',soft,'problems',bad)
# cycle within range (edges among range entries; edges to outside cannot return into range per this part only)
color={}
cyc=[]
def dfs(u,path):
    color[u]=1
    for v in g.get(u,()):
        if v not in g: continue
        if color.get(v)==1: cyc.append(path+[u,v])
        elif v not in color: dfs(v,path+[u])
    color[u]=2
for u in g:
    if u not in color: dfs(u,[])
print('cycles in range:',len(cyc),cyc[:3])
print('edges into other ranges:',sorted({(p,x) for p,H in g.items() for x in H if x not in g}))
```

Result: rows 48, hard 32, soft 117, problems none, cycles within the range 0 (one edge out of range: PF-046 to PF-061).

# Plan check (step S30)

Script-checked invariants of `docs/research/reps-implementation-plan.md` and `docs/research/reps-feature-proposals.md`. Proposals only.

| Check | Result | Detail |
| --- | --- | --- |
| PF table: 143 rows, unique, continuous | PASS | 143 rows |
| every PF entry in exactly one milestone | PASS | 143 assignments over 10 milestones |
| no hard PF dependency points to a later milestone | PASS | 175 hard edges, 0 violations |
| PT ids unique | PASS | 461 tasks |
| every task has all eight fields | PASS | 0 missing |
| every task names its feature (PF id) | PASS | 0 without |
| every task has a user story in the required format | PASS | 0 without: [] |
| every task has numbered acceptance criteria | PASS | 0 without: [] |
| every task has an effort 1-100 | PASS | 0 without |
| every PF entry has at least one task | PASS | checked per entry |
| no PT dependency is unknown | PASS | 0 |
| no PT dependency points to a later milestone | PASS | 0 |
| no PF id in a task Dependencies belongs to a later milestone unless the bullet says "later extension, no dependency" | PASS | 0 unmarked, 1 marked [('PT-765', 'PF-088')] |
| every path in Areas touched exists or is marked new or [VERIFY] | PASS | 1456 paths, 0 unmarked and missing [] |
| PA milestone = earliest milestone of its entries | PASS | 22 candidates, 0 mismatches [] |
| needed-by milestone of every PO row = lowest milestone among its tasks | PASS | 0 mismatches [] |
| PA ids unique | PASS | 22 |
| PRK ids unique | PASS | 20 |
| PO ids unique | PASS | 65 |
| provisional ids do not occur outside docs/research and goals | PASS | files: ['goals/reps-feature-plan.md', 'goals/reps-feature-plan.state.json'] |

Failed checks: 0.

## Script

```python
import re,collections,subprocess,os,fnmatch
R='/home/user/REPS/'
P=open(R+'docs/research/reps-implementation-plan.md').read()
prop=open(R+'docs/research/reps-feature-proposals.md').read()
res=[];F=[]
def chk(name,ok,detail):
    res.append((name,'PASS' if ok else 'FAIL',detail)); 
    if not ok: F.append(name)
# entries
tbl=prop[prop.index('## Proposal table'):prop.index('\n## Summary')]
pf_ids=re.findall(r'^\| (PF-\d+) \|',tbl,re.M)
chk('PF table: 143 rows, unique, continuous',len(pf_ids)==143==len(set(pf_ids)) and pf_ids==[f'PF-{i:03d}' for i in range(1,144)],f'{len(pf_ids)} rows')
# milestones
ms=P.index('## Milestones (S27)'); me=P.index('## Tasks (S28)')
msec=P[ms:me]
pm_pf={}
for x in re.split(r'\n(?=### PM-\d+)',msec)[1:]:
    k=re.match(r'### (PM-\d+)',x).group(1); pm_pf[k]=re.findall(r'^\| (PF-\d+) \|',x,re.M)
allp=[p for v in pm_pf.values() for p in v]
chk('every PF entry in exactly one milestone',sorted(allp)==sorted(pf_ids) and len(allp)==len(set(allp)),f'{len(allp)} assignments over {len(pm_pf)} milestones')
pf_pm={p:int(k[3:]) for k,v in pm_pf.items() for p in v}
# hard edges
hard={}
for k in (1,2,3):
    for l in open(R+f'docs/research/work/parts/depclass-{k}.md'):
        m=re.match(r'\| (PF-\d+) \| (.*?) \| (.*?) \| ',l)
        if m: hard[m.group(1)]=re.findall(r'PF-\d+',m.group(2))
viol=[(a,b) for a,v in hard.items() for b in v if pf_pm[b]>pf_pm[a]]
chk('no hard PF dependency points to a later milestone',not viol,f'{sum(len(v) for v in hard.values())} hard edges, {len(viol)} violations')
# tasks
ts=P.index('## Tasks (S28)'); te=P.index('### Index: entry to tasks')
tsec=P[ts:te]
tasks={}
for m in re.finditer(r'^##### (PT-\d+) (.+)\n((?:(?!##### |#### |### ).*\n?)*)',tsec,re.M):
    tasks[m.group(1)]=m.group(3)
chk('PT ids unique',len(tasks)==len(re.findall(r'^##### PT-\d+ ',tsec,re.M)),f'{len(tasks)} tasks')
pt_pm={};noserve=[];nostory=[];noac=[];noeff=[];nofield=[]
role=re.compile(r'As an? (client|trainer|visitor), I want .+?, so that .+',re.S)
for pid,b in tasks.items():
    for f in ['- In:','- Out:','- Areas touched:','- Acceptance criteria:','- Tests:','- Dependencies:','- Serves:','- Effort:']:
        if f not in b: nofield.append((pid,f))
    sv=re.search(r'- Serves:(.*?)(?=\n- Effort:)',b,re.S)
    pf=re.search(r'PF-\d+',sv.group(1)) if sv else None
    if not pf: noserve.append(pid)
    else: pt_pm[pid]=pf_pm[pf.group(0)]
    if not sv or not role.search(' '.join(sv.group(1).split())): nostory.append(pid)
    ac=re.search(r'- Acceptance criteria:(.*?)(?=\n- Tests:)',b,re.S)
    n=len(re.findall(r'\(\d+\)',ac.group(1))) if ac else 0
    if n<1: noac.append(pid)
    e=re.search(r'- Effort:\s*(\d+)',b)
    if not e or not 1<=int(e.group(1))<=100: noeff.append(pid)
chk('every task has all eight fields',not nofield,f'{len(nofield)} missing')
chk('every task names its feature (PF id)',not noserve,f'{len(noserve)} without')
chk('every task has a user story in the required format',not nostory,f'{len(nostory)} without: {nostory[:5]}')
chk('every task has numbered acceptance criteria',not noac,f'{len(noac)} without: {noac[:5]}')
chk('every task has an effort 1-100',not noeff,f'{len(noeff)} without')
chk('every PF entry has at least one task',all(any(v==pf_pm[p] and re.search(r'PF-\d+',re.search(r"- Serves:(.*?)(?=\n- Effort:)",tasks[t],re.S).group(0)).group(0)==p for t,v in pt_pm.items()) for p in pf_ids),'checked per entry')
# PT deps
unk=[];later=[]
for pid,b in tasks.items():
    d=re.search(r'- Dependencies:(.*?)(?=\n- Serves:)',b,re.S).group(1)
    for q in set(re.findall(r'PT-\d+',d))-{pid}:
        if q not in tasks: unk.append((pid,q))
        elif pt_pm[q]>pt_pm[pid]: later.append((pid,q))
chk('no PT dependency is unknown',not unk,f'{len(unk)}')
chk('no PT dependency points to a later milestone',not later,f'{len(later)}')

# (i) a PF id in a task's Dependencies that belongs to a later milestone must be marked as a later extension
later_pf=[];marked_pf=[]
for pid,b in tasks.items():
    dn=' '.join(re.search(r'- Dependencies:(.*?)(?=\n- Serves:)',b,re.S).group(1).split())
    for q in sorted(set(re.findall(r'PF-\d+',dn))):
        if pf_pm[q]>pt_pm[pid]:
            (marked_pf if 'later extension, no dependency' in dn else later_pf).append((pid,q))
chk('no PF id in a task Dependencies belongs to a later milestone unless the bullet says "later extension, no dependency"',not later_pf,f'{len(later_pf)} unmarked, {len(marked_pf)} marked {marked_pf}')
# (ii) every path in Areas touched exists in the repository or is marked new / [VERIFY] in its segment of the bullet
FILES=set(subprocess.run(['git','ls-files'],cwd=R,capture_output=True,text=True).stdout.split('\n'))
DIRS=set()
for f in FILES:
    p=os.path.dirname(f)
    while p: DIRS.add(p); p=os.path.dirname(p)
BASE={os.path.basename(f) for f in FILES}
ROOTS=('src/','supabase/','docs/','tests/','e2e/','scripts/','.claude/','.github/','public/','goals/')
def resolve(s,ctx):
    s=s.strip().rstrip(',.:;)')
    if '<' in s:
        rx=re.compile('^'+'[^/]*'.join(re.escape(x) for x in re.split(r'<[^>]*>',s))+'$')
        return any(rx.match(f) for f in FILES)
    if '*' in s or '{' in s:
        s=re.sub(r'\{[^}]*\}','*',s)
        if '/' not in s: return any(fnmatch.fnmatch(os.path.basename(f),s) for f in FILES)
        return any(fnmatch.fnmatch(f,s) for f in FILES) or any(fnmatch.fnmatch(d,s.rstrip('/')) for d in DIRS)
    s2=s.rstrip('/')
    if s2 in FILES or s2 in DIRS: return True
    if not s2.startswith(ROOTS):
        if '/' not in s2 and s2 in BASE: return True
        for d in set(re.findall(r'src/domains/([\w\-]+)',ctx)):
            if 'src/domains/%s/%s'%(d,s2) in FILES or 'src/domains/%s/%s'%(d,s2) in DIRS: return True
        for pre in ('src/','src/app/','src/platform/','tests/','supabase/'):
            if pre+s2 in FILES or pre+s2 in DIRS: return True
    return False
npaths=0;badpath=[]
for pid,b in tasks.items():
    a=' '.join(re.search(r'- Areas touched:(.*?)(?=\n- Acceptance criteria:)',b,re.S).group(1).split())
    a=re.sub(r'(?<=/)\s+','',a)
    for seg in a.split(';'):
        for m in re.finditer(r'`([^`]+)`',seg):
            sp=m.group(1).strip()
            if ' ' in sp or not (('/' in sp) or re.search(r'\.(tsx?|mjs|json|sql|md|yml|yaml|css|html|js)$',sp)): continue
            npaths+=1
            if not resolve(sp,a) and not re.search(r'\bnew\b|\[VERIFY',seg,re.I): badpath.append((pid,sp))
chk('every path in Areas touched exists or is marked new or [VERIFY]',not badpath,f'{npaths} paths, {len(badpath)} unmarked and missing {badpath[:5]}')
# PA
pa_sec=P[P.index('## ADR candidates (S26)'):ms]
pa_rows=[l for l in pa_sec.split('\n') if re.match(r'\| PA-\d+ \| ',l) and l.count('|')>=9]
bad_pa=[]
for l in pa_rows:
    c=[x.strip() for x in l.strip().strip('|').split('|')]
    pfs=re.findall(r'PF-\d+',c[4]); mil=re.search(r'PM-(\d+)',c[6])
    if not pfs or not mil or int(mil.group(1))!=min(pf_pm[p] for p in pfs): bad_pa.append(c[0])
chk('PA milestone = earliest milestone of its entries',not bad_pa,f'{len(pa_rows)} candidates, {len(bad_pa)} mismatches {bad_pa[:5]}')
pt_pmx={}
for x in re.split(r'\n(?=### PM-\d+ tasks)',tsec)[1:]:
    k=re.match(r'### (PM-\d+)',x).group(1)
    for t in re.findall(r'^##### (PT-\d+) ',x,re.M): pt_pmx[t]=k
# F8 rule: the needed-by milestone of a PO row is the lowest milestone among its tasks (PM-01 when it lists none)
so=P[P.index('\n## Risks and OPEN items'+' (S29)'):P.index('\n### Script'+' (S29)')]
bad_po=[]
for l in so.split('\n'):
    if l.startswith('| PO-'):
        c=l.split(' | ')
        pts=sorted(set(re.findall(r'PT-\d+',c[2])))
        need=min([pt_pmx[t] for t in pts if t in pt_pmx] or ['PM-01'])
        if need!=c[-1].strip(' |'): bad_po.append((c[0][2:],c[-1].strip(' |'),need))
chk('needed-by milestone of every PO row = lowest milestone among its tasks',not bad_po,f'{len(bad_po)} mismatches {bad_po[:5]}')
# provisional ids unique and not in repo
def ids(pref,txt): return re.findall(rf'^\| ({pref}-\d+) \|',txt,re.M)
pa_l=[l.split('|')[1].strip() for l in pa_rows]
chk('PA ids unique',len(pa_l)==len(set(pa_l))==22,f'{len(pa_l)}')
for pref in ('PRK','PO'):
    l=ids(pref,P)
    chk(f'{pref} ids unique',len(l)==len(set(l)) and len(l)>0,f'{len(l)}')
repo=subprocess.run("git ls-files | grep -v '^docs/research/' | xargs grep -lE '\\b(PF|PT|PA|PM|PRK|PO)-[0-9]+' 2>/dev/null | head",shell=True,capture_output=True,text=True,cwd=R).stdout.split()
chk('provisional ids do not occur outside docs/research and goals',all(f.startswith('goals/') for f in repo),f'files: {repo}')
out=['# Plan check (step S30)','','Script-checked invariants of `docs/research/reps-implementation-plan.md` and `docs/research/reps-feature-proposals.md`. Proposals only.','',
'| Check | Result | Detail |','| --- | --- | --- |']
for n,r,d in res: out.append(f'| {n} | {r} | {d} |')
out+=['',f'Failed checks: {len(F)}.','','## Script','','```python',open('/tmp/claude-0/s/748617228305/scratchpad/s30_check.py').read().rstrip(),'```']
open(R+'docs/research/work/plan-check.md','w').write('\n'.join(out)+'\n')
for n,r,d in res: print(r,n,'|',d)
```

# Final check (step S34)

Script-checked traceability and completeness at the end of the goal. Proposals only.

| Check | Result | Detail |
| --- | --- | --- |
| 96 of 96 catalogue features have an entry row in table A | PASS | 96 CAT rows |
| every catalogue feature reaches at least one task (CAT -> PF -> PT) | PASS | 96 of 96 |
| every task row in table B names an entry that has a table A row | PASS | 461 tasks |
| table A task lists equal table B grouping | PASS | 143 entries |
| every raw row behind a catalogue feature cites a line inside chapters 2-10 of the unified file | PASS | 318 raw rows, 0 outside: [] |
| a content word of every raw row appears within 2 lines of the cited chapter line | PASS | 317 rows checked, 1 without a 5-letter word skipped, 0 without a match: [] |
| PF-097..143 (beyond the competition) carry evidence in table A | PASS | 47 entries |
| every PF entry appears on the approval sheet | PASS | 143 rows |
| every PT task appears on the approval sheet | PASS | 461 rows |
| no decision pre-filled on the sheet (Decision column empty) | PASS | all blank |
| goal report has a section for every step S01-S34 | PASS | 34 of 34 |
| goal report has a section for every phase | PASS | phases 0 Prepare, A Unify, B Catalogue, C Reps features, D Plan, E Execution |
| every commit listed under a step carries that step id in its subject | PASS | 0 mismatches [] |
| every commit hash in the report exists | PASS | 47 hashes |
| goal report lists what is left open | PASS | section present |
| every step has evidence text in the report (except the step being closed) | PASS | 33 steps |
| state file: S01-S33 done | PASS | 33 steps done |

Failed checks: 0.

## Script

```python
import re,json,subprocess,collections,glob,datetime
R='/home/user/REPS/'
T=open(R+'docs/research/ritm-execution-traceability.md').read()
cr=open(R+'docs/research/competitor-research.md').read(); crl=cr.split('\n')
raw=open(R+'docs/research/work/raw-features.md').read()
prop=open(R+'docs/research/reps-feature-proposals.md').read()
state=json.load(open(R+'goals/reps-feature-plan.state.json'))
rep_path=sorted(glob.glob(R+'goals/reports/reps-feature-plan-*.md'))[-1]; rep=open(rep_path).read()
res=[];F=[]
def chk(n,ok,d):
    res.append((n,'PASS' if ok else 'FAIL',d))
    if not ok: F.append(n)
secA=T[T.index('### A. Entry to tasks'):T.index('### B. Task to entry')]
secB=T[T.index('### B. Task to entry'):T.index('### Matrix script')]
A={};B={}
for l in secA.split('\n'):
    if re.match(r'\| PF-\d+ \|',l):
        c=[x.strip() for x in l.strip().strip('|').split('|')]; A[c[0]]=c
for l in secB.split('\n'):
    if re.match(r'\| PT-\d+ \|',l):
        c=[x.strip() for x in l.strip().strip('|').split('|')]; B[c[0]]=c
shs=T[T.index('### 2. Entries (decision per entry)'):T.index('### 3. Tasks (decision per task)')]
sht=T[T.index('### 3. Tasks (decision per task)'):T.index('Totals:',T.index('### 3. Tasks (decision per task)'))]
SE={};ST={}
for l in shs.split('\n'):
    if re.match(r'\| PF-\d+ \|',l): c=[x.strip() for x in l.strip().strip('|').split('|')]; SE[c[0]]=c
for l in sht.split('\n'):
    if re.match(r'\| PT-\d+ \|',l): c=[x.strip() for x in l.strip().strip('|').split('|')]; ST[c[0]]=c
cat_sec=cr[cr.index('<!-- SLOT: catalogue-features BEGIN -->'):cr.index('<!-- SLOT: catalogue-features END -->')]
cat_raw={}
for l in cat_sec.split('\n'):
    if l.startswith('| CAT-'):
        c=[x.strip() for x in l.strip().strip('|').split('|')]; cat_raw[c[0]]=re.findall(r'RAW-[A-Z]+-\d+',c[4])
raw_src={}
for l in raw.split('\n'):
    if l.startswith('| RAW-'):
        c=[x.strip() for x in l.strip().strip('|').split('|')]; raw_src[c[0]]=c[-1]
ch2=next(i for i,l in enumerate(crl,1) if l.startswith('## Chapter 2.')); ch11=next(i for i,l in enumerate(crl,1) if l.startswith('## Chapter 11.'))
# chain
cat_pf={}
for pf,c in A.items():
    m=re.search(r'CAT-\d+',c[2])
    if m: cat_pf[m.group(0)]=pf
chk('96 of 96 catalogue features have an entry row in table A',len(cat_pf)==96==len(cat_raw) and set(cat_pf)==set(cat_raw),f'{len(cat_pf)} CAT rows')
pt_of=collections.defaultdict(list)
for t,c in B.items(): pt_of[c[3]].append(t)
chk('every catalogue feature reaches at least one task (CAT -> PF -> PT)',all(pt_of[cat_pf[c]] for c in cat_pf),f'{sum(1 for c in cat_pf if pt_of[cat_pf[c]])} of 96')
chk('every task row in table B names an entry that has a table A row',all(c[3] in A for c in B.values()),f'{len(B)} tasks')
chk('table A task lists equal table B grouping',all(sorted(re.findall(r'PT-\d+',A[p][5]))==sorted(pt_of[p]) for p in A),'143 entries')
# research source lines
bad=[];n=0
for c,rs in cat_raw.items():
    for r in rs:
        n+=1
        ls=[int(x) for x in re.findall(r'(?:competitor-research\.md:|line )(\d+)',raw_src.get(r,''))]
        if not ls or not all(ch2<=x<ch11 for x in ls): bad.append((r,ls))
chk('every raw row behind a catalogue feature cites a line inside chapters 2-10 of the unified file',not bad,f'{n} raw rows, {len(bad)} outside: {bad[:3]}')
# source text: some content word of the raw row appears within +-2 lines of the cited line
miss=[];skipped=0;checked=0
for l in raw.split('\n'):
    if not l.startswith('| RAW-'): continue
    c=[x.strip() for x in l.strip().strip('|').split('|')]
    ls=[int(x) for x in re.findall(r'(?:competitor-research\.md:|line )(\d+)',c[-1])]
    toks={w_ for w_ in re.findall(r'[a-z]{5,}',' '.join(c[2:-3]).lower())}
    if not ls or not toks: skipped+=1; continue
    checked+=1
    win=' '.join(crl[max(0,ls[0]-3):ls[0]+2]).lower()
    if not any(w_ in win for w_ in toks): miss.append((c[0],ls[0]))
chk('a content word of every raw row appears within 2 lines of the cited chapter line',not miss,f'{checked} rows checked, {skipped} without a 5-letter word skipped, {len(miss)} without a match: {miss[:3]}')
chk('PF-097..143 (beyond the competition) carry evidence in table A',all(not A[f'PF-{i:03d}'][3].startswith('register/evidence: no evidence') for i in range(97,144)),'47 entries')
# approval sheet
chk('every PF entry appears on the approval sheet',set(SE)==set(A) and len(SE)==143,f'{len(SE)} rows')
chk('every PT task appears on the approval sheet',set(ST)==set(B) and len(ST)==461,f'{len(ST)} rows')
chk('no decision pre-filled on the sheet (Decision column empty)',all(c[-1]=='' for c in list(SE.values())+list(ST.values())),'all blank')
# goal report
steps=[s['id'] for s in state['steps']]
chk('goal report has a section for every step S01-S34',all(f'### {s}:' in rep for s in steps),f'{sum(1 for s in steps if f"### {s}:" in rep)} of {len(steps)}')
chk('goal report has a section for every phase',all(f'## Phase {p}' in rep for p in dict.fromkeys(s['phase'] for s in state['steps'])),'phases '+', '.join(dict.fromkeys(s['phase'] for s in state['steps'])))
hashes=set(re.findall(r'`([0-9a-f]{7})`',rep))
ok=[h for h in hashes if subprocess.run(['git','cat-file','-e',h+'^{commit}'],cwd=R,capture_output=True).returncode==0]
sub={}
for l in subprocess.run(['git','log','--format=%h%x09%s','origin/main..HEAD'],capture_output=True,text=True,cwd=R).stdout.strip().split('\n'):
    h,sj=l.split('\t',1); sub[h]=sj
bad_step=[]
for s_ in steps:
    sec=rep.split(f'### {s_}:')[1].split('\n### ')[0]
    for h in re.findall(r'`([0-9a-f]{7})`',sec.split('Commits:')[1].split('\n')[0]) if 'Commits:' in sec else []:
        if s_ not in sub.get(h,''): bad_step.append((s_,h))
chk('every commit listed under a step carries that step id in its subject',not bad_step,f'{len(bad_step)} mismatches {bad_step[:3]}')
chk('every commit hash in the report exists',len(ok)==len(hashes),f'{len(hashes)} hashes')
chk('goal report lists what is left open',('## Left open' in rep) and rep.split('## Left open')[1].count('\n- ')>=5,'section present')
chk('every step has evidence text in the report (except the step being closed)',all(('Evidence and result:' in rep.split(f'### {s}:')[1].split('\n### ')[0]) for s in steps[:-1]),'33 steps')
chk('state file: S01-S33 done',all(s['status']=='done' for s in state['steps'] if s['id']!='S34'),'33 steps done')
out=['# Final check (step S34)','','Script-checked traceability and completeness at the end of the goal. Proposals only.','',
'| Check | Result | Detail |','| --- | --- | --- |']
for n_,r,d in res: out.append(f'| {n_} | {r} | {d} |')
out+=['',f'Failed checks: {len(F)}.','','## Script','','```python',open('/tmp/claude-0/s/748617228305/scratchpad/s34_final.py').read().rstrip(),'```']
open(R+'docs/research/work/final-check.md','w').write('\n'.join(out)+'\n')
for n_,r,d in res: print(r,n_,'|',d)
```

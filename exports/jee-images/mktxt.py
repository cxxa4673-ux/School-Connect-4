import json,sys
st=json.load(open('.doc-progress.json'))
p=st['pending']
yrs=sorted({k.split('/')[0] for k in p['files']})
wl=json.load(open('worklist_v2.json'))
by={str(w['year']):w for w in wl}
done=set(st['done'])
files=[]
for y in yrs:
    allf=[e for e in by[y]['files']]
    cnt={}
    for e in allf:
        cnt[e['f']]=cnt.get(e['f'],0)+1
        e['_key']=e['f'] if cnt[e['f']]==1 else f"{e['f']}#{cnt[e['f']]}"
    files += [e for e in allf if e['_key'] not in done]
files=files[:len(p['files'])]
assert [e['_key'] for e in files]==p['files'], 'pending mismatch'
lines=[]
last_q=last_shift=None
for e in files:
    if e['shift']!=last_shift:
        lines.append(f"\n===== {e['shift']} =====")
        last_shift=e['shift']; last_q=None
    if e['qid']!=last_q:
        lines.append(f"■ {e['qid']} | {e['subject']} | {e['chapter']}")
        last_q=e['qid']
    base=e['f'].split('/')[-1]
    tag=' (svg to png)' if e['u'].endswith('.svg') else ''
    lines.append(f"▸ {base} [line {e['line']}]{tag}")
print("\n"+"\n".join(lines)+"\n")

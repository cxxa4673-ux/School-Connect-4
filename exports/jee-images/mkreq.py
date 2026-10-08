#!/usr/bin/env python3
"""mkreq.py — build positional insertInlineImage requests for gen_c pending chunk.

Modes:
  mkreq.py <years_csv> <img_start> [bs] [dropped_csv]
      fresh: emit ALL sub-batches from settled=0,k=0 (reset pending counters)
  mkreq.py cont <years_csv> <img_start> <settled> <k> [bs] [dropped_csv]
      continue mid-chunk: emit sub-batches for files[settled:] with indices
      starting at img_start+k; dropped_csv = keys already dropped (dead/transient)
  mkreq.py one <years_csv> <img_start> <k> <key> <param>
      single request for <key> at img_start+k; param: 'std' (w=1200), 'raw'
      (original URL), or custom like 'w=1080' (wsrv wrap with that param)
  mkreq.py finalize <E_end> <dead_csv|-> <transient_csv|->
      settle chunk: pending.E_new=E_end, trim files (remove transient), log dead
      to state.skip, clear counters. gen_c (next run) commits.

Index math: images stack before trailing newline; after k inserts the next goes
at img_start+k. dropped files advance settled but not k.
"""
import json, sys, urllib.parse

st = json.load(open('.doc-progress.json'))
p = st['pending']
a = sys.argv[1:]

def load_map(years_csv):
    wl = json.load(open('worklist_v2.json'))
    by = {w['year']: w for w in wl}
    allf = [e for y in [int(x) for x in years_csv.split(',')] for e in by[y]['files']]
    cnt, k2e = {}, {}
    for e in allf:
        cnt[e['f']] = cnt.get(e['f'], 0) + 1
        key = e['f'] if cnt[e['f']] == 1 else f"{e['f']}#{cnt[e['f']]}"
        k2e[key] = e
    return k2e

def wrap_std(u):
    host = (urllib.parse.urlparse(u).hostname or '')
    if u.lower().endswith('.svg') or 'app-content' in host:
        return 'https://wsrv.nl/?url=' + urllib.parse.quote(u, safe='') + '&output=png&w=1200'
    return u

def save():
    json.dump(st, open('.doc-progress.json', 'w'), indent=1)

if a[0] == 'finalize':
    E_end = int(a[1])
    dead = [x for x in (a[2].split(',') if len(a) > 2 and a[2] != '-' else [])]
    trans = set(x for x in (a[3].split(',') if len(a) > 3 and a[3] != '-' else []))
    k2e = None
    if dead:
        # find year root for skip annotation
        pass
    for d in dead:
        st['skip'].append(f"{d} (dead this chunk)")
    p['files'] = [f for f in p['files'] if f not in trans]
    p['E_new'] = E_end
    for k in ('settled', 'k', 'dropped'):
        p.pop(k, None)
    save()
    print(f"finalized: files={len(p['files'])} E_new={E_end} skip={len(st['skip'])}")
    sys.exit(0)

if a[0] == 'one':
    years_csv, img_start, k, key, param = a[1], int(a[2]), int(a[3]), a[4], a[5]
    k2e = load_map(years_csv)
    u = k2e[key]['u']
    if param == 'raw':
        uri = u
    elif param == 'std':
        uri = wrap_std(u)
    else:
        uri = 'https://wsrv.nl/?url=' + urllib.parse.quote(u, safe='') + '&' + param
    req = {"insertInlineImage": {"location": {"index": img_start + k, "tabId": "t.0"}, "uri": uri}}
    print(json.dumps([req], ensure_ascii=False, separators=(',', ':')))
    sys.exit(0)

if a[0] == 'cont':
    years_csv, img_start, settled, k = a[1], int(a[2]), int(a[3]), int(a[4])
    bs = int(a[5]) if len(a) > 5 else 13
    dropped = [x for x in (a[6].split(',') if len(a) > 6 and a[6] else [])]
else:
    years_csv, img_start = a[0], int(a[1])
    bs = int(a[2]) if len(a) > 2 else 13
    dropped = [x for x in (a[3].split(',') if len(a) > 3 and a[3] else [])]
    settled, k = 0, 0

k2e = load_map(years_csv)
files = p['files']
dropset = set(dropped)
p['settled'], p['k'], p['dropped'] = settled, k, sorted(dropset)
p['E_new'] = img_start + 1 + k
save()

rem = files[settled:]
nsubs = 0
i = 0
emitted = 0
while i < len(rem):
    grp = rem[i:i + bs]
    reqs = []
    for fk in grp:
        if fk in dropset:
            continue
        reqs.append({"insertInlineImage": {"location": {"index": img_start + k + emitted + len(reqs), "tabId": "t.0"}, "uri": wrap_std(k2e[fk]['u'])}})
    if reqs:
        print(f"=== SUB{nsubs} files[{settled+i}..{settled+i+len(grp)-1}] idx {img_start+k+emitted}..{img_start+k+emitted+len(reqs)-1} n={len(reqs)} ===")
        print(json.dumps(reqs, ensure_ascii=False, separators=(',', ':')))
        emitted += len(reqs)
        nsubs += 1
    i += bs
print(f"=== TOTAL subs={nsubs} reqs={emitted} end_after_all={img_start + 1 + k + emitted} (pending.settled={settled}, k={k}) ===")

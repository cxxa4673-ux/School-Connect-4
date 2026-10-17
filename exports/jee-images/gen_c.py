#!/usr/bin/env python3
"""Pattern C v2: era docs, computed indices (no get_document_end_index needed).
Usage:
  gen_c.py commit                    -> pending files -> done, E -> E_new
  gen_c.py abort                     -> discard pending (E unchanged)
  gen_c.py <years_csv> <n>           -> commit pending, print next chunk (TEXT, IMG_START, URLS)
State (.doc-progress.json): active_doc, E, done[], pending{files, E_new}
"""
import json, sys, urllib.parse

state = json.load(open('.doc-progress.json'))

def save():
    json.dump(state, open('.doc-progress.json', 'w'), indent=1)

if sys.argv[1] == 'commit':
    p = state.pop('pending', None)
    if p:
        if 'settled' in p:  # mid-chunk crash resume: commit only settled, minus unclassified drops
            files = [f for f in p['files'][:p['settled']] if f not in set(p.get('dropped', []))]
        else:
            files = p['files']
        state['done'] = list(dict.fromkeys(state['done'] + files))
        state['E'] = p['E_new']
    save(); print(f"committed done={len(state['done'])} E={state.get('E')}"); sys.exit(0)
if sys.argv[1] == 'abort':
    state.pop('pending', None); save(); print("pending discarded"); sys.exit(0)
if sys.argv[1] == 'newdoc':
    if 'pending' in state:
        save(); print("ERROR: pending chunk exists — run 'commit' or 'abort' first (newdoc would discard it)"); sys.exit(1)
    state['active_doc'] = sys.argv[2]; state['E'] = 2; state.pop('pending', None)
    save(); print(f"active_doc={sys.argv[2]} E=2"); sys.exit(0)

years = [int(y) for y in sys.argv[1].split(',')]
n = int(sys.argv[2])
p = state.pop('pending', None)
if p:  # commit previous chunk
    if 'settled' in p:
        files_c = [f for f in p['files'][:p['settled']] if f not in set(p.get('dropped', []))]
    else:
        files_c = p['files']
    state['done'] = list(dict.fromkeys(state['done'] + files_c))
    state['E'] = p['E_new']
wl = json.load(open('worklist_v2.json'))
by_year = {w['year']: w for w in wl}
done = set(state['done'])
allf = [e for y in years for e in by_year[y]['files']]
cnt = {}
for e in allf:
    cnt[e['f']] = cnt.get(e['f'], 0) + 1
    e['_key'] = e['f'] if cnt[e['f']] == 1 else f"{e['f']}#{cnt[e['f']]}"
files = [e for e in allf if e['_key'] not in done]
chunk = files[:n]

lines = []
last_q = last_shift = None
for e in chunk:
    if e['shift'] != last_shift:
        lines.append(f"\n===== {e['shift']} =====")
        last_shift = e['shift']; last_q = None
    if e['qid'] != last_q:
        lines.append(f"■ {e['qid']} | {e['subject']} | {e['chapter']}")
        last_q = e['qid']
    base = e['f'].split('/')[-1]
    tag = ' (svg to png)' if e['u'].endswith('.svg') else ''
    lines.append(f"▸ {base} [line {e['line']}]{tag}")
TEXT = "\n" + "\n".join(lines) + "\n"
L = len(TEXT.encode('utf-16-le')) // 2
E_before = state['E']
E_after = E_before + L
urls = []
for e in chunk:
    u = e['u']
    if u.lower().endswith('.svg'):
        u = "https://wsrv.nl/?url=" + urllib.parse.quote(u, safe='') + "&output=png&w=1200"
    urls.append(u)
state['pending'] = {'files': [e['_key'] for e in chunk], 'E_new': E_after + len(chunk)}
save()
print("=== TEXT ===")
print(TEXT)
print(f"=== IMG_START {E_after - 1} COUNT {len(chunk)} ===")
for u in urls: print(u)
print(f"=== INFO doc={state['active_doc']} era_remaining={len(files)-len(chunk)} E_will_be={E_after + len(chunk)} ===")

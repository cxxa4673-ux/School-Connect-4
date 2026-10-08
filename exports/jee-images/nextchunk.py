import json, re, sys
state = json.load(open('.doc-progress.json'))
if 'pending' in state:
    p = state.pop('pending')
    state['done'] += p['files']; state['E'] = p['E']; state['last_shift'] = p['last_shift']

wl = json.load(open('worklist_v2.json'))
YEAR = int(sys.argv[1]) if len(sys.argv) > 1 else 2002
N = int(sys.argv[2]) if len(sys.argv) > 2 else 14
y = next(w for w in wl if w['year'] == YEAR)
done = set(state['done'])
remaining = [e for e in y['files'] if e['f'].endswith(('.png','.jpg','.jpeg')) and e['f'] not in done]
chunk = remaining[:N]

def clean(s, n=50):
    return re.sub(r'\s+',' ',str(s or '')).strip()[:n]
def L16(s):
    return len(s.encode('utf-16-le'))//2

E = state['E']
reqs = []
last_shift = state.get('last_shift'); last_q = None
for e in chunk:
    if e['shift'] != last_shift:
        hdr = f"\n\n===== {e['shift']} =====\n"
        reqs.append({"insertText":{"location":{"index":E,"tabId":"t.0"},"text":hdr}}); E += L16(hdr); last_shift = e['shift']
    if e['qid'] != last_q:
        qh = f"\n■ {e['qid']} | {e['subject']} | {e['chapter']}\n"
        reqs.append({"insertText":{"location":{"index":E,"tabId":"t.0"},"text":qh}}); E += L16(qh); last_q = e['qid']
    base = e['f'].split('/')[-1]
    cap = f"\n▸ {base} [line {e['line']}] {clean(e.get('before'))}\n"
    reqs.append({"insertText":{"location":{"index":E,"tabId":"t.0"},"text":cap}}); E += L16(cap)
    reqs.append({"insertInlineImage":{"location":{"index":E,"tabId":"t.0"},"uri":e['u']}}); E += 1

state['pending'] = {'E': E, 'files': [e['f'] for e in chunk], 'last_shift': last_shift}
json.dump(state, open('.doc-progress.json','w'), indent=1)
print(f"BATCH year={YEAR}: images={len(chunk)} reqs={len(reqs)} E_end={E} | done={len(state['done'])} | year-me-bacha={len(remaining)-len(chunk)}")
print(json.dumps(reqs, ensure_ascii=False, separators=(',',':')))

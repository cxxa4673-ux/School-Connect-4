#!/usr/bin/env python3
"""Pattern C generator: year ka next chunk (text blob + image URLs).
Usage: python3 gen_c.py <year> <count>
Prints: (1) TEXT blob for append_text, (2) image URL list (svg via wsrv).
State: .doc-progress.json  {docs: {year: doc_id}, done: [files]}
Flow per chunk: append_text(blob) -> get_document_end_index -> batch(images at end-1+i)
"""
import json, re, sys, urllib.parse

year, count = int(sys.argv[1]), int(sys.argv[2])
state = json.load(open('.doc-progress.json'))
wl = json.load(open('worklist_v2.json'))
y = next(w for w in wl if w['year'] == year)
done = set(state.get('done', []))
remaining = [e for e in y['files'] if e['f'] not in done]
chunk = remaining[:count]

lines, urls, last_q = [], [], None
for e in chunk:
    if e['qid'] != last_q:
        lines.append(f"\n■ {e['qid']} | {e['subject']} | {e['chapter']}")
        last_q = e['qid']
    base = e['f'].split('/')[-1]
    tag = ' (svg to png)' if e['u'].endswith('.svg') else ''
    lines.append(f"▸ {base} [line {e['line']}]{tag}")
    urls.append("https://wsrv.nl/?url=" + urllib.parse.quote(e['u'], safe='') + "&output=png"
                if e['u'].lower().endswith('.svg') else e['u'])

state.setdefault('pending_c', []).extend([e['f'] for e in chunk])
json.dump(state, open('.doc-progress.json', 'w'), indent=1)
print("=== TEXT ===")
print("\n".join(lines) + "\n")
print("=== URLS ===")
for u in urls:
    print(u)
print(f"=== INFO: year={year} chunk={len(chunk)} year_remaining={len(remaining)-len(chunk)} ===")

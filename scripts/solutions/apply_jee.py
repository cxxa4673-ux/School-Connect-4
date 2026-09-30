"""Restructure every JEE Main explanation into the School-Connect solution format:
### Concept (chapter → topic + chapter concept) / ### Solution (numbered steps) / **Final answer:** …
Existing derivations are preserved verbatim as the steps; nothing is invented."""
import json, re, importlib.util, sys
spec = importlib.util.spec_from_file_location('c', 'scripts/solutions/jee_concepts.py')
c = importlib.util.module_from_spec(spec); spec.loader.exec_module(c)
PATH = 'data/question-banks/jee-main-pyq.json'
TAG = 'Solution: structured (School-Connect)'

SENT_SPLIT = re.compile(r'(?<=[a-zA-Z\)\]%⁰¹²³⁴⁵⁶⁷⁸⁹\$])\.\s+(?=[A-Z(])')

def steps_of(expl: str):
    if expl.lstrip().startswith('### '):
        return None  # already structured by hand
    lines = [l.strip() for l in expl.split('\n') if l.strip()]
    merged = []
    for l in lines:
        if merged and (l[0] in '=⇒→∴' or l[:3].lower() in ('and', 'so ', 'or ')):
            merged[-1] = merged[-1] + ' ' + l
        else:
            merged.append(l)
    if len(merged) == 1 and len(merged[0]) > 160:
        parts = SENT_SPLIT.split(merged[0])
        if 2 <= len(parts) <= 6:
            merged = [p if p.endswith(('.', '!', '?')) else p + '.' for p in parts]
    return merged

def final_answer(q):
    if q.get('questionType') == 'numerical' or q.get('correctOptionIndex') is None:
        v = q.get('numericalAnswer')
        return f"**Final answer:** {v}" if v is not None else None
    i = q['correctOptionIndex']
    opts = q.get('options') or []
    text = opts[i] if i < len(opts) else ''
    letter = chr(97 + i)
    return f"**Final answer:** ({letter}) {text}".rstrip()

def build(q):
    steps = steps_of(q['explanation'])
    if steps is None:
        return None
    concept = c.C[(q['subject'], q['chapter'])]
    topic = (q.get('topic') or '').strip()
    head = f"**{q['chapter']}" + (f" → {topic}" if topic and topic.lower() != q['chapter'].lower() else '') + ".** "
    out = ["### Concept", head + concept, "", "### Solution"]
    out += [f"{n}. {s}" for n, s in enumerate(steps, 1)]
    fa = final_answer(q)
    if fa:
        out += ["", fa]
    return '\n'.join(out)

if __name__ == '__main__':
    qs = json.load(open(PATH))
    n = 0
    for q in qs:
        new = build(q)
        if new is None:
            # Already in the format -- a hand-written solution from
            # data/question-banks/sources/*.json. Leave the text alone but
            # still tag it: the tag means "this explanation is structured",
            # and the bank test asserts every JEE question carries it.
            if q['explanation'].lstrip().startswith('### ') and TAG not in q.setdefault('tags', []):
                q['tags'].append(TAG)
            continue
        q['explanation'] = new
        if TAG not in q.setdefault('tags', []):
            q['tags'].append(TAG)
        n += 1
    if '--dry' in sys.argv:
        for q in qs[:1] + qs[200:201] + [x for x in qs if x.get('questionType') == 'numerical'][:1]:
            print('=' * 60, q['id']); print(q['explanation'])
        sys.exit()
    json.dump(qs, open(PATH, 'w'), ensure_ascii=False, indent=2); open(PATH, 'a').write('\n')
    print('restructured', n, 'of', len(qs))

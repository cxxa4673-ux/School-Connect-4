"""Apply the hand-written NEET solutions (neet_physics / neet_chemistry / neet_biology_*) to data/question-banks/neet.json."""
import json, importlib.util, glob
PATH = 'data/question-banks/neet.json'
TAG = 'Solution: detailed (School-Connect)'

def load(p):
    spec = importlib.util.spec_from_file_location('m', p); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m.S

S = {}
for p in sorted(glob.glob('scripts/solutions/neet_*.py')):
    S.update(load(p))
qs = json.load(open(PATH))
by = {q['id']: q for q in qs}
missing = [k for k in S if k not in by]
assert not missing, f'unknown question ids: {missing}'
for k, v in S.items():
    q = by[k]
    q['explanation'] = v.strip()
    if TAG not in q.setdefault('tags', []):
        q['tags'].append(TAG)
json.dump(qs, open(PATH, 'w'), ensure_ascii=False, indent=2); open(PATH, 'a').write('\n')
print('applied', len(S), 'solutions; without hand-written solution:', [q['id'] for q in qs if q['id'] not in S])

#!/usr/bin/env python3
"""Repair importer-lost math inequalities from a pinned prj3 source.

Only changes a field when it exactly equals the old conversion (including
localized image substitutions), and the new conversion changes it. IDs, keys,
test membership and other fields are untouched. Run before updating builders;
script loads a legacy parser explicitly to make it reproducible thereafter.
"""
import csv
import hashlib
import importlib.util
import json
import subprocess
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'scripts'))
from pyq_html import escape_math_less_than
spec=importlib.util.spec_from_file_location('audit',ROOT/'scripts/pyq_migration/audit_prj3_sources.py'); audit=importlib.util.module_from_spec(spec);spec.loader.exec_module(audit)
source=Path(sys.argv[1]).resolve()
if subprocess.check_output(['git','-C',str(source),'rev-parse','HEAD'],text=True).strip()!=audit.COMMIT: raise SystemExit('Unexpected source revision')
changes=[]
for src,slug in audit.CONFIG:
    path=ROOT/f'data/question-banks/{slug}-pyq/{slug}-pyq.json'
    bank=json.loads(path.read_text()); byid={q['id']:q for q in bank['questions']}
    sp=importlib.util.spec_from_file_location('builder',ROOT/f'scripts/build-{slug}-community-bank.py'); mod=importlib.util.module_from_spec(sp);sp.loader.exec_module(mod)
    # Directly invoke the old Text parser: mod.text may already protect math.
    def old(s):
        p=mod.Text();p.feed(s or '')
        import re
        return re.sub(r'\n{3,}', '\n\n', ''.join(p.out)).strip()
    changed=0
    for f in sorted((source/'public/examgroups/jee'/src).glob('*/*/*.json')):
        subject=mod.SUBJECTS.get(f.relative_to(source/'public/examgroups/jee'/src).parts[0])
        if not subject:continue
        for row in json.loads(f.read_text()):
            opts=row.get('options') or []; correct=row.get('correct_options') or []; key=row.get('yearKey')
            if len(opts)!=4 or len(correct)!=1:continue
            sig=json.dumps([subject,key,row.get('comprehension'),row.get('direction'),row.get('content'),opts,correct,row.get('answer')],ensure_ascii=False,sort_keys=True)
            qid=slug+'-'+hashlib.sha256(sig.encode()).hexdigest()[:20]; q=byid.get(qid)
            if not q:continue
            for field, raw in [('questionText',[row.get(k) for k in ('comprehension','direction','content')]),('options',[o.get('content') for o in opts]),('explanation',[row.get('explanation')])]:
                if not any(escape_math_less_than(s)!= (s or '') for s in raw):continue
                if any('< p=' in (s or '') for s in raw):
                    changes.append((slug,qid,field,'malformed_source_not_changed','',''))
                    continue
                before=[audit.normalized_images(old(s),slug) for s in raw]
                after=[audit.normalized_images(old(escape_math_less_than(s)),slug) for s in raw]
                if field=='questionText':before='\n\n'.join(filter(None,before));after='\n\n'.join(filter(None,after))
                if field=='explanation':before=before[0];after=after[0]
                if before==after:continue
                if q[field] != before:
                    # Already fixed rows are idempotent; all other differences require manual review.
                    if q[field]!=after: changes.append((slug,qid,field,'conflict_not_changed',json.dumps(before,ensure_ascii=False),json.dumps(q[field],ensure_ascii=False)))
                    continue
                q[field]=after;changed+=1
                changes.append((slug,qid,field,'repaired',json.dumps(before,ensure_ascii=False),json.dumps(after,ensure_ascii=False)))
    if changed: path.write_text(json.dumps(bank,ensure_ascii=False,indent=2)+'\n')
    print(slug,changed,'fields repaired')
out=ROOT/'reports/pyq-migration/prj3-inequality-repairs.csv'
with out.open('w',newline='',encoding='utf8') as f:
    w=csv.writer(f);w.writerow(['bank','question_id','field','status','before_or_expected','after_or_actual']);w.writerows(changes)

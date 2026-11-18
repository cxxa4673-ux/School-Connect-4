#!/usr/bin/env python3
"""Count source/bank image references for uniquely text-matched community PYQs.

Usage: python scripts/pyq_migration/audit_community_image_counts.py <prj3 checkout>
Identical counts do not imply identical or correct figures; the comparison does
not download images or verify papers. Explanation image differences may reflect
different explanations and should never be automatically copied.
"""
import csv
import importlib.util
import json
import re
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
spec = importlib.util.spec_from_file_location('audit_other', ROOT / 'scripts/pyq_migration/audit_other_exam_source.py')
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)

def source_count(text): return len(re.findall(r'<img\b', text or '', re.I))
def bank_count(text): return len(re.findall(r'!\[[^\]]*\]\([^)]+\)', text or ''))

def main():
    repo=Path(sys.argv[1]).resolve()
    if subprocess.check_output(['git','-C',str(repo),'rev-parse','HEAD'],text=True).strip()!=audit.COMMIT:raise SystemExit('Unexpected source revision')
    findings=[];summary={}
    for exam in ('bitsat','jee-advanced','mht-cet'):
        root=repo/'public/examgroups/jee'/exam;index=defaultdict(list);counts=Counter()
        for f in sorted(root.glob('*/*/*.json')):
            for i,r in enumerate(json.loads(f.read_text(encoding='utf8'))):
                body='\n\n'.join(filter(None,(audit.builder.text(r.get(k)) for k in ('comprehension','direction','content'))))
                index[(f.relative_to(root).parts[0],r.get('yearKey'),audit.norm(body))].append((f,i,r))
        bank=json.loads((ROOT/f'data/question-banks/{exam}-pyq/{exam}-pyq.json').read_text(encoding='utf8'))
        for q in bank['questions']:
            paper=q['testId'].removeprefix('jee-adv-') if exam=='jee-advanced' else q['testId']
            found=index.get((q['subject'].lower().replace(' ','-'),paper,audit.norm(q['questionText'])),[])
            if len(found)>1:
                found=[x for x in found if [audit.norm(audit.builder.text(o.get('content'))) for o in x[2].get('options') or []]==[audit.norm(o) for o in q['options']]]
            if len(found)!=1: counts['unmatched_or_ambiguous']+=1;continue
            f,i,r=found[0];counts['matched']+=1
            checks=[('questionText',' '.join(r.get(k) or '' for k in ('comprehension','direction','content')),q['questionText']),('explanation',r.get('explanation'),q.get('explanation'))]
            srcoptions=r.get('options') or []
            if len(srcoptions)==len(q['options']):
                checks.extend((f'option[{n}]',o.get('content'),q['options'][n]) for n,o in enumerate(srcoptions))
            else:counts['option_counts_differ']+=1
            for field,src,dest in checks:
                a,b=source_count(src),bank_count(dest)
                if a!=b:
                    counts[field.split('[')[0]+'_image_count_diff']+=1
                    findings.append((exam,q['id'],field,a,b,str(f.relative_to(repo)),i))
        summary[exam]=dict(counts)
    out=ROOT/'reports/pyq-migration'
    with (out/'community-image-count-differences.csv').open('w',newline='',encoding='utf8') as f:
        w=csv.writer(f);w.writerow(['exam','id','field','source_image_count','bank_image_count','source_path','source_row']);w.writerows(findings)
    (out/'community-image-count-summary.json').write_text(json.dumps({'source_commit':audit.COMMIT,'scope':'Unique normalized stem/paper matches; image counts only, not image bytes or visual verification.', 'exams':summary},indent=2)+'\n')
    print(json.dumps(summary,indent=2))

if __name__=='__main__':main()

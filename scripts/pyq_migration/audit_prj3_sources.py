#!/usr/bin/env python3
"""Reconcile five shipped banks against a pinned prj3 checkout, without changing data.

Usage: python scripts/pyq_migration/audit_prj3_sources.py .cache/prj3
Comparison uses the original importer conversion, so agreement does not prove
conversion fidelity, correct keys, official-paper completeness, or images.
"""
import csv
import hashlib
import importlib.util
import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
SOURCE = Path(sys.argv[1]).resolve()
COMMIT = '6a10c55ca0e1d2048e507af01d1849c857a194ef'
CONFIG = [('kcet','kcet'), ('ap-eapcet','ap-eapcet'), ('ts-eamcet','tg-eapcet'), ('comedk','comedk'), ('viteee','viteee')]
URL = re.compile(r'https://(?:app-content|imagex|neetcare-image|gateclass(?:\.static)?)\.cdn\.examgoal\.net/[^\s)"<>\\]+')
LOSSY = re.compile(r'<\s*(?:svg|mathml|mathmlword|mjx-container)\b', re.I)

def normalized_images(value, slug):
    def repl(match):
        token = hashlib.sha256(match.group(0).encode()).hexdigest()[:24]
        for ext in ('.png', '.jpg', '.gif', '.webp'):
            path = ROOT / 'public/question-assets' / f'{slug}-pyq' / ('img_' + token + ext)
            if path.is_file(): return f'/question-assets/{slug}-pyq/{path.name}'
        return match.group(0)
    return URL.sub(repl, value)

def main():
    import subprocess
    commit = subprocess.check_output(['git','-C',str(SOURCE),'rev-parse','HEAD'], text=True).strip()
    if commit != COMMIT: raise SystemExit(f'Unexpected source commit {commit}; expected {COMMIT}')
    report=[]; findings=[]
    for src, slug in CONFIG:
        modpath = ROOT / f'scripts/build-{slug}-community-bank.py'
        spec = importlib.util.spec_from_file_location('builder', modpath); module=importlib.util.module_from_spec(spec); spec.loader.exec_module(module)
        bank = json.loads((ROOT / f'data/question-banks/{slug}-pyq/{slug}-pyq.json').read_text())
        byid = {q['id']: q for q in bank['questions']}; matched=set(); counts=Counter()
        for path in sorted((SOURCE / 'public/examgroups/jee' / src).glob('*/*/*.json')):
            subject=module.SUBJECTS.get(path.relative_to(SOURCE / 'public/examgroups/jee' / src).parts[0])
            if not subject: continue
            for index, row in enumerate(json.loads(path.read_text())):
                counts['source_rows']+=1
                key=row.get('yearKey'); year=row.get('year'); opts=row.get('options') or []; correct=row.get('correct_options') or []
                ids=[o.get('identifier') for o in opts]
                issue=[]
                if not isinstance(year,int) or not key: issue.append('source_missing_year')
                elif len(correct)!=1: issue.append('source_missing_or_multiple_keys')
                elif len(opts)!=4 or correct[0] not in ids: issue.append('source_invalid_options')
                if issue:
                    for flag in issue: counts[flag]+=1; findings.append((slug, str(path.relative_to(SOURCE)), index, '', flag))
                    continue
                signature=json.dumps([subject,key,row.get('comprehension'),row.get('direction'),row.get('content'),opts,correct,row.get('answer')],ensure_ascii=False,sort_keys=True)
                qid=slug+'-'+hashlib.sha256(signature.encode()).hexdigest()[:20]
                q=byid.get(qid)
                if not q:
                    counts['eligible_source_not_in_bank']+=1; findings.append((slug,str(path.relative_to(SOURCE)),index,qid,'eligible_source_not_in_bank')); continue
                if qid in matched:
                    counts['repeated_source_signature']+=1
                matched.add(qid)
                fields={
                    'questionText':'\n\n'.join(filter(None,(module.text(row.get(k)) for k in ('comprehension','direction','content')))),
                    'options':[module.text(o.get('content')) for o in opts],
                    'correctOptionIndex':ids.index(correct[0]),
                    'explanation':module.text(row.get('explanation')),
                    'year':year, 'subject':subject,
                }
                for name, expected in fields.items():
                    if isinstance(expected,str): expected=normalized_images(expected,slug)
                    elif isinstance(expected,list): expected=[normalized_images(v,slug) for v in expected]
                    if q.get(name)!=expected:
                        flag='converted_field_mismatch_'+name; counts[flag]+=1; findings.append((slug,str(path.relative_to(SOURCE)),index,qid,flag))
                raw=' '.join(str(row.get(k) or '') for k in ('comprehension','direction','content','explanation')) + ' '.join(str(o.get('content') or '') for o in opts)
                if LOSSY.search(raw): counts['source_contains_parser_discarded_markup']+=1; findings.append((slug,str(path.relative_to(SOURCE)),index,qid,'source_contains_parser_discarded_markup'))
                rawopts=[str(o.get('content') or '').strip() for o in opts]
                if len(rawopts)!=len(set(rawopts)): counts['source_exact_duplicate_raw_option']+=1
        for qid in byid.keys()-matched:
            counts['bank_question_without_source_match']+=1; findings.append((slug,'','',qid,'bank_question_without_source_match'))
        report.append({'bank':slug,'source_commit':commit,'bank_questions':len(byid),'matched_bank_questions':len(matched),'counts':dict(sorted(counts.items()))})
    out=ROOT/'reports/pyq-migration'; out.mkdir(parents=True,exist_ok=True)
    (out/'prj3-source-comparison.json').write_text(json.dumps({'scope':'Pinned community source, not official papers. Converted comparison uses the existing importer; it does not validate correctness or recover discarded markup or visually verify images.', 'banks':report},indent=2)+'\n')
    with (out/'prj3-source-findings.csv').open('w',newline='',encoding='utf8') as f:
        w=csv.writer(f); w.writerow(['bank','source_file','zero_based_row','bank_question_id','finding']); w.writerows(findings)
    for r in report: print(r)

if __name__=='__main__': main()

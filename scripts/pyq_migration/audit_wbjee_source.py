#!/usr/bin/env python3
"""Match WBJEE records to the pinned medriid export. Not official-key verification."""
import csv
import html
import json
import re
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
COMMIT='4f05620e88b76e1ce0c5a2e5587b8e745ce1d02b'

def norm(s):
    s=re.sub(r'!\[[^]]*\]\([^)]*\)|<img\b[^>]*>', ' ',s or '',flags=re.I)
    s=re.sub(r'<[^>]*>',' ',s)
    return re.sub(r'[^a-z0-9]+','',html.unescape(s).lower())

def main():
    repo=Path(sys.argv[1]).resolve()
    if subprocess.check_output(['git','-C',str(repo),'rev-parse','HEAD'],text=True).strip()!=COMMIT: raise SystemExit('Source revision mismatch')
    src=repo/'pyq_export/wbjee__868013';idx=defaultdict(list); sourcefiles=0
    for f in src.rglob('payload.json'):
        p=json.loads(f.read_text(encoding='utf8'));sourcefiles+=1
        idx[(p['tags']['subject_name'],int(p['tags']['year']),norm(p['question']['text']))].append((f,p))
    bank=json.loads((ROOT/'data/question-banks/wbjee-pyq.json').read_text());counts=Counter(source_records=sourcefiles,bank_questions=len(bank)); findings=[]; matched=set()
    for q in bank:
        candidates=idx.get((q['subject'],q['year'],norm(q['questionText'])),[])
        if len(candidates)>1:
            candidates=[(f,p) for f,p in candidates if [norm(x['text']) for x in p['options']]==[norm(x) for x in q['options']]]
        if len(candidates)!=1:
            flag='no_exact_text_match' if not candidates else 'ambiguous_match';counts[flag]+=1;findings.append((q['id'],'',flag));continue
        f,p=candidates[0];rel=str(f.relative_to(src));counts['uniquely_matched']+=1
        if rel in matched:counts['duplicate_source_match']+=1;findings.append((q['id'],rel,'duplicate_source_match'))
        matched.add(rel)
        if [norm(x['text']) for x in p['options']] != [norm(x) for x in q['options']]:counts['option_text_mismatch']+=1;findings.append((q['id'],rel,'option_text_mismatch'))
        key=[i for i,o in enumerate(p['options']) if o.get('is_correct')]; actual=q.get('correctOptionIndices') if q['questionType']=='multi_correct' else [q['correctOptionIndex']]
        if key!=actual:counts['key_mismatch']+=1;findings.append((q['id'],rel,'key_mismatch'))
        fields=[(p['question'].get('text',''),q['questionText'],'question'),(p.get('solution',{}).get('text',''),q['explanation'],'explanation')]+[(o.get('text',''),t,f'option_{i+1}') for i,(o,t) in enumerate(zip(p['options'],q['options']))]
        for old,new,field in fields:
            oldimgs=re.findall(r'<img[^>]*src=["\']([^"\']+)',old,re.I);newimgs=re.findall(r'!\[[^]]*\]\(([^)]+)\)',new)
            if len(oldimgs)!=len(newimgs):counts['image_count_mismatch']+=1;findings.append((q['id'],rel,field+'_image_count_mismatch'));continue
            for oldimg,newimg in zip(oldimgs,newimgs):
                counts['image_references']+=1; source=(f.parent/oldimg.replace('\\','/')).resolve(); target=(ROOT/'public'/newimg.lstrip('/')).resolve()
                if not source.is_relative_to(f.parent.resolve()) or not target.is_relative_to((ROOT/'public/question-assets').resolve()) or not source.is_file() or not target.is_file() or source.read_bytes()!=target.read_bytes():
                    counts['image_missing_or_bytes_differ']+=1;findings.append((q['id'],rel,field+'_image_missing_or_bytes_differ'))
    out=ROOT/'reports/pyq-migration';(out/'wbjee-source-comparison.json').write_text(json.dumps({'source_commit':COMMIT,'scope':'Normalized text and options, source is_correct flags and matching local image bytes for uniquely matched records only; no visual, official-answer or completeness verification.', 'counts':dict(counts)},indent=2)+'\n')
    with (out/'wbjee-source-findings.csv').open('w',newline='',encoding='utf8') as f:
        w=csv.writer(f);w.writerow(['question_id','source_path','finding']);w.writerows(findings)
    print(counts)

if __name__=='__main__':main()

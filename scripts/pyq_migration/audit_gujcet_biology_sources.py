#!/usr/bin/env python3
"""Compare installed GUJCET and KCET Biology data with pinned community sources.

Usage: python scripts/pyq_migration/audit_gujcet_biology_sources.py GUJCET_CHECKOUT KCET_BIO_CHECKOUT
Exact equality is not a claim that the upstream question or key is correct.
"""
import base64
import csv
import hashlib
import importlib.util
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
EXPECTED=['9a8e72293f61f2c86bbda93ff5b12dbfcc1a4aad','e37e94be8783a06fa388a33d7d41152f9ecc6a0f']

def main():
    repos=[Path(x).resolve() for x in sys.argv[1:]]
    if len(repos)!=2: raise SystemExit(__doc__)
    for repo,commit in zip(repos,EXPECTED):
        if subprocess.check_output(['git','-C',str(repo),'rev-parse','HEAD'],text=True).strip()!=commit: raise SystemExit('Source revision mismatch')
    findings=[]; summaries=[]
    spec=importlib.util.spec_from_file_location('guj',ROOT/'scripts/build-gujcet-community-bank.py'); guj=importlib.util.module_from_spec(spec);spec.loader.exec_module(guj)
    questions=json.loads((ROOT/'data/question-banks/gujcet-pyq/gujcet-pyq.json').read_text())['questions']; byid={q['id']:q for q in questions}; matched=set(); counts=Counter()
    source=json.loads((repos[0]/'public/data/all-questions.json').read_text())
    for subject,chapters in source.items():
        if subject not in guj.SUBJECTS: continue
        for ci,chapter in enumerate(chapters):
            for ri,row in enumerate(chapter.get('questions',[])):
                counts['source_rows']+=1; loc=f'{subject}/{ci}/{ri}'
                year=row.get('year'); stem=row.get('question'); opts=row.get('options'); ans=row.get('answer')
                if not isinstance(year,int) or not isinstance(stem,str) or not isinstance(opts,dict): reason='invalid_content'
                elif ans not in ['A', 'B', 'C', 'D']: reason='missing_or_invalid_key_or_options'
                elif any(not isinstance(opts.get(k),str) or not opts[k].strip() for k in 'ABCD'): reason='missing_or_invalid_key_or_options'
                elif guj.VISUAL.search(stem+' '+' '.join(opts.values())): reason='possibly_missing_figure'
                else: reason=''
                if reason:
                    counts[reason]+=1;findings.append(('gujcet',loc,'',reason));continue
                sig=json.dumps([subject,year,stem,opts,ans],ensure_ascii=False,sort_keys=True);qid='gujcet-'+hashlib.sha256(sig.encode()).hexdigest()[:20];q=byid.get(qid)
                if not q: counts['source_row_not_in_bank']+=1; findings.append(('gujcet',loc,qid,'source_row_not_in_bank'));continue
                matched.add(qid)
                expected={'subject':guj.SUBJECTS[subject], 'year':year, 'questionText':stem, 'options':[opts[k] for k in 'ABCD'], 'correctOptionIndex':'ABCD'.index(ans), 'explanation':str(row.get('explanation') or '')}
                for field,value in expected.items():
                    if q.get(field)!=value: counts['mismatch_'+field]+=1;findings.append(('gujcet',loc,qid,'mismatch_'+field))
    for qid in byid.keys()-matched:counts['bank_not_matched']+=1;findings.append(('gujcet','',qid,'bank_not_matched'))
    summaries.append({'bank':'gujcet','source_commit':EXPECTED[0],'bank_questions':len(byid),'matched':len(matched),'counts':dict(counts)})

    src=(repos[1]/'index.html').read_text(encoding='utf8');m=re.search(r'const questions = (\[.*?\]);',src,re.S)
    if not m: raise ValueError('Source questions missing')
    rows=json.loads(m.group(1)); bank=json.loads((ROOT/'data/question-banks/kcet-biology-pyq/kcet-biology-pyq.json').read_text())['questions'];byid={q['id']:q for q in bank};matched=set();counts=Counter(source_rows=len(rows))
    for row in rows:
        qid='kcet-biology-'+row.get('id','').replace('_','-');q=byid.get(qid)
        if not q:counts['source_row_not_in_bank']+=1;findings.append(('kcet-biology',row.get('id'),qid,'source_row_not_in_bank'));continue
        matched.add(qid);stem=row.get('stem');table=row.get('table')
        if table:
            cols=[table.get(k) for k in ('col1_title','col2_title','col3_title') if table.get(k)];stem+='\n\n'+' | '.join(map(str,cols))+'\n'+'\n'.join(' | '.join(map(str,r)) for r in table['rows'])
        img=row.get('image')
        if img:
            raw=base64.b64decode(img.removeprefix('data:image/png;base64,'),validate=True);name='img_'+hashlib.sha256(raw).hexdigest()[:24]+'.png';p=ROOT/'public/question-assets/kcet-biology-pyq'/name
            counts['source_image_references']+=1
            if not p.is_file() or p.read_bytes()!=raw:counts['image_bytes_mismatch']+=1;findings.append(('kcet-biology',row.get('id'),qid,'image_bytes_mismatch'))
            stem+='\n\n![fig](/question-assets/kcet-biology-pyq/'+name+')'
        expected={'questionText':stem,'options':[o['text'] for o in row['options']],'correctOptionIndex':row.get('answerIndex'),'explanation':str(row.get('explanation') or '')}
        for field,value in expected.items():
            if q.get(field)!=value:counts['mismatch_'+field]+=1;findings.append(('kcet-biology',row.get('id'),qid,'mismatch_'+field))
    for qid in byid.keys()-matched:counts['bank_not_matched']+=1;findings.append(('kcet-biology','',qid,'bank_not_matched'))
    summaries.append({'bank':'kcet-biology','source_commit':EXPECTED[1],'bank_questions':len(byid),'matched':len(matched),'counts':dict(counts)})
    out=ROOT/'reports/pyq-migration';(out/'gujcet-biology-source-comparison.json').write_text(json.dumps({'scope':'Community source comparison, not official verification; figure dependency and paper attribution may be incorrect.', 'banks':summaries},indent=2)+'\n')
    with (out/'gujcet-biology-source-findings.csv').open('w',newline='',encoding='utf8') as f:
        w=csv.writer(f);w.writerow(['bank','source_location','question_id','finding']);w.writerows(findings)
    for summary in summaries:print(summary)

if __name__=='__main__':main()

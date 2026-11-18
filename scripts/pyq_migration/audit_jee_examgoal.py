#!/usr/bin/env python3
"""Compare JEE Main banks with an independently rebuilt pinned ExamGOAL source.

Run builder first with --source <checkout>/exam_goal_db --out .cache/jee-rebuilt.
Matching the generator is not independent content or official-answer validation.
"""
import csv
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
COMMIT='da6d0b9e937935a83329e26d0b8f354c0268ac9c'

def main():
    checkout=Path(sys.argv[1]).resolve(); rebuilt=Path(sys.argv[2]).resolve()
    if subprocess.check_output(['git','-C',str(checkout),'cat-file','-t',COMMIT],text=True).strip()!='commit':raise SystemExit('Pinned source commit absent')
    bankroot=ROOT/'data/question-banks/jee-main-pyq-examgoal';reports=[];findings=[]
    for subject in ('physics','chemistry','mathematics'):
        current=json.loads((bankroot/f'{subject}.json').read_text())['questions']; baseline=json.loads((rebuilt/f'{subject}.json').read_text())['questions'];a={q['id']:q for q in current};b={q['id']:q for q in baseline}
        matches=json.loads((bankroot/f'medriid-image-matches-{subject}.json').read_text()) if (bankroot/f'medriid-image-matches-{subject}.json').is_file() else []
        image_replacements={}
        for row in matches:image_replacements.setdefault((row['questionId'],row['field']),[]).append(row)
        counts=Counter(current=len(current),rebuilt=len(baseline))
        for qid in sorted(a.keys()|b.keys()):
            if qid not in a or qid not in b:
                flag='missing_in_current' if qid not in a else 'extra_in_current';counts[flag]+=1;findings.append((subject,qid,flag,''));continue
            for field in ('questionText','options','questionType','correctOptionIndex','correctOptionIndices','numericalAnswer','numericalTolerance','explanation','year','subject'):
                expected=b[qid].get(field)
                if isinstance(expected,str):
                    for item in image_replacements.get((qid,field),[]):
                        local=ROOT/'public/question-assets/jee-main-pyq-examgoal'/item['localAsset']
                        if not local.is_file():counts['missing_local_image']+=1;findings.append((subject,qid,'missing_local_image',str(local)));continue
                        expected=expected.replace(item['originalUrl'],'/question-assets/jee-main-pyq-examgoal/'+item['localAsset'])
                if a[qid].get(field)!=expected:counts['field_mismatch_'+field]+=1;findings.append((subject,qid,'field_mismatch_'+field,''))
        reports.append({'subject':subject,'counts':dict(counts)})
    alternatives=[]
    for path in sorted((checkout/'exam_goal_db').glob('*/*.json')):
        for group in json.loads(path.read_text())['results']:
            for q in group.get('questions',[]):
                val=q.get('question',{}).get('en',{}).get('answer')
                if q.get('type')=='integer' and val is not None and re.fullmatch(r'\s*-?\d+(?:\.\d+)?\s*OR\s*-?\d+(?:\.\d+)?\s*',str(val),re.I):
                    qid='jee-eg-'+str(q['question_id']);alternatives.append({'id':qid,'year':q.get('year'),'source_answer':val,'paper':q.get('paperTitle')});findings.append((str(q.get('subject')),qid,'source_alternative_requires_server_scorer',str(val)))
    out=ROOT/'reports/pyq-migration';(out/'jee-examgoal-source-comparison.json').write_text(json.dumps({'source_commit':COMMIT,'scope':'Compared against the existing converter plus documented image replacements and answer overrides; source matches do not verify paper, key, rendered image, completeness, or upstream correctness. Source numerical OR answers use a server-only scorer override; official correctness is not established.', 'subjects':reports,'numerical_alternative_answers':alternatives},indent=2)+'\n')
    with (out/'jee-examgoal-source-findings.csv').open('w',newline='',encoding='utf8') as f:
        w=csv.writer(f);w.writerow(['subject','question_id','finding','details']);w.writerows(findings)
    print(reports, 'alternative numerical keys',len(alternatives))

if __name__=='__main__':main()

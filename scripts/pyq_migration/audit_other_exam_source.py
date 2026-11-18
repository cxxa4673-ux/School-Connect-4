#!/usr/bin/env python3
"""Conservative comparison of BITSAT, JEE Advanced, MHT CET with pinned prj3.

Matches require subject, exact source yearKey/paper ID, and normalized question
text. Ambiguous matches require equal normalized options. Image references are
removed from the text comparison, so results never prove images match. This
community source is partial and agreement does not verify official correctness.
Usage: python scripts/pyq_migration/audit_other_exam_source.py .cache/prj3
"""
import csv
import html
import importlib.util
import json
import re
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
COMMIT='6a10c55ca0e1d2048e507af01d1849c857a194ef'
sys.path.insert(0, str(ROOT/'scripts'))
spec=importlib.util.spec_from_file_location('builder',ROOT/'scripts/build-kcet-community-bank.py');builder=importlib.util.module_from_spec(spec);spec.loader.exec_module(builder)

def norm(s):
    s=re.sub(r'!\[[^\]]*\]\([^)]+\)',' ',s or '')
    return re.sub(r'[^a-z0-9]+','',html.unescape(s).lower())

def main():
    repo=Path(sys.argv[1]).resolve()
    if subprocess.check_output(['git','-C',str(repo),'rev-parse','HEAD'],text=True).strip()!=COMMIT:raise SystemExit('Unexpected prj3 commit')
    reports=[];findings=[]
    for exam in ('bitsat','jee-advanced','mht-cet'):
        root=repo/'public/examgroups/jee'/exam;index=defaultdict(list);source_rows=0
        for file in sorted(root.glob('*/*/*.json')):
            subject=file.relative_to(root).parts[0]
            for rownum,row in enumerate(json.loads(file.read_text())):
                source_rows+=1
                body='\n\n'.join(filter(None,(builder.text(row.get(k)) for k in ('comprehension','direction','content'))))
                index[(subject,row.get('yearKey'),norm(body))].append((file,rownum,row))
        bank=json.loads((ROOT/f'data/question-banks/{exam}-pyq/{exam}-pyq.json').read_text())
        counts=Counter(source_rows=source_rows,bank_questions=len(bank['questions']));used=set()
        for q in bank['questions']:
            subject=q['subject'].lower().replace(' ','-');paper=q['testId']
            if exam=='jee-advanced':paper=paper.removeprefix('jee-adv-')
            matched=index.get((subject,paper,norm(q['questionText'])),[])
            if len(matched)>1:
                expected=[norm(x) for x in q['options']]
                matched=[entry for entry in matched if [norm(builder.text(o.get('content'))) for o in entry[2].get('options') or []]==expected]
            if len(matched)!=1:
                flag='unmatched' if not matched else 'ambiguous';counts[flag]+=1;findings.append((exam,q['id'],'','',flag,''));continue
            f,i,r=matched[0];relative=str(f.relative_to(repo));marker=(relative,i)
            if marker in used:counts['source_row_matched_twice']+=1;findings.append((exam,q['id'],relative,i,'source_row_matched_twice',''))
            used.add(marker);counts['matched']+=1
            srcopts=r.get('options') or [];src_keys=r.get('correct_options') or []; identifiers=[o.get('identifier') for o in srcopts]
            converted=[norm(builder.text(o.get('content'))) for o in srcopts];dest=[norm(o) for o in q['options']]
            if converted!=dest:
                counts['options_normalized_differ']+=1;findings.append((exam,q['id'],relative,i,'options_normalized_differ','Not necessarily an error: compare original markup and images.'))
            if q['questionType'] in ('single_correct','multi_correct'):
                if not src_keys or any(k not in identifiers for k in src_keys):
                    counts['source_key_missing_or_invalid']+=1;findings.append((exam,q['id'],relative,i,'source_key_missing_or_invalid',str(src_keys)))
                else:
                    source_indices=sorted(identifiers.index(k) for k in src_keys)
                    actual=sorted(q.get('correctOptionIndices') or [q.get('correctOptionIndex')])
                    if source_indices!=actual:
                        counts['source_key_set_differs']+=1;findings.append((exam,q['id'],relative,i,'source_key_set_differs',f'source={source_indices}; bank={actual}'))
            elif q['questionType']=='numerical':
                answer=str(r.get('answer') or '').strip()
                clean=answer.replace('$','').strip()
                match=re.fullmatch(r'(-?\d+(?:\.\d+)?)\s*TO\s*(-?\d+(?:\.\d+)?)',clean,re.I)
                if match:
                    lo,hi=sorted(map(float,match.groups()));target=q.get('numericalAnswer');tol=q.get('numericalTolerance') or 0
                    if not isinstance(target,(int,float)) or abs(target-tol-lo)>1e-6 or abs(target+tol-hi)>1e-6:
                        counts['source_numerical_range_differs']+=1;findings.append((exam,q['id'],relative,i,'source_numerical_range_differs',answer))
                    else:counts['source_numerical_range_matches']+=1
                elif re.fullmatch(r'-?\d+(?:\.\d+)?(?:\s*OR\s*-?\d+(?:\.\d+)?)+',clean,re.I):
                    counts['source_numerical_alternatives']+=1;findings.append((exam,q['id'],relative,i,'source_numerical_alternatives',answer))
                else:
                    try:
                        if float(clean)!=q.get('numericalAnswer'):
                            counts['source_numerical_differs']+=1;findings.append((exam,q['id'],relative,i,'source_numerical_differs',answer))
                    except ValueError:
                        counts['source_numerical_unparsed']+=1;findings.append((exam,q['id'],relative,i,'source_numerical_unparsed',answer))
            raw=' '.join(str(r.get(k) or '') for k in ('comprehension','direction','content','explanation'))+' '.join(str(o.get('content') or '') for o in srcopts)
            if re.search(r'<\s*(svg|mathml|mathmlword|mjx-container)\b',raw,re.I):
                counts['source_markup_requires_review']+=1;findings.append((exam,q['id'],relative,i,'source_markup_requires_review',''))
        counts['unique_source_matches']=len(used);reports.append({'exam':exam,'counts':dict(counts)})
    out=ROOT/'reports/pyq-migration';(out/'other-exams-source-comparison.json').write_text(json.dumps({'scope':'Partial pinned community source; exact paper identity and normalized question text matching, with image tags omitted. Unmatched records are not verified. No official key or visual verification.', 'source_commit':COMMIT, 'exams':reports},indent=2)+'\n')
    with (out/'other-exams-source-findings.csv').open('w',newline='',encoding='utf8') as f:
        w=csv.writer(f);w.writerow(['exam','question_id','source_path','source_zero_based_row','finding','details']);w.writerows(findings)
    for report in reports:print(report)

if __name__=='__main__':main()

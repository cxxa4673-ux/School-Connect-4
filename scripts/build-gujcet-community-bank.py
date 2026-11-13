#!/usr/bin/env python3
"""Build partial GUJCET practice collections from maanya145/gujcet-pyq.

Usage: python scripts/build-gujcet-community-bank.py /path/to/all-questions.json
Source is community-curated, contains no image assets, has missing keys and may
contain variants/incorrect data. Ambiguous keys and obvious figure-dependent
items are excluded rather than inventing an answer or figure. This filtering is
heuristic and does not prove remaining questions are complete or accurate.
"""
import hashlib, json, re, sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'data/question-banks/gujcet-pyq'
SUBJECTS = {'physics':'Physics', 'chemistry':'Chemistry', 'maths':'Mathematics'}
VISUAL = re.compile(r'\b(?:figure|diagram|image|illustration|fig\.|shown (?:below|above|in)|following (?:graph|diagram|figure|circuit|structure|table)|graph (?:below|above|shown)|(?:given|following) (?:table|graph|circuit) (?:below|above|shows|is shown))\b',re.I)

def main():
    if len(sys.argv)!=2: raise SystemExit(__doc__)
    source=json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
    grouped=defaultdict(list); skipped=Counter(); seen=set()
    for subject,chapters in sorted(source.items()):
        if subject not in SUBJECTS: continue
        for ch in chapters:
            for row in ch.get('questions',[]):
                year=row.get('year'); stem=row.get('question'); options=row.get('options'); answer=row.get('answer')
                if not isinstance(year,int) or not isinstance(stem,str) or not isinstance(options,dict): skipped['invalid_content']+=1;continue
                if answer not in ['A','B','C','D'] or any(not isinstance(options.get(k),str) or not options[k].strip() for k in 'ABCD'):
                    skipped['missing_or_invalid_key_or_options']+=1;continue
                if VISUAL.search(stem+' '+' '.join(options.values())):
                    skipped['possibly_missing_figure']+=1;continue
                signature=json.dumps([subject,year,stem,options,answer],ensure_ascii=False,sort_keys=True)
                if signature in seen: skipped['duplicates']+=1;continue
                seen.add(signature)
                qid='gujcet-'+hashlib.sha256(signature.encode()).hexdigest()[:20]
                grouped[(year,SUBJECTS[subject])].append({'id':qid,'subject':SUBJECTS[subject],'chapter':str(row.get('chapter') or ch.get('chapter') or 'General'),'topic':str(row.get('chapter') or ch.get('chapter') or 'General'),'examType':'GUJCET','year':year,'shiftOrSet':f'GUJCET {year} community collection','questionText':stem,'questionType':'single_correct','options':[options[k] for k in 'ABCD'],'correctOptionIndex':'ABCD'.index(answer),'explanation':str(row.get('explanation') or ''),'difficulty':{'easy':'Easy','hard':'Hard'}.get(str(row.get('difficulty','')).lower(),'Medium'),'tags':['PYQ',f'GUJCET {year}','Community source','Unverified']})
    if not grouped: raise SystemExit('No usable questions in source')
    tests=[];questions=[]
    for (year,subject),rows in sorted(grouped.items()):
        rows.sort(key=lambda q:q['id']); tid=f'gujcet-{year}-{subject.lower()}-community';label=f'GUJCET {year} {subject} (community collection)'
        for q in rows:q['testId']=tid
        questions.extend(rows)
        tests.append({'id':tid,'title':label,'durationMinutes':60,'totalMarks':len(rows),'targetExam':'GUJCET','testType':'PYQ Paper','seriesTitle':'GUJCET community previous-year practice','subject':subject,'year':year,'instructions':['Incomplete community practice collection, not an official paper. Original order is not preserved. Source answers and content have not been independently verified. Figure-dependent items may remain.'],'authorName':'School-Connect','isPublic':True,'difficulty':'Moderate','marksPerQuestion':1,'negativeMarks':0.25,'attemptsCount':0,'avgScore':0,'questionIds':[q['id'] for q in rows]})
    description=f'Incomplete, unverified community collection: {len(questions)} keyed questions across {len(tests)} subject-year groups. Items with missing keys and obvious missing figures were excluded; source images are unavailable and the figure filter may miss some. Not complete papers.'
    licence='Community source: maanya145/gujcet-pyq (no explicit licence found); verify rights and accuracy before redistribution.'
    bank={'id':'gujcet-community-pyq','title':'GUJCET community PYQ practice (partial)','exam':'GUJCET','description':description,'licence':licence,'tests':tests,'questions':questions}
    manifest={'banks':[{'id':bank['id'],'file':'gujcet-pyq.json','title':bank['title'],'exam':bank['exam'],'description':description,'licence':licence,'questionCount':len(questions),'supabaseOnly':True,'tests':[{'id':t['id'],'title':t['title'],'questionCount':len(t['questionIds'])} for t in tests]}], 'source':'https://github.com/maanya145/gujcet-pyq','omitted':dict(skipped)}
    OUT.mkdir(parents=True,exist_ok=True)
    for name,obj in [('gujcet-pyq.json',bank),('manifest.json',manifest)]: (OUT/name).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(len(tests),'subject-year groups;',len(questions),'questions; omitted:',dict(skipped))
if __name__=='__main__':main()

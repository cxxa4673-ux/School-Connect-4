#!/usr/bin/env python3
"""Build a KCET biology collection and extract source-embedded PNG diagrams.
Usage: python scripts/build-kcet-biology-community-bank.py /path/to/source/index.html
Community answer keys, paper attribution and figures are not independently
verified. Source contains no explicit licence; check rights before use.
"""
import base64, hashlib, json, re, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'data/question-banks/kcet-biology-pyq'
ASSETS=ROOT/'public/question-assets/kcet-biology-pyq'

def main():
    if len(sys.argv)!=2: raise SystemExit(__doc__)
    text=Path(sys.argv[1]).read_text(encoding='utf-8')
    match=re.search(r'const questions = (\[.*?\]);',text,re.S)
    if not match: raise SystemExit('Cannot find source question array')
    rows=json.loads(match.group(1)); groups={}; ids=set(); image_names=set(); ASSETS.mkdir(parents=True,exist_ok=True)
    for row in rows:
        sourceid=row.get('id',''); match_year=re.match(r'^(20\d\d)_q\d+$',sourceid)
        if not match_year: raise ValueError(f'Unrecognised source id {sourceid!r}')
        year=int(match_year.group(1)); tid=f'kcet-biology-{year}-community'; qid='kcet-biology-'+sourceid.replace('_','-')
        if qid in ids: raise ValueError('duplicate ID '+qid)
        ids.add(qid)
        stem=row.get('stem'); options=row.get('options'); correct=row.get('answerIndex')
        if not isinstance(stem,str) or not stem.strip() or not isinstance(options,list) or len(options)!=4 or not isinstance(correct,int) or not 0<=correct<4 or any(not isinstance(o.get('text'),str) or not o['text'].strip() for o in options): raise ValueError('invalid question '+qid)
        table=row.get('table')
        if table:
            if not isinstance(table,dict) or not isinstance(table.get('rows'),list): raise ValueError('unexpected table '+qid)
            cols=[table.get(k) for k in ('col1_title','col2_title','col3_title') if table.get(k)]
            stem += '\n\n'+' | '.join(map(str,cols))+'\n'+'\n'.join(' | '.join(map(str,r)) for r in table['rows'])
        img=row.get('image')
        if img:
            prefix='data:image/png;base64,'
            if not img.startswith(prefix): raise ValueError('unexpected image format '+qid)
            raw=base64.b64decode(img[len(prefix):],validate=True)
            if not raw.startswith(b'\x89PNG\r\n\x1a\n'): raise ValueError('invalid PNG '+qid)
            name='img_'+hashlib.sha256(raw).hexdigest()[:24]+'.png'; (ASSETS/name).write_bytes(raw); image_names.add(name)
            stem+='\n\n![fig](/question-assets/kcet-biology-pyq/'+name+')'
        q={'id':qid,'testId':tid,'subject':'Biology','chapter':str(row.get('unit') or 'Biology'),'topic':str(row.get('topic') or 'Biology'),'examType':'KCET','year':year,'shiftOrSet':str(row.get('paper') or f'KCET {year} Biology'),'questionText':stem,'questionType':'single_correct','options':[o['text'] for o in options],'correctOptionIndex':correct,'explanation':str(row.get('explanation') or ''),'difficulty':'Medium','tags':['PYQ',f'KCET {year}','Community source','Unverified']}
        groups.setdefault(year,[]).append(q)
    tests=[]; questions=[]
    for year,qs in sorted(groups.items()):
        tid=f'kcet-biology-{year}-community'; label=f'KCET {year} Biology (community collection)'; questions.extend(qs)
        tests.append({'id':tid,'title':label,'durationMinutes':80,'totalMarks':len(qs),'targetExam':'KCET','testType':'PYQ Paper','seriesTitle':'KCET Biology Previous Year Questions','subject':'Biology','year':year,'instructions':['Community-sourced paper and answer key; content, images and answers are not independently verified.'],'authorName':'School-Connect','isPublic':True,'difficulty':'Moderate','marksPerQuestion':1,'negativeMarks':0,'attemptsCount':0,'avgScore':0,'questionIds':[q['id'] for q in qs]})
    description=f'Community KCET Biology collection (2015–2026): {len(questions)} questions in {len(tests)} year groups, with {len(image_names)} locally stored diagrams. Paper attribution, answers and completeness have not been independently verified.'
    licence='Community source: elamugildna/kcet_biology_2015_2026; no explicit licence found. Verify redistribution rights and accuracy.'
    bank={'id':'kcet-biology-community-pyq','title':'KCET Biology community PYQs 2015–2026','exam':'KCET','description':description,'licence':licence,'tests':tests,'questions':questions}
    manifest={'banks':[{'id':bank['id'],'file':'kcet-biology-pyq.json','title':bank['title'],'exam':bank['exam'],'description':description,'licence':licence,'questionCount':len(questions),'supabaseOnly':True,'tests':[{'id':t['id'],'title':t['title'],'questionCount':len(t['questionIds'])} for t in tests]}],'source':'https://github.com/elamugildna/kcet_biology_2015_2026','localImageCount':len(image_names)}
    OUT.mkdir(parents=True,exist_ok=True)
    for name,obj in [('kcet-biology-pyq.json',bank),('manifest.json',manifest)]: (OUT/name).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(len(questions),'questions,',len(tests),'groups,',len(image_names),'PNG diagrams')
if __name__=='__main__':main()

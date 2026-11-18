#!/usr/bin/env python3
"""Convert VITEEE community source to installable question collections.

Usage: python scripts/build-viteee-community-bank.py /path/to/prj3/public/examgroups/jee/viteee
The community source is organised by topic, not official paper order. Unkeyed
or ambiguously keyed questions are excluded; remote figures are not archived.
"""
import hashlib, json, re, sys
from collections import Counter, defaultdict
from html.parser import HTMLParser
from pyq_html import escape_math_less_than
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'data/question-banks/viteee-pyq'
SUBJECTS = {'physics': 'Physics', 'chemistry': 'Chemistry', 'mathematics': 'Mathematics', 'english': 'English', 'aptitude': 'Aptitude'}

class Text(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out = []
        self.skip = 0
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if self.skip:
            self.skip += 1
        elif tag in ('script', 'style', 'mathml', 'mathmlword', 'mjx-container', 'svg'):
            self.skip = 1
        elif tag == 'img':
            url = attrs.get('src', '').replace('/fly/@width/', '/fly/500/')
            if url.startswith('https://'):
                self.out.append('\n![fig](' + url.replace('(', '%28').replace(')', '%29').replace(' ', '%20') + ')\n')
        elif tag in ('p', 'div', 'br', 'tr', 'li'):
            self.out.append('\n')
        elif tag in ('td', 'th'):
            self.out.append(' | ')
        elif tag == 'sub': self.out.append('_{')
        elif tag == 'sup': self.out.append('^{')
    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if self.skip: self.handle_endtag(tag)
    def handle_endtag(self, tag):
        if self.skip: self.skip -= 1
        elif tag in ('sub', 'sup'): self.out.append('}')
        elif tag in ('p', 'div', 'tr', 'li'): self.out.append('\n')
    def handle_data(self, data):
        if not self.skip: self.out.append(data)

def text(s):
    p = Text(); p.feed(escape_math_less_than(s))
    return re.sub(r'\n{3,}', '\n\n', ''.join(p.out)).strip()

def title(slug): return slug.replace('-', ' ').title()

def main():
    if len(sys.argv) != 2: raise SystemExit(__doc__)
    source=Path(sys.argv[1]); records=defaultdict(list); skipped=Counter(); seen=set()
    for f in sorted(source.glob('*/*/*.json')):
        subject=SUBJECTS.get(f.relative_to(source).parts[0])
        if not subject: continue
        for row in json.loads(f.read_text(encoding='utf-8')):
            year=row.get('year'); key=row.get('yearKey'); options=row.get('options') or []; correct=row.get('correct_options') or []
            if not isinstance(year,int) or not key: skipped['missing_year']+=1; continue
            if len(correct)!=1: skipped['no_or_multiple_keys']+=1; continue
            identifiers=[o.get('identifier') for o in options]
            if len(options)!=4 or correct[0] not in identifiers: skipped['invalid_options']+=1; continue
            signature=json.dumps([subject,key,row.get('comprehension'),row.get('direction'),row.get('content'),options,correct,row.get('answer')],ensure_ascii=False,sort_keys=True)
            if signature in seen: skipped['duplicates']+=1; continue
            seen.add(signature)
            body='\n\n'.join(filter(None,(text(row.get(k)) for k in ('comprehension','direction','content')))); opts=[text(o.get('content')) for o in options]
            if not body or any(not v for v in opts): skipped['empty_content']+=1; continue
            qid='viteee-'+hashlib.sha256(signature.encode()).hexdigest()[:20]
            records[(year,key)].append({'id':qid,'subject':subject,'chapter':title(f.stem),'topic':title(str(row.get('topic') or f.stem)),'examType':'VITEEE','year':year,'shiftOrSet':title(key),'questionText':body,'questionType':'single_correct','options':opts,'correctOptionIndex':identifiers.index(correct[0]),'explanation':text(row.get('explanation')),'difficulty':'Medium','tags':['PYQ',f'VITEEE {year}','Community source']})
    if not records: raise SystemExit('No usable source records; verify source path')
    questions=[];tests=[]
    for (year,key),rows in sorted(records.items()):
        tid=key;label=title(key)+' (community collection)'
        rows.sort(key=lambda q: (['Physics','Chemistry','Mathematics','English','Aptitude'].index(q['subject']),q['chapter'],q['id']))
        for q in rows:q['testId']=tid
        questions.extend(rows)
        tests.append({'id':tid,'title':label,'durationMinutes':150,'totalMarks':len(rows),'targetExam':'VITEEE','testType':'PYQ Paper','seriesTitle':'VITEEE Previous Year Questions','subject':'All','year':year,'instructions':['Community-source questions grouped by shift; order may differ from the original paper. Questions with unclear keys are omitted.'],'authorName':'School-Connect','isPublic':True,'difficulty':'Moderate','marksPerQuestion':1,'negativeMarks':0,'attemptsCount':0,'avgScore':0,'questionIds':[q['id'] for q in rows]})
    description=f'VITEEE community-source engineering PYQs: {len(tests)} shift collections and {len(questions)} keyed questions. Coverage and keys are not independently verified; original question order is not preserved. Images use external CDN links and are not yet downloaded.'
    licence='Community dataset — vaibhav25bcs10507-pixel/prj3; source figure URLs use cdn.examgoal.net. Rights and accuracy should be verified.'
    bank={'id':'viteee-community-pyq','title':'VITEEE community PYQs','exam':'VITEEE','description':description,'licence':licence,'tests':tests,'questions':questions}
    manifest={'banks':[{'id':bank['id'],'file':'viteee-pyq.json','title':bank['title'],'exam':bank['exam'],'description':description,'licence':licence,'questionCount':len(questions),'supabaseOnly':True,'tests':[{'id':t['id'],'title':t['title'],'questionCount':len(t['questionIds'])} for t in tests]}],'source':'https://github.com/vaibhav25bcs10507-pixel/prj3','omitted':dict(skipped)}
    OUT.mkdir(parents=True,exist_ok=True)
    for name,obj in [('viteee-pyq.json',bank),('manifest.json',manifest)]:
        (OUT/name).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(len(tests),'shift collections,',len(questions),'questions; omitted:',dict(skipped))
if __name__ == '__main__':main()

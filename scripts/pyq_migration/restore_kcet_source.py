#!/usr/bin/env python3
"""Create an unpublished KCET PCM recovery candidate from the upstream source.

Preserves the complete raw source row for every question, including HTML, image
URLs and the original answer set. No answer is guessed for unkeyed or multi-key
rows. The resulting candidate is NOT ready to publish: unresolved image URLs,
upstream correctness, and paper numbering must be checked separately.
"""
import argparse
import collections
import hashlib
import importlib.util
import json
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
spec = importlib.util.spec_from_file_location('kcet_builder', ROOT / 'scripts/build-kcet-community-bank.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)

class Images(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.urls = []
    def handle_starttag(self, tag, attrs):
        if tag.lower() == 'img':
            url = dict(attrs).get('src')
            if url and url not in self.urls: self.urls.append(url)
    def handle_startendtag(self, tag, attrs): self.handle_starttag(tag, attrs)

def image_urls(value):
    p = Images(); p.feed(value or ''); return p.urls

def source_id(subject, row):
    signature = json.dumps([subject, row.get('yearKey'), row.get('comprehension'), row.get('direction'), row.get('content'), row.get('options') or [], row.get('correct_options') or [], row.get('answer')], ensure_ascii=False, sort_keys=True)
    return 'kcet-' + hashlib.sha256(signature.encode()).hexdigest()[:20]

def recover(source, bankfile, outfile, source_commit):
    bank = json.loads(bankfile.read_text(encoding='utf-8'))
    byid = {q['id']: q for q in bank['questions']}
    if len(byid) != len(bank['questions']): raise ValueError('duplicate bank IDs')
    source_ids = set(); counts = collections.Counter(); inserted = []
    for path in sorted(source.glob('*/*/*.json')):
        subject = builder.SUBJECTS.get(path.relative_to(source).parts[0])
        if not subject: raise ValueError(f'Unknown source subject: {path}')
        for index, row in enumerate(json.loads(path.read_text(encoding='utf-8'))):
            qid = source_id(subject, row)
            if qid in source_ids: raise ValueError('Duplicate upstream signature: ' + qid)
            source_ids.add(qid)
            options = row.get('options') or []; identifiers = [o.get('identifier') for o in options]
            answers = row.get('correct_options') or []
            if qid in byid:
                q = byid[qid]; counts['matched'] += 1
            else:
                if len(answers) == 1 and len(options) == 4 and answers[0] in identifiers:
                    raise ValueError('Unexpected missing previously eligible question: ' + qid)
                year = row.get('year')
                if not isinstance(year, int) or not row.get('yearKey'): raise ValueError('Missing source year: '+qid)
                correct_indices = [identifiers.index(x) for x in answers if x in identifiers]
                if len(correct_indices) != len(answers): raise ValueError('Unknown source answer: '+qid)
                q = {'id':qid, 'subject':subject, 'chapter':builder.title(path.stem),
                     'topic':builder.title(str(row.get('topic') or path.stem)), 'examType':'KCET',
                     'year':year, 'shiftOrSet':f'KCET {year}',
                     'questionText':'\n\n'.join(filter(None,(builder.text(row.get(k)) for k in ('comprehension','direction','content')))),
                     'questionType':'multi_correct' if len(answers)>1 else 'single_correct',
                     'options':[builder.text(o.get('content')) for o in options],
                     'correctOptionIndex':None, 'correctOptionIndices':correct_indices,
                     'answerStatus':'multiple_source_keys' if answers else 'missing_source_key',
                     'explanation':builder.text(row.get('explanation')), 'difficulty':'Medium',
                     'tags':['PYQ',f'KCET {year}','Community source','Unverified'],
                     'testId':f'kcet-{year}-{subject.lower()}'}
                external={}
                question = []
                for field in ('comprehension','direction','content'):
                    question.extend(image_urls(row.get(field)))
                if question: external['question'] = list(dict.fromkeys(question))
                opt = {chr(65+i):urls for i,o in enumerate(options) if (urls:=image_urls(o.get('content')))}
                if opt: external['options'] = opt
                explanation = image_urls(row.get('explanation'))
                if explanation: external['explanation'] = explanation
                if external: q['externalImages'] = external
                inserted.append(q); counts['recovered'] += 1
            q['upstreamSource'] = {'repository':'https://github.com/vaibhav25bcs10507-pixel/prj3',
                                   'commit':source_commit, 'file':str(path.relative_to(source)),
                                   'rowIndex':index, 'row':row}
    if set(byid) - source_ids: raise ValueError(f'{len(set(byid)-source_ids)} output IDs not found upstream')
    bank['questions'].extend(inserted)
    tests={t['id']:t for t in bank['tests']}
    for q in inserted:
        t=tests.get(q['testId'])
        if t is None: raise ValueError('Missing test for '+q['id'])
        t['questionIds'].append(q['id'])
        if isinstance(t.get('totalMarks'),int): t['totalMarks']+=1
    bank['sourceRecoveryNote']='UNPUBLISHED recovery candidate; raw source retained. Six source rows had missing or multiple answer keys. Images in externalImages remain unresolved; this is not a migration pass.'
    bank['sourceQuestionCount']=len(source_ids)
    outfile.parent.mkdir(parents=True,exist_ok=True)
    if outfile.exists(): raise ValueError('Refusing to overwrite output')
    outfile.write_text(json.dumps(bank,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    return dict(counts, total=len(bank['questions']))

if __name__ == '__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('source',type=Path); p.add_argument('bank',type=Path); p.add_argument('output',type=Path); p.add_argument('--source-commit',required=True)
    a=p.parse_args(); print(json.dumps(recover(a.source,a.bank,a.output,a.source_commit),indent=2))

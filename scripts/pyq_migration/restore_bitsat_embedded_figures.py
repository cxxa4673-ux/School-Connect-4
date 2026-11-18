#!/usr/bin/env python3
"""Restore two source-embedded figures to BITSAT after strict record matching.

Source: medriid/pyq commit 4f05620e88b76e1ce0c5a2e5587b8e745ce1d02b.
Usage: python scripts/pyq_migration/restore_bitsat_embedded_figures.py <checkout>
Source-derived, not proof of official paper/image or answer-key accuracy.
"""
import base64
import hashlib
import html
import json
import re
import subprocess
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
COMMIT='4f05620e88b76e1ce0c5a2e5587b8e745ce1d02b'
RECORDS=[
 ('bitsat-2015-036','physics__c62d2d/wave_optics__0032eb/2015/unknown_shift/q_0017/payload.json','b2698462f515e41242f941ffbfe0210154a641aae0febadb09f8eaba5946b438'),
 ('bitsat-2016-008','physics__c62d2d/current_electricity__d10c5e/2016/unknown_shift/q_0022/payload.json','ab241632bc7d27a75d99d48e4b013b410bdc5b644da25475b22ebe35d2482946'),
]

def normalized(s):
    s=re.sub(r'!\[[^]]*\]\([^)]*\)|<img\b[^>]*>', ' ',s or '',flags=re.I)
    s=re.sub(r'<[^>]*>',' ',s)
    return re.sub(r'[^a-z0-9]+','',html.unescape(s).lower())

def main():
    repo=Path(sys.argv[1]).resolve()
    if subprocess.check_output(['git','-C',str(repo),'rev-parse','HEAD'],text=True).strip()!=COMMIT: raise SystemExit('Unexpected source revision')
    root=repo/'pyq_export/bitsat__c62d2c';path=ROOT/'data/question-banks/bitsat-pyq/bitsat-pyq.json';bank=json.loads(path.read_text());byid={q['id']:q for q in bank['questions']};changed=0
    for qid,relative,expected_sha in RECORDS:
        source=json.loads((root/relative).read_text());q=byid[qid]
        source_options=[normalized(o['text']) for o in source['options']]
        source_keys=[i for i,o in enumerate(source['options']) if o.get('is_correct')]
        if int(source['tags']['year'])!=q['year'] or source['tags']['subject_name'].lower()!=q['subject'].lower() or normalized(source['question']['text'])!=normalized(q['questionText']) or source_options!=[normalized(o) for o in q['options']] or source_keys!=[q['correctOptionIndex']]: raise ValueError('Question, year, subject, options or key mismatch: '+qid)
        urls=re.findall(r'<img[^>]*src=["\']\s*([^"\']+)',source['question']['text'],re.I)
        if len(urls)!=1 or not urls[0].startswith('data:image/png;base64,'):raise ValueError('Unexpected image source: '+qid)
        raw=base64.b64decode(urls[0].split(',',1)[1],validate=True)
        if not raw.startswith(b'\x89PNG\r\n\x1a\n') or hashlib.sha256(raw).hexdigest()!=expected_sha:raise ValueError('Unexpected image bytes: '+qid)
        name='medriid_'+expected_sha[:24]+'.png';dest=ROOT/'public/question-assets/bitsat-pyq'/name;dest.parent.mkdir(parents=True,exist_ok=True)
        if dest.exists() and dest.read_bytes()!=raw:raise ValueError('Existing asset differs: '+name)
        dest.write_bytes(raw)
        ref=f'![fig](/question-assets/bitsat-pyq/{name})'
        if ref not in q['questionText']:
            if re.search(r'!\[[^]]*\]\(',q['questionText']):raise ValueError('Question already contains another figure: '+qid)
            q['questionText']=q['questionText'].rstrip()+'\n\n'+ref;changed+=1
        print(qid, name, expected_sha)
    if changed:path.write_text(json.dumps(bank,ensure_ascii=False,indent=2)+'\n')
    print('Restored',changed,'figures')

if __name__=='__main__':main()

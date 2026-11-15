#!/usr/bin/env python3
"""Use independently available GitHub images for strictly matched JEE Main rows.
Usage: python scripts/localize-bitsat-from-medriid.py /path/to/pyq_export/jee_main__314daf physics.json
Requires matching year, subject, text, all four textual options and answer;
only identical image-bearing fields with the same number of images are changed.
This does not verify copyrights or prove that two diagrams are identical.
"""
import collections, glob, hashlib, html, json, re, sys
from pathlib import Path

ROOT=Path(__file__).resolve().parent.parent
BANK=ROOT/'data/question-banks/jee-main-pyq-examgoal'/sys.argv[2]
ASSETS=ROOT/'public/question-assets/jee-main-pyq-examgoal'

def norm(s):
    s=re.sub(r'!\[[^]]*\]\([^)]*\)',' ',s or '')
    s=re.sub(r'<img\b[^>]*>',' ',s,flags=re.I)
    s=re.sub(r'<[^>]+>',' ',s)
    return re.sub(r'[^a-z0-9]+','',html.unescape(s).lower())

def main():
    if len(sys.argv)!=3 or sys.argv[2] not in ('physics.json','chemistry.json','mathematics.json'):raise SystemExit(__doc__)
    source=Path(sys.argv[1]).resolve(); index=collections.defaultdict(list)
    for f in sorted(source.rglob('payload.json')):
        q=json.loads(f.read_text(encoding='utf-8'))
        try:
            s=norm(q['question']['text']); opts=tuple(norm(o['text']) for o in q['options']); key=[i for i,o in enumerate(q['options']) if o.get('is_correct')]; year=int(q['tags']['year']); subject=q['tags']['subject_name'].lower()
            if len(s)>35 and len(opts)==4 and all(len(x)>1 for x in opts) and len(key)==1: index[(year,subject,s,opts,key[0])].append((f,q))
        except (KeyError,TypeError,ValueError):continue
    b=json.loads(BANK.read_text(encoding='utf-8'));changes=[];ASSETS.mkdir(parents=True,exist_ok=True)
    for q in b['questions']:
        if q.get('questionType') != 'single_correct': continue
        key=(q['year'],q['subject'].lower(),norm(q['questionText']),tuple(norm(o) for o in q['options']),q['correctOptionIndex']);candidates=index.get(key,[])
        if len(candidates)!=1:continue
        f,src=candidates[0]
        for field,original in [('questionText',src['question']['text']),('explanation',src.get('solution',{}).get('text',''))]:
            target=q.get(field,''); urls=re.findall(r'!\[fig\]\((https://[^)]+)\)',target); imgs=re.findall(r'<img[^>]+src=["\']([^"\']+)',original,flags=re.I)
            if not urls or len(urls)!=len(imgs) or norm(target)!=norm(original):continue
            replacements=[]
            for url,img in zip(urls,imgs):
                resolved=(f.parent/img.replace('\\','/')).resolve()
                if not resolved.is_relative_to(f.parent.resolve()) or not resolved.is_file():raise ValueError('unsafe or missing image: '+str(resolved))
                raw=resolved.read_bytes()
                if raw.startswith(b'\x89PNG\r\n\x1a\n'): ext='.png'
                elif raw.startswith(b'\xff\xd8\xff'): ext='.jpg'
                elif raw[:4] == b'RIFF' and raw[8:12] == b'WEBP': ext='.webp'
                else: raise ValueError('unsupported image: '+str(resolved))
                name='medriid_'+hashlib.sha256(raw).hexdigest()[:24]+ext;replacements.append((url,name,raw))
            for url,name,raw in replacements:
                (ASSETS/name).write_bytes(raw);target=target.replace(url,'/question-assets/jee-main-pyq-examgoal/'+name)
                changes.append({'questionId':q['id'],'field':field,'sourcePayload':str(f.relative_to(source)), 'originalUrl':url,'localAsset':name})
            q[field]=target
    if changes:
        BANK.write_text(json.dumps(b,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        report=ROOT/'data/question-banks/jee-main-pyq-examgoal'/('medriid-image-matches-'+sys.argv[2])
        prior=json.loads(report.read_text(encoding='utf-8')) if report.exists() else []
        report.write_text(json.dumps(prior+changes,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('Localized',len(changes),'matched image references; source figures must still be reviewed.')
if __name__=='__main__':main()

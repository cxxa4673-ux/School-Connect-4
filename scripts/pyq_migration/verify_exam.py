#!/usr/bin/env python3
"""Fail-closed audit for one staged bank; Drive evidence must be provided separately.

A pass applies only to the supplied source and staged output, NOT to other
Drive files, visual image correctness, question completeness or answer accuracy.
Drive manifest records require path, id, parentId, expectedParentId, size and
md5Checksum, gathered independently after upload via Drive metadata.
"""
import argparse
import hashlib
import json
import re
import zipfile
from collections import defaultdict
from pathlib import Path
from migrate_lib import magic, safe_id, SUBJECTS

PATTERN = re.compile(r'^(JEE-Main|JEE-Advanced|NEET-UG|WBJEE|BITSAT|COMEDK|VITEEE|AP-EAPCET|TG-EAPCET|KCET|MHT-CET)_(\d{4})_([A-Za-z0-9-]+)_(Phy|Chem|Math|Bio|Eng|LR|Apt|Gen)_Q(\d{3,})_(Question|Option-[A-E]|Solution)_Img([1-9]\d*)__([^/\\]+)\.(png|jpg|webp|svg|gif)$')
URL = re.compile(r'https?://[^\s)"<>\\]+', re.I)
CHECKS = ['zip_integrity','image_magic_bytes','filename_regex','bijection','archive_path_valid','json_schema','zero_question_loss','zero_unarchived_live_urls','folder_hygiene','drive_upload_verified']

def run(source, staged, manifest):
    failures={k:[] for k in CHECKS}
    def bad(key, message): failures[key].append(str(message))
    baseline=json.loads(source.read_text(encoding='utf-8')); qs=baseline['questions']
    files=list((staged/'Questions').rglob('*.json'))
    if len(files)!=1: raise ValueError('Expected exactly one authoritative staged bank JSON')
    out=json.loads(files[0].read_text(encoding='utf-8')); questions=out['questions']
    before={q['id']:q for q in qs}; after={q['id']:q for q in questions}
    if len(before)!=len(qs) or len(after)!=len(questions) or before.keys()!=after.keys(): bad('zero_question_loss','Question IDs or count differ / duplicate IDs')
    ignore={'imageArchive','imageArchives','driveImages','externalImages'}
    for id in before.keys() & after.keys():
        if {k:v for k,v in before[id].items() if k not in ignore}!={k:v for k,v in after[id].items() if k not in ignore}: bad('zero_question_loss',id)
    if out.get('schemaVersion')!='pyq-canonical-v1' or out.get('imageFolderStructure')!='Images/<Year>/<Shift>.zip': bad('json_schema','Missing canonical metadata')
    references=defaultdict(set); total=0; bearing=0
    # Compare each old/new field position by bytes. Names alone cannot prove
    # that the question, option, or solution image was preserved.
    source_root = source.parent.parent if source.parent.name == 'Questions' else source.parent
    for qid in before.keys() & after.keys():
        original, converted = before[qid], after[qid]
        oldmap, newmap = original.get('driveImages'), converted.get('driveImages')
        if not oldmap: continue
        if not isinstance(oldmap, dict) or not isinstance(newmap, dict):
            bad('zero_question_loss',qid+': uncomparable image mapping'); continue
        for key, oldnames in oldmap.items():
            if re.fullmatch(r'option_[1-5]',key): newnames = newmap.get('options',{}).get('ABCDE'[int(key[-1])-1],[])
            elif key in ('question','explanation'): newnames = newmap.get(key,[])
            else: bad('zero_question_loss',qid+': unclassified source image field'); continue
            if not isinstance(oldnames,list) or len(oldnames)!=len(newnames):
                bad('zero_question_loss',qid+': reference count changed in '+key); continue
            try:
                with zipfile.ZipFile(source_root / original['imageArchive']) as oldzip, zipfile.ZipFile(staged / converted['imageArchive']) as newzip:
                    for oldname,newname in zip(oldnames,newnames):
                        if hashlib.sha256(oldzip.read(oldname)).digest()!=hashlib.sha256(newzip.read(newname)).digest():
                            bad('zero_question_loss',qid+': image bytes changed in '+key)
            except (KeyError, TypeError, OSError, zipfile.BadZipFile) as exc:
                bad('zero_question_loss',qid+': image comparison failed: '+str(exc))
    for q in questions:
        if 'imageArchives' in q: bad('json_schema',q['id']+': plural archive')
        mapping=q.get('driveImages'); arc=q.get('imageArchive')
        if not mapping:
            if mapping is not None or arc is not None: bad('json_schema',q['id']+': empty map/archive')
        elif not isinstance(mapping,dict) or not set(mapping).issubset({'question','options','explanation'}): bad('json_schema',q['id']+': invalid map')
        else:
            bearing+=1
            if not isinstance(arc,str) or not re.fullmatch(r'Images/\d{4}/[^/]+\.zip',arc) or arc.split('/')[1]!=str(q.get('year')) or not (staged/arc).is_file(): bad('archive_path_valid',q['id'])
            entries=[]
            for key in ('question','explanation'):
                if key in mapping:
                    if not isinstance(mapping[key],list) or not mapping[key]: bad('json_schema',q['id']+': invalid '+key)
                    else: entries.extend((x,'Question' if key=='question' else 'Solution') for x in mapping[key])
            if 'options' in mapping:
                opts=mapping['options']
                if not isinstance(opts,dict) or not opts or not set(opts).issubset(set('ABCDE')): bad('json_schema',q['id']+': invalid options')
                else:
                    for letter, arr in opts.items():
                        if not isinstance(arr,list) or not arr: bad('json_schema',q['id']+': invalid option '+letter)
                        else: entries.extend((x,'Option-'+letter) for x in arr)
            for name, typ in entries:
                total+=1
                if not isinstance(name,str): bad('filename_regex',q['id']+': non-string'); continue
                m=PATTERN.fullmatch(name)
                if not m or m.group(2)!=str(q.get('year')) or m.group(4)!=SUBJECTS.get(q.get('subject')) or m.group(6)!=typ or m.group(8)!=safe_id(q['id']): bad('filename_regex',name)
                if not isinstance(arc,str): continue
                if name in references[arc]: bad('bijection','Duplicate reference: '+name)
                references[arc].add(name)
        # Any remaining remote URL is flagged conservatively. Automated checking
        # cannot prove that a URL is an image, dead, or archived without evidence.
        for field in ('questionText','options','explanation'):
            if URL.search(json.dumps(q.get(field,''),ensure_ascii=False)): bad('zero_unarchived_live_urls',q['id']+': unresolved URL in '+field)
        if q.get('externalImages'): bad('zero_unarchived_live_urls',q['id']+': externalImages unresolved')
    if out.get('questionsWithDriveImages')!=bearing or out.get('totalImageReferences')!=total: bad('json_schema','Metadata image totals incorrect')
    image_root=staged/'Images'
    zip_paths=list(image_root.rglob('*.zip')) if image_root.exists() else []
    if image_root.exists():
        for p in image_root.iterdir():
            if not p.is_dir() or not re.fullmatch(r'\d{4}',p.name) or not any(p.iterdir()): bad('folder_hygiene',p)
            elif any(not x.is_file() or x.suffix!='.zip' for x in p.iterdir()): bad('folder_hygiene',p)
    actual={str(p.relative_to(staged)) for p in zip_paths}
    if actual!=set(references): bad('bijection',f'Archive differences: {actual ^ set(references)}')
    for p in zip_paths:
        path=str(p.relative_to(staged))
        try:
            with zipfile.ZipFile(p) as z:
                names=z.namelist()
                if not names or len(names)!=len(set(names)) or any('/' in n or '\\' in n for n in names) or z.testzip() is not None: bad('zip_integrity',path)
                if set(names)!=references[path]: bad('bijection',path)
                for n in names:
                    m=PATTERN.fullmatch(n)
                    if not m: bad('filename_regex',n)
                    try:
                        ext=magic(z.read(n))
                        if not m or ext!=m.group(9): bad('image_magic_bytes',n)
                    except (ValueError,KeyError): bad('image_magic_bytes',n)
        except (zipfile.BadZipFile,OSError) as e: bad('zip_integrity',str(e))
    if not manifest: bad('drive_upload_verified','No independently obtained Drive metadata manifest provided')
    else:
        evidence=json.loads(manifest.read_text(encoding='utf-8')); bypath={e['path']:e for e in evidence}
        for path in actual | {str(files[0].relative_to(staged))}:
            e=bypath.get(path); p=staged/path
            if not e or not e.get('id') or not e.get('parentId') or e.get('parentId')!=e.get('expectedParentId') or str(e.get('size'))!=str(p.stat().st_size) or e.get('md5Checksum')!=hashlib.md5(p.read_bytes()).hexdigest(): bad('drive_upload_verified',path)
    return {'scope':'one staged bank only; Drive evidence must be gathered independently','checks':{k:{'passed':not v,'errors':v} for k,v in failures.items()},'passed':not any(failures.values())}

if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('source',type=Path); p.add_argument('staged',type=Path); p.add_argument('--drive-manifest',type=Path); p.add_argument('--report',type=Path)
    args=p.parse_args(); result=run(args.source,args.staged,args.drive_manifest); text=json.dumps(result,indent=2,ensure_ascii=False)+'\n'
    if args.report: args.report.write_text(text,encoding='utf-8')
    print(text); raise SystemExit(0 if result['passed'] else 1)

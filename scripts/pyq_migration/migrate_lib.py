#!/usr/bin/env python3
"""Safe, offline canonicalization of already-mapped PYQ exports.

This is a staging tool, NOT a Drive uploader. It never mutates input or archives
legacy Drive files. A full migration additionally requires a Drive inventory,
remote-image reconciliation, and verification of uploaded bytes.
"""
import argparse
import collections
import copy
import json
import re
import zipfile
from pathlib import Path

SUBJECTS = {'Physics':'Phy','Chemistry':'Chem','Mathematics':'Math','Biology':'Bio',
            'English':'Eng','Logical Reasoning':'LR','Aptitude':'Apt','General':'Gen'}
SLUGS = {'KCET':'KCET','BITSAT':'BITSAT','COMEDK':'COMEDK','VITEEE':'VITEEE',
         'JEE Advanced':'JEE-Advanced','JEE Main':'JEE-Main','NEET UG':'NEET-UG',
         'WBJEE':'WBJEE','AP EAPCET':'AP-EAPCET','TG EAPCET':'TG-EAPCET','MHT CET':'MHT-CET'}

def magic(data):
    if data.startswith(b'\x89PNG\r\n\x1a\n'): return 'png'
    if data.startswith(b'\xff\xd8\xff'): return 'jpg'
    if data.startswith(b'RIFF') and data[8:12] == b'WEBP': return 'webp'
    if data.startswith((b'GIF87a', b'GIF89a')): return 'gif'
    # Reject XML unless it is actually an SVG, and never accept HTML.
    head = data[:4096].lstrip().lower()
    if (head.startswith(b'<svg') or head.startswith(b'<?xml')) and b'<svg' in head and b'<html' not in head: return 'svg'
    raise ValueError('Invalid or unsupported image bytes')

def safe_id(value):
    if not isinstance(value, str) or not value: raise ValueError('Missing question ID')
    return re.sub(r'[/\\:*?"<>|]', '-', value)

def migrate(root, bankfile, output, slug):
    if output.exists(): raise ValueError('Output must not exist; refusing overwrite')
    source = json.loads(bankfile.read_text(encoding='utf-8'))
    if not isinstance(source.get('questions'), list): raise ValueError('Expected questions array')
    bank = copy.deepcopy(source)
    ids = [q['id'] for q in bank['questions']]
    if len(ids) != len(set(ids)): raise ValueError('Duplicate question IDs: cannot safely reconcile')
    writers = {}; names = collections.defaultdict(set); seen_original = collections.defaultdict(set)
    all_refs = 0
    try:
        for q in bank['questions']:
            old = q.get('driveImages')
            if not old:
                if q.get('imageArchive') or q.get('imageArchives'): raise ValueError('Empty mapping with archive: '+q['id'])
                continue
            if not isinstance(old, dict): raise ValueError('Unclassified flat mapping: '+q['id'])
            archive = q.get('imageArchive')
            if not isinstance(archive,str) or not re.fullmatch(r'Images/\d{4}/[^/]+\.zip',archive): raise ValueError('Invalid archive for '+q['id'])
            if not str(q['year']) == archive.split('/')[1]: raise ValueError('Year mismatch: '+q['id'])
            subject = SUBJECTS.get(q.get('subject'))
            if not subject: raise ValueError('Unknown subject: '+str(q.get('subject')))
            shift = re.sub(r'[^A-Za-z0-9-]+','-',str(q.get('shiftOrSet') or q.get('testId') or '')).strip('-')
            if not shift: raise ValueError('Missing shift: '+q['id'])
            src = (root / archive).resolve()
            if not src.is_relative_to(root.resolve()): raise ValueError('Unsafe archive path')
            mapping = {}; opt = {}; counter = collections.Counter()
            with zipfile.ZipFile(src) as z:
                for key, files in old.items():
                    if key in ('question','explanation'):
                        label = 'Question' if key == 'question' else 'Solution'; dest = mapping
                        targetkey = key
                    elif re.fullmatch(r'option_[1-5]', key):
                        letter = 'ABCDE'[int(key[-1])-1]; label = 'Option-'+letter; dest = opt; targetkey = letter
                    else: raise ValueError('Unknown image field: '+key)
                    if not isinstance(files,list) or not files: raise ValueError('Invalid references: '+q['id'])
                    for oldname in files:
                        m = re.search(r'_Q(\d+)_',oldname)
                        if not m: raise ValueError('Missing export ordinal: '+oldname)
                        data = z.read(oldname); ext = magic(data)
                        counter[label] += 1
                        filename = f'{slug}_{q["year"]}_{shift}_{subject}_Q{int(m.group(1)):03d}_{label}_Img{counter[label]}__{safe_id(q["id"])}.{ext}'
                        if '/' in filename or '\\' in filename or filename in names[archive]: raise ValueError('Duplicate/unsafe filename '+filename)
                        names[archive].add(filename); seen_original[archive].add(oldname)
                        if archive not in writers:
                            p=output/archive; p.parent.mkdir(parents=True,exist_ok=True)
                            writers[archive]=zipfile.ZipFile(p,'w',zipfile.ZIP_DEFLATED,compresslevel=4)
                        writers[archive].writestr(filename,data)
                        dest.setdefault(targetkey,[]).append(filename); all_refs += 1
            if opt: mapping['options']=opt
            q['driveImages']=mapping
        for archive, seen in seen_original.items():
            with zipfile.ZipFile(root/archive) as z:
                if set(z.namelist()) != seen: raise ValueError('Unreferenced source files in '+archive)
    finally:
        for writer in writers.values(): writer.close()
    bank['schemaVersion']='pyq-canonical-v1'
    bank['imageFolderStructure']='Images/<Year>/<Shift>.zip'
    bank['questionsWithDriveImages']=sum(bool(q.get('driveImages')) for q in bank['questions'])
    bank['totalImageReferences']=all_refs
    bank['imageNumberingNote']='Q numbers are sequential export identifiers per year, shift and subject, not verified paper numbers.'
    p=output/'Questions'/bankfile.name; p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(json.dumps(bank,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    return {'questions':len(ids),'images':all_refs,'archives':len(writers)}

if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('root',type=Path); p.add_argument('bank',type=Path); p.add_argument('output',type=Path); p.add_argument('--slug',required=True,choices=sorted(set(SLUGS.values())))
    a=p.parse_args(); print(json.dumps(migrate(a.root,a.bank,a.output,a.slug),indent=2))

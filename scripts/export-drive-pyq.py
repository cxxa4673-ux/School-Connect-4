#!/usr/bin/env python3
"""Build a portable JEE-Main-style Drive backup, without changing installer data.

Example: python scripts/export-drive-pyq.py bank.json image-archives-dir output-dir
The input ZIPs must be named <asset-bank>-github-<snapshot>.zip and contain
paths relative to public/question-assets/<asset-bank>. Pass --assets to read
local files directly instead. Never invent missing art.
"""
import argparse
import collections
import hashlib
import json
import re
import zipfile
from pathlib import Path

LOCAL = re.compile(r'(?<![\w/])(/question-assets/([^/\s)"<>]+)/(?!\.\.)[^\s)"<>\\]+)')
REMOTE = re.compile(r'https?://[^\s)"<>\\]+', re.I)

def safe(value):
    return re.sub(r'[^A-Za-z0-9-]+', '-', str(value)).strip('-')[:90] or 'Unknown'

def export(source, archive_dir, output, *, assets=False):
    bank = json.loads(source.read_text(encoding='utf-8'))
    questions = bank.get('questions')
    if questions is None:
        questions = [q for b in bank['banks'] for q in b['questions']]
    if output.exists() and any(output.iterdir()):
        raise ValueError(f"Output directory must be empty: {output}")
    output.mkdir(parents=True, exist_ok=True)
    archives = {}
    open_zips = {}
    counts = collections.Counter()
    missing = []
    remote_count = 0
    try:
        for q in questions:
            exam = safe(q.get('examType', bank.get('exam', 'Unknown')))
            year = safe(q.get('year', 'Unknown'))
            shift = safe(q.get('shiftOrSet') or q.get('testId') or 'Unknown')
            subject = {'Physics': 'Phy', 'Chemistry': 'Chem', 'Mathematics': 'Math', 'Biology': 'Bio'}.get(q.get('subject'), safe(q.get('subject', 'Unknown')))
            # Sequential index is an export identifier, not an asserted original paper number.
            counts[(year, shift, subject)] += 1
            number = counts[(year, shift, subject)]
            qid = safe(q['id'])
            qid += '-' + hashlib.sha256(q['id'].encode()).hexdigest()[:8]
            archive = f'Images/{year}/{shift}.zip'
            refs = {}
            fields = [('question', 'Question', q.get('questionText', '')), ('explanation', 'Solution', q.get('explanation', ''))]
            fields += [(f'option_{i+1}', f'Option{i+1}', value) for i, value in enumerate(q.get('options', []))]
            for field, label, text in fields:
                if not isinstance(text, str):
                    continue
                remote_count += len(REMOTE.findall(text))
                for i, match in enumerate(LOCAL.finditer(text), 1):
                    path, asset_bank = match.group(1), match.group(2)
                    inner = path[len('/question-assets/' + asset_bank + '/'):]
                    try:
                        if assets:
                            base = (archive_dir / asset_bank).resolve()
                            image = (base / inner).resolve()
                            if not image.is_relative_to(base):
                                raise ValueError(f'Invalid asset path: {path}')
                            data = image.read_bytes()
                        else:
                            if asset_bank not in open_zips:
                                candidates = sorted(archive_dir.glob(asset_bank + '-github-*.zip'))
                                if len(candidates) != 1:
                                    raise ValueError(f'Expected one input ZIP for {asset_bank}, found {len(candidates)}')
                                open_zips[asset_bank] = zipfile.ZipFile(candidates[0])
                            data = open_zips[asset_bank].read(inner)
                    except (KeyError, FileNotFoundError):
                        missing.append({'questionId': q['id'], 'field': field, 'path': path})
                        continue
                    ext = Path(inner).suffix.lower()
                    if not re.fullmatch(r'\.[a-z0-9]{1,8}', ext):
                        raise ValueError(f'Invalid extension: {inner}')
                    filename = f'{exam}_{year}_{shift}_{subject}_Q{number:03d}_{label}_Img{i}__{qid}{ext}'
                    if archive not in archives:
                        out = output / archive
                        out.parent.mkdir(parents=True, exist_ok=True)
                        archives[archive] = zipfile.ZipFile(out, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=4)
                    archives[archive].writestr(filename, data)
                    refs.setdefault(field, []).append(filename)
            if refs:
                q['imageArchive'] = archive
                q['driveImages'] = refs
    finally:
        for z in list(archives.values()) + list(open_zips.values()): z.close()
    bank['imageFolderStructure'] = 'Images/<Year>/<Shift>.zip'
    bank['driveExportNote'] = ('Q numbers in image filenames are sequential export identifiers per year/shift/subject, '
        'not verified original paper question numbers. Original question text and asset links are preserved. '
        'Remote URLs are not included in the archives. Unknown dates or shifts are labelled Unknown.')
    qdir = output / 'Questions'
    qdir.mkdir(exist_ok=True)
    (qdir / source.name).write_text(json.dumps(bank, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    report = {'questionCount': len(questions), 'questionsWithDriveImages': sum('driveImages' in q for q in questions), 'archives': len(archives), 'missingLocalReferences': missing, 'externalUrlsInQuestionFields': remote_count}
    (output / 'export-report.json').write_text(json.dumps(report, indent=2) + '\n')
    return report

if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('bank', type=Path); p.add_argument('archives', type=Path); p.add_argument('output', type=Path)
    p.add_argument('--assets', action='store_true', help='read local public/question-assets instead of snapshot ZIPs')
    args = p.parse_args()
    print(json.dumps(export(args.bank, args.archives, args.output, assets=args.assets), indent=2))

#!/usr/bin/env python3
"""Row-by-row mechanical audit of shipped installer banks, not an answer/content review.

Outputs summary and flagged question IDs. Does not fetch external images or compare
against an independent source. Flags are leads for human review, not proven errors.
"""
import csv
import json
import math
import re
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit, unquote

ROOT = Path(__file__).resolve().parents[2]
BANKS = ROOT / 'data/question-banks'
OUT = ROOT / 'reports/pyq-migration'
IMAGE = re.compile(r'!\[[^\]]*\]\(([^)\s]+)(?:\s+[^)]*)?\)|<img\b[^>]*?src=["\']([^"\']+)', re.I)

def source_banks():
    for bank in json.loads((BANKS / 'install-bundle.json').read_text())['banks']:
        yield bank['id'], bank['questions']
    for path in sorted(BANKS.glob('*/manifest.json')):
        for entry in json.loads(path.read_text())['banks']:
            obj = json.loads((path.parent / entry['file']).read_text())
            yield entry['id'], obj['questions']

def audit():
    all_reports = []
    findings = []
    total_ids = Counter()
    for bank, qs in source_banks():
        counts = Counter()
        ids = Counter(q.get('id') for q in qs)
        for q in qs:
            qid = q.get('id', '')
            total_ids[qid] += 1
            flags = set()
            if not qid or ids[qid] > 1: flags.add('missing_or_duplicate_id_in_bank')
            text = q.get('questionText')
            if not isinstance(text, str) or not text.strip(): flags.add('empty_question')
            options = q.get('options')
            typ = q.get('questionType')
            if typ in ('single_correct', 'assertion_reason', 'multi_correct'):
                if not isinstance(options, list) or len(options) < 2: flags.add('missing_options')
                else:
                    if any(not isinstance(x, str) or not x.strip() for x in options): flags.add('blank_option')
                    normalized = [re.sub(r'\s+', ' ', str(x)).strip().casefold() for x in options]
                    if len(normalized) != len(set(normalized)): flags.add('duplicate_option_text_review')
                    key = q.get('correctOptionIndex')
                    if typ != 'multi_correct' and (type(key) is not int or not 0 <= key < len(options)): flags.add('invalid_single_answer_index')
                    if typ == 'multi_correct':
                        keys = q.get('correctOptionIndices')
                        if not isinstance(keys, list) or not keys or any(type(k) is not int or not 0 <= k < len(options) for k in keys) or len(set(keys)) != len(keys): flags.add('invalid_multi_answer_indices')
            elif typ == 'numerical':
                answer = q.get('numericalAnswer')
                if type(answer) not in (int, float) or not math.isfinite(answer): flags.add('invalid_numerical_answer')
            else: flags.add('unknown_question_type')
            if not isinstance(q.get('explanation'), str) or not q['explanation'].strip(): flags.add('empty_explanation')
            for field, value in [('question', text), ('explanation', q.get('explanation'))] + [(f'option_{i+1}', v) for i, v in enumerate(options if isinstance(options, list) else [])]:
                if not isinstance(value, str): continue
                for m in IMAGE.finditer(value):
                    url = m.group(1) or m.group(2)
                    if url.startswith('/question-assets/'):
                        counts['local_image_references'] += 1
                        parts = urlsplit(url)
                        path = (ROOT / 'public' / unquote(parts.path).lstrip('/')).resolve()
                        if not path.is_relative_to((ROOT / 'public/question-assets').resolve()) or not path.is_file(): flags.add('missing_local_image')
                        elif path.stat().st_size == 0: flags.add('empty_local_image')
                    else:
                        counts['external_or_other_image_references_unchecked'] += 1
                        flags.add('external_or_other_image_unchecked')
            for flag in sorted(flags):
                counts[flag] += 1
                findings.append((bank, qid, flag))
        all_reports.append({'bank': bank, 'questions': len(qs), 'flags': dict(sorted(counts.items()))})
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'shipped-bank-mechanical-audit.json').write_text(json.dumps({'scope': 'Mechanical per-row checks only; no independent answer, visual-image, source-completeness or production verification. Image regex may miss nonstandard markup. Duplicate options are review leads.', 'banks': all_reports, 'total_questions': sum(r['questions'] for r in all_reports), 'duplicate_ids_across_banks': sum(n-1 for n in total_ids.values() if n > 1)}, indent=2, ensure_ascii=False)+'\n')
    with (OUT / 'shipped-bank-mechanical-findings.csv').open('w', newline='', encoding='utf8') as f:
        writer = csv.writer(f); writer.writerow(['bank', 'question_id', 'flag']); writer.writerows(findings)
    for report in all_reports: print(report)
    print('TOTAL', sum(r['questions'] for r in all_reports), 'flags', len(findings), 'duplicate IDs across banks', sum(n-1 for n in total_ids.values() if n>1))

if __name__ == '__main__': audit()

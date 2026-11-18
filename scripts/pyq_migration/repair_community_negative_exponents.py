#!/usr/bin/env python3
"""Restore simple negative superscripts discarded in two community imports.

Source and destination must match on normalized paper, subject, stem, and all
options, uniquely. For each field, normalized content must match in full and
an unambiguous source <sup>$$-$$digits</sup> is mapped to the same alphanumeric
position in the destination. Images are excluded from matching, not verified.
Defaults to a dry run; pass --apply to update banks and write the CSV audit.
Community-source agreement is not official verification.
"""
import csv
import importlib.util
import json
import re
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
spec = importlib.util.spec_from_file_location('audit_other', ROOT / 'scripts/pyq_migration/audit_other_exam_source.py')
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)
MARK = '\ue000'
SUP = re.compile(r'<sup\b[^>]*>\s*\$\$\s*-\s*\$\$\s*(\d+)\s*</sup>', re.I)
DEST = re.compile(r'\$\$\s*-\s*\$\$\s*(\d+)')
CHARGE_SUP = re.compile(r'<sup\b[^>]*>\s*(\d+)\s*\$\$\s*-\s*\$\$\s*</sup>', re.I)
CHARGE_DEST = re.compile(r'(\d+)\s*\$\$\s*-\s*\$\$')
SIGN_SUP = re.compile(r'<sup\b[^>]*>\s*\$\$\s*-\s*\$\$\s*</sup>', re.I)
SIGN_DEST = re.compile(r'\$\$\s*-\s*\$\$')

def marked(raw, charges=False, signs=False):
    if signs:
        return SIGN_SUP.sub(lambda m: MARK + '$$-$$', raw or '')
    if charges:
        return CHARGE_SUP.sub(lambda m: MARK + m.group(1) + '$$-$$', raw or '')
    return SUP.sub(lambda m: MARK + '$$-$$' + m.group(1), raw or '')

def repair(dest, src_marked, charges=False, signs=False):
    plain = src_marked.replace(MARK, '')
    if audit.norm(plain) != audit.norm(dest):
        return dest, 0
    offsets = []
    pattern = MARK + (r'\$\$-\$\$' if signs else r'(\d+)\$\$-\$\$' if charges else r'\$\$-\$\$(\d+)')
    for m in re.finditer(pattern, src_marked):
        pos = len(audit.norm(src_marked[:m.start()].replace(MARK, '')))
        offsets.append((pos, '' if signs else m.group(1)))
    candidates = defaultdict(list)
    for m in (SIGN_DEST if signs else CHARGE_DEST if charges else DEST).finditer(dest):
        # Reject already explicitly superscripted content.
        if re.search(r'\^\{?\s*$', dest[max(0, m.start()-4):m.start()]):
            continue
        candidates[(len(audit.norm(dest[:m.start()])), '' if signs else m.group(1))].append(m)
    changes = []
    for offset in offsets:
        hits = candidates[offset]
        if len(hits) != 1:
            continue
        m = hits[0]
        superscript = '-' if signs else m.group(1) + '-' if charges else '-' + m.group(1)
        changes.append((m.start(), m.end(), '$^{' + superscript + '}$'))
    if len({(start, end) for start, end, _ in changes}) != len(changes):
        return dest, 0
    for start, end, replacement in sorted(changes, reverse=True):
        dest = dest[:start] + replacement + dest[end:]
    return dest, len(changes)

def main():
    repo = Path(sys.argv[1]).resolve()
    if subprocess.check_output(['git', '-C', str(repo), 'rev-parse', 'HEAD'], text=True).strip() != audit.COMMIT:
        raise SystemExit('Unexpected source revision')
    apply = '--apply' in sys.argv[2:]
    charges = '--charges' in sys.argv[2:]
    signs = '--signs' in sys.argv[2:]
    if charges and signs:
        raise SystemExit('Use only one mode')
    records = []
    for exam in ('bitsat', 'jee-advanced'):
        root = repo / 'public/examgroups/jee' / exam
        index = defaultdict(list)
        for f in sorted(root.glob('*/*/*.json')):
            for i, row in enumerate(json.loads(f.read_text(encoding='utf8'))):
                body = '\n\n'.join(filter(None, (audit.builder.text(row.get(k)) for k in ('comprehension', 'direction', 'content'))))
                index[(f.relative_to(root).parts[0], row.get('yearKey'), audit.norm(body))].append((f, i, row))
        path = ROOT / f'data/question-banks/{exam}-pyq/{exam}-pyq.json'
        bank = json.loads(path.read_text(encoding='utf8'))
        for q in bank['questions']:
            paper = q['testId'].removeprefix('jee-adv-') if exam == 'jee-advanced' else q['testId']
            found = index.get((q['subject'].lower(), paper, audit.norm(q['questionText'])), [])
            opts = [audit.norm(o) for o in q['options']]
            found = [x for x in found if [audit.norm(audit.builder.text(o.get('content'))) for o in x[2].get('options') or []] == opts]
            if len(found) != 1:
                continue
            f, rownum, row = found[0]
            source_body = '\n\n'.join(filter(None, (audit.builder.text(marked(row.get(k), charges, signs)) for k in ('comprehension', 'direction', 'content'))))
            fields = [('questionText', None, source_body), ('explanation', None, audit.builder.text(marked(row.get('explanation'), charges, signs)))]
            fields += [('options', i, audit.builder.text(marked(o.get('content'), charges, signs))) for i, o in enumerate(row.get('options') or [])]
            for field, i, source in fields:
                before = q[field][i] if i is not None else q.get(field) or ''
                after, n = repair(before, source, charges, signs)
                if not n:
                    continue
                records.append((exam, q['id'], field if i is None else f'options[{i}]', str(f.relative_to(repo)), rownum, n, before, after))
                if apply:
                    if i is None: q[field] = after
                    else: q[field][i] = after
        if apply:
            path.write_text(json.dumps(bank, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
    print('fields:', len(records), 'superscripts:', sum(r[5] for r in records))
    for r in records[:12]:
        print(r[1], r[2], r[5], r[6][:120].replace('\n',' '), '=>', r[7][:120].replace('\n',' '))
    if apply:
        report = 'community-negative-sign-repairs.csv' if signs else 'community-negative-charge-repairs.csv' if charges else 'community-negative-exponent-repairs.csv'
        out = ROOT / 'reports/pyq-migration' / report
        with out.open('w', newline='', encoding='utf8') as f:
            w = csv.writer(f); w.writerow(['exam','question_id','field','source_path','source_row','repairs','before','after']); w.writerows(records)

if __name__ == '__main__': main()

#!/usr/bin/env python3
"""Restore three watermarked 2006 figures from a pinned reproduction.

See restore_advanced_2006_field_line.py for the pinned source and PDF hash.
The reproducer may use different option orders; no answer keys are changed.
"""
import hashlib
import json
import sys
from pathlib import Path
from restore_advanced_2006_field_line import BANK, PDF_SHA256, ROOT

ASSET = '/question-assets/jee-advanced-pyq/republished-2006/'
# ID suffix, identifying stem fragment, old image filename, new filename,
# zero-based page and crop rectangle. Each crop was visually compared.
FIGURES = [
    ('015', 'electrostatic potential', 'img_c01d2c85b57906de25d76f3e.png', 'potential.png', 2, (358, 505, 471, 615)),
    ('018', 'Graph of position of image', 'img_0eb2d87df44bcb356e24dc80.png', 'lens-graph.png', 1, (117, 290, 273, 408)),
    ('026', 'infinite current-carrying wire', 'img_21775651b8cc9c4890d1500e.png', 'wire-loop.png', 2, (99, 163, 214, 278)),
]


def repair(bank):
    changed = 0
    for suffix, fragment, old, new, _, _ in FIGURES:
        qid = 'jee-adv-iit-jee-2006-' + suffix
        matches = [q for q in bank['questions'] if q.get('id') == qid]
        if len(matches) != 1:
            raise ValueError(f'{qid}: expected exactly one record')
        q = matches[0]
        text = q.get('questionText', '')
        if q.get('testId') != 'jee-adv-iit-jee-2006' or fragment not in text:
            raise ValueError(f'{qid}: identity mismatch')
        old_path = '/question-assets/jee-advanced-pyq/' + old
        new_path = ASSET + new
        if text.count(new_path) == 1 and old_path not in text:
            continue
        if text.count(old_path) != 1 or new_path in text:
            raise ValueError(f'{qid}: image reference changed')
        q['questionText'] = text.replace(old_path, new_path)
        changed += 1
    return changed


def main(pdf_path):
    pdf = Path(pdf_path)
    if hashlib.sha256(pdf.read_bytes()).hexdigest() != PDF_SHA256:
        raise ValueError('Unexpected PDF hash; inspect source before cropping')
    import pymupdf
    bank = json.loads(BANK.read_text(encoding='utf-8'))
    changed = repair(bank)
    doc = pymupdf.open(pdf)
    for _, _, _, name, page_number, rect in FIGURES:
        page = doc[page_number]
        if abs(page.rect.width - 595) > 1 or abs(page.rect.height - 842) > 1:
            raise ValueError('Unexpected page dimensions')
        out = ROOT / 'public' / ASSET.lstrip('/') / name
        out.parent.mkdir(parents=True, exist_ok=True)
        page.get_pixmap(matrix=pymupdf.Matrix(4, 4), clip=pymupdf.Rect(rect), alpha=False).save(out)
    if changed:
        BANK.write_text(json.dumps(bank, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('Updated references:', changed)


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python restore_advanced_2006_additional_figures.py /path/to/source.pdf')
    main(sys.argv[1])

#!/usr/bin/env python3
"""Restore a field-line diagram from a published 2006 memory-based question reproduction.

Source: T-Rex-20/Papers-UG-JEE-advanced, commit
b8548366d7ad85774f0d5382316785019089de55, file
2006/IIT JEE PAPER 2006.PDF, SHA-256 below. Page 3 Q16 reproduces the
same question/options with an A,C key. A matching reproduction is labelled memory-based; this is NOT an official-paper scan.
Requires PyMuPDF. Run with the PDF path as the sole argument.
"""
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BANK = ROOT / 'data/question-banks/jee-advanced-pyq/jee-advanced-pyq.json'
IMAGE = ROOT / 'public/question-assets/jee-advanced-pyq/republished-2006/field-line.png'
PDF_SHA256 = 'b85af872b3dae737cb867dcba3af72af684aae50ed028cb43e303adcfc610d6f'
ID = 'jee-adv-iit-jee-2006-009'
OLD_TEXT = 'In the given diagram, a line of force of a particular force field is shown. Out of the following options, it can never represent'
NEW_TEXT = OLD_TEXT + '\n\n![Closed field line](/question-assets/jee-advanced-pyq/republished-2006/field-line.png)'
OLD_EXPLANATION = ('Given, current carrying circular coil does not have an electric field and a gravitational field.\n\n'
                   'But it has a magnetic field and induced electric field if the magnetic field due to current in the coil is changing with time.')
NEW_EXPLANATION = ('The reproduced figure shows a closed field line. Electrostatic fields and the gravitational field of a stationary mass are conservative: their field lines cannot form closed loops. Magnetostatic field lines can be closed; an electric field induced by a changing magnetic flux can also have closed lines. Thus A and C are excluded. The figure is from a published reproduction, not an independently verified official paper.')
OPTIONS = ['an electrostatic field.', 'a magnetostatic field.', 'a gravitational field of a mass at rest.', 'an induced electric field']


def repair(bank):
    matches = [q for q in bank['questions'] if q.get('id') == ID]
    if len(matches) != 1:
        raise ValueError('Expected exactly one matching question')
    q = matches[0]
    if (q.get('testId') != 'jee-adv-iit-jee-2006' or q.get('questionType') != 'multi_correct'
            or q.get('options') != OPTIONS or q.get('correctOptionIndex') != 0
            or q.get('correctOptionIndices') != [0, 2]):
        raise ValueError('Question identity, options, type or key changed')
    if q.get('questionText') == NEW_TEXT and q.get('explanation') == NEW_EXPLANATION:
        return False
    if q.get('questionText') != OLD_TEXT or q.get('explanation') != OLD_EXPLANATION:
        raise ValueError('Question text or explanation changed')
    q['questionText'] = NEW_TEXT
    q['explanation'] = NEW_EXPLANATION
    return True


def main(pdf_path):
    pdf = Path(pdf_path)
    if hashlib.sha256(pdf.read_bytes()).hexdigest() != PDF_SHA256:
        raise ValueError('Unexpected PDF hash; inspect source before cropping')
    import pymupdf
    bank = json.loads(BANK.read_text(encoding='utf-8'))
    changed = repair(bank)
    doc = pymupdf.open(pdf)
    page = doc[2]
    if abs(page.rect.width - 595) > 1 or abs(page.rect.height - 842) > 1:
        raise ValueError('Unexpected page dimensions')
    pix = page.get_pixmap(matrix=pymupdf.Matrix(4, 4), clip=pymupdf.Rect(360, 214, 448, 294), alpha=False)
    IMAGE.parent.mkdir(parents=True, exist_ok=True)
    pix.save(IMAGE)
    if changed:
        BANK.write_text(json.dumps(bank, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('Restored' if changed else 'Already restored', ID, 'and rendered', IMAGE)


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python restore_advanced_2006_field_line.py /path/to/source.pdf')
    main(sys.argv[1])

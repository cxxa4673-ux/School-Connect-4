#!/usr/bin/env python3
"""Guard six manually compared textual chemistry questions against regressions.

Paper 1 Q3, Q5, Q6 and Paper 2 Q1, Q5, Q6 were compared with the official
final-answer PDFs:
https://jeeadv.ac.in/past_qps/2025_1_English.pdf
https://jeeadv.ac.in/past_qps/2025_2_English.pdf
TeX encodings below preserve the bank's representation of the same formulas.
This checks these specific stems, ordered options, type and primary keys only;
it does not establish official image or solution fidelity or cover other rows.
"""
import json
from pathlib import Path

BANK = Path(__file__).resolve().parents[2] / 'data/question-banks/jee-advanced-pyq/jee-advanced-pyq.json'
CASES = [
    ('1', '030', 'One of the products formed from the reaction of permanganate ion with iodide ion in neutral aqueous medium is',
     ['I$_{2}$', r'IO$_{3}$$^{\text{−}}$', r'IO$_{4}$$^{\text{−}}$', r'IO$_{2}$$^{\text{−}}$'], 'single_correct', [1]),
    ('1', '018', 'Regarding the molecular orbital (MO) energy levels for homonuclear diatomic molecules, the INCORRECT statement(s) is(are)',
     ['Bond order of Ne$_{2}$ is zero.', r'The highest occupied molecular orbital (HOMO) of F$_{2}$ is $\sigma$-type.',
      'Bond energy of $O_2^{+}$ is smaller than the bond energy of O$_{2}$.',
      'Bond length of Li$_{2}$ is larger than the bond length of B$_{2}$.'], 'multi_correct', [1, 2]),
    ('1', '021', 'The pair(s) of diamagnetic ions is(are)',
     ['La$^{3+}$, Ce$^{4+}$', 'Yb$^{2+}$, Lu$^{3+}$', 'La$^{2+}$, Ce$^{3+}$', 'Yb$^{3+}$, Lu$^{2+}$'], 'multi_correct', [0, 1]),
    ('2', '029', 'During sodium nitroprusside test of sulphide ion in an aqueous solution, one of the ligands coordinated to the metal ion is converted to',
     [r'NOS$^{\text{−}}$', r'SCN$^{\text{−}}$', r'SNO$^{\text{−}}$', r'NCS$^{\text{−}}$'], 'single_correct', [0]),
    ('2', '021', 'The correct statement(s) about intermolecular forces is(are)',
     ['The potential energy between two point charges approaches zero more rapidly than the potential energy between a point dipole and a point charge as the distance between them approaches infinity.',
      'The average potential energy of two rotating polar molecules that are separated by a distance r has $1/r^3$ dependence.',
      'The dipole-induced dipole average interaction energy is independent of temperature.',
      'Nonpolar molecules attract one another even though neither has a permanent dipole moment.'], 'multi_correct', [2, 3]),
    ('2', '028', 'The compound(s) with P–H bond(s) is(are)',
     ['H$_{3}$PO$_{4}$', 'H$_{3}$PO$_{3}$', 'H$_{4}$P$_{2}$O$_{7}$', 'H$_{3}$PO$_{2}$'], 'multi_correct', [1, 3]),
]


def main():
    bank = json.loads(BANK.read_text())
    by_id = {q['id']: q for q in bank['questions']}
    failures = []
    for paper, suffix, stem, options, kind, key in CASES:
        qid = f'jee-adv-jee-advanced-2025-paper-{paper}-online-{suffix}'
        q = by_id.get(qid)
        if not q:
            failures.append(f'{qid}: missing')
            continue
        actual_key = q.get('correctOptionIndices') if kind == 'multi_correct' else [q.get('correctOptionIndex')]
        for field, actual, expected in [
            ('stem', q['questionText'].strip(), stem), ('options', q['options'], options),
            ('type', q['questionType'], kind), ('key', actual_key, key),
        ]:
            if actual != expected:
                failures.append(f'{qid}: {field} differs')
    if failures:
        raise SystemExit('\n'.join(failures))
    print(f'{len(CASES)}/6 selected official chemistry stems, ordered options, types and keys match the recorded transcription.')

if __name__ == '__main__':
    main()

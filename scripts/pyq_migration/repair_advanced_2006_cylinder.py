#!/usr/bin/env python3
"""Repair the internally inconsistent 2006 cylinder question, with strict guards.

The bank's ExamSIDE-derived wording and key contradict its own diagram and
explanation. Two other published reproductions print A as second/first and B
as twice; they are not an independently obtained official paper. See the
progress report for links and the remaining source-verification caveat.
"""
import json
from pathlib import Path

BANK = Path(__file__).resolve().parents[2] / 'data/question-banks/jee-advanced-pyq/jee-advanced-pyq.json'
ID = 'jee-adv-iit-jee-2006-010'
OLD_OPTIONS = [
    'Power loss in first half is four times the power loss in second half.',
    'Voltage drop in first half is 4 times of voltage drop in second half.',
    'Current density in both halves are equal.',
    'Electric field in both halves is equal',
]
NEW_OPTIONS = [
    'Power loss in second half is four times the power loss in first half.',
    'Voltage drop in first half is twice the voltage drop in second half.',
    *OLD_OPTIONS[2:],
]
EXPLANATION = (r'The two halves have equal length. The first has radius $4r$ and the second has radius $2r$, so '
               r'$R_1/R_2 = (2r)^2/(4r)^2 = 1/4$. The same current passes through both halves. '
               r'Therefore $P_2/P_1 = R_2/R_1 = 4$, making A correct. '
               r'Also $V_1/V_2 = 1/4$, not 2; the current densities and electric fields are unequal. '
               'This wording and key follow two published reproductions; the original paper has not been independently checked.')


def repair(data):
    matches = [q for q in data['questions'] if q.get('id') == ID]
    if len(matches) != 1:
        raise ValueError('Expected exactly one cylinder question')
    q = matches[0]
    if q['options'] == NEW_OPTIONS and q.get('correctOptionIndex') == 0 and q.get('explanation') == EXPLANATION:
        return False
    if (q.get('testId') != 'jee-adv-iit-jee-2006' or q.get('questionType') != 'single_correct'
            or q.get('correctOptionIndex') != 1 or q.get('options') != OLD_OPTIONS
            or '/question-assets/jee-advanced-pyq/img_0674761dc230b54b837003bf.png' not in q.get('questionText', '')
            or not q.get('explanation', '').startswith('Resistance of $1^')):
        raise ValueError('Cylinder question has changed; review manually')
    q['options'] = NEW_OPTIONS
    q['correctOptionIndex'] = 0
    q['explanation'] = EXPLANATION
    return True


def main():
    data = json.loads(BANK.read_text(encoding='utf-8'))
    if repair(data):
        BANK.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print('Repaired', ID)
    else:
        print('Already repaired', ID)


if __name__ == '__main__':
    main()

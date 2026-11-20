#!/usr/bin/env python3
"""Cross-check selected 2025 Advanced P1 Chemistry keys by question identity.

The official https://jeeadv.ac.in/past_qps/2025_1_English.pdf confirms entries
1–16. Q16's official answer and four match-list options were obtained by search
extraction of the final page, beyond the normal PDF reader's 30-page limit.
The check compares stored indices/ranges and Q16 option text, not all other
option text or figures. It changes no bank content and needs only the bank.
"""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PREFIX = 'jee-adv-jee-advanced-2025-paper-1-online-'
# (paper's chemistry question number, bank suffix, distinctive printed text,
#  replicated choice set or list of closed numeric ranges).  Text is used in
# addition to the community-bank ID: its IDs are NOT original paper numbers.
ROWS = [
 (1, '027', 'heating of', [0]),
 (2, '020', 'wavelength maxima', [0]),
 (3, '030', 'permanganate ion', [1]),
 (4, '025', 'most acidic hydrogen', [1]),
 (5, '018', 'molecular orbital', [1,2]),
 (6, '021', 'diamagnetic ions', [0,1]),
 (7, '024', 'reaction sequence', [1]),
 (8, '022', 'dichromate ions', [(100,100)]),
 (9, '026', 'weak monobasic acid', [(2.2,2.3)]),
 (10, '023', 'van der waals gas', [(-7.2,-7.0)]),
 (11, '032', 'water is electrolyzed', [(-29.95,-29.8),(29.8,29.95)]),
 (12, '028', 'nylon 6,6', [(280,280)]),
 (13, '017', '16 moles of x', [(175,175)]),
 (14, '031', 'group reagents', [0]),
 (15, '019', 'named reactions', [1]),
    (16, '029', 'appropriate observations', [1]),
]

# Official Paper 1 Chemistry Q16's options, as extracted from the official
# final answer paper. They match the stored B key, not merely its letter.
Q16_OPTIONS = [
    'P → 1; Q → 5; R → 4; S → 2',
    'P → 2; Q → 5; R → 1; S → 3',
    'P → 5; Q → 2; R → 1; S → 4',
    'P → 2; Q → 1; R → 5; S → 3',
]

def main():
    path=ROOT/'data/question-banks/jee-advanced-pyq/jee-advanced-pyq.json'
    bank=json.loads(path.read_text(encoding='utf8')); byid={q['id']:q for q in bank['questions']}
    results=[]
    for num,suffix,fragment,expected in ROWS:
        q=byid[PREFIX+suffix]
        if q['subject']!='Chemistry' or fragment not in q['questionText'].lower():
            raise ValueError(f'question {num}: identity mismatch')
        if isinstance(expected[0],tuple):
            if q['questionType']!='numerical': raise ValueError(f'question {num}: not numerical')
            value=q['numericalAnswer']; tol=q.get('numericalTolerance') or 0
            lo,hi=expected[0]
            match=abs(value-tol-lo)<1e-8 and abs(value+tol-hi)<1e-8
            note='primary range matches' if match else 'primary range differs'
            if len(expected)>1: note+='; alternate range requires server guard review'
        else:
            if q['questionType'] not in ('single_correct','multi_correct'): raise ValueError(f'question {num}: not choice')
            choices=sorted(q.get('correctOptionIndices') or [q['correctOptionIndex']])
            match=choices==expected
            note='stored choice indices match' if match else 'choice indices differ'
            if num==7: note+='; source paper labels question multi-correct, with one keyed option'
            if num==16:
                options_match = q['options'] == Q16_OPTIONS
                match = match and options_match
                note += '; official Q16 option list ' + ('matches' if options_match else 'differs')
        results.append((num,q['id'],q['questionType'],str(expected),note,'match' if match else 'DIFF'))
    out=ROOT/'reports/pyq-migration/advanced-2025-paper1-chemistry-crosscheck.csv'
    with out.open('w',encoding='utf8',newline='') as f:
        w=csv.writer(f, lineterminator='\n');w.writerow(['paper_question','bank_id','bank_type','official_key','finding','primary_status']);w.writerows(results)
    for r in results:print(*r,sep=' | ')
    print('Primary matches:',sum(r[-1]=='match' for r in results),'/',len(results))
    if any(r[-1]!='match' for r in results):raise SystemExit(1)

if __name__=='__main__': main()

#!/usr/bin/env python3
"""Manually cross-check JEE Advanced 2025 Paper 1 Physics and Mathematics keys.

Official PDF https://jeeadv.ac.in/past_qps/2025_1_English.pdf; some key entries
are missing from the PDF reader extraction and were cross-checked with search
extraction and Resonance/Allen: https://www.resonance.ac.in/answer-key-solutions/JEE-Advanced/2025/answer-key/cbt/paper-1/mathematics.pdf
and https://allenwebsite-general.s3.ap-south-1.amazonaws.com/allen-website/answerkey/jeeadvanced/2025/answerkey-Paper-1.pdf.
Checks identity, type, and stored primary key/range only. Special disjoint
Physics Q11 and Q12 alternatives are separately implemented and tested in TS.
Does not verify option text or figure equivalence.
"""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PREFIX = 'jee-adv-jee-advanced-2025-paper-1-online-'
# subject, paper number, bank ID suffix, identifying text, source key, expected type
ROWS = [
 ('Physics',1,'011','center of a disk',[0],'single_correct'),
 ('Physics',2,'010','scattering experiment',[3],'single_correct'),
 ('Physics',3,'004','conducting square loop initially',[0],'single_correct'),
 ('Physics',4,'013','vernier scale',[2],'single_correct'),
 ('Physics',5,'005','conducting square loop of side',[1,3],'multi_correct'),
 ('Physics',6,'014','breadth and thickness',[3],'multi_correct'),
 ('Physics',7,'016','three connected strings',[0,3],'multi_correct'),
 ('Physics',8,'012','elevator performs',(2,2),'numerical'),
 ('Physics',9,'006','cube of unit volume',(21,25),'numerical'),
 ('Physics',10,'009','radiating as perfect black bodies',(3,3),'numerical'),
 ('Physics',11,'008','solid glass sphere',(0.5,0.5),'numerical'), # OR 0.75, server guard
 ('Physics',12,'015','single slit diffraction',(75,79),'numerical'), # OR [94,95], server guard
 ('Physics',13,'003','electron in the',(72,72),'numerical'),
 ('Physics',14,'007','pair of ideal electric dipoles',[2],'single_correct'),
 ('Physics',15,'001','electrical load having impedance',[0],'single_correct'),
 ('Physics',16,'002','functional dependencies of energy',[2],'single_correct'),
 ('Mathematics',1,'045','let $a_i, b_i',[2],'single_correct'),
 ('Mathematics',2,'044','three students',[0],'single_correct'),
 ('Mathematics',3,'038','define the function',[2],'single_correct'),
 ('Mathematics',4,'041','consider the matrix',[2],'single_correct'),
 ('Mathematics',5,'033','line of intersection',[0,2],'multi_correct'),
 ('Mathematics',6,'037','natural numbers',[0,3],'multi_correct'),
 ('Mathematics',7,'034','two complex numbers',[0,3],'multi_correct'),
 ('Mathematics',8,'042','reflexive and symmetric',(105,105),'numerical'),
 ('Mathematics',9,'048','three distinct points',(1.15,1.25),'numerical'),
 ('Mathematics',10,'043','seven-digit numbers',(762,762),'numerical'),
 ('Mathematics',11,'040','real numbers such that',(2.35,2.45),'numerical'),
 ('Mathematics',12,'036','arithmetic progression',(96,96),'numerical'),
 ('Mathematics',13,'035','functions satisfying',(2,2),'numerical'),
 ('Mathematics',14,'046','frequency distribution',[2],'single_correct'),
 ('Mathematics',15,'039','greatest integer',[1],'single_correct'),
 ('Mathematics',16,'047','two vectors',[0],'single_correct'),
]

def main():
    data = json.loads((ROOT/'data/question-banks/jee-advanced-pyq/jee-advanced-pyq.json').read_text(encoding='utf8'))
    byid = {q['id']: q for q in data['questions']}
    results = []
    for subject, number, suffix, fragment, expected, kind in ROWS:
        q = byid[PREFIX+suffix]
        if q['subject'] != subject or fragment not in q['questionText'].lower():
            raise ValueError(f'{subject} Q{number}: identity mismatch')
        ok = q['questionType'] == kind
        if kind == 'numerical':
            val = q['numericalAnswer']; tol = q.get('numericalTolerance') or 0
            ok = ok and abs(val-tol-expected[0]) < 1e-8 and abs(val+tol-expected[1]) < 1e-8
        else:
            ok = ok and sorted(q.get('correctOptionIndices') or [q['correctOptionIndex']]) == expected
        note = 'alternate requires TS guard' if subject == 'Physics' and number in (11,12) else ''
        results.append((subject, number, q['id'], q['questionType'], str(expected), note, 'match' if ok else 'DIFF'))
    out = ROOT/'reports/pyq-migration/advanced-2025-paper1-pcm-key-check.csv'
    with out.open('w', encoding='utf8', newline='') as f:
        w=csv.writer(f); w.writerow(['subject','paper_question','bank_id','bank_type','primary_official_key','note','status']); w.writerows(results)
    for row in results: print(*row,sep=' | ')
    print('Matches:', sum(r[-1]=='match' for r in results), '/', len(results))
    if any(r[-1]!='match' for r in results): raise SystemExit(1)

if __name__=='__main__': main()

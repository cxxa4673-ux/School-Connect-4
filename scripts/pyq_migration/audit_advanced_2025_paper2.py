#!/usr/bin/env python3
"""Cross-check selected Advanced 2025 Paper 2 keys with the official paper.

Manual identity mapping uses distinctive stem fragments, not bank ID numbering.
Official questions/answer entries: https://jeeadv.ac.in/past_qps/2025_2_English.pdf
Some Mathematics entries were recovered from search extraction of that PDF and
cross-checked against https://www.oswaal360.com/pluginfile.php/10939/mod_folder/content/0/JEE/JEE%20Advance/2025/Math%20P2%202025.pdf.
Checks all 48 Chemistry, Physics and Mathematics keys (including the bonus).
Does not compare all option content, images, marking scheme, or other papers.
"""
import csv
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
PREFIX='jee-adv-jee-advanced-2025-paper-2-online-'
# Subject, original paper question number, bank ID suffix, unique stem, key.
ROWS=[
 ('Chemistry',1,'029','sodium nitroprusside',[0]),
 ('Chemistry',2,'027','complete hydrolysis',[0]),
 ('Chemistry',3,'019','monocyclic compounds',[3]),
 ('Chemistry',4,'017','dicarboxylic acid',[2]),
 ('Chemistry',5,'021','intermolecular forces',[2,3]),
 ('Chemistry',6,'028','compound(s) with p',[1,3]),
 ('Chemistry',7,'023','reaction sequence',[0,2]),
 ('Chemistry',8,'018','reaction sequence',[1,2]),
 ('Chemistry',9,'030','cubic close packed',(10.85,11.1)),
 ('Chemistry',10,'026','barium iodate',(3.85,4.15)),
 ('Chemistry',11,'032','adsorption of phenol',(15.5,16.5)),
 ('Chemistry',12,'022','pseudo first order',(4,4.25)),
 ('Chemistry',13,'031','osmotic pressure',(2.4,2.55)),
 ('Chemistry',14,'025','combustion of butane',(105.4,105.6)),
 ('Chemistry',15,'024','spin only magnetic moment',(7.5,7.8)),
 ('Chemistry',16,'020','linear octasaccharide',(2,2)),
 ('Physics',1,'014','temperature difference',[1]),
 ('Physics',2,'002','co-axial conducting cylinders',[2]),
 ('Physics',3,'013','uniform rod',[2]),
 ('Physics',4,'006','star of mass','MARKS TO ALL'),
 ('Physics',5,'003','positive point charge',[0,1,2]),
 ('Physics',6,'005','identical concave mirrors',[0,1]),
 ('Physics',7,'004','non-conducting sheets',[0]),
 ('Physics',8,'008','carnot engine',[0,1,2]),
 ('Physics',9,'012','conducting solid sphere',(1.65,1.67)),
 ('Physics',10,'001','positronium atom',(11.7,11.9)),
 ('Physics',11,'009','ideal monatomic gas',(1.6,1.6)),
 ('Physics',12,'007','geostationary satellite',(2.3,2.4)),
 ('Physics',13,'010','thermally isolated container',(0.2,0.2)),
 ('Physics',14,'015','double slit experiment',(1.2,1.2)),
 ('Physics',15,'011','viscous medium',(167,171)),
 ('Physics',16,'016','audio transmitter',(26,33)),
 ('Mathematics',1,'041','real number such that',[2]),
 ('Mathematics',2,'034','area of the region',[1]),
 ('Mathematics',3,'040','total number of real solutions',[2]),
 ('Mathematics',4,'046','locus of the point of intersection',[0]),
 ('Mathematics',5,'043','matrix',[0,1]),
 ('Mathematics',6,'044','mid-points',[0,2]),
 ('Mathematics',7,'038','two distinct points',[0,2]),
 ('Mathematics',8,'033','sin x',[1,2,3]),
 ('Mathematics',9,'037','solution of the differential equation',(0.7,0.8)),
 ('Mathematics',10,'042','real numbers such that',(6,6)),
 ('Mathematics',11,'045','manufacturing units',(0.27,0.33)),
 ('Mathematics',12,'048','consider the vectors',(-2,-2)),
 ('Mathematics',13,'035','principal argument',(-2,-2)),
 ('Mathematics',14,'039','composite function',(0.2,0.3)),
 ('Mathematics',15,'047','sin 60',(3,3)),
 ('Mathematics',16,'036','tan ^{-1} x',(21,21)),
]

def main():
    data=json.loads((ROOT/'data/question-banks/jee-advanced-pyq/jee-advanced-pyq.json').read_text())
    byid={q['id']:q for q in data['questions']};results=[]
    for subject,n,suffix,stem,key in ROWS:
        q=byid[PREFIX+suffix]
        if q['subject']!=subject or stem not in q['questionText'].lower():raise ValueError(f'{subject} Q{n} identity mismatch')
        if key == 'MARKS TO ALL':
            ok=q['questionType']=='single_correct' and q['correctOptionIndex']==1 and 'MARKS TO ALL' in q['explanation']
        elif isinstance(key,tuple):
            if q['questionType']!='numerical':raise ValueError(f'{subject} Q{n} is not numerical')
            value=q['numericalAnswer'];tol=q.get('numericalTolerance') or 0
            ok=abs(value-tol-key[0])<1e-8 and abs(value+tol-key[1])<1e-8
        else:
            if q['questionType'] not in ('single_correct','multi_correct'):raise ValueError(f'{subject} Q{n} is not choice')
            ok=sorted(q.get('correctOptionIndices') or [q['correctOptionIndex']])==key
        results.append((subject,n,q['id'],q['questionType'],str(key),'match' if ok else 'DIFF'))
    out=ROOT/'reports/pyq-migration/advanced-2025-paper2-selected-key-check.csv'
    with out.open('w',newline='',encoding='utf8') as f:
        w=csv.writer(f);w.writerow(['subject','paper_question','bank_id','bank_type','official_key','status']);w.writerows(results)
    for row in results:print(*row,sep=' | ')
    print('Matches:',sum(r[-1]=='match' for r in results),'/',len(results))
    if any(r[-1]!='match' for r in results):raise SystemExit(1)

if __name__=='__main__':main()

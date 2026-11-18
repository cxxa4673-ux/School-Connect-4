#!/usr/bin/env python3
"""Reproduce visually checked chemistry and physics crops from paper PDFs.

Requires pymupdf and the pinned PDF mirror from
https://github.com/yatharth1011/jee-adv-paper at 27fac56eb9ffc1d9a813b04e98c34a1438b5876f.
The PDFs reproduce the official papers https://jeeadv.ac.in/past_qps/2025_1_English.pdf
and https://jeeadv.ac.in/past_qps/2025_2_English.pdf. They are hash-guarded.
This only creates assets; the guarded bank path replacements are separate edits.
Usage: python script.py .cache/jee-adv-paper [--apply]
"""
import argparse
import hashlib
from pathlib import Path
import pymupdf

ROOT=Path(__file__).resolve().parents[2]
HASHES={1:'709c251f03c2dbd625b70430ca545ca22ad0e2519e2918ec4866b660c1050952',2:'5fbeb582cf000e3edbad36bfcf9a1ed831a46d1f8dfd5a24213e3a5c32925301'}
# Coordinates measured in a 1.7x rendering, pages are zero-based.
JOBS=[
 (1,30,'p1-chem16-p',(175,246,427,347)),
 (1,30,'p1-chem16-q',(176,405,423,551)),
 (1,30,'p1-chem16-r',(175,610,312,682)),
 (1,30,'p1-chem16-s',(175,768,331,854)),
 (1,10,'p1-physics1',(409,272,675,529)),
 (1,10,'p1-physics2',(347,827,739,1032)),
 (1,11,'p1-physics3',(442,277,644,505)),
 (1,11,'p1-physics3-a',(216,530,528,646)),
 (1,11,'p1-physics3-b',(592,530,914,646)),
 (1,11,'p1-physics3-c',(216,650,528,764)),
 (1,11,'p1-physics3-d',(592,650,914,764)),
 (1,11,'p1-physics4',(365,963,718,1148)),
 (1,13,'p1-physics5',(410,248,674,419)),
 (1,14,'p1-physics7',(287,269,805,368)),
 (1,16,'p1-physics10',(392,241,700,445)),
 (1,16,'p1-physics11',(432,830,672,1058)),
 (2,18,'p2-chem7',(166,168,919,269)),
 (2,18,'p2-chem8',(164,527,789,704)),
 (2,7,'p2-physics2',(322,520,763,803)),
 (2,8,'p2-physics3',(310,286,777,431)),
 (2,10,'p2-physics6',(394,242,690,451)),
 (2,10,'p2-physics7',(225,807,863,1048)),
 (2,13,'p2-physics11',(427,225,654,499)),
 (2,13,'p2-physics13',(396,1049,691,1190)),
 (2,14,'p2-physics14',(346,357,741,606)),
 (2,14,'p2-physics16',(322,1036,765,1210)),
]

def main():
    parser=argparse.ArgumentParser();parser.add_argument('mirror',type=Path);parser.add_argument('--apply',action='store_true');args=parser.parse_args()
    docs={}
    for paper,digest in HASHES.items():
        source=args.mirror/'public'/'papers'/f'jee_adv_2025_paper{paper}.pdf'
        if hashlib.sha256(source.read_bytes()).hexdigest()!=digest: raise ValueError(f'Unexpected PDF revision: {source}')
        docs[paper]=pymupdf.open(source)
    out=ROOT/'public/question-assets/jee-advanced-pyq/official-2025'
    for paper,page,name,box in JOBS:
        path=out/f'{name}.png'; print(('write' if args.apply else 'would write'),path)
        if args.apply:
            out.mkdir(parents=True,exist_ok=True)
            docs[paper][page].get_pixmap(matrix=pymupdf.Matrix(3,3),clip=pymupdf.Rect(*(x/1.7 for x in box)),alpha=False).save(path)

if __name__=='__main__':main()

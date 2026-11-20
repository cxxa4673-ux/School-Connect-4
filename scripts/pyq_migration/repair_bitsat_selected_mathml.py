#!/usr/bin/env python3
"""Restore selected lost math from nonofficial reproductions, not official papers.

2018 droplet options: https://getmarks.app/questions/if-a-drop-of-liquid-breaks-into-smaller-droplets-it-results-in-lowering-of-temperature-of-the-droplets-let-a-drop-of-radius-r-break-into-n-small-dropl-1/
2018 cone keyed formula: Embibe MathML + solution and dV/dt check:
https://www.embibe.com/questions/As-soon-as-Marginal-Cost-starts-rising,-Average-Variable-Cost-also-starts-rising./EM7944019
2019 force keyed formula: https://www.embibe.com/questions/A-body-of-mass-m-is-moving-in-a-straight-line-with-momentum-p.-Starting-at-time-t=0,-a-force-F=at-acts-in-the-same-direction-on-the-moving-particle-during-time-interval-of-T.-So-that-its-momentum-changes-from-p-to-2p.-The-value-of-T-is/EM6523467
2019 power options: https://www.doubtnut.com/qna/644423351 (knowledge check).
We do not infer unverified distractors. Explanations are editorial, keys unchanged.
"""
import hashlib
import json
from pathlib import Path

BANK = Path(__file__).resolve().parents[2] / 'data/question-banks/bitsat-pyq/bitsat-pyq.json'

def digest(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()).hexdigest()

CASES = {
    'bitsat-2017-114': {
        'hashes': ['474c3ce11e630e0fd82e839f65232469a80d89c98b51356a7cc936840bda6dd9', 'f7173fa99d488979f1dabb8c992daa3403f49b51543adaa6a6cc870a309ffa14', '2f467caaaede540dcb83906df9607321be8377e4cd486fb1e6b1082e8777b485'], 'key': 0,
        'options': ['±2', '±1/2', '±2', 'None of these'],
        'explanation': r'The harmonic progression condition gives $\cos^2x(1-\cos y)=\sin^2y$. If $1-\cos y\ne0$ and the expressions are defined, this yields $\cos^2x=1+\cos y=2\cos^2(y/2)$ and $\cos x\sec(y/2)=\pm\sqrt2$, not $\pm2$. When $y=0$ and $\cos x\ne0$, the three terms are equal and form a harmonic progression, but the expression is $\cos x$, so the printed stem alone does not force a unique value. The options are also damaged and duplicated; the source must be reviewed before scoring.'},
    'bitsat-2018-019': {
        'hashes': ['c1ddaba30e9b1f9c7342fff12e2aedd29c074d7b2c1a9443dd8cbc5e38a951f1', '34085627721e1d0740cc02831816d167ac7b73e7e10153fe122ce67aa9a14fe2', '74ae2a162077d0000cbdc3c1c04bfe8678f54382403062a6f3ef57ceabe4fce3'], 'key': 3,
        'options': [r'$\frac{3T}{\rho S}\left(\frac1r-\frac1R\right)$', r'$-\frac{2T}{\rho S}\left(\frac1r-\frac1R\right)$', r'$\frac{2R}{\rho S}\left(\frac1R-\frac1r\right)$', r'$\frac{3T}{\rho S}\left(\frac1R-\frac1r\right)$'],
        'explanation': r'For conserved volume $R^3=Nr^3$. Assuming isolation and constant surface tension, the increased surface energy is $4\pi T(Nr^2-R^2)$ and the liquid mass is $4\pi\rho R^3/3$. The signed temperature change is $\Delta\theta=\frac{3T}{\rho S}(\frac1R-\frac1r)$, while the positive magnitude of the drop is $-\Delta\theta=\frac{3T}{\rho S}(\frac1r-\frac1R)$. The reproduced question says “drop” but keys the signed change; this ambiguity needs review.'},
    'bitsat-2018-082': {
        'hashes': ['3a33ea6ff56d32ec1b18e9d1d1b4a81fda69364ef96d5f00d95af0b825d5d5a6', '8d32fa74600acfa24172a2f57c593cfdcae6dd9254077bc5267a263e844fc901', '8ed30869226aa848f9c935babcae7864887beff7c74cd819a3ccdba9073c9044'], 'key': 1,
        'options': ['43π\u00a0cm\u00a0sec-1', r'$\frac{3}{4\pi}\;\mathrm{cm\,s^{-1}}$', '3π4\u00a0cm\u00a0sec-1', '43π\u00a0cm\u00a0sec-1'],
        'explanation': '![fig](/question-assets/bitsat-pyq/2f6aad5725f844.webp)\n\n' + r'By similar triangles $r/h=5/10$, so $r=h/2$ and $V=\pi r^2h/3=\pi h^3/12$. Thus $dV/dt=(\pi h^2/4)(dh/dt)$. At $h=4\,\mathrm{cm}$ and $dV/dt=3\,\mathrm{cm^3/s}$, $dh/dt=3/(4\pi)\,\mathrm{cm/s}$ (option B).'},
    'bitsat-2019-014': {
        'hashes': ['f9cb4eb0ff58d203577b1026b3f4e2865adcd39d9a828a3958e5dd989c1082a9', '7962bcca6261a7cafc9e7c81f37d0700d0e2c6c4d93e3730570a9bfbd855292a', 'f60b84772adccf41015152fbf85e2a5d3b5c14e6241e82d808a93314472bd48e'], 'key': 0,
        'options': [r'$\sqrt{\frac{2p}{a}}$', 'pa', '22pa', '2pa'],
        'explanation': r'The impulse is $\int_0^T at\,dt=aT^2/2$. Equating it to the momentum change $2p-p=p$ gives $T=\sqrt{2p/a}$ (option A).'},
    'bitsat-2019-040': {
        'hashes': ['1208c7c1fef93ea7b895c9b97052932d8e6c5f5c10e82130ac79a48d8f223b60', 'f52c1676b95fd8e7f0c0722dfe3a383094c991ef57e5a9fe5828d2721e25570d', 'e08b514fe57518b7b02b953e3b84cd11c2e50697303dd308ac33ad573014f023'], 'key': 0,
        'options': [r'$t^3$', r'$t^2$', r'$t$', r'$\sqrt{t}$'],
        'explanation': r'If the body starts from rest and the constant power goes into kinetic energy, $Pt=mv^2/2$, so $v\propto t^{1/2}$. Integrating gives displacement $s\propto t^{3/2}$ and hence $s^2\propto t^3$ (option A). The stored question does not specify the initial speed; with nonzero initial speed this proportionality is not generally exact.'},
}

def apply(question, case):
    if question['correctOptionIndex'] != case['key']:
        raise ValueError(f"{question['id']}: key changed")
    if question['options'] == case['options'] and question['explanation'] == case['explanation']:
        if digest(question['questionText']) != case['hashes'][0]:
            raise ValueError(f"{question['id']}: stem changed")
        return False
    fields = ('questionText', 'options', 'explanation')
    if [digest(question[k]) for k in fields] != case['hashes']:
        raise ValueError(f"{question['id']}: original record changed")
    question['options'] = case['options'][:]
    question['explanation'] = case['explanation']
    return True

def main():
    bank = json.loads(BANK.read_text())
    found = {q['id']: q for q in bank['questions'] if q['id'] in CASES}
    if len(found) != len(CASES):
        raise ValueError('one or more expected questions missing')
    changes = sum(apply(found[qid], case) for qid, case in CASES.items())
    if changes:
        BANK.write_text(json.dumps(bank, ensure_ascii=False, indent=2) + '\n')
    print(f'{changes} records updated')

if __name__ == '__main__':
    main()

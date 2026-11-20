#!/usr/bin/env python3
"""Repair reviewed community-bank records; never infer official fidelity.

IIT-JEE 2007 Paper 2 integral options: https://files.askiitians.com/cdn/iit-jee/paper2-mathematics2007.pdf
IIT-JEE 2007 hyperbola options: https://www.askiitians.com/revision-notes/maths/hyperbola/solved-examples-on-hyperbola.html
BITSAT 2017 radioactive sample: https://entranceindia.com/bitsat/bitsat-examination-previous-year-question-paper-2017-with-answer-key/
The BITSAT 2012 fringe-shift explanation is editorial, using the stored key.
Only exact original record fields are accepted; no keys are changed.
"""
import copy
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FILES = {
    'advanced': ROOT / 'data/question-banks/jee-advanced-pyq/jee-advanced-pyq.json',
    'bitsat': ROOT / 'data/question-banks/bitsat-pyq/bitsat-pyq.json',
}
ADV_OLD = [r'$${x^2}\cos e{c^2}\theta - {y^2}{\sec ^2}\theta = 1$$', r'$${x^2}\cos e{c^2}\theta - {y^2}{\sec ^2}\theta = 1$$', r'$${x^2}{\sin ^2}\theta - {y^2}co{s^2}\theta = 1$$', r'$${x^2}{\cos ^2}\theta - {y^2}{\sin ^2}\theta = 1$$']
ADV_NEW = [r'$x^2\csc^2\theta-y^2\sec^2\theta=1$', r'$x^2\sec^2\theta-y^2\csc^2\theta=1$', r'$x^2\sin^2\theta-y^2\cos^2\theta=1$', r'$x^2\cos^2\theta-y^2\sin^2\theta=1$']
INTEGRAL_OLD = [r'$$\frac{1}{n(n-1)}\left(1+n x^{n}\right)^{1-\frac{1}{n}}+k$$', r'$$\frac{1}{n(n+1)}\left(1+n x^{n}\right)^{1-\frac{1}{n}}+k$$', r'$$\frac{1}{n(n-1)}\left(1+n x^{n}\right)^{1-\frac{1}{n}}+k$$', r'$$\frac{1}{(n+1)}\left(1+n x^{n}\right)^{1+\frac{1}{n}}+k$$']
INTEGRAL_NEW = [INTEGRAL_OLD[0], r'$$\frac{1}{n-1}\left(1+n x^{n}\right)^{1-\frac{1}{n}}+k$$', r'$$\frac{1}{n(n+1)}\left(1+n x^{n}\right)^{1+\frac{1}{n}}+k$$', INTEGRAL_OLD[3]]
RAD_OLD = 'The activity of a radioactive sample is measured as N0 counts per minute at t=0 and N0e counts per minute at t=5\u00a0min. The time (in minutes) at which the activity reduces to half its value is'
RAD_NEW = r'The activity of a radioactive sample is measured as $N_0$ counts per minute at $t=0$ and $N_0/e$ counts per minute at $t=5$ min. The time (in minutes) at which the activity reduces to half its value is'
RAD_OPTIONS_OLD = ['loge25', '5loge2', '5log102', '5loge2']
# The ambiguous first option is left as in the imported source rather than
# guessing whether its slash means log(2/5) or (log 2)/5.
RAD_OPTIONS_NEW = ['loge25', r'$\frac{5}{\log_e 2}$', r'$5\log_{10}2$', r'$5\log_e 2$']


def update(q, fields, expected_key):
    if q['correctOptionIndex'] != expected_key:
        raise ValueError(f"{q['id']}: unexpected key")
    before, after = fields
    if all(q[k] == v for k, v in after.items()):
        return False
    if any(q[k] != v for k, v in before.items()):
        raise ValueError(f"{q['id']}: content changed; review before applying")
    q.update(after)
    return True


def main():
    banks = {name: json.loads(path.read_text()) for name, path in FILES.items()}
    original = copy.deepcopy(banks)
    lookup = {q['id']: q for b in banks.values() for q in b['questions']}
    a = lookup['jee-adv-iit-jee-2007-014']
    update(a, ({'options': ADV_OLD, 'explanation': 'Refer to standard JEE Advanced solution.'},
               {'options': ADV_NEW, 'explanation': r'The ellipse has $c^2=4-3=1$. For the confocal hyperbola, $a^2=\sin^2\theta$ and $b^2=c^2-a^2=\cos^2\theta$. Thus $x^2/\sin^2\theta-y^2/\cos^2\theta=1$.'}), 0)
    integral = lookup['jee-adv-iit-jee-2007-paper-2-offline-051']
    if not integral['questionText'].startswith(r'Let $$f(x)=\frac{x}{\left(1+x^{n}\right)^{1 / n}}$$'):
        raise ValueError('integral stem changed; review before applying')
    update(integral, ({'options': INTEGRAL_OLD}, {'options': INTEGRAL_NEW}), 0)
    r = lookup['bitsat-2017-027']
    old_explanation = r['explanation']
    # Guard the old explanation as well as the original stem/options.
    rad_exp_new = r'For exponential decay $N(t)=N_0e^{-\lambda t}$. Since $N(5)=N_0/e$, $\lambda=1/5\;\mathrm{min}^{-1}$. At half activity, $t_{1/2}=\ln 2/\lambda=5\ln 2$ minutes.'
    if r['questionText'] == RAD_OLD and hashlib.sha256(old_explanation.encode()).hexdigest() != '0d150ef51454f1de003ce21d7e6c18989a9b2479f0770ed531ee456ac9606f76':
        raise ValueError('radioactivity explanation changed; review before applying')
    update(r, ({'questionText': RAD_OLD, 'options': RAD_OPTIONS_OLD, 'explanation': old_explanation},
               {'questionText': RAD_NEW, 'options': RAD_OPTIONS_NEW, 'explanation': rad_exp_new}), 3)
    q = lookup['bitsat-2012-036']
    exp = q['explanation']
    fringe_exp = r'A sheet adds optical path difference $(\mu-1)t$. With slit separation $d$ and screen distance $D$, the fringe shift magnitude is $\Delta y=\frac{D}{d}(\mu-1)t$, corresponding to option B.'
    if exp != fringe_exp:
        if (q['correctOptionIndex'] != 1 or not q['questionText'].startswith('A mica slit of thickness t') or
                hashlib.sha256(exp.encode()).hexdigest() != '710a8f08d0766e91d13303ac017b3745f5d8654073c761806e2179c6ec876917'):
            raise ValueError('fringe question changed; review before applying')
        q['explanation'] = fringe_exp
    for name, path in FILES.items():
        if banks[name] != original[name]:
            path.write_text(json.dumps(banks[name], ensure_ascii=False, indent=2) + '\n')
            print(f'Updated {path.relative_to(ROOT)}')
        else:
            print(f'No changes: {path.relative_to(ROOT)}')

if __name__ == '__main__':
    main()

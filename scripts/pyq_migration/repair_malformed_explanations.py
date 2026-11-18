#!/usr/bin/env python3
"""Repair three truncated explanations left by malformed community HTML.

The triangle inequality follows the source; the wire condition corrects a
source typo using the stated inside-wire context; the draining order follows
the keyed option and the explanation's decreasing efflux velocity. These are
editorial fixes, not official-paper verification. Safe to rerun after rebuilding.
"""
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
REPAIRS = [
    ('kcet', 'kcet-35c095e46297045bf668', 'at a distance $$r\n\n', 'at a distance $$r<R$$.\n\n'),
    ('ap-eapcet', 'ap-eapcet-2e7ce612da0582be3778', 'Hence, the value satisfy the condition $a_1\n\n', 'The two possible values are $a_1=3$ and $a_2=5$, satisfying $a_1<a_2$.\n\n'),
    ('tg-eapcet', 'tg-eapcet-907972832e18452b1590', 'Therefore $t_1', 'Therefore $t_1<t_2<t_3$.'),
]

def main():
    for slug, qid, old, new in REPAIRS:
        path = ROOT / f'data/question-banks/{slug}-pyq/{slug}-pyq.json'
        bank = json.loads(path.read_text(encoding='utf-8'))
        matches = [q for q in bank['questions'] if q['id'] == qid]
        if len(matches) != 1:
            raise ValueError(f'{qid}: missing or duplicate ID')
        q = matches[0]
        if new in q['explanation']:
            print(qid, 'already repaired')
            continue
        if q['explanation'].count(old) != 1:
            raise ValueError(f'{qid}: explanation differs; manual review required')
        q['explanation'] = q['explanation'].replace(old, new)
        path.write_text(json.dumps(bank, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print(qid, 'repaired')

if __name__ == '__main__':
    main()

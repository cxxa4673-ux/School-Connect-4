#!/usr/bin/env python3
"""
deva_review.py — build the review table for the roman -> Devanagari pass.

For every distinct roman word in the Hindi / Sanskrit / school-extra chapter
JSON it prints

    count  group  lang  word  chosen-output  zipf  margin  verdict

sorted by how often the word occurs, so the first screenfuls cover most of the
book text.  `margin` is the distance between the chosen reading and the runner
up — a margin of 0 means "the model had nothing to go on", the word must be
checked by eye and, if wrong, added to deva_dict.py.

    python3 scripts/bookgen/deva_review.py /tmp/deva_review.tsv
"""
import collections
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import deva
from deva import DICT, DICT_SA, KEEP_LATIN

GROUP_PATTERNS = [
    ('hindi', 'books/class*/hindi/ch*.json', 'hi'),
    ('sanskrit', 'books/class*/sanskrit/ch*.json', 'sa'),
    ('school', 'books/class*/school-extra/ch*.json', 'hien'),
]


def main(argv):
    out = argv[0] if argv else '/tmp/deva_review.tsv'
    rows = []
    for group, pat, lang in GROUP_PATTERNS:
        table = DICT_SA if lang == 'sa' else DICT
        seen = deva.tokens([pat], lang)
        for w, c in seen.items():
            best_deva, zipf, margin, n = deva.best(w, lang)
            conv = deva.convert_word(w, lang)
            if w in table:
                verdict = 'dict'
            elif w in KEEP_LATIN:
                verdict = 'latin'
            elif conv == w:
                verdict = 'latin-guess'
            else:
                verdict = 'rule'
            rows.append((c, group, lang, w, conv, zipf, margin, n, verdict))
    rows.sort(key=lambda r: (-r[0], r[3]))
    with open(out, 'w', encoding='utf-8') as fh:
        fh.write('count\tgroup\tlang\tword\tout\tzipf\tmargin\tn\tverdict\n')
        for r in rows:
            fh.write('%d\t%s\t%s\t%s\t%s\t%.2f\t%.2f\t%d\t%s\n' % r)
    counts = collections.Counter(r[8] for r in rows)
    print('distinct %d   %s' % (len(rows), dict(counts)))
    print('occurrences %d' % sum(r[0] for r in rows))
    print('wrote %s' % out)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

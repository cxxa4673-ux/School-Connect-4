#!/usr/bin/env python3
"""
board_practice.py — turn the class 9-12 exercises into board-pattern practice sets.

Runs after the generators (they rewrite the chapter JSON) and before the books
are built, exactly like illus_insert.py.  Idempotent: the block it writes carries
"board": True and is replaced on every run.

    python3 scripts/bookgen/board_practice.py --report
    python3 scripts/bookgen/board_practice.py --apply [--only class10]
"""
import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

import board_lib

BOARD = (9, 10, 11, 12)
SKIP_SUBJECTS = ('extra',)


def chapters(only=None):
    for f in sorted(glob.glob(os.path.join(ROOT, 'books', 'class*', '*', 'ch*.json'))):
        m = re.search(r'class(\d+)', f)
        if not m or int(m.group(1)) not in BOARD:
            continue
        if only and only not in f:
            continue
        if os.path.basename(os.path.dirname(f)) in SKIP_SUBJECTS:
            continue
        yield f, int(m.group(1))


def main(argv):
    only = argv[argv.index('--only') + 1] if '--only' in argv else None
    apply_ = '--apply' in argv
    done = 0
    summary = []
    for f, cls in chapters(only):
        ch = json.load(open(f, encoding='utf-8'))
        subject = ch.get('book', {}).get('subject', 'Science')
        board_lib.apply_classes(ch, cls, subject)
        done += 1
        blocks = [b for b in ch['blocks'] if b.get('type') == 'exercise' and b.get('board')]
        total = blocks[0].get('boardTotal') if blocks else 0
        summary.append((os.path.relpath(f, ROOT).split('/', 1)[1], total))
        if apply_:
            json.dump(ch, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('class 9-12 chapters processed: %d | average board set %d marks%s' % (
        done, (sum(s[1] for s in summary) // max(1, len(summary))), '' if apply_ else ' (report only)'))
    if '--verbose' in argv:
        for name, total in summary:
            print('  %-52s %d marks' % (name, total))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

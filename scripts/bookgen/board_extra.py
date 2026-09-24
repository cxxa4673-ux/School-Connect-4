#!/usr/bin/env python3
"""
board_extra.py — hand-authored board blocks on top of the automatic layers.

The automatic layers (intext_insert, board_enrich, board_pack, explain_expand)
give every 9-12 chapter in-text questions, a board-pattern exercise and an exam
pack.  What they cannot invent is the *hand-written* board material: what the
chapter is worth in the paper, the mistakes that cost marks, the formulas that
must be memorised, and a one-look revision table.

Those live in scripts/bookgen/board/<class>_<subject>.py (written from the CBSE
curriculum) and, for subjects without a pack yet, in board/gen_units.py which
records the official paper structure per subject.  This tool merges exactly
those blocks - it never touches the exercise or the in-text questions, which the
automatic layers own.

    python3 scripts/bookgen/board_extra.py --report
    python3 scripts/bookgen/board_extra.py --apply [--only class10]
"""
import glob
import importlib
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

import boardkit as B                                     # noqa: E402

TAG = 'board-extra'
BLOCK_TYPES = ('boardfocus', 'mistakes', 'formula', 'revision', 'pyq')


def packs():
    """{'class10/science': PACKS, ...} from scripts/bookgen/board/*.py"""
    out = {}
    for f in sorted(glob.glob(os.path.join(HERE, 'board', '*.py'))):
        name = os.path.basename(f)[:-3]
        if name in ('__init__', 'gen_units'):
            continue
        mod = importlib.import_module('board.%s' % name)
        parts = name.split('_', 1)
        if len(parts) == 2:
            out['%s/%s' % (parts[0], parts[1])] = getattr(mod, 'PACKS', {})
    return out


def subject_info():
    mod = importlib.import_module('board.gen_units')
    return getattr(mod, 'SUBJECT_MAP', {})


def slug_of(path):
    return os.path.basename(path)[:-5]


def focus_from_units(key, title):
    info = subject_info().get(key)
    if not info:
        return None
    return {'unit': 'Board paper: %s' % info.get('paper', ''),
            'marks': 'Paper ka dhancha: %s' % '; '.join(info.get('sections') or []),
            'asked': info.get('asked', ''),
            'tip': info.get('tip', '')}


def build_blocks(pack, key, title):
    blocks = []
    focus = pack.get('focus') or focus_from_units(key, title)
    if focus:
        blocks.append(B.boardfocus(focus.get('unit', ''), focus.get('marks', ''),
                                   focus.get('asked', ''), focus.get('tip', '')))
    if pack.get('mistakes'):
        blocks.append(B.mistakes(pack['mistakes']))
    if pack.get('formula'):
        blocks.append(B.formula(pack['formula']))
    if pack.get('revision'):
        blocks.append(B.revision(pack['revision']))
    if pack.get('pyq'):
        blocks.append(B.pyq(pack['pyq']))
    return blocks


def insert(ch, blocks):
    """Focus goes right after the opening lead; the rest just before the exercise."""
    out = [b for b in ch.get('blocks', []) if b.get('tag') != TAG]
    for b in blocks:
        b['tag'] = TAG
    focus = [b for b in blocks if b['type'] == 'boardfocus']
    tail = [b for b in blocks if b['type'] != 'boardfocus']
    if focus:
        idx = 1
        for i, b in enumerate(out):
            if b.get('type') == 'lead':
                idx = i + 1
                break
        out[idx:idx] = focus
    if tail:
        idx = next((i for i, b in enumerate(out)
                    if b.get('type') in ('exercise', 'answers')), len(out))
        out[idx:idx] = tail
    ch['blocks'] = out
    return len(blocks)


def main(argv):
    only = argv[argv.index('--only') + 1] if '--only' in argv else None
    apply_ = '--apply' in argv
    table = packs()
    chapters = topics = 0
    for f in sorted(glob.glob(os.path.join(ROOT, 'books', 'class*', '*', 'ch*.json'))):
        if only and only not in f:
            continue
        cn = re.search(r'class(\d+)', f).group(1)
        if int(cn) < 9:                       # board framing is for classes 9-12
            continue
        subject = f.split('/')[-2]
        key = 'class%s/%s' % (cn, subject)
        ch = json.load(open(f, encoding='utf-8'))
        pack = (table.get(key) or {}).get(slug_of(f)) or table.get(key, {}).get('*') or {}
        blocks = build_blocks(pack, key, ch.get('chapterTitle', ''))
        if not blocks:
            continue
        n = insert(ch, blocks)
        chapters += 1
        topics += n
        if apply_:
            json.dump(ch, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        elif '--report' in argv and chapters <= 6:
            print('%-58s +%s' % (os.path.relpath(f, ROOT), [b['type'] for b in blocks]))
    print('chapters with hand-authored board blocks: %d | blocks: %d' % (chapters, topics))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

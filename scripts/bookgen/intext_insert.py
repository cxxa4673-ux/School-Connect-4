#!/usr/bin/env python3
"""
intext_insert.py — NCERT-style in-text questions *inside* every chapter.

A real textbook stops after a section and asks a couple of questions before
moving on ("1.1 What is ... ?").  This tool adds those boxes to every chapter of
every class:

  * two to four boxes per chapter, spread between the teaching blocks,
  * each question built from the sentences that came just before it (so the
    answer is already taught - never a "guess what the author meant"),
  * answers are kept with the box and printed in the chapter answer key,
  * idempotent: boxes are marked `intext` and rebuilt on every run.

    python3 scripts/bookgen/intext_insert.py --report
    python3 scripts/bookgen/intext_insert.py --apply [--only class10]
"""
import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

TEACH = ('lead', 'p', 'bullets', 'numbered', 'table', 'box', 'diagram', 'image',
         'h2', 'h3', 'activity', 'objects', 'numberline', 'clock')
SENT = re.compile(r'(?<=[.!?])\s+')


def sentences(text):
    return [s.strip() for s in SENT.split(str(text)) if len(s.strip()) > 30]


def teaching_blocks(ch):
    return [b for b in ch.get('blocks', []) if b.get('type') in TEACH and b.get('type') != 'h3']


def _short(t, n=110):
    t = str(t).strip()
    return t if len(t) <= n else t[:n].rsplit(' ', 1)[0] + '...'


def key_terms(ch):
    out = []
    for b in ch.get('blocks', []):
        if b.get('type') == 'keywords':
            out.extend(str(i) for i in b.get('items', []))
    return [w for w in out if 2 < len(w) < 34]


def questions_for(parents, ch, idx):
    """Two questions + model answers, built from the blocks just covered."""
    text = ' '.join(str(b.get('text', '')) for b in parents if b.get('type') in ('lead', 'p', 'box'))
    fs = sentences(text)
    items = []
    answers = []
    if fs:
        items.append('%s - ise apne shabdon me samjhao.' % _short(fs[0], 90))
        answers.append(_short(fs[0], 200))
    if len(fs) > 1:
        causal = [s for s in fs if re.search(r'kyunki|karan|isliye|because|se hota hai', s, re.I)]
        src = causal[0] if causal else fs[1]
        items.append('Kyun? Kaaran ke saath batao.')
        answers.append(_short(src, 200))
    for b in parents:
        if b.get('type') == 'table' and b.get('rows'):
            row = b['rows'][idx % len(b['rows'])]
            if len(row) >= 2:
                items.append('"%s" kya hota hai?' % str(row[0]).strip())
                answers.append(_short(str(row[1]), 180))
            break
        if b.get('type') == 'bullets' and b.get('items'):
            items.append('Yeh bindu apne shabdon me samjhao: %s.' % str(b['items'][0])[:70])
            answers.append(_short(str(b['items'][0]), 180))
            break
    kt = key_terms(ch)
    if kt and idx % 2 == 0:
        w = kt[idx % len(kt)]
        items.append('"%s" ka arth likho aur ek udaharan do.' % w)
        answers.append('"%s" - paath me samjhaya gaya zaroori shabd; apna udaharan bhi likho.' % w)
    return items[:3], answers[:3]


def process(ch):
    blocks = ch.get('blocks', [])
    blocks[:] = [b for b in blocks if not b.get('intext')]
    teach = teaching_blocks(ch)
    if len(teach) < 3:
        return 0
    # place a box after every second teaching block, but never right after an exercise
    placed, i, box_no = 0, 2, 0
    while i < len(blocks) and placed < 3:
        b = blocks[i]
        if b.get('type') in ('exercise', 'answers', 'pagebreak'):
            i += 1
            continue
        parents = blocks[max(0, i - 3):i]
        if any(p.get('type') in ('lead', 'p', 'bullets', 'table', 'box') for p in parents):
            items, answers = questions_for(parents, ch, placed)
            if items:
                box_no += 1
                blocks.insert(i, {'type': 'qbox', 'kind': 'intext', 'intext': True,
                                  'title': 'Path-prashn %d.%d' % (ch.get('chapterNo', 1), box_no),
                                  'items': items, 'answers': answers})
                placed += 1
                i += 3                          # skip ahead ~3 blocks
                continue
        i += 1
    return placed


def chapter_files(only=None):
    for f in sorted(glob.glob(os.path.join(ROOT, 'books', 'class*', '*', 'ch*.json'))):
        if only and only not in f:
            continue
        yield f


def main(argv):
    only = argv[argv.index('--only') + 1] if '--only' in argv else None
    report = '--report' in argv and '--apply' not in argv
    total = boxes = 0
    for f in chapter_files(only):
        ch = json.load(open(f, encoding='utf-8'))
        n = process(ch)
        total += 1
        boxes += n
        if n and not report:
            json.dump(ch, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('chapters %d | in-text boxes %d%s' % (total, boxes, ' (report only)' if report else ''))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

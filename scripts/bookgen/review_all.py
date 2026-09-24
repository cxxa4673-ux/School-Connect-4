#!/usr/bin/env python3
"""Final review: saare books ko scan karta hai aur report deta hai.

Checks: manifest vs json vs pdf, stale files, cp1252 safety, placeholders,
cover art, chapter number kram, aur duplicate titles.
"""
import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
BOOKS = os.path.join(ROOT, 'books')


def pages(pdf):
    b = open(pdf, 'rb').read()
    return b.count(b'/Type /Page') - b.count(b'/Type /Pages')


def main():
    problems = []
    rows = []
    for man in sorted(glob.glob(os.path.join(BOOKS, 'class*', '*', 'book-manifest.json'))):
        d = os.path.dirname(man)
        rel = os.path.relpath(d, ROOT)
        m = json.load(open(man, encoding='utf-8'))
        listed = m.get('chapters', [])
        found = sorted(f for f in os.listdir(d) if f.endswith('.json')
                       and (f.startswith('ch') or f.startswith('bx')))
        def _exists(q):
            if os.path.isabs(q):
                return os.path.exists(q)
            return (os.path.exists(os.path.join(ROOT, q))
                    or os.path.exists(os.path.join(d, q)))

        missing = [os.path.basename(q) for q in listed if not _exists(q)]
        if missing:
            problems.append('%s: manifest lists missing file(s) %s'
                            % (rel, ', '.join(missing[:3])))
        stale = sorted(f for f in os.listdir(d) if f.startswith('stale-'))
        pdfs = [f for f in glob.glob(os.path.join(d, '*.pdf')) if not os.path.basename(f).startswith('stale')]
        if not pdfs:
            problems.append('%s: PDF missing' % rel)
            continue
        pdf = pdfs[0]
        if len(listed) != len(found):
            problems.append('%s: manifest %d vs json %d' % (rel, len(listed), len(found)))
        if stale:
            problems.append('%s: %d stale file(s)' % (rel, len(stale)))
        cover = m.get('coverArt')
        if cover and not os.path.exists(os.path.join(ROOT, cover)):
            problems.append('%s: cover art missing (%s)' % (rel, cover))
        nums, titles = [], []
        for f in found:
            c = json.load(open(os.path.join(d, f), encoding='utf-8'))
            nums.append(c.get('chapterNo'))
            titles.append(c.get('chapterTitle'))
            txt = open(os.path.join(d, f), encoding='utf-8').read()
            bad = sorted({ch for ch in set(txt) if ch not in '\n\r\t' and _bad(ch)})
            if bad:
                problems.append('%s/%s: non-cp1252 %s' % (rel, f, ''.join(bad)))
            if 'Accept ' in txt:
                problems.append('%s/%s: placeholder answer' % (rel, f))
        main_nums = [n for n in nums if isinstance(n, int) and n < 90]   # 90/91 = end matter
        if main_nums != list(range(1, len(main_nums) + 1)):
            problems.append('%s: chapterNo kram galat %s' % (rel, nums[:6]))
        if len(titles) != len(set(titles)):
            dupes = sorted({t for t in titles if titles.count(t) > 1})
            problems.append('%s: duplicate titles %s' % (rel, dupes))
        rows.append((rel, len(found), pages(pdf)))
    total_pages = sum(r[2] for r in rows)
    total_ch = sum(r[1] for r in rows)
    print('books: %d | chapters: %d | pages: %d' % (len(rows), total_ch, total_pages))
    print('problems:', len(problems))
    for p in problems:
        print('  !', p)
    return len(problems)


def _bad(ch):
    try:
        ch.encode('cp1252')
        return False
    except UnicodeEncodeError:
        return True


if __name__ == '__main__':
    sys.exit(0 if main() == 0 else 1)

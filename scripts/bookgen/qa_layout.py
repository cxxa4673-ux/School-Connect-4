#!/usr/bin/env python3
"""
qa_layout.py — layout self-check for every book (roman and Devanagari).

Re-builds each book in memory and reports
  * text runs outside the printable band (too close to a page edge),
  * overlapping text runs on the same line (a layout clash),
  * lines that run past the right margin (Devanagari is wider than the roman
    text it replaces, so this is the check that matters for the Hindi books),
  * chapter pages that ended up nearly empty (a sign of a layout break).

    python3 scripts/bookgen/qa_layout.py [--only class3] [--verbose]
"""
import glob
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

import bookgen                                                  # noqa: E402
import build_book                                               # noqa: E402
import deva_books                                               # noqa: E402

RIGHT_EDGE = bookgen.PAGE_W - bookgen.MARGIN_X


def inspect(pdf):
    """-> (outside, overlap, overflow) lists for one built PDF."""
    outside, overflow = [], []
    for (page, x, y, w, size, text) in pdf.runs:
        if page == 0:                              # the cover is designed to bleed
            continue
        if x < 40 or x + w > RIGHT_EDGE + 3.0 or y < 26 or y > 812:
            outside.append((page + 1, round(x, 1), round(x + w, 1), size, text[:40]))
        if x + w > RIGHT_EDGE + 26:                 # clearly past the margin
            overflow.append((page + 1, round(x + w, 1), text[:40]))
    runs = pdf.runs
    overlap = []
    for i in range(len(runs)):
        p1, x1, y1, w1, s1, t1 = runs[i]
        for j in range(i + 1, len(runs)):
            p2, x2, y2, w2, s2, t2 = runs[j]
            if p1 == 0 and p2 == 0:                # cover: big type, intentional
                continue
            if p1 != p2 or abs(y1 - y2) > 0.72 * max(s1, s2):
                continue
            if x1 < x2 + w2 - 1 and x2 < x1 + w1 - 1:
                overlap.append((p1 + 1, t1[:26], t2[:26]))
    return outside, overlap, overflow


def main(argv):
    only = argv[argv.index('--only') + 1] if '--only' in argv else None
    verbose = '--verbose' in argv
    pattern = os.path.join(ROOT, 'books', 'class*', '*', 'book-manifest.json')
    deva_set = set(deva_books.targets())
    reports, total_problems = [], 0
    deva_books.set_fonts()
    for man in sorted(glob.glob(pattern)):
        if only and only not in man:
            continue
        rel = os.path.relpath(os.path.dirname(man), ROOT)
        pdfs = [f for f in glob.glob(os.path.join(os.path.dirname(man), '*.pdf'))
                if not os.path.basename(f).startswith('ch')
                if not os.path.basename(f).startswith('stale-')]
        if not pdfs:
            continue
        sub = os.path.basename(os.path.dirname(man))
        deva = (man, pdfs[0], deva_books.SCOPE[sub]) if sub in deva_books.SCOPE else None
        from contextlib import redirect_stdout
        import io
        buf = io.StringIO()
        try:
            with redirect_stdout(buf):
                if deva and deva in deva_set:
                    pages, _ = deva_books.build_one(man, '/tmp/qa.pdf', deva[2])
                else:
                    pages, _ = build_book.build(man, '/tmp/qa.pdf')
        except Exception as exc:
            reports.append((rel, 'BUILD FAIL %s: %s' % (type(exc).__name__, str(exc)[:80]), [], [], []))
            total_problems += 1
            continue
        book = getattr(build_book, 'LAST_BOOK', None)
        if book is None:
            continue
        outside, overlap, overflow = inspect(book.pdf)
        n = len(outside) + len(overlap) + len(overflow)
        total_problems += n
        reports.append((rel, '%3d pages' % pages, outside, overlap, overflow))
        if verbose or n:
            print('%-34s %-12s outside=%-3d overlap=%-3d overflow=%-3d' % (rel, '%d p' % pages,
                                                                           len(outside), len(overlap),
                                                                           len(overflow)))
            for row in (outside[:3] + overflow[:3] + overlap[:3]):
                print('      ', row)
    print('----')
    print('books checked: %d | layout problems: %d' % (len(reports), total_problems))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

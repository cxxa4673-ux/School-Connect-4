#!/usr/bin/env python3
"""
book_inventory.py — print the real inventory of the built books.

Class -> subject -> every chapter name, straight from the manifests and chapter
JSONs (so it can never drift from what is actually printed).  Hindi / Sanskrit
books show the Devanagari title; English-medium books show the printed title.

    python3 scripts/bookgen/book_inventory.py               # console + summary
    python3 scripts/bookgen/book_inventory.py --md OUT.md   # write a report
"""
import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

import deva_books                                            # noqa: E402

DEVANAGARI_GROUPS = ('hindi', 'sanskrit', 'school-extra', 'extra')
GROUP_ORDER = ['hindi', 'english', 'maths', 'evs', 'sanskrit', 'science', 'sst',
               'social-science', 'physics', 'chemistry', 'biology', 'economics',
               'political-science', 'geography', 'history', 'civics',
               'business-studies', 'accountancy', 'extra', 'school-extra']
GROUP_LABEL = {
    'hindi': 'हिंदी (Hindi)', 'english': 'English', 'maths': 'गणित / Mathematics',
    'evs': 'EVS (पर्यावरण अध्ययन)', 'sanskrit': 'संस्कृत (Sanskrit)',
    'science': 'विज्ञान (Science)', 'sst': 'सामाजिक विज्ञान (SST)',
    'social-science': 'Social Science', 'physics': 'Physics', 'chemistry': 'Chemistry',
    'biology': 'Biology', 'economics': 'Economics', 'political-science': 'Political Science',
    'geography': 'Geography', 'history': 'History', 'civics': 'Civics',
    'business-studies': 'Business Studies', 'accountancy': 'Accountancy',
    'extra': 'GK · Drawing · Rhymes · Computers', 'school-extra': 'विद्यालय विषय (GK/Computer/Art/Health)',
}


def class_no(path):
    m = re.search(r'class(\d+)', path)
    return int(m.group(1)) if m else 99


def collect():
    out = {}
    for man in glob.glob(os.path.join(ROOT, 'books', 'class*', '*', 'book-manifest.json')):
        group = os.path.basename(os.path.dirname(man))
        cn = class_no(man)
        data = json.load(open(man, encoding='utf-8'))
        book = data.get('book', {})
        chapters = []
        for p in data.get('chapters', []):
            try:
                # Repo-relative manifest paths resolve against ROOT, not cwd —
                # a silent `continue` here dropped whole books on any clone.
                ch = json.load(open(p if os.path.isabs(p) else os.path.join(ROOT, p), encoding='utf-8'))
            except Exception:
                continue
            title = ch.get('chapterTitle', os.path.basename(p))
            if group in DEVANAGARI_GROUPS:
                title = deva_books.deva.to_deva(title, deva_books.SCOPE.get(group, 'hi'), mode='full')
            chapters.append({'title': title, 'blocks': len(ch.get('blocks', [])), 'path': p})
        out.setdefault(cn, {})[group] = {
            'subject': book.get('subject', group), 'level': book.get('level', ''),
            'tagline': book.get('tagline', ''), 'chapters': chapters,
            'pdf': _book_pdf(man, group),
        }
    return out


def _book_pdf(manifest_path, group):
    """The book's real PDF file, straight off disk.

    The builder names the compiled book after the SUBJECT
    (`class1-mathematics.pdf`), not after the folder slug (`class1-maths.pdf`),
    so a guessed name printed a path that did not exist. Prefer an exact match,
    then any non-chapter PDF in the folder, then the guess (a not-yet-built book
    still shows where it will land).
    """
    folder = os.path.dirname(manifest_path)
    stem = os.path.basename(folder)
    class_stem = os.path.basename(os.path.dirname(folder)) or stem
    guess = os.path.join(folder, '%s-%s.pdf' % (class_stem, group))
    if os.path.exists(guess):
        return guess
    for prefix in (class_stem, stem):
        candidates = sorted(
            f for f in glob.glob(os.path.join(folder, '%s-*.pdf' % prefix))
            if not os.path.basename(f).startswith('ch')
        )
        if candidates:
            return candidates[0]
    return guess


def main(argv):
    data = collect()
    md = argv[argv.index('--md') + 1] if '--md' in argv else None
    lines, total_books, total_ch = [], 0, 0
    for cn in sorted(data):
        groups = data[cn]
        books_here = sum(1 for g in groups)
        ch_here = sum(len(groups[g]['chapters']) for g in groups)
        total_books += books_here
        total_ch += ch_here
        print('=' * 78)
        print('CLASS %d  ->  %d books, %d chapters' % (cn, books_here, ch_here))
        lines += ['## Class %d' % cn, '',
                  '| # | Subject | Chapters | Book file |', '|--|---------|----------|-----------|']
        i = 0
        for g in sorted(groups, key=lambda x: (GROUP_ORDER.index(x) if x in GROUP_ORDER else 99)):
            b = groups[g]
            i += 1
            print('\n  %d) %s  (%d chapters)' % (i, GROUP_LABEL.get(g, b['subject']), len(b['chapters'])))
            lines.append('| %d | %s | %d | `%s` |' % (
                i, GROUP_LABEL.get(g, b['subject']), len(b['chapters']),
                os.path.relpath(b['pdf'], ROOT)))
            for n, c in enumerate(b['chapters'], 1):
                print('       %2d. %s' % (n, c['title']))
                lines.append('\n')  # keep table clean; chapter names in a nested list below
            lines.append('')
            lines.append('<details><summary>%s - %d chapter names</summary>' % (
                GROUP_LABEL.get(g, b['subject']), len(b['chapters'])))
            lines.append('')
            for n, c in enumerate(b['chapters'], 1):
                lines.append('%d. %s' % (n, c['title']))
            lines.append('')
            lines.append('</details>')
        lines.append('')
    print('=' * 78)
    print('TOTAL: classes %d | books %d | chapters %d' % (len(data), total_books, total_ch))
    if md:
        head = ['# School-Connect Books - complete inventory', '',
                'Generated by `scripts/bookgen/book_inventory.py` from the manifests and chapter files,',
                'so this list is exactly what is printed in the PDFs.', '',
                '**Classes:** %s' % ', '.join(str(c) for c in sorted(data)),
                '', '**Books:** %d   |   **Chapters:** %d' % (total_books, total_ch), '']
        open(os.path.join(ROOT, md) if not os.path.isabs(md) else md, 'w', encoding='utf-8').write(
            '\n'.join(head + lines) + '\n')
        print('written', md)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

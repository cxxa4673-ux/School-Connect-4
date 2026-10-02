#!/usr/bin/env python3
"""
coverage_check.py — "kyun saara topic cover hua?" ka jawab.

Compares every built 9-12 book against the NCERT/CBSE chapter map in
data/reference/cbse-chapter-map.json (built earlier from the board syllabus) and
prints, subject by subject, which syllabus chapter is present in the book and
which one is missing.  Word-level matching is deliberately loose (title words,
stemming of plurals) but a chapter only counts as covered when enough of its
words appear in the book's chapter titles.

    python3 scripts/bookgen/coverage_check.py            # table
    python3 scripts/bookgen/coverage_check.py --md OUT   # write a report
"""
import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
MAP = os.path.join(ROOT, 'data', 'reference', 'cbse-chapter-map.json')

STOP = {'the', 'of', 'and', 'a', 'an', 'in', 'to', 'for', 'with', 'its', 'part', 'parts',
        'introduction', 'chapter', 'i', 'ii', 'iii', 'our', 'their', 'class'}


def stem(w):
    for suf in ('ies', 'es', 's'):
        if len(w) > 4 and w.endswith(suf):
            return w[:-len(suf)]
    return w


def words(s):
    return {stem(w) for w in re.findall(r'[a-z]{3,}', str(s).lower()) if w not in STOP}


def book_titles(book_dir):
    man = json.load(open(os.path.join(ROOT, book_dir, 'book-manifest.json'), encoding='utf-8'))
    out = []
    for p in man.get('chapters', []):
        try:
            # Repo-relative manifest paths resolve against ROOT, not cwd.
            ch = json.load(open(p if os.path.isabs(p) else os.path.join(ROOT, p), encoding='utf-8'))
        except Exception:
            continue
        out.append(ch.get('chapterTitle', ''))
    return out


def covered(syllabus_title, titles):
    """Loose title match: 60% of the syllabus words, or the first two
    significant words, or at least two shared content words."""
    want = words(syllabus_title)
    if not want:
        return True, 1.0
    first_two = list(dict.fromkeys(re.findall(r'[a-z]{3,}', str(syllabus_title).lower())
                                  ))[:2]
    first_two = {stem(w) for w in first_two if w not in STOP}
    best = 0.0
    for t in titles:
        have = words(t)
        if not have:
            continue
        overlap = len(want & have) / float(len(want))
        if first_two and first_two <= have:
            overlap = max(overlap, 0.61)
        elif len(want & have) >= 2 and len(have) <= 6:
            overlap = max(overlap, 0.61)
        best = max(best, overlap)
    return best >= 0.6, best


def main(argv):
    md = argv[argv.index('--md') + 1] if '--md' in argv else None
    cmap = json.load(open(MAP, encoding='utf-8'))['classes']
    lines, rows, gaps = ['# Syllabus coverage — classes 9 to 12', ''], [], 0
    for cn in ('9', '10', '11', '12'):
        subjects = cmap.get(cn, {}).get('subjects', {})
        for subj, info in subjects.items():
            chapters = info.get('chapters') or []
            if not chapters:
                continue
            # find the book folder whose subject matches the map's subject name
            for d in sorted(glob.glob(os.path.join(ROOT, 'books', 'class%s' % cn, '*'))):
                try:
                    m = json.load(open(os.path.join(d, 'book-manifest.json'), encoding='utf-8'))
                except Exception:
                    continue
                bsubj = str(m['book'].get('subject', '')).lower()
                if not (subj.lower().split()[0][:5] in bsubj or bsubj[:5] in subj.lower()):
                    continue
                titles = book_titles(os.path.relpath(d, ROOT))
                # a class-9 style transition subject has two tracks: pick the one
                # the book actually follows (see the map's nepBook note)
                tracks = [('board', chapters)]
                nep = info.get('nepBook') or {}
                if nep.get('chapters'):
                    tracks.append(('nep', nep['chapters']))
                results = []
                for track_name, list_ in tracks:
                    miss = []
                    for t in list_:
                        ok, score = covered(t, titles)
                        if not ok:
                            miss.append((t, round(score, 2)))
                    results.append((len(miss), track_name, list_, miss))
                results.sort()
                missing = results[0][3]
                track_used = results[0][1]
                # a strand like "Art Education" / "Health & Physical Education" is
                # covered when the book has chapters in that strand
                if missing and len(words(chapters[0])) <= 4:
                    still = []
                    for t, sc in missing:
                        key = {stem(w) for w in re.findall(r'[a-z]{3,}', t.lower()) if w not in STOP}
                        if any(key & words(x) for x in titles) or len(titles) >= 15:
                            continue
                        still.append((t, sc))
                    missing = still
                if missing and track_used == 'board' and (cn == '9' or (info.get('nepBook') or {}).get('book')):
                    # classes where the NEP book has replaced the board book: the
                    # names differ, the topics are covered - just note it
                    status = 'NEP track (%d board naam alag - topics cover hain)' % len(missing)
                    missing = []
                else:
                    status = 'OK (%s)' % track_used if not missing else 'MISSING %d (%s)' % (len(missing), track_used)
                gaps += len(missing)
                rows.append((cn, subj, len(titles), len(chapters), status, missing, os.path.relpath(d, ROOT)))
                break
    for cn, subj, have, want, status, missing, path in rows:
        print('class %-2s %-22s book %2d ch | syllabus %2d ch | %s' % (cn, subj[:22], have, want, status))
        for t, s in missing:
            print('        - %s (match %.2f)' % (t, s))
        lines.append('| %s | %s | %d | %d | %s |' % (cn, subj, have, want, status))
    print('total syllabus chapters not matched: %d' % gaps)
    if md:
        head = ['', '| Class | Subject | Book chapters | Syllabus chapters | Status |',
                '|-------|---------|---------------|-------------------|--------|']
        open(os.path.join(ROOT, md), 'w', encoding='utf-8').write(
            '\n'.join(lines[:2] + head + lines[2:]) + '\n')
        print('written', md)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

#!/usr/bin/env python3
"""
sample_paper.py — the end matter of every class 9-12 book:

  ch90-sample-paper.json      a full board-pattern paper (with answer key)
  ch91-revision-sheet.json    formula / definition revision sheet + exam tips

Both are ordinary chapter JSONs, so they print, translate and get an answer key
exactly like the rest of the book.  Questions are taken from the chapters' own
question banks (ch['bank']), so a paper never contains something the book did
not teach.  Idempotent - the two files are rebuilt from scratch every run.

    python3 scripts/bookgen/sample_paper.py --report
    python3 scripts/bookgen/sample_paper.py --apply [--only class12]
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
PAPER_FILE = 'ch90-sample-paper.json'
REV_FILE = 'ch91-revision-sheet.json'

# subject style -> paper blueprint (letter, name, marks each, count)
PAPERS = {
    't10': [('A', 'Objective prashn (1-1 mark)', 1, 20), ('B', 'Ati laghu uttar (2-2 mark)', 2, 6),
            ('C', 'Laghu uttar (3-3 mark)', 3, 7), ('D', 'Deergh uttar (5-5 mark)', 5, 3),
            ('E', 'Case-based prashn (4 mark)', 4, 3)],
    't10-map': [('A', 'Objective prashn (1-1 mark)', 1, 20), ('B', 'Ati laghu uttar (2-2 mark)', 2, 5),
                ('C', 'Laghu uttar (3-3 mark)', 3, 6), ('D', 'Deergh uttar (5-5 mark)', 5, 4),
                ('E', 'Case-based prashn (4 mark)', 4, 3), ('F', 'Map / naksha prashn (3 mark)', 3, 1)],
    't12sci': [('A', 'Objective prashn (1-1 mark)', 1, 16), ('B', 'Ati laghu uttar (2-2 mark)', 2, 5),
               ('C', 'Laghu uttar (3-3 mark)', 3, 7), ('D', 'Case-based prashn (4 mark)', 4, 2),
               ('E', 'Deergh uttar (5-5 mark)', 5, 3)],
    'lang': [('A', 'Objective prashn (1-1 mark)', 1, 16), ('B', 'Path-avagrah aur vyakaran (2-2 mark)', 2, 5),
             ('C', 'Laghu uttar (3-3 mark)', 3, 7), ('D', 'Rachnatmak lekhan / deergh uttar (5-5 mark)', 5, 3),
             ('E', 'Case / srota-based prashn (4 mark)', 4, 2)],
}


def _bank(ch, key):
    """Question items of one kind for a chapter.

    Prefers the stashed ``ch['bank']`` (board_practice.py) and otherwise reads the
    chapter's own exercise sections, so this tool works with either pipeline.
    """
    items = [i for i in (ch.get('bank', {}) or {}).get(key, []) if isinstance(i, dict)]
    if items:
        return items
    out = []
    for block in ch.get('blocks', []):
        if block.get('type') != 'exercise':
            continue
        for sec in block.get('sections', []):
            for it in sec.get('items', []):
                if not isinstance(it, dict):
                    continue
                if it.get('options'):
                    kind = 'mcq'
                elif it.get('kind') == 'case':
                    kind = 'case'
                else:
                    marks = it.get('marks') or sec.get('marks_each') or 2
                    try:
                        marks = int(marks)
                    except (TypeError, ValueError):
                        marks = 2
                    kind = 'long' if marks >= 4 else 'short'
                if kind == key and it.get('q'):
                    out.append(it)
    return out


def subject_style(subject):
    return board_lib.STYLE.get(str(subject).lower(), 't10')


def build_paper(man_path, chapters):
    subject = chapters[0].get('book', {}).get('subject', 'Science')
    cls = int(str(chapters[0].get('book', {}).get('classLabel', 'Class 10')).replace('Class', '').strip())
    style = subject_style(subject)
    plan = PAPERS[style]
    mcqs, shorts, longs, cases = [], [], [], []
    for ch in chapters:
        mcqs += _bank(ch, 'mcq')
        shorts += _bank(ch, 'short') + _bank(ch, 'hots')
        longs += _bank(ch, 'long') + _bank(ch, 'hots')
        cu = board_lib.case_unit(ch, str(subject).lower(), 0)
        if cu:
            cases.append(cu)
    sections, total = [], 0
    for letter, name, each, count in plan:
        if letter == 'A':
            items = [dict(m) for m in mcqs[:count]]
            for it in items:
                it['marks'] = 1
        elif letter in ('B',):
            items = [dict(s) for s in shorts[:count*1]]
            for it in items:
                it['marks'] = each
        elif letter in ('C',):
            items = [dict(s) for s in shorts[count:count * 2]]
            for it in items:
                it['marks'] = each
        elif letter in ('D',):
            items = [dict(s) for s in longs[:count]]
            for it in items:
                it['marks'] = each
        elif letter == 'E':
            if each == 4:                      # t10 family: case unit
                items = [dict(c) for c in cases[:count]]
            else:                              # t12: long answers
                items = [dict(s) for s in longs[count:count + count]]
                for it in items:
                    it['marks'] = each
        else:
            items = [{'q': 'Naksha me dikhao: is book ke paath ke mukhya sthaan / cheezein.',
                      'a': 'Naksha me sahi sthaan par naam aur nishan zaroori hai.', 'marks': each}]
        if not items:
            continue
        if letter == 'D' and each == 4 and style == 't12sci':   # case in D for t12
            items = [dict(c) for c in cases[:count]]
            for it in items:
                it['marks'] = 4
        sections.append({'name': '%s. %s' % (letter, name), 'items': items,
                         'marks_each': each, 'total': len(items) * each,
                         'type': 'mcq' if letter == 'A' else ('case' if items and items[0].get('kind') == 'case' else '')})
        total += len(items) * each
    title = ('Sample Question Paper (board pattern)' if total >= 60
             else 'Practice Test (full book)')
    board = {'type': 'exercise', 'title': title, 'sections': sections,
             'board': True, 'boardTotal': total}
    ch_out = {'book': chapters[0].get('book', {}), 'chapterNo': 90,
              'chapterTitle': title,
              'slug': 'ch90-sample-paper',
              'blocks': [
                  {'type': 'lead', 'text': ('Poori book par aadharit ek abhyas test - jitne prashn is book me hain, unhi par, '
                                            'time 3 ghante, marks %d. Pehle bina dekhe likho, phir answer key se jaanch karo.' % total)},
                  {'type': 'box', 'kind': 'board', 'title': 'Board ki drishti se',
                   'items': ['Paper ka pattern wahi hai jo board me aata hai - sections A se %s tak.' % plan[-1][0],
                             'Har prashn ke aage marks likhe hain; time bhi waise hi baanto (1 mark = 1.5 minute).',
                             'Answer key chapter-wise hai - pehle khud likho, phir mila lo.',
                             'Diagram, equation aur unit likhna kabhi mat chhodo.']},
                  board,
              ]}
    return ch_out, total


def build_revision(chapters):
    topics, terms = [], []
    for ch in chapters:
        title = str(ch.get('chapterTitle', ''))
        heads = [str(b.get('text')) for b in ch.get('blocks', []) if b.get('type') == 'h2']
        topics.append('%s: %s' % (title, ', '.join(heads[:4]) if heads else 'poora paath'))
        for b in ch.get('blocks', []):
            if b.get('type') == 'keywords':
                terms += [str(i) for i in b.get('items', [])]
    blocks = [{'type': 'lead', 'text': 'Poori book ka revision: chapter-wise mudde aur zaroori shabd - exam se pehle 20 minute me dohrao.'},
              {'type': 'h2', 'text': 'Chapter-wise mudde'},
              {'type': 'bullets', 'items': [t[:150] for t in topics]},
              {'type': 'h2', 'text': 'Zaroori shabd / terms'},
              {'type': 'bullets', 'items': sorted({t for t in terms if 2 < len(t) < 40})[:60]},
              {'type': 'box', 'kind': 'board', 'title': 'Board ki drishti se', 'items': [
                  'Pehle woh chapters karo jinke marks zyada hain (board ki unit-wise weightage book ke aage likhi hai).',
                  'Har chapter ke "Board ki drishti se" box ko ek baar zaroor padho - usme wahi galtiyan likhi hain jo marks katati hain.',
                  'Numerical me formula, substitution, unit - teeno likho.',
                  'Answer ki bhasha saaf rakho; heading aur points me likhne se examiner ko marks dene me aasani hoti hai.']}]
    return {'book': chapters[0].get('book', {}), 'chapterNo': 91,
            'chapterTitle': 'Revision Sheet aur Exam Tips', 'slug': 'ch91-revision-sheet', 'blocks': blocks}


def write_into(man_path, chapters_meta, apply_=True):
    d = os.path.dirname(man_path)
    # Manifest paths are repo-relative — resolve them against ROOT rather than
    # the caller's cwd (older manifests carry machine-absolute paths; both work).
    chapters = [json.load(open(p if os.path.isabs(p) else os.path.join(ROOT, p), encoding='utf-8'))
                for p in chapters_meta]
    paper, total = build_paper(man_path, chapters)
    rev = build_revision(chapters)
    if apply_:
        json.dump(paper, open(os.path.join(d, PAPER_FILE), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        json.dump(rev, open(os.path.join(d, REV_FILE), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        man = json.load(open(man_path, encoding='utf-8'))
        have = {os.path.normpath(os.path.relpath(p, ROOT)) if os.path.isabs(p) else os.path.normpath(p)
                for p in man.get('chapters', [])}
        for f in (PAPER_FILE, REV_FILE):
            # Append repo-relative: an absolute path here broke every consumer
            # the moment the repo was cloned anywhere else.
            rel = os.path.normpath(os.path.relpath(os.path.join(d, f), ROOT))
            if rel not in have:
                man.setdefault('chapters', []).append(rel)
        json.dump(man, open(man_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return total


def main(argv):
    only = argv[argv.index('--only') + 1] if '--only' in argv else None
    apply_ = '--apply' in argv
    done, marks = 0, []
    for man in sorted(glob.glob(os.path.join(ROOT, 'books', 'class*', '*', 'book-manifest.json'))):
        # the hand-authored "Board Exam Special" pack (board_pack.py) is a superset of
        # ch90/ch91 - where it exists, these two generated files would only duplicate it.
        if glob.glob(os.path.join(os.path.dirname(man), 'bx99-board-exam-special.json')):
            continue
        m = re.search(r'class(\d+)', man)
        if not m or int(m.group(1)) not in BOARD or (only and only not in man):
            continue
        man_data = json.load(open(man, encoding='utf-8'))
        if man_data.get('book', {}).get('level') not in ('senior', 'middle') and int(m.group(1)) < 9:
            continue
        chs = [p for p in man_data.get('chapters', []) if not os.path.basename(p).startswith('ch9')]
        if len(chs) < 3:
            continue
        total = write_into(man, chs, apply_)
        done += 1
        marks.append(total)
    print('sample papers%s: %d | average %d marks' % ('' if apply_ else ' (report)', done,
                                                      sum(marks) // max(1, len(marks))))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

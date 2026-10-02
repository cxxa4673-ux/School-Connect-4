#!/usr/bin/env python3
"""
board_layer.py — merge the board-exam packs into the generated chapters (9-12).

The generators write "school book" chapters.  This layer adds what a board
student needs, without touching the generator files:

  * a Board-focus box (unit marks, how the chapter is asked, a tip)
  * in-text questions spread through the chapter, answered on the spot
  * the mistakes that cost marks
  * a formula / reactions box
  * a one-look revision table
  * previous-year style questions with marks tags
  * an exercise rebuilt in board pattern - A objective (MCQ + assertion-reason),
    B very short (2), C short (3), D long (5), E case/source based (4)
    with a marking-scheme answer key

    python3 scripts/bookgen/board_layer.py --report            # coverage
    python3 scripts/bookgen/board_layer.py --apply             # write the JSON
    python3 scripts/bookgen/board_layer.py --apply --only class10
"""
import glob
import json
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

import boardkit as B                                               # noqa: E402
from board.gen_units import SUBJECT_MAP                            # noqa: E402

BOARD_DIRS = ('science', 'maths', 'sst', 'physics', 'chemistry', 'biology', 'english')


def packs():
    """-> {'class10/science': {'ch01-...': pack}} from every board module."""
    out = {}
    for path in sorted(glob.glob(os.path.join(HERE, 'board', 'class*.py'))):
        name = os.path.basename(path)[:-3]
        m = re.match(r'(class\d+)_(.+)', name)
        if not m:
            continue
        cls, subject = m.group(1), m.group(2).replace('_', '')
        mod = __import__('board.%s' % name, fromlist=['PACKS'])
        key = '%s/%s' % (cls, subject)
        out[key] = getattr(mod, 'PACKS', {})
    return out


def text_blocks(ch):
    return [b for b in ch['blocks'] if b.get('type') in ('lead', 'p')]


def insert_intext(ch, groups):
    """Place each in-text group after roughly the requested share of the prose.

    Groups never stack on top of each other: if two land on the same paragraph
    the later one slides forward to the next paragraph that is still free.
    """
    prose = text_blocks(ch)
    if not prose or not groups:
        return 0
    placed, used = 0, set()
    for g in sorted(groups, key=lambda x: -x.get('at', 0.5)):
        items = g.get('items') or []
        if not items:
            continue
        target = max(1, int(round(len(prose) * min(max(g.get('at', 0.5), 0.1), 0.95))))
        idx = min(target, len(prose)) - 1
        if idx in used:
            free = [i for i in range(idx + 1, len(prose)) if i not in used]
            if not free:
                free = [i for i in range(idx - 1, -1, -1) if i not in used]
            if not free:
                continue
            idx = free[0]
        used.add(idx)
        anchor = prose[idx]
        pos = ch['blocks'].index(anchor)
        ch['blocks'].insert(pos + 1, B.intext(items, g.get('title', 'Paath ke beech sawaal')))
        placed += 1
    return placed


def board_exercise(pack):
    """Board-pattern exercise: A objective, B 2-mark, C 3-mark, D 5-mark, E case."""
    q = pack.get('questions') or {}
    sections = []
    if q.get('mcq'):
        sections.append(('A. Vastunishth prashn (MCQ)', 1, 'mcq', [tuple(x) for x in q['mcq']]))
    if q.get('ar'):
        sections.append(('A. Assertion-Reason', 1, 'ar',
                         [(a[0], a[1], a[2], a[3] if len(a) > 3 else '') for a in q['ar']]))
    if q.get('vsa'):
        sections.append(('B. Ati laghu uttariya', 2, 'qa', [tuple(x) for x in q['vsa']]))
    if q.get('sa'):
        sections.append(('C. Laghu uttariya', 3, 'qa', [tuple(x) for x in q['sa']]))
    if q.get('la'):
        sections.append(('D. Deergh uttariya', 5, 'qa', [tuple(x) for x in q['la']]))
    if q.get('case'):
        cases = []
        for c in q['case']:
            title, passage, sub = c[0], c[1], c[2]
            cases.append(B.case_study(title, passage, sub, marks_total=sum(s[2] for s in sub)))
        sections.append(('E. Case / source adharit prashn', 4, 'case', cases))
    if not sections:
        return None
    return B.exercise_board(sections)


IMPERATIVE = re.compile(
    r'^(kaaran|socho|likho|likhkar|batao|bolo|jodo|karo|chuno|banao|dohrao|padho|charcha|'
    r'apne|khud|sanket|2-3|3-4|4-5|ek-do|kuchh|iसे|ise aaj)\b', re.I)
INSTRUCTION_TAIL = re.compile(
    r'(likho|batao|socho|karo|bolo|jodo|chuno|banao|dohrao|padho|likhkar|do)\.?$', re.I)


def usable_answer(a):
    """Would a printed book print this as an answer?

    The generators sometimes leave an instruction ("Kaaran ke saath likho -
    2-3 bindu do.") where an answer belongs; those must never reach the page.
    """
    a = a.strip()
    if not 18 <= len(a) <= 190:
        return False
    if IMPERATIVE.match(a) or INSTRUCTION_TAIL.search(a):
        return False
    if a.count(' ') < 3:                      # a one-word stub is not an answer
        return False
    return True


def answered_questions(ch):
    """Exercise questions of the chapter that carry a usable answer.

    Only answers a printed book can stand behind are taken: short, concrete
    ones.  \"Apne shabdon me likho: ...\" style answers keep the explanation and
    drop the empty instruction; anything that reads like an instruction is
    dropped (the chapter then falls back to the question-only boxes).
    """
    FILLER = ('apne shabdon me likho', 'apne shabdon mein likho', 'apne shabdon me',
              'khud likho', 'socho aur likho', 'apne anubhav ke anusaar likho')
    out, seen = [], set()
    for b in ch.get('blocks', []):
        if b.get('type') != 'exercise':
            continue
        for sec in b.get('sections', []):
            if sec.get('type') == 'mcq':
                continue
            for it in sec.get('items', []):
                if not (isinstance(it, dict) and it.get('q') and it.get('a')):
                    continue
                a = str(it['a']).strip()
                low = a.lower()
                for f in FILLER:
                    if low.startswith(f):
                        a = a[len(f):].lstrip(' :\u2014-').strip()
                        break
                if not usable_answer(a) or a in seen:
                    continue
                seen.add(a)
                out.append({'q': it['q'], 'a': a})
    return out


def spread(qa, ats, per=1):
    """Cut the answered questions into NCERT-style in-text groups."""
    groups, i = [], 0
    for at in ats:
        chunk = qa[i:i + per]
        i += per
        if chunk:
            groups.append({'at': at, 'title': INTEXT_TITLES[len(groups) % len(INTEXT_TITLES)],
                           'items': [(x['q'], x['a']) for x in chunk]})
    return groups


INTEXT_TITLES = ('Bich me socho', 'Yahan ruk kar socho', 'Aage badhne se pehle',
                 'Ek baar khud se poochho', 'Ab parakh lo')


def pick_questions(qa, want):
    """Spread the picks over the exercise instead of taking the first few."""
    if len(qa) <= want:
        return qa
    step = len(qa) / float(want)
    picks = []
    for i in range(want):
        idx = min(len(qa) - 1, int(round(i * step)))
        while any(p is qa[idx] for p in picks) and idx + 1 < len(qa):
            idx += 1
        picks.append(qa[idx])
    return picks


def generic_pack(ch, subject, school=False):
    """Framing for a chapter that has no hand-written pack yet.

    Nothing is invented.  The in-text questions are the chapter's own exercise
    questions (with the book's own answers) moved up into the reading flow, the
    way NCERT prints them; the board box (classes 9-12 only) states the official
    paper structure from gen_units.py.
    """
    info = SUBJECT_MAP.get(subject)
    if not info and not school:
        return {}
    pack = {}
    if info:
        pack['focus'] = {
            'unit': 'Board paper: %s' % info['paper'],
            'marks': 'Paper ka dhancha: %s' % '; '.join(info['sections']),
            'asked': info['asked'],
            'tip': info['tip'],
        }
        ats = (0.30, 0.55, 0.80)
    else:
        ats = (0.25, 0.5, 0.75)
    qa = answered_questions(ch)
    # keep at least two questions in the end-of-chapter exercise
    want = min(3, max(0, len(qa) - 2))
    if want:
        take = pick_questions(qa, want)
        pack['intext'] = spread(take, ats)
        pack['drop'] = [x['q'] for x in take]
    return pack


def mcq_items(ch):
    """MCQs of the chapter as (question-with-options, correct option)."""
    out = []
    for b in ch.get('blocks', []):
        if b.get('type') != 'exercise':
            continue
        for sec in b.get('sections', []):
            if sec.get('type') != 'mcq':
                continue
            for it in sec.get('items', []):
                if not isinstance(it, dict) or not it.get('q'):
                    continue
                opts = [str(o) for o in it.get('options', [])]
                idx = it.get('answer')
                if not isinstance(idx, int) or not 0 <= idx < len(opts):
                    continue
                letters = 'abcdefgh'
                labelled = '  '.join('(%s) %s' % (letters[i], o) for i, o in enumerate(opts))
                out.append({'q': '%s   %s' % (it['q'].rstrip(), labelled),
                            'a': '%s' % opts[idx], 'raw': it['q']})
    return out


def fallback_pack(ch):
    """In-text questions for a chapter whose exercise has no answered short
    questions (mostly the junior classes): the chapter's own \"socho aur batao\"
    questions move up into the reading flow, plus two self-check MCQs - both are
    the book's own material, nothing is invented.
    """
    pack = {'intext': [], 'drop': []}
    ats = (0.30, 0.62, 0.85)
    # 1) the chapter's own thinking questions, split through the chapter
    box = next((b for b in ch.get('blocks', []) if b.get('type') == 'qbox'), None)
    thought = list(box.get('items', [])) if box else []
    if len(thought) >= 2:
        take = thought[:3]
        if len(take) >= 3:
            pack['intext'].extend([
                {'at': ats[0], 'title': 'Socho aur batao', 'items': [(q, '') for q in take[:1]]},
                {'at': ats[2], 'title': 'Socho aur batao', 'items': [(q, '') for q in take[1:3]]},
            ])
        else:
            pack['intext'].append({'at': ats[1], 'title': 'Socho aur batao',
                                   'items': [(q, '') for q in take]})
        box['items'] = thought[len(take):]
        if not box['items']:
            ch['blocks'] = [b for b in ch['blocks'] if b is not box]
    # 2) two MCQs from the exercise become a quick self-check while reading
    mcq = pick_questions(mcq_items(ch), 2) if len(mcq_items(ch)) >= 3 else []
    if mcq:
        pack['intext'].append({'at': ats[1], 'title': 'Turant parakho (MCQ)',
                               'items': [(x['q'], x['a']) for x in mcq]})
        pack['drop'] = [x['raw'] for x in mcq]
    if not pack['intext']:
        return {}
    return pack


def marks_of(section):
    m = section.get('marks')
    if isinstance(m, int):
        return m
    for part in str(section.get('name', '')).split():
        if part.isdigit():
            return int(part)
    return 2


def case_passage(ch):
    """The chapter's own data/activity used as a case-study passage (Section E)."""
    best = None
    for b in ch.get('blocks', []):
        if b.get('type') == 'box' and b.get('kind') in ('activity', 'example', 'fact', 'info'):
            text = str(b.get('text') or '')
        elif b.get('type') == 'table' and b.get('rows'):
            text = ' | '.join(str(c) for c in b['rows'][0])
        else:
            continue
        if len(text) >= 90:
            score = len(text)
            if best is None or score > best[0]:
                best = (score, text)
    if not best:
        return ''
    text = best[1]
    cut = text[:400]
    if len(text) > 400:
        cut = cut.rsplit('. ', 1)[0] + '.'
    return cut.strip()


def board_style_exercise(ch, subject):
    """Rebuild a senior-class chapter's exercise in the board pattern.

    The questions and answers stay the chapter's own; they are only sorted into
    the CBSE sections A-E (objective, 2-mark, 3-mark, 5-mark, case based) with
    the mark for each question printed, and a marking-scheme answer key.
    """
    ex = next((b for b in ch.get('blocks', []) if b.get('type') == 'exercise'), None)
    if not ex:
        return None
    mcq, qa = [], []
    for sec in ex.get('sections', []):
        for it in sec.get('items', []):
            if not isinstance(it, dict):
                continue
            if sec.get('type') == 'mcq' and isinstance(it.get('answer'), int):
                mcq.append(dict(it))
            elif it.get('a'):
                qa.append(dict(it))
    if len(mcq) + len(qa) < 5:
        return None
    sections = []
    if mcq:
        sections.append(('A. Vastunishth prashn (MCQ)', 1, 'mcq',
                         [(x['q'], x.get('options', []), x['answer']) for x in mcq]))
    # case-based question first: its data comes from the chapter itself
    passage = case_passage(ch)
    if passage and len(qa) >= 4:
        take = [qa.pop(), qa.pop()]
        cases = [B.case_study('Case adharit prashn',
                              passage + '  (Yeh ansh is adhyay se liya gaya hai.)',
                              [(x['q'], x['a'], 2) for x in take], marks_total=4)]
        sections.append(('E. Case / source adharit prashn', 4, 'case', cases))
    by_marks = {2: [], 3: [], 5: []}
    for x in qa:
        n = math.ceil(len(str(x.get('a', ''))) / 140.0)          # ~35 words = 2 marks
        by_marks[2 if n <= 2 else 3 if n <= 3 else 5].append(x)
    for marks, name in ((2, 'B. Ati laghu uttariya'), (3, 'C. Laghu uttariya'),
                        (5, 'D. Deergh uttariya')):
        if by_marks[marks]:
            sections.append((name, marks, 'qa', [(x['q'], str(x['a']), marks) for x in by_marks[marks]]))
    if len(sections) < 2:
        return None
    return B.exercise_board(sections)


def apply_pack(ch, pack):
    """-> list of what was added."""
    added = []
    blocks = ch['blocks']
    # 1) board focus right after the opening lead
    if pack.get('focus'):
        f = pack['focus']
        blk = B.boardfocus(f.get('unit', ''), f.get('marks', ''), f.get('asked', ''), f.get('tip', ''))
        idx = 0
        for i, b in enumerate(blocks):
            if b.get('type') == 'lead':
                idx = i + 1
                break
        blocks.insert(idx, blk)
        added.append('focus')
    # 2) in-text questions inside the chapter
    for i, g in enumerate(pack.get('intext') or []):
        g.setdefault('title', INTEXT_TITLES[i % len(INTEXT_TITLES)])
    if pack.get('intext'):
        n = insert_intext(ch, pack['intext'])
        if n:
            added.append('intext x%d' % n)
    # 2b) questions moved into the chapter leave the exercise
    for q in pack.get('drop', []):
        for b in blocks:
            if b.get('type') != 'exercise':
                continue
            for sec in b.get('sections', []):
                sec['items'] = [it for it in sec.get('items', [])
                                if not (isinstance(it, dict) and it.get('q') == q)]
    # 3) board-pattern exercise replaces the old one
    ex = board_exercise(pack)
    if ex is None and pack.get('_board_auto'):
        ex = board_style_exercise(ch, pack.get('_subject', ''))
    if ex:
        for i, b in enumerate(blocks):
            if b.get('type') == 'exercise':
                blocks[i] = ex
                break
        else:
            blocks.append(ex)
        added.append('exercise')
    # 4) mistakes / formula / revision / pyq just before the exercise
    tail = [b for b in (B.mistakes(pack['mistakes']) if pack.get('mistakes') else None,
                        B.formula(pack['formula']) if pack.get('formula') else None,
                        B.revision(pack['revision']) if pack.get('revision') else None,
                        B.pyq(pack['pyq']) if pack.get('pyq') else None) if b]
    if tail:
        idx = next((i for i, b in enumerate(blocks) if b.get('type') == 'exercise'), len(blocks))
        blocks[idx:idx] = tail
        added.append('+%d blocks' % len(tail))
    return added


def main(argv):
    only = argv[argv.index('--only') + 1] if '--only' in argv else None
    apply_ = '--apply' in argv
    allp = packs()
    done = missing = generic = fallback = 0
    for cls in ['class%d' % n for n in range(1, 13)]:
        if only and only != cls:
            continue
        for man in sorted(glob.glob(os.path.join(ROOT, 'books', cls, '*', 'book-manifest.json'))):
            group = os.path.basename(os.path.dirname(man))
            key = '%s/%s' % (cls, group)
            table = allp.get(key) or allp.get('%s/%s' % (cls, group.replace('-', ''))) or {}
            school = key not in SUBJECT_MAP
            if not table and not school and key not in SUBJECT_MAP:
                continue
            data = json.load(open(man, encoding='utf-8'))
            for path in data.get('chapters', []):
                # Repo-relative manifest paths resolve against ROOT, not cwd.
                path = path if os.path.isabs(path) else os.path.join(ROOT, path)
                slug = os.path.basename(path)[:-5]
                ch = json.load(open(path, encoding='utf-8'))
                if ch.get('board_layer'):          # already framed in an earlier run
                    done += 1
                    continue
                pack = table.get(slug)
                if not pack:
                    pack = generic_pack(ch, key, school=school)
                    if pack and not school:
                        pack['_board_auto'] = True
                        pack['_subject'] = key
                    if not (pack or {}).get('intext'):
                        alt = fallback_pack(ch)
                        if alt.get('intext'):
                            pack = dict(pack or {}, **alt)
                            fallback += 1
                    if pack:
                        generic += 1
                if not pack:
                    missing += 1
                    continue
                adds = apply_pack(ch, pack)
                ch['board_layer'] = True
                if apply_:
                    json.dump(ch, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
                done += 1
                if '--report' in argv or not apply_:
                    print('%-10s %-22s %-30s %s' % (cls, group, slug[:30], ', '.join(adds)))
    print('chapters framed: %d (auto: %d, junior in-text fallback: %d) | without any pack: %d'
          % (done, generic, fallback, missing))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

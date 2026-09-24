#!/usr/bin/env python3
"""
boardkit.py — helpers that build *board-exam* blocks for classes 9-12.

A board-oriented chapter is not just "more text": it carries the things a
student preparing for the board actually uses -

  boardfocus  what the chapter is worth (unit marks, question types seen)
  intext      NCERT-style in-text questions placed *inside* the chapter,
              answered right there (revision while reading)
  pyq         questions in the pattern the board asks, with the marks tag
  mistakes    the mistakes that cost marks every year
  formula     the formulas / reactions / definitions that must be memorised
  revision    a one-look revision table before the exam
  exercise    board-pattern sections: A objective (MCQ + assertion-reason),
              B very short (2), C short (3), D long (5), E case/source based (4)
  answers     marking-scheme style key: value points with (1) (1) (2) marks

Content packs live in scripts/bookgen/board/<class>_<subject>.py and are merged
into the generated chapter JSON by board_layer.py.
"""


# --------------------------------------------------------------------------
# block builders
# --------------------------------------------------------------------------
def boardfocus(unit, marks, asked, tip):
    """'Unit: Chemical Substances - 25 marks; asked as 1 MCQ + one 5-mark...'"""
    return {'type': 'boardfocus', 'title': 'Board ki nazar me ye adhyay',
            'unit': unit, 'marks': marks, 'asked': asked, 'tip': tip}


def intext(items, title='Paath ke beech sawaal'):
    """In-text questions, answered in place (NCERT style).

    items = [(question, answer), ...]  or  [{'q':..., 'a':...}]
    """
    out = []
    for it in items:
        if isinstance(it, dict):
            out.append({'q': it.get('q', ''), 'a': it.get('a', '')})
        else:
            out.append({'q': it[0], 'a': it[1]})
    return {'type': 'intext', 'title': title, 'items': out}


def pyq(items, title='Board me aise poochha jaata hai'):
    """Previous-year style questions with a marks tag.

    items = [(question, answer, marks), ...]
    """
    out = []
    for it in items:
        if isinstance(it, dict):
            out.append(it)
        else:
            q, a, m = (list(it) + [1, 2, 3])[:3] if len(it) < 3 else it
            out.append({'q': q, 'a': a, 'marks': m})
    return {'type': 'pyq', 'title': title, 'items': out}


def mistakes(items, title='Yahan galti hoti hai'):
    return {'type': 'mistakes', 'title': title, 'items': list(items)}


def formula(items, title='Yaad rakhne wale sutra'):
    return {'type': 'formula', 'title': title, 'items': list(items)}


def revision(rows, title='Ek nazar me (revision)'):
    return {'type': 'revision', 'title': title, 'head': ['Bindu', 'Yaad rakhne wali baat'],
            'rows': [list(r) for r in rows]}


def case_study(title, passage, sub, marks_total=4):
    """A case/source-based question (Section E). sub = [(q, a, marks), ...]"""
    return {'type': 'case', 'title': title, 'passage': passage,
            'sub': [{'q': s[0], 'a': s[1], 'marks': s[2] if len(s) > 2 else 1} for s in sub],
            'marks': marks_total}


def exercise_board(sections):
    """sections = [(name, marks, kind, items), ...] — kind in mcq / ar / qa / case."""
    out = []
    for name, marks, kind, items in sections:
        sec = {'name': name, 'marks': marks, 'type': kind if kind in ('mcq', 'ar', 'case') else 'qa'}
        if kind == 'mcq':
            sec['items'] = [{'q': q, 'options': list(o), 'answer': a} for q, o, a in items]
        elif kind == 'ar':
            sec['items'] = [{'q': a1, 'reason': r1, 'answer': ans, 'why': why}
                            for a1, r1, ans, why in items]
        elif kind == 'case':
            sec['items'] = items                      # already case_study blocks
        else:
            sec['items'] = [{'q': q, 'a': a, 'marks': m} for q, a, m in items]
        out.append(sec)
    return {'type': 'exercise', 'title': 'Abhyas (board pattern)', 'board': True, 'sections': out}


# --------------------------------------------------------------------------
# standard assertion-reason options (CBSE prints the same four every time)
# --------------------------------------------------------------------------
AR_OPTIONS = [
    'Dono assertion aur reason sahi hain, aur reason assertion ki sahi vyakhya hai.',
    'Dono sahi hain, par reason assertion ki sahi vyakhya nahi hai.',
    'Assertion sahi hai, par reason galat hai.',
    'Assertion galat hai, par reason sahi hai.',
]


def pack_questions(pack):
    """Turn a content pack dict into the blocks a chapter gets.

    pack keys (all optional): focus, intext, pyq, mistakes, formula, revision,
    questions = {'mcq': [...], 'ar': [...], 'vsa': [...], 'sa': [...],
                 'la': [...], 'case': [...]}
    """
    blocks = []
    if pack.get('focus'):
        f = pack['focus']
        blocks.append(boardfocus(f.get('unit', ''), f.get('marks', ''),
                                 f.get('asked', ''), f.get('tip', '')))
    if pack.get('mistakes'):
        blocks.append(mistakes(pack['mistakes']))
    if pack.get('formula'):
        blocks.append(formula(pack['formula']))
    if pack.get('revision'):
        blocks.append(revision(pack['revision']))
    if pack.get('pyq'):
        blocks.append(pyq(pack['pyq']))
    return blocks

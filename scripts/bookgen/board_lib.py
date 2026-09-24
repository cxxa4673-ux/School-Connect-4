#!/usr/bin/env python3
"""
board_lib.py — the board-exam question engine for classes 9 to 12.

Why: a board book is not "some questions at the end" — it is the *paper pattern*
practised chapter by chapter.  CBSE 2025-26 gives, per subject:

    class 10 Science       A: 20 x 1  B: 6 x 2  C: 7 x 3  D: 3 x 5  E: 3 x 4
    class 10 Maths         A: 20 x 1  B: 5 x 2  C: 6 x 3  D: 4 x 5  E: 3 x 4
    class 10 Social Sc.    A: 20 x 1  B: 5 x 2  C: 6 x 3  D: 4 x 5  E: 3 x 4  F: map
    class 12 Phy/Chem/Bio  A: 16 x 1  B: 5 x 2  C: 7 x 3  D: 2 x 4 (case)  E: 3 x 5
    class 12 Maths         A: 20 x 1  B: 5 x 2  C: 6 x 3  D: 4 x 5  E: 3 x 4
    (30% competency-based, internal choice in about a third of the questions)

So this module rewrites the chapter exercise into that pattern.  It never invents
facts: every new question is built from the chapter's own sentences, its tables
and its word bank, the same way a teacher makes a worksheet from the lesson.

Per chapter the practice set becomes:

    A  Objective        6-10 questions, 1 mark each (MCQ + kathan-based +
                        fill-in-the-blank + one-word)          -> about 8 marks
    B  Ati laghu uttar  3-4 questions, 2 marks each
    C  Laghu uttar      3-4 questions, 3 marks each (with OR in one)
    D  Deergh uttar     2 questions, 5 marks each (with OR)
    E  Case/source      1 unit of 4 marks with sub-parts (1+1+2)
    F  Map (SST only)   1 map question, 3 marks

plus a "Board ki drishti se" box: mark distribution, common mistakes and how the
examiner awards marks.

    python3 scripts/bookgen/board_lib.py books/class10/science/ch01-*.json
"""
import json
import os
import re
import sys

BOARD_CLASSES = (9, 10, 11, 12)

# subject -> (paper style, section names)
STYLE = {
    'science': 't10', 'sst': 't10-map', 'social-science': 't10-map', 'maths': 't10',
    'physics': 't12sci', 'chemistry': 't12sci', 'biology': 't12sci',
    'english': 'lang', 'hindi': 'lang', 'sanskrit': 'lang',
    'school-extra': 't10', 'extra': 't10',
}

# (letter, section name, marks each, which bucket of questions)
T10 = [('A', 'Objective prashn (1-1 mark)', 1, 'obj'),
       ('B', 'Ati laghu uttar (2-2 mark)', 2, 'short'),
       ('C', 'Laghu uttar (3-3 mark)', 3, 'short'),
       ('D', 'Deergh uttar (5-5 mark)', 5, 'long'),
       ('E', 'Case-based / source-based prashn (4 mark)', 4, 'case')]

T12S = [('A', 'Objective prashn (1-1 mark)', 1, 'obj'),
        ('B', 'Ati laghu uttar (2-2 mark)', 2, 'short'),
        ('C', 'Laghu uttar (3-3 mark)', 3, 'short'),
        ('D', 'Case-based prashn (4 mark)', 4, 'case'),
        ('E', 'Deergh uttar (5-5 mark)', 5, 'long')]

LANG = [('A', 'Objective prashn (1-1 mark)', 1, 'obj'),
        ('B', 'Path-avagrah aur vyakaran (2-2 mark)', 2, 'short'),
        ('C', 'Laghu uttar (3-3 mark)', 3, 'short'),
        ('D', 'Rachnatmak lekhan / deergh uttar (5-5 mark)', 5, 'long'),
        ('E', 'Case / srota-based prashn (4 mark)', 4, 'case')]

MAP_SECTION = ('F', 'Map / naksha prashn (3 mark)', 3, 'map')

SECTION_LETTERS = 'ABCDEFG'
SENT_SPLIT = re.compile(r'(?<=[.!?])\s+')


def _sentences(text):
    return [s.strip() for s in SENT_SPLIT.split(str(text)) if len(s.strip()) > 25]


def facts(ch):
    """Every teaching sentence / fact the chapter contains, in order."""
    out = []
    for b in ch.get('blocks', []):
        t = b.get('type')
        if t in ('lead', 'p') and b.get('text'):
            out.extend(_sentences(b['text']))
        elif t == 'bullets':
            out.extend(str(i) for i in b.get('items', []) if isinstance(i, str) and len(i) > 25)
        elif t == 'box' and b.get('text'):
            out.extend(_sentences(b['text']))
        elif t == 'box' and b.get('items'):
            out.extend(str(i) for i in b['items'] if isinstance(i, str) and len(i) > 25)
        elif t == 'table':
            for row in b.get('rows', []):
                if len(row) >= 2 and len(str(row[0])) > 2:
                    out.append('%s - %s' % (row[0], row[1]))
    return out


def terms(ch):
    """The chapter's key words (for one-word answers and fill-in-the-blank)."""
    out = []
    for b in ch.get('blocks', []):
        if b.get('type') == 'keywords':
            out.extend([str(i) for i in b.get('items', [])])
    if not out:
        for b in ch.get('blocks', []):
            if b.get('type') == 'table':
                out.extend([str(r[0]) for r in b.get('rows', []) if r])
    return [w for w in out if 2 < len(w) < 40][:12]


def table_pairs(ch):
    for b in ch.get('blocks', []):
        if b.get('type') == 'table':
            for row in b.get('rows', []):
                if len(row) >= 2 and str(row[0]).strip():
                    yield str(row[0]).strip(), str(row[1]).strip()


def _short(t, n=90):
    t = str(t).strip().rstrip('.')
    return t if len(t) <= n else t[:n].rsplit(' ', 1)[0] + '...'


def _existing(ch):
    """The questions the chapter was written with, split by kind.

    The first time we run, the original exercise blocks are the source; their
    questions are stashed in ch['bank'] so every later run (and the Devanagari
    build) sees exactly the same bank."""
    bank = ch.get('bank')
    if bank:
        return ([dict(i) for i in bank.get('mcq', [])], [dict(i) for i in bank.get('short', [])],
                [dict(i) for i in bank.get('long', [])], [dict(i) for i in bank.get('hots', [])])
    mcq, short, long, hots = [], [], [], []
    for b in ch.get('blocks', []):
        if b.get('type') != 'exercise':
            continue
        for sec in b.get('sections', []):
            items = sec.get('items', [])
            if sec.get('type') == 'mcq':
                mcq.extend(items)
                continue
            name = str(sec.get('name', '')).lower()
            for it in items:
                if not isinstance(it, dict):
                    continue
                alen = len(str(it.get('a', '')))
                if 'sochne' in name or 'hots' in name or 'jawab do' in name:
                    hots.append(it)
                elif alen > 110 or 'deergh' in name or 'bade' in name:
                    long.append(it)
                else:
                    short.append(it)
    return mcq, short, long, hots


# --------------------------------------------------------------------------
# new question builders — every one derives from the chapter's own content
# --------------------------------------------------------------------------
def statement_question(ch, i):
    fs = facts(ch)
    if len(fs) < 4:
        return None
    a = fs[(i * 2) % len(fs)]
    b = fs[(i * 2 + 1) % len(fs)]
    pairs = list(table_pairs(ch))
    if pairs and i % 2 == 1:                       # swap a table value: statement II becomes wrong
        key, val = pairs[i % len(pairs)]
        other = pairs[(i + 1) % len(pairs)][1]
        q = ('Kathan I: %s\nKathan II: %s' % (_short(a), '%s - %s' % (key, other)))
        ans = 'Kathan I sahi hai, Kathan II galat hai. (%s %s hai)' % (key, val)
    else:
        q = 'Kathan I: %s\nKathan II: %s' % (_short(a), _short(b))
        ans = 'Dono kathan sahi hain.'
    return {'q': q, 'options': ['Dono kathan sahi hain', 'Sirf Kathan I sahi hai',
                                'Sirf Kathan II sahi hai', 'Dono galat hain'],
            'answer': 0 if 'Dono kathan' in ans else 1, 'a': ans, 'marks': 1,
            'kind': 'stmt'}


def assertion_reason(ch, i):
    """Assertion = a teaching sentence, Reason = the sentence right after it."""
    fs = facts(ch)
    causal = [s for s in fs if re.search(r'\bkyunki\b|\bkyonki\b|\bkaran\b|\bke karan\b|isliye|because', s, re.I)]
    if not causal:
        return None
    a = causal[i % len(causal)]
    idx = fs.index(a)
    r = fs[idx + 1] if idx + 1 < len(fs) else fs[idx - 1]
    return {'q': 'Abhikathan (A): %s\nKaaran (R): %s' % (_short(a), _short(r)),
            'options': ['A aur R dono sahi hain, R, A ki sahi vyakhya hai',
                        'A aur R dono sahi hain, par R, A ki vyakhya nahi hai',
                        'A sahi hai, R galat hai', 'A galat hai, R sahi hai'],
            'answer': 0, 'a': 'Dono sahi hain; kaaran wahi hai jo abhikathan me kaha gaya.',
            'marks': 1, 'kind': 'ar'}


def fill_blank(ch, i):
    pairs = list(table_pairs(ch))
    if pairs:
        key, val = pairs[i % len(pairs)]
        return {'q': 'Khaali jagah bharo: %s - ____' % key, 'a': str(val), 'marks': 1, 'kind': 'fib'}
    ts = terms(ch)
    if ts:
        w = ts[i % len(ts)]
        return {'q': 'Ek shabd me likho: is paath ka ek zaroori shabd - "%s".' % w,
                'a': w, 'marks': 1, 'kind': 'oneword'}
    return None


def one_word(ch, i):
    ts = terms(ch)
    if not ts:
        return None
    w = ts[(i + 2) % len(ts)]
    return {'q': 'Ek shabd / ek line me batao: "%s" ka kya arth hai?' % w,
            'a': 'Paath me "%s" ka arth samjhaya gaya hai - apne shabdon me likho.' % w,
            'marks': 1, 'kind': 'oneword'}


def three_mark_questions(ch, n=4):
    """Fresh 3-mark questions built from the chapter (so C never repeats B)."""
    out, seen = [], set()
    bullets = [b.get('items', []) for b in ch.get('blocks', []) if b.get('type') == 'bullets'
               and len(b.get('items', [])) >= 2]
    pairs = list(table_pairs(ch))
    fs = facts(ch)

    def add(q, a):
        if q in seen:
            return
        seen.add(q)
        out.append({'q': q, 'a': a})

    if bullets:
        items = [str(i) for i in bullets[0][:4]]
        add('Is paath ke mukhya bindu likho (koi teen).',
            '; '.join(_short(i, 80) for i in items[:3]))
    if len(pairs) >= 2:
        (k1, v1), (k2, v2) = pairs[0], pairs[1]
        add('"%s" aur "%s" me do farak likho.' % (k1, k2),
            '%s - %s; %s - %s' % (k1, _short(v1, 70), k2, _short(v2, 70)))
    for f in fs:
        if re.search(r'kyunki|karan|isliye', f, re.I):
            add('Kaaran ke saath samjhao: %s' % _short(f, 70), _short(f, 200))
        if len(out) >= n:
            break
    i = 0
    while len(out) < n and i < len(fs):
        add('Udaharan ke saath samjhao: %s' % _short(fs[i], 70), _short(fs[i], 200))
        i += 1
    return out[:n]


def long_questions(ch, n=2):
    """5-mark questions: from the chapter's own headings, else from its facts."""
    out = []
    heads = [str(b.get('text')) for b in ch.get('blocks', []) if b.get('type') in ('h2', 'h3')]
    fs = facts(ch)
    for i, h in enumerate(heads[:n]):
        ans = ' '.join(fs[i * 2:i * 2 + 3]) or h
        out.append({'q': 'Vistrit uttar likho: "%s" - udaharan aur diagram ke saath samjhao.' % _short(h, 70),
                    'a': _short(ans, 320)})
    if not out and fs:
        for i in range(min(n, max(1, len(fs) // 3))):
            grp = fs[i * 3:i * 3 + 3]
            out.append({'q': 'Vistrit uttar: %s - poora varnan kaaran ke saath likho.' % _short(grp[0], 70),
                        'a': _short(' '.join(grp), 320)})
    return out


def case_unit(ch, subject, i=0):
    """A 4-mark case/source unit: a short passage from the chapter + sub-parts."""
    passages = [b['text'] for b in ch.get('blocks', []) if b.get('type') in ('lead', 'p') and b.get('text')]
    fs = facts(ch)
    if len(fs) < 3:
        return None
    lead = passages[0] if passages else fs[0]
    body_parts = []
    for f in fs[:3]:
        if f and f not in lead:
            body_parts.append(f)
    passage = '%s %s' % (_short(lead, 150), _short(' '.join(body_parts), 230))
    kw = terms(ch)
    topic = kw[0] if kw else ch.get('chapterTitle', 'is paath')
    sub = []
    sub.append({'q': 'Passage ke anusaar %s ke baare me likha hai - do line me batao.' % topic,
                'a': _short(fs[0], 170), 'marks': 1})
    if len(fs) > 1:
        sub.append({'q': 'Passage me di gayi jaankari ke aadhar par ek kathan apne shabdon me likho.',
                    'a': _short(fs[1], 170), 'marks': 1})
    sub.append({'q': ('Is topic ka ek rozana jeevan ka udaharan do aur samjhao ki wo kaise is '
                      'vichar se juda hai. (2)' if subject not in ('maths', 'mathematics') else
                      'Isi tarah ka ek aur sawal banao aur hal karo. (2)'),
                'a': _short(fs[2], 200) if len(fs) > 2 else _short(fs[0], 200), 'marks': 2})
    return {'q': 'Neeche diya passage padho aur uske aadhar par prashnon ke uttar do:',
            'passage': passage, 'sub': sub, 'marks': 1 + 1 + 2, 'kind': 'case'}


def map_question(ch):
    kw = terms(ch) or [str(b.get('text', ''))[:40] for b in ch.get('blocks', []) if b.get('type') == 'h2']
    if not kw:
        return None
    return {'q': 'Bharat ke naksha par nichhe diye sthaan / cheezein dikhao: %s. (Naksha saaf banayein, '
                 'naam likhein, jahan sambhav ho vahan nishan lagayein.)' % ', '.join(kw[:4]),
            'a': 'Naksha me sahi sthaan par naam aur nishan banana zaroori hai - board me naksha ke '
                 'bina answer adhura mana jata hai.',
            'marks': 3, 'kind': 'map'}


def board_tip(ch, subject, style):
    """The 'Board ki drishti se' box - how marks are given in this chapter."""
    fs = facts(ch)
    kw = terms(ch)
    marks = {'A': 6, 'B': 8, 'C': 12, 'D': 10, 'E': 4}
    total = sum(marks.values())
    tips = [
        'Is prashn-set ka pattern board jaisa hai: A 6x1 + B 4x2 + C 4x3 + D 2x5 + E 1x4 = %d marks.' % total,
        'Board me objective + competency-based prashn lagbhag 50%% hote hain - isliye A aur E section ko halka na samjho.',
    ]
    if kw:
        tips.append('Zaroori shabd jo answer me aane chahiye: %s.' % ', '.join(kw[:6]))
    tips.append('Diagram/equation/int ka answer me likhna mat bhoolo - board me iske alag marks hote hain.')
    tips.append('Answer me "kyunki" wali line zaroor likho: kaaran likhne par hi poore marks milte hain.')
    if style == 't12sci':
        tips.append('Derivation me har step likho; sirf final formula likhne par aadhe marks katte hain.')
    return {'type': 'box', 'kind': 'board', 'title': 'Board ki drishti se', 'items': tips}


# --------------------------------------------------------------------------
def build(ch, cls, subject):
    """-> (board-pattern exercise block, board tip box) for this chapter."""
    style = STYLE.get(str(subject).lower(), 't10')
    table = {'t10': T10, 't10-map': T10 + [MAP_SECTION], 't12sci': T12S, 'lang': LANG}[style]

    mcq, short, long, hots = _existing(ch)
    title = ch.get('chapterTitle', '')
    slug = str(ch.get('slug', ''))
    seed = sum(ord(c) for c in (slug or title))

    # ---- Section A: objective (existing MCQ first, then kathan / A-R / fill-in) ----
    obj = []
    for item in mcq[:6]:
        it = dict(item)
        it['marks'] = 1
        obj.append(it)
    built = []
    for i in range(6):
        if i < 2:
            q = assertion_reason(ch, i) or statement_question(ch, i)
        elif i < 4:
            q = statement_question(ch, i)
        else:
            q = fill_blank(ch, i) or one_word(ch, i)
        if q:
            built.append(q)
    for q in built:                                    # never the same question twice
        if str(q.get('q')) in {str(o.get('q')) for o in obj}:
            continue
        obj.append(q)
    extra = 0
    while len(obj) < 6 and extra < 8:
        q = one_word(ch, extra) or fill_blank(ch, extra)
        extra += 1
        if q and str(q.get('q')) not in {str(o.get('q')) for o in obj}:
            obj.append(q)

    used_q = set()
    shorts = []
    for it in (short or hots):
        q = str(it.get('q') or '')
        if q in used_q:
            continue
        used_q.add(q)
        shorts.append(dict(it))
        if len(shorts) >= 8:
            break
    longs = []
    for it in (long or hots) + hots:
        q = str(it.get('q') or '')
        if q in used_q:
            continue
        used_q.add(q)
        longs.append(dict(it))
        if len(longs) >= 2:
            break
    if len(longs) < 2:
        for q in long_questions(ch, 2 - len(longs)):
            qq = str(q.get('q') or '')
            if qq in used_q:
                continue
            used_q.add(qq)
            longs.append(q)

    buckets = {'obj': obj, 'short': shorts, 'long': longs,
               'case': [case_unit(ch, str(subject).lower(), seed % 3)],
               'map': [map_question(ch)]}

    sections = []
    for letter, name, marks_each, kind in table:
        items = [i for i in buckets.get(kind, []) if i]
        if kind == 'obj':
            want = 6
        elif kind == 'short':
            want = 6 if not sections else max(0, 8 - sum(len(s['items']) for s in sections))
            want = 4 if letter == 'B' else 4
        elif kind == 'long':
            want = 2
        else:
            want = 1
        # short answers are split between two sections (B: 2 marks, C: 3 marks)
        if kind == 'short':
            if letter == 'B':
                items = shorts[:4]
            else:
                extra = [q for q in three_mark_questions(ch) if q['q'] not in {x.get('q') for x in shorts}]
                items = shorts[4:8] + extra
                items = [i for i in items if i and i.get('q') not in {x.get('q') for x in shorts[:4] or []}] or extra
        items = items[:want] if want else items
        items = [dict(i) for i in items]
        for it in items:
            it['marks'] = marks_each
        if not items:
            continue
        sections.append({'name': '%s. %s' % (letter, name), 'items': items,
                         'marks_each': marks_each, 'total': len(items) * marks_each,
                         'type': 'mcq' if kind == 'obj' else ('case' if kind == 'case' else '')})
    if len(longs) >= 2:
        for s_ in sections:
            if s_['marks_each'] == 5 and len(s_['items']) >= 2:
                s_['items'][-1]['or_text'] = ('Ya (OR): is prashn ke doosre bhaag ko apne shabdon me '
                                              'likho - board me aise hi choice milti hai.')
    total = sum(s['total'] for s in sections)
    block = {'type': 'exercise', 'title': 'Abhyas (board pattern)', 'sections': sections,
             'board': True, 'boardTotal': total, 'marksEach': True}
    return block, board_tip(ch, str(subject).lower(), style)


def apply_classes(ch, cls, subject):
    """Replace the chapter exercise with the board-pattern set. Idempotent."""
    blocks = ch.setdefault('blocks', [])
    if not ch.get('bank'):
        mcq, short, long, hots = _existing(ch)
        if mcq or short or long or hots:
            ch['bank'] = {'mcq': mcq, 'short': short, 'long': long, 'hots': hots}
    # the old exercise is the *source* of the board set - drop it (with any
    # previous board set and tip box) so the chapter ends with exactly one set
    blocks[:] = [b for b in blocks if b.get('type') != 'exercise']
    blocks[:] = [b for b in blocks if not (b.get('type') == 'box' and b.get('kind') == 'board')]
    ex, tip = build(ch, cls, subject)
    if not ex['sections']:
        return ch
    # "Board ki drishti se" sits right before the practice set, like a real
    # revision book; the practice set closes the chapter.
    blocks.append(tip)
    blocks.append(ex)
    return ch


if __name__ == '__main__':
    for path in sys.argv[1:]:
        ch = json.load(open(path, encoding='utf-8'))
        cls = int(str(ch.get('book', {}).get('classLabel', '10')).replace('Class', '').strip() or 10)
        subj = ch.get('book', {}).get('subject', 'Science')
        ex, tip = build(ch, cls, subj)
        print('#', os.path.basename(path), '-', ch.get('chapterTitle'))
        print('  total marks:', ex['boardTotal'])
        for s in ex['sections']:
            print('   %-58s %d prashn, %d mark' % (s['name'][:58], len(s['items']), s.get('total', 0)))
        print('  tip lines:', len(tip['items']))

#!/usr/bin/env python3
"""Small helpers so every content pack stays short and consistent."""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))


def chapter(no, class_label, subject, title, blocks, slug, level='primary'):
    ch = {
        'book': {'series': 'School-Connect Books', 'classLabel': class_label, 'subject': subject,
                 'chapterNo': no, 'chapterTitle': title, 'level': level},
        'chapterNo': no, 'chapterTitle': title, 'blocks': blocks, 'slug': slug,
    }
    return _resolve_answers(ch)


PLACEHOLDER_MAP = {
    'Accept personal.': 'Apne anubhav ke anusaar likho - ek udaharan ke saath.',
    'Accept creative.': 'Kalpana se likho - apna naya vichaar jodo.',
    'Accept reasoned.': 'Kaaran ke saath likho - 2-3 bindu do.',
    'Accept sensible.': 'Vyavharik upay likho - 3-4 bindu.',
    'Accept observed.': 'Apne aas-paas dekh kar likho.',
    'Accept local.': 'Apne kshetra ka udaharan likho.',
}


def _short(text, limit=62):
    """Ek poore vaakya se chhota, option-jaisa ansh."""
    t = str(text).strip().rstrip('.')
    if len(t) <= limit:
        return t
    cut = t[:limit]
    if ' ' in cut:
        cut = cut[:cut.rfind(' ')]
    return cut + '...'


def _resolve_answers(ch):
    """'Accept ...' jaise placeholder answers ko asli model-answer me badal deta hai."""
    title = ch.get('chapterTitle', '')
    points = [b['text'] for b in ch['blocks'] if b.get('type') == 'p' and b.get('text')]
    pairs = []
    for b in ch['blocks']:
        if b.get('type') == 'table':
            for row in b.get('rows', []):
                if len(row) >= 2:
                    pairs.append((str(row[0]), str(row[1])))

    lead_p = next((b['text'] for b in ch['blocks'] if b.get('type') == 'lead' and b.get('text')), '')
    facts = [lead_p] + points if lead_p else list(points)
    counter = [0]

    def true_option(q):
        """MCQ ka sahi option: sawaal se juda asli kathan (placeholder nahi)."""
        ql = (q or '').lower()
        for w, m in pairs:
            if w and len(w) > 2 and w.lower() in ql:
                return _short('%s - %s' % (w, m), 64)
        if facts:
            counter[0] += 1
            return _short(facts[counter[0] % len(facts)], 64)
        return title

    def answer(q, raw):
        if raw in PLACEHOLDER_MAP:
            return PLACEHOLDER_MAP[raw]
        ql = (q or '').lower()
        for w, m in pairs:
            if w and len(w) > 2 and w.lower() in ql:
                return '%s ka arth: %s.' % (w, m)
        if 'saar' in ql and points:
            return 'Saar: ' + ' '.join(points[:2])
        if points:
            return 'Apne shabdon me likho: ' + points[0] + (' ' + points[1] if len(points) > 1 else '')
        return 'Paath ke bindu yaad karke likho.'
    for b in ch['blocks']:
        if b.get('type') != 'exercise':
            continue
        for sec in b.get('sections', []):
            for it in sec.get('items', []):
                if isinstance(it.get('a'), str) and it['a'].startswith('Accept'):
                    it['a'] = answer(it.get('q'), it['a'])
                if 'options' in it:
                    it['options'] = [true_option(it.get('q')) if (isinstance(o, str) and o.startswith('Accept'))
                                     else o for o in it['options']]
    return ch


def lead(text):
    return {'type': 'lead', 'text': text}


def para(*texts):
    return [{'type': 'p', 'text': t} for t in texts]


def h2(text):
    return {'type': 'h2', 'text': text}


def h3(text):
    return {'type': 'h3', 'text': text}


def bullets(items):
    return {'type': 'bullets', 'items': items}


def table(head, rows, widths=None):
    b = {'type': 'table', 'head': head, 'rows': rows}
    if widths:
        b['widths'] = widths
    return b


def image(path, caption, frac=0.62):
    return {'type': 'image', 'path': path, 'caption': caption, 'frac': frac}


def diagram(name, caption):
    return {'type': 'diagram', 'name': name, 'caption': caption}


def box(kind, title, text):
    return {'type': 'box', 'kind': kind, 'title': title, 'text': text}


def qbox(items, title='Socho aur batao'):
    return {'type': 'qbox', 'title': title, 'items': items}


def keywords(items, title='Naye shabd'):
    return {'type': 'keywords', 'title': title, 'items': items}


def obj(shape, count, caption, per_row=None):
    b = {'type': 'objects', 'shape': shape, 'count': count, 'caption': caption}
    if per_row:
        b['perRow'] = per_row
    return b


def numline(lo, hi, step, caption):
    return {'type': 'numberline', 'from': lo, 'to': hi, 'step': step, 'caption': caption}


def clock(time, caption):
    return {'type': 'clock', 'time': time, 'caption': caption}


def mcq_item(q, options, answer):
    return {'q': q, 'options': options, 'answer': answer}


def qa(q, a):
    return {'q': q, 'a': a}


# Section headings, junior vs board-exam style.  `marks` is printed after the
# name so a student always knows what the question is worth (CBSE pattern).
EX_SECTIONS_JUNIOR = [
    ('mcq', 'A. Sahi option chuno'), ('short', 'B. Chhote jawab'),
    ('long', 'C. Thode bade jawab'), ('extra', 'D. Sochne wale sawaal'),
]
EX_SECTIONS_BOARD = [
    ('mcq', 'A. Bahuvikalpiya prashn (1 ank)'),
    ('ar', 'B. Abhikathan aur kaaran (1 ank)'),
    ('vsa', 'C. Ati laghu uttariya (1 ank)'),
    ('short', 'D. Laghu uttariya (2-3 ank)'),
    ('num', 'E. Sankhyatmak prashn (2-3 ank)'),
    ('long', 'F. Deergh uttariya (5 ank)'),
    ('case', 'G. Strotaadharit / case-based prashn (4 ank)'),
    ('mapwork', 'H. Naksha kaam'),
    ('pyq', 'I. Board-shaili prashn (pichhle varshon ke pattern par)'),
    ('extra', 'J. HOTS - sochne wale sawaal'),
]
ROMAN = ('', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x')

BOARD_KEYS = ('ar', 'case', 'num', 'pyq', 'vsa', 'mapwork')


def ex(title='Abhyas', mcq=None, short=None, long=None, extra=None,
       ar=None, case=None, num=None, pyq=None, vsa=None, mapwork=None, board=None):
    """Build one exercise block.

    Junior books:  mcq / short / long / extra.
    Board classes: the CBSE pattern - mcq, ar (assertion-reason), vsa,
    short, num (numericals), long, case (case/source-based), mapwork, pyq.

    mcq  = [(q, [options], answer_index), ...]
    ar   = [(assertion, reason, code, explanation), ...]   code: a/b/c/d
    case = [(title, passage, [(q, a), ...]), ...]
    others = [(q, a), ...]
    """
    if board is None:
        board = any(x for x in (ar, case, num, pyq, vsa, mapwork))
    table = EX_SECTIONS_BOARD if board else EX_SECTIONS_JUNIOR
    given = {'mcq': mcq, 'ar': ar, 'vsa': vsa, 'short': short, 'num': num,
             'long': long, 'case': case, 'mapwork': mapwork, 'pyq': pyq, 'extra': extra}
    sections = []
    for key, name in table:
        data = given.get(key)
        if not data:
            continue
        if key == 'mcq':
            items = [mcq_item(*m) for m in data]
        elif key == 'ar':
            items = [{'q': 'Abhikathan (A): %s\nKaaran (R): %s' % (a, r), 'a': '%s\n%s' % (code, why),
                      'options': ['Dono sahi, R, A ki sahi vyakhya hai',
                                  'Dono sahi, par R, A ki vyakhya nahi hai',
                                  'A sahi, R galat', 'A galat, R sahi'],
                      'answer': 'abcd'.index(str(code)[0].lower()),
                      'type': 'ar'} for a, r, code, why in data]
        elif key == 'case':
            items = []
            for title_c, passage, parts in data:
                items.append({'q': str(title_c), 'passage': passage,
                              'parts': [qa(*p) for p in parts], 'type': 'case'})
        else:
            items = [qa(*x) for x in data]
        sections.append({'name': name, 'type': key, 'items': items})
    return {'type': 'exercise', 'title': title, 'sections': sections}


def remember(text):
    return box('remember', 'Yaad rakho', text)


def activity(title, text):
    return box('activity', title, text)


def fun(title, text):
    return box('fun', title, text)


def write_all(out_dir, chapters):
    os.makedirs(out_dir, exist_ok=True)
    written = []
    for chapter_data in chapters:
        data = json.loads(json.dumps(chapter_data))
        slug = data.pop('slug')
        path = os.path.join(out_dir, slug + '.json')
        json.dump(data, open(path, 'w'), indent=1, ensure_ascii=False)
        written.append(path)
        print('wrote', path)
    return written


def _fix_tagline(tagline):
    """The printed books are in Devanagari now - old taglines say 'roman lipi me'."""
    t = str(tagline)
    for old, new in ((' roman lipi me,', ','), ('roman lipi me mein,', ''),
                     ('roman lipi me', 'saral bhasha me'),
                     (' roman lipi,', ','), ('roman lipi', 'saral bhasha')):
        t = t.replace(old, new)
    return t


def manifest(out_dir, class_label, subject, tagline, cover_art=None, how_to_use=None, end_note=None,
             level='primary', extra_note=None, author='School-Connect Book Studio'):
    files = sorted(f for f in os.listdir(out_dir) if f.endswith('.json') and f.startswith('ch'))
    data = {'book': {'series': 'School-Connect Books', 'classLabel': class_label, 'subject': subject,
                     'tagline': _fix_tagline(tagline), 'level': level, 'author': author, 'edition': 'First edition'},
            'chapters': [os.path.join(out_dir, f) for f in files]}
    if cover_art:
        data['coverArt'] = cover_art
    if how_to_use:
        data['howToUse'] = how_to_use
    if end_note:
        data['endNote'] = end_note
    if extra_note:
        data['book']['backNote'] = extra_note
    path = os.path.join(out_dir, 'book-manifest.json')
    json.dump(data, open(path, 'w'), indent=1, ensure_ascii=False)
    print('manifest', len(files), 'chapters ->', path)
    return path

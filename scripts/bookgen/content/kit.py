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


# standard instruction printed above every assertion-reason block
AR_INSTRUCTION = ('Do statements diye hain - Assertion (A) aur Reason (R). Sahi vikalp chuno: '
                  '(a) dono sahi aur R, A ki sahi vyakhya hai  (b) dono sahi par R, A ki vyakhya nahi hai  '
                  '(c) A sahi, R galat  (d) dono galat.')
AR_OPTIONS = ['Dono sahi aur R, A ki sahi vyakhya hai',
              'Dono sahi par R, A ki vyakhya nahi hai',
              'A sahi hai, R galat hai',
              'Dono galat hain']


def ar_item(assertion, reason, answer):
    """Assertion-reason question (board pattern): answer = 0..3 for the four options."""
    return {'q': 'Assertion (A): %s   Reason (R): %s' % (assertion, reason),
            'options': AR_OPTIONS, 'answer': answer}


def case_item(passage, parts, title=''):
    """Case / source-based question: passage + [(sub-question, answer), ...]."""
    out = {'q': passage, 'parts': []}
    if title:
        out['title'] = title
    for i, p in enumerate(parts):
        if isinstance(p, dict):
            p = dict(p)
            p.setdefault('label', '(%s)' % 'abcdefgh'[i])
            out['parts'].append(p)
        else:
            out['parts'].append({'label': '(%s)' % 'abcdefgh'[i], 'q': p[0], 'a': p[1]})
    return out


def ex(title='Abhyas', mcq=None, short=None, long=None, extra=None, ar=None, vsa=None,
       sa1=None, sa2=None, la=None, case=None, numeric=None, mapwork=None, practical=None,
       competency=None, footer=None, marks=True):
    """School exercise (mcq/short/long/extra) *and* the board pattern sections.

    mcq = [(q, [options], answer_index), ...]
    ar  = [(assertion, reason, answer_index), ...]
    case = [(passage, [(sub-question, answer), ...]), ...]
    every other list = [(question, model answer), ...]
    Sections are printed with their marks, exactly like a board paper.
    """
    sections = []
    if mcq:
        sections.append({'name': 'A. Sahi option chuno', 'type': 'mcq',
                         'items': [mcq_item(*m) for m in mcq]})
    if short:
        sections.append({'name': 'B. Chhote jawab', 'items': [qa(*s) for s in short]})
    if long:
        sections.append({'name': 'C. Thode bade jawab', 'items': [qa(*s) for s in long]})
    if extra:
        sections.append({'name': 'D. Sochne wale sawaal', 'items': [qa(*s) for s in extra]})

    # ---- board pattern ----
    if vsa:
        sections.append({'name': 'Khanda A. Ek shabd / ek line ke jawab', 'items': [qa(*s) for s in vsa],
                         'marks': '1', 'note': 'Har prashn 1 ankh ka hai - ek line me jawab do.'})
    if ar:
        sections.append({'name': 'Khanda B. Assertion-Reason', 'type': 'ar',
                         'instruction': AR_INSTRUCTION,
                         'items': [ar_item(*a) for a in ar], 'marks': '1'})
    if numeric:
        sections.append({'name': 'Khanda C. Sankhyatmak prashn', 'items': [qa(*s) for s in numeric],
                         'marks': '2-3', 'note': 'Sutra likho, phir maan rakho - steps par ankh milte hain.'})
    if sa1:
        sections.append({'name': 'Khanda D. Laghu uttariya prashn', 'marks': '2',
                         'items': [qa(*s) for s in sa1]})
    if sa2:
        sections.append({'name': 'Khanda E. Laghu uttariya prashn', 'marks': '3',
                         'items': [qa(*s) for s in sa2]})
    if case:
        sections.append({'name': 'Khanda F. Case / source adharit prashn', 'type': 'case', 'marks': '4',
                         'items': [case_item(*c) for c in case]})
    if mapwork:
        sections.append({'name': 'Khanda G. Nakshe ka kaam', 'marks': '4-5',
                         'items': [qa(*s) for s in mapwork]})
    if practical:
        sections.append({'name': 'Khanda H. Prayog / practical adharit prashn', 'marks': '2-3',
                         'items': [qa(*s) for s in practical]})
    if competency:
        sections.append({'name': 'Khanda I. Kaushal (competency) adharit prashn', 'marks': '4',
                         'items': [qa(*s) for s in competency]})
    if la:
        sections.append({'name': 'Khanda J. Deergh uttariya prashn', 'marks': '5',
                         'items': [qa(*s) for s in la]})
    block = {'type': 'exercise', 'title': title, 'sections': sections}
    if footer:
        block['footer'] = footer
    return block


def board_focus(points, unit='', marks='', types='', title='Board pariksha ki drishti se'):
    """Chapter-opening box: where this chapter sits in the board paper."""
    lines = []
    if unit:
        lines.append(['Unit', unit])
    if marks:
        lines.append(['Paper me marks', marks])
    if types:
        lines.append(['Prashn ke prakar', types])
    return {'type': 'qbox', 'kind': 'board', 'title': title, 'items': list(points), 'lines': lines}


def intext(items, title='Jaancho apne aap'):
    """NCERT-style in-text questions, printed in the middle of the chapter."""
    return {'type': 'qbox', 'kind': 'intext', 'title': title, 'items': items}


def mistakes(items, title='Yahan galti hoti hai'):
    return {'type': 'qbox', 'kind': 'mistake', 'title': title, 'items': items}


def revision(lines, title='Ek nazar me', intro=''):
    """Quick-revision table: [[point, detail], ...]."""
    return {'type': 'qbox', 'kind': 'revision', 'title': title, 'text': intro, 'lines': lines}


def board_tip(text, title='Board tip'):
    return {'type': 'qbox', 'kind': 'tip', 'title': title, 'items': None, 'text': text}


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

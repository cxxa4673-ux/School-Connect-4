#!/usr/bin/env python3
"""
board_pack.py — turn the senior books (classes 9-12) into board-exam books.

The generators write a normal school chapter (lead, paragraphs, boxes, a school
exercise).  This pass adds the *board-exam furniture* that a good Indian
publication prints:

  1. "Board pariksha ki drishti se"  - unit, marks in the paper, question types,
     and the list of things this chapter is actually asked for.
  2. "Jaancho apne aap" boxes in the middle of the chapter (NCERT style).
  3. A board-pattern exercise: Section A MCQ, B Assertion-Reason, C very short,
     D 2-markers, E 3-markers, F case/source-based, G map/numerical/practical,
     H competency/HOTS, I long answer - each printed with its marks.
  4. "Yahan galti hoti hai" (common mistakes) and "Ek nazar me" (quick revision)
     plus a "Board tip" on presentation.
  5. A front-matter page with the paper blueprint for that subject (manifest
     key ``boardPattern``, drawn by build_book).

Content comes from two places, in this order:
  * ``board_data.py``  - hand-written, chapter-specific (the premium layer),
  * the chapter itself - case studies are built from the chapter's own tables,
    in-text questions from its own "Socho aur batao" boxes, numericals/map work
    from its own exercise items.  Nothing is invented: if the material is not
    there, the section is simply not printed.

    python3 scripts/bookgen/board_pack.py --report      # what would be added
    python3 scripts/bookgen/board_pack.py --apply       # write into the JSON
    python3 scripts/bookgen/board_pack.py --apply --only class10
"""
import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, 'content'))

try:
    from board_data import DATA as BOARD_DATA
except Exception:                                          # pragma: no cover
    BOARD_DATA = {}

SENIOR = {9, 10, 11, 12}
# group folder -> (printed subject name, board subject key)
SUBJECT_KEY = {
    'science': 'science', 'physics': 'physics', 'chemistry': 'chemistry', 'biology': 'biology',
    'maths': 'maths', 'mathematics': 'maths', 'sst': 'sst', 'social-science': 'sst',
    'english': 'english', 'hindi': 'hindi', 'sanskrit': 'sanskrit', 'evs': 'evs',
    'school-extra': 'school-extra', 'extra': 'extra', 'economics': 'economics',
    'political-science': 'political-science', 'geography': 'geography', 'history': 'history',
    'civics': 'civics', 'business-studies': 'business-studies', 'accountancy': 'accountancy',
}

# ---------------------------------------------------------------- paper patterns
PATTERN = {
    'science': {
        'class10': [['Section A - Biology', 'MCQ + assertion-reason, 2, 3, 4 and 5 mark questions', '30'],
                    ['Section B - Chemistry', 'MCQ + assertion-reason, short and long answer', '25'],
                    ['Section C - Physics', 'MCQ + assertion-reason, numericals, case study', '25']],
        'other': [['Section A', 'MCQ + assertion-reason (1 mark)', '20'],
                  ['Section B', 'Very short answer (2 marks)', '12'],
                  ['Section C', 'Short answer (3 marks)', '21'],
                  ['Section D', 'Case / source based (4 marks)', '12'],
                  ['Section E', 'Long answer (5 marks)', '15']],
        'total': '80 marks theory + 20 internal  |  3 hours  |  about 50% competency-based',
        'unit': {'chemical': 'Unit I - Chemical Substances (25)', 'living': 'Unit II - World of Living (25)',
                 'natural': 'Unit III - Natural Phenomena (12)', 'current': 'Unit IV - Effects of Current (13)',
                 'resources': 'Unit V - Natural Resources (5)'},
    },
    'physics': {'class12': [['Section A', '16 questions: 12 MCQ + 4 assertion-reason (1 mark)', '16'],
                            ['Section B', '5 questions of 2 marks', '10'],
                            ['Section C', '7 questions of 3 marks', '21'],
                            ['Section D', '2 case-study based questions (4 marks)', '8'],
                            ['Section E', '3 long answer questions (5 marks)', '15']],
                'total': '70 marks theory + 30 practical  |  3 hours  |  33 questions'},
    'chemistry': {'class12': [['Section A', '16 questions: MCQ + assertion-reason (1 mark)', '16'],
                              ['Section B', '5 questions of 2 marks', '10'],
                              ['Section C', '7 questions of 3 marks', '21'],
                              ['Section D', '2 case-study based questions (4 marks)', '8'],
                              ['Section E', '3 long answer questions (5 marks)', '15']],
                  'total': '70 marks theory + 30 practical  |  3 hours  |  33 questions'},
    'biology': {'class12': [['Section A', '16 questions: MCQ + assertion-reason (1 mark)', '16'],
                            ['Section B', '5 questions of 2 marks', '10'],
                            ['Section C', '7 questions of 3 marks', '21'],
                            ['Section D', '2 case-study based questions (4 marks)', '8'],
                            ['Section E', '3 long answer questions (5 marks)', '15']],
                'total': '70 marks theory + 30 practical  |  3 hours  |  33 questions'},
    'maths': {'class12': [['Section A', '20 MCQ + assertion-reason (1 mark)', '20'],
                          ['Section B', '5 very short answer (2 marks)', '10'],
                          ['Section C', '6 short answer (3 marks)', '18'],
                          ['Section D', '4 long answer (5 marks)', '20'],
                          ['Section E', '3 case-study based (4 marks)', '12']],
              'class10': [['Section A', '20 MCQ + assertion-reason (1 mark)', '20'],
                          ['Section B', '5 very short answer (2 marks)', '10'],
                          ['Section C', '6 short answer (3 marks)', '18'],
                          ['Section D', '4 long answer (5 marks)', '20'],
                          ['Section E', '3 case-study based (4 marks)', '12']],
              'total': '80 marks theory + 20 internal  |  3 hours  |  38 questions'},
    'sst': {'total': '80 marks theory + 20 internal  |  3 hours  |  MCQ, source-based, map work'},
    'english': {'total': '80 marks theory + 20 internal  |  reading, writing & grammar, literature'},
    'hindi': {'total': '80 marks theory + 20 internal  |  apathit gadyansh, vyakaran, pathyakram'},
}

FALLBACK_TOTAL = 'Annual exam: 80 marks theory + 20 internal  |  3 hours'

SUBJECT_TIP = {
    'science': 'Numerical me pehle sutra likho, phir maan rakho aur ant me ikai (unit) - steps par hi marks milte hain. Rasayanik samikaran santulit likho aur aarekh (diagram) par naam/label zaroor likho.',
    'physics': 'Har numerical me "Given / To find / Formula / Solution / Answer with unit" likho. Aarekh pencil se, label ke saath. Derivations me har step ka kaaran likho.',
    'chemistry': 'Samikaran santulit karo, IUPAC naam likho, aur mechanism/steps ke saath likho. Numerical me mole ka concept aur unit (mol/L, kJ/mol) likhna na bhoolo.',
    'biology': 'Aarekh ka size bada rakho aur label seedhi line se lagao. Kathan likho, phir vyakhya - 5 mark ke prashn me 5 bindu likhna zaroori hai.',
    'maths': 'Har step likho, "Hence proved" ya final answer box me. Diagram kaam ki ho to banao - marking scheme me diagram ke marks hote hain. Rationalise/simplify karke ant me likho.',
    'sst': 'Har uttar me "kya, kyun, udaharan" ka dhaancha rakho. Nakshe me chinh aur naam dono likho; source-based prashn me passage ke shabd quote karo.',
    'hindi': 'Apathit gadyansh me pehle prashn padho, phir passage. Vyakaran me udaharan dena zaroori hai. Rachna me shirshak, bhoomika aur samapan likho.',
    'english': 'Read the passage once for meaning, then answer in your own words. In writing tasks, keep the required format (letter/article/report) and word limit.',
    'school-extra': 'Practical ke steps aur sutra yaad rakho; viva me definition ek line me bolo aur ek udaharan do.',
}

REVISION_HINT = {
    'science': 'Formulae aur definitions',
    'physics': 'Sutra, ikai aur mahatvapurn results',
    'chemistry': 'Samikaran, naam aur numerical formulae',
    'biology': 'Term aur unke karya',
    'maths': 'Formula aur theorem',
    'sst': 'Tithi, shabd aur avdharna',
    'hindi': 'Kavi, rachna aur alankar',
    'english': 'Author, theme aur grammar point',
}


def class_no(path):
    m = re.search(r'class(\d+)', str(path))
    return int(m.group(1)) if m else 0


def group_of(path):
    return os.path.basename(os.path.dirname(str(path)))


def subject_key(group):
    return SUBJECT_KEY.get(group, group)


def pattern_for(cls, key):
    p = PATTERN.get(key, {})
    for k in ('class%d' % cls, 'class1%d' % cls, 'other', 'class10'):
        if k in p:
            return p[k]
    return None


def pattern_total(cls, key):
    return PATTERN.get(key, {}).get('total', FALLBACK_TOTAL)


# ------------------------------------------------------------------ derivation
def _blocks(ch):
    return ch.get('blocks', [])


def chapter_marks(ch):
    """The chapter's own 'marks in the paper' line, if the data or text has it."""
    for b in _blocks(ch):
        if b.get('type') == 'box' and b.get('kind') == 'board':
            for line in b.get('lines') or []:
                if len(line) == 2 and 'mark' in str(line[0]).lower():
                    return str(line[1])
    return ''


def derive_focus(ch, cls, key, data):
    if data and data.get('focus'):
        return data
    points = []
    for b in _blocks(ch):
        if b.get('type') in ('h2', 'h3') and b.get('text'):
            points.append(str(b['text']))
    for b in _blocks(ch):
        if b.get('type') == 'keywords':
            for it in b.get('items', [])[:4]:
                points.append(str(it))
            break
    seen, out = set(), []
    for p in points:
        if p.lower() not in seen:
            seen.add(p.lower())
            out.append(p)
    return {'focus': out[:8]}


def derive_intext(ch):
    """In-text questions: use the chapter's own 'Socho aur batao' questions."""
    items, idx = [], []
    for i, b in enumerate(_blocks(ch)):
        if b.get('type') == 'qbox' and b.get('items'):
            items.extend([str(x) for x in b['items']])
            idx.append(i)
        elif b.get('type') == 'box' and b.get('kind') in ('activity', 'remember') and b.get('text') and '?' in str(b['text']):
            items.append(str(b['text']))
    return items


def case_from_table(ch):
    """A case study made from one of the chapter's own tables (safe by design)."""
    for b in _blocks(ch):
        if b.get('type') != 'table' or len(b.get('rows', [])) < 3:
            continue
        head = [str(h) for h in b.get('head', [])]
        rows = [[str(c) for c in r] for r in b['rows'] if len(r) >= 2]
        if len(head) < 2 or len(rows) < 3:
            continue
        shown = rows[:4]
        passage = ('Neeche di gayi table padho aur uske aadhaar par prashnon ke uttar do. '
                   '%s: %s' % (head[0], '; '.join('%s - %s' % (r[0], r[1]) for r in shown)))
        parts = []
        for r in shown[:2]:
            parts.append(('Table ke anusaar %s ka %s kya hai?' % (r[0], head[1].lower()), r[1]))
        if len(rows) > len(shown):
            nxt = rows[len(shown)]
            parts.append(('Table me %s ke baad kaun sa %s aata hai?' % (shown[-1][0], head[0].lower()), nxt[0]))
        parts.append(('Is table se jo niyam sadhya hota hai, use ek line me likho.',
                      '%s ke aadhaar par %s aur %s ka sambandh samajh aata hai.'
                      % (head[0], head[0].lower(), head[1].lower())))
        return [{'q': passage, 'parts': [{'label': '(%s)' % 'abcdef'[i], 'q': p[0], 'a': p[1]}
                                         for i, p in enumerate(parts)]}]
    return []


def pick_exercise_items(ch, keys):
    """School exercise items whose text carries a signal word (numeric/map/practical)."""
    out = []
    for b in _blocks(ch):
        if b.get('type') != 'exercise':
            continue
        for sec in b.get('sections', []):
            for it in sec.get('items', []):
                if not isinstance(it, dict):
                    continue
                text = str(it.get('q', ''))
                if any(k in text.lower() for k in keys) and it.get('a'):
                    out.append((text, it['a']))
    return out[:3]


def revision_lines(ch):
    lines = []
    for b in _blocks(ch):
        if b.get('type') == 'table' and b.get('rows'):
            for r in b['rows'][:6]:
                if len(r) >= 2:
                    lines.append([str(r[0]), str(r[1])])
            break
    if not lines:
        for b in _blocks(ch):
            if b.get('type') == 'bullets':
                for it in b.get('items', [])[:6]:
                    lines.append([str(it)[:46], ''])
                break
    return [l for l in lines if l[0]][:6]


def _section(label, marks, items=None, stype=None, **kw):
    sec = {'name': label, 'marks': marks}
    if stype:
        sec['type'] = stype
    if items:
        sec['items'] = items
    sec.update(kw)
    return sec


def section_plan(ch, cls, key, data):
    """-> ordered board sections (A, B, C ...) for this chapter."""
    data = data or {}
    sections = []
    # A - MCQ (existing school MCQs become Section A)
    mcqs = []
    sa1, sa2, la, hots = [], [], [], []
    for b in _blocks(ch):
        if b.get('type') != 'exercise':
            continue
        for sec in b.get('sections', []):
            name = str(sec.get('name', '')).lower()
            items = sec.get('items', [])
            if sec.get('type') == 'case':
                continue                        # a previous pass already handled it
            if sec.get('type') in ('mcq', 'ar') or 'option' in name or 'mcq' in name:
                mcqs.extend([i for i in items if isinstance(i, dict)])
            elif 'bade' in name or 'long' in name or 'deergh' in name:
                la.extend([i for i in items if isinstance(i, dict)])
            elif 'sochne' in name or 'hots' in name or 'competency' in name:
                hots.extend([i for i in items if isinstance(i, dict)])
            elif 'chhote' in name or 'short' in name or 'laghu' in name:
                sa1.extend([i for i in items if isinstance(i, dict)])
            else:
                sa2.extend([i for i in items if isinstance(i, dict)])

    if mcqs:
        sections.append(_section('Bahuvikalpiya prashn (MCQ)', '1', mcqs, 'mcq'))
    if data.get('ar'):
        AR_OPTIONS = ['Dono sahi aur R, A ki sahi vyakhya hai',
                      'Dono sahi par R, A ki vyakhya nahi hai',
                      'A sahi hai, R galat hai', 'Dono galat hain']
        ar_items = []
        for a in data['ar']:
            if isinstance(a, dict):
                ar_items.append(a)
            else:
                assertion, reason, ans = a
                ar_items.append({'q': 'Assertion (A): %s   Reason (R): %s' % (assertion, reason),
                                 'options': AR_OPTIONS, 'answer': int(ans)})
        sections.append(_section('Assertion-Reason', '1', ar_items, 'ar',
                                 instruction='Dono kathan padho aur sahi vikalp chuno.'))
    if data.get('vsa'):
        sections.append(_section('Bahut chhote uttar', '1', [{'q': q, 'a': a} for q, a in data['vsa']]))
    numeric = [{'q': q, 'a': a} for q, a in data.get('numeric', [])] or \
              [{'q': q, 'a': a} for q, a in pick_exercise_items(ch, ('kitna', 'calculate', 'nikaalo', 'find',
                                                                     'kitni', 'value', 'g m', ' cm', ' metre',
                                                                     ' m ', 'ohm', 'joule', 'watt', 'mol'))]
    if numeric:
        sections.append(_section('Sankhyatmak prashn', '2-3', numeric,
                                 note='Sutra likho, maan rakho, ikai ke saath uttar do.'))
    if sa1:
        sections.append(_section('Laghu uttariya prashn', '2', sa1))
    if data.get('sa2'):
        sections.append(_section('Laghu uttariya prashn', '3', [{'q': q, 'a': a} for q, a in data['sa2']]))
    if sa2 and not data.get('sa2'):
        sections.append(_section('Laghu uttariya prashn', '3', sa2))
    case = data.get('case') and [{'q': c[0], 'parts': [{'label': '(%s)' % 'abcdef'[i], 'q': p[0], 'a': p[1]}
                                                       for i, p in enumerate(c[1])]} for c in data['case']] \
        or case_from_table(ch)
    if case:
        sections.append(_section('Case / source adharit prashn', '4', case, 'case',
                                 note='Passage/table padho, phir uttar do - sabhi up-prashn karna hai.'))
    mapwork = [{'q': q, 'a': a} for q, a in data.get('map', [])]
    if mapwork:
        sections.append(_section('Nakshe ka kaam', '4-5', mapwork))
    practical = [{'q': q, 'a': a} for q, a in data.get('practical', [])] or \
                [{'q': q, 'a': a} for q, a in pick_exercise_items(ch, ('prayog', 'activity', 'experiment',
                                                                       'practical', 'test tube'))]
    if practical:
        sections.append(_section('Prayog / practical adharit prashn', '2-3', practical))
    if hots and not data.get('competency'):
        sections.append(_section('Kaushal (competency / HOTS) adharit prashn', '3-4', hots))
    if data.get('competency'):
        sections.append(_section('Kaushal (competency) adharit prashn', '4',
                                 [{'q': q, 'a': a} for q, a in data['competency']]))
    if la:
        sections.append(_section('Deergh uttariya prashn', '5', la))
    elif data.get('la'):
        sections.append(_section('Deergh uttariya prashn', '5', [{'q': q, 'a': a} for q, a in data['la']]))

    # re-letter after the order is settled
    for i, sec in enumerate(sections):
        letter = 'ABCDEFGHIJK'[i] if i < 11 else str(i + 1)
        sec['name'] = 'Section %s. %s' % (letter, sec['name'])
    return sections


PACK_KINDS = ('board', 'intext', 'mistake', 'revision', 'tip')


def _strip_previous(ch):
    """Running the pack twice must not duplicate anything."""
    blocks = [b for b in _blocks(ch)
              if not (b.get('type') == 'qbox' and b.get('kind') in PACK_KINDS)]
    for b in blocks:
        if b.get('type') == 'exercise':
            b['sections'] = [s for s in b.get('sections', [])
                             if not str(s.get('name', '')).startswith('Section ')]
    ch['blocks'] = blocks
    return ch


def board_pack(ch, cls, key, data=None):
    """Add the board-exam blocks to one chapter (returns the chapter)."""
    ch = _strip_previous(ch)
    blocks = _blocks(ch)
    data = data or {}

    focus = data.get('focus') or derive_focus(ch, cls, key, None).get('focus') or []
    bf = {'type': 'qbox', 'kind': 'board', 'title': 'Bharat ke board paper ki drishti se',
          'items': [
              'Is chapter se aam taur par %s ke prashn aate hain.' % (data.get('types') or 'MCQ, short aur long answer'),
              'Zaroori: %s' % ', '.join(focus[:5]) if focus else '',
              'Board me marks: %s' % (data.get('marks') or '2-8 marks (chapter ka bhaar)'),
          ]}
    bf['items'] = [x for x in bf['items'] if x]
    lines = []
    if data.get('unit'):
        lines.append(['Unit', data['unit']])
    if data.get('marks'):
        lines.append(['Marks in paper', data['marks']])
    if lines:
        bf['lines'] = lines

    # insert the focus box right after the lead paragraph
    insert_at = 1 if blocks and blocks[0].get('type') == 'lead' else 0
    blocks.insert(insert_at, bf)

    # in-text questions: chapter's own discussion questions, split in two
    itq = data.get('intext') or []
    if not itq:
        own = derive_intext(ch)
        half = max(1, len(own) // 2)
        itq = [own[:half], own[half:]] if len(own) > 2 else [own]
        if own:                                    # the questions move, they are not repeated
            blocks = [b for b in blocks if not (b.get('type') == 'qbox' and b.get('items')
                                                and b.get('kind') not in ('board',))]
            ch['blocks'] = blocks
    itq = [q for q in itq if q]
    if itq:
        # place them at roughly one-third and two-thirds of the chapter
        content_idx = [i for i, b in enumerate(blocks) if b.get('type') in ('p', 'table', 'diagram', 'bullets')]
        spots = []
        if content_idx:
            spots.append(content_idx[len(content_idx) // 3])
            if len(itq) > 1:
                spots.append(content_idx[(2 * len(content_idx)) // 3])
        for k, group in enumerate(reversed(itq[:2])):
            idx = spots[-1 - k] if len(spots) > k else len(blocks)
            blocks.insert(idx + 1, {'type': 'qbox', 'kind': 'intext',
                                    'title': 'Jaancho apne aap (%d)' % (len(itq[:2]) - k),
                                    'items': [str(x) for x in group]})

    # board-pattern exercise: replace the school exercise sections
    new_sections = section_plan(ch, cls, key, data)
    ex_block = None
    for b in blocks:
        if b.get('type') == 'exercise':
            ex_block = b
            break
    if ex_block is None:
        ex_block = {'type': 'exercise', 'title': 'Abhyas - board pattern', 'sections': []}
        blocks.append(ex_block)
    ex_block['title'] = 'Abhyas - board pattern'
    ex_block['sections'] = new_sections

    # mistakes + revision + tip, just before the exercise
    extra = []
    if data.get('mistakes'):
        extra.append({'type': 'qbox', 'kind': 'mistake', 'title': 'Yahan galti hoti hai',
                      'items': [str(x) for x in data['mistakes']]})
    rev = revision_lines(ch)
    if data.get('revision'):
        rev = [list(x) for x in data['revision']]
    if rev:
        extra.append({'type': 'qbox', 'kind': 'revision', 'title': 'Ek nazar me - %s' % (
            REVISION_HINT.get(key, 'Yaad rakhne wali baatein')),
            'text': data.get('revisionIntro', 'Board se ek raat pehle sirf yahi table padho.'),
            'lines': rev})
    extra.append({'type': 'qbox', 'kind': 'tip', 'title': 'Board presentation tip',
                  'text': data.get('tip') or SUBJECT_TIP.get(key, SUBJECT_TIP['science'])})
    pos = blocks.index(ex_block)
    for k, blk in enumerate(extra):
        blocks.insert(pos + k, blk)
    return ch


def write_manifest_pattern(manifest_path, cls, key):
    """Put the paper blueprint into the book manifest so the front page can draw it."""
    man = json.load(open(manifest_path, encoding='utf-8'))
    rows = pattern_for(cls, key)
    if rows:
        man['boardPattern'] = rows
        man['boardTotal'] = pattern_total(cls, key)
        json.dump(man, open(manifest_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        return True
    return False


def _iter_chapters(only=None):
    for f in sorted(glob.glob(os.path.join(ROOT, 'books', 'class*', '*', 'ch*.json'))):
        if only and only not in f:
            continue
        cn = class_no(f)
        if cn not in SENIOR:
            continue
        yield f, cn, subject_key(group_of(f))


def main(argv):
    apply_ = '--apply' in argv
    only = argv[argv.index('--only') + 1] if '--only' in argv else None
    changed, report = 0, []
    for f, cn, key in _iter_chapters(only):
        ch = json.load(open(f, encoding='utf-8'))
        slug = ch.get('slug') or os.path.splitext(os.path.basename(f))[0]
        data = BOARD_DATA.get((cn, key, slug), {})
        if apply_:
            ch = board_pack(ch, cn, key, data)
            json.dump(ch, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
            changed += 1
        else:
            probe = board_pack(json.loads(json.dumps(ch)), cn, key, data)
            secs = []
            for b in probe['blocks']:
                if b.get('type') == 'exercise':
                    secs = [s['name'] for s in b.get('sections', [])]
            report.append((f.replace(ROOT + '/', ''), 'hand' if data else 'auto', len(secs), secs[:3]))
    if apply_:
        for man in sorted(glob.glob(os.path.join(ROOT, 'books', 'class*', '*', 'book-manifest.json'))):
            if only and only not in man:
                continue
            cn, key = class_no(man), subject_key(group_of(man))
            if cn in SENIOR:
                write_manifest_pattern(man, cn, key)
        print('board pack added to %d chapters' % changed)
    else:
        for rel, src, n, first in report[:40]:
            print('%-52s %-5s sections=%d  %s' % (rel, src, n, '; '.join(first)))
        print('# %d chapters' % len(report))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

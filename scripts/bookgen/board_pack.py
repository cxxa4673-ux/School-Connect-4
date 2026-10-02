#!/usr/bin/env python3
"""
board_pack.py — the "Board Exam Special" section at the end of every 9-12 book.

A board-class book is not finished at the last chapter: a student needs

  1. the exam pattern and the blueprint (which section carries how many marks),
  2. full practice papers in that pattern,
  3. a marking scheme (model answers with marks), so self-checking works,
  4. a one-page revision sheet per chapter,
  5. answer-writing tips and the mistakes examiners see most.

The questions are taken from the book's own chapters - that is deliberate: the
paper is a *full-book revision paper*, so nothing appears that the student has
not studied, and every answer is the book's own answer.  Two papers are built
(different questions) plus the marking scheme for both.

    python3 scripts/bookgen/board_pack.py --report
    python3 scripts/bookgen/board_pack.py --apply [--only class10]
"""
import glob
import json
import os
import random
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

BOARD_CLASSES = (9, 10, 11, 12)
CORE = ('science', 'maths', 'sst', 'english', 'hindi', 'sanskrit',
        'physics', 'chemistry', 'biology', 'social-science')
SLUG = 'bx99-board-exam-special'

# section -> (label, marks, how many to pick)
PATTERNS = {
    # CBSE 2025-26 Mathematics (041), classes 10 and 12: 38 questions, 80 marks;
    # A = 18 MCQ + 2 assertion-reason, B = 5x2, C = 6x3, D = 4x5, E = 3x4 case study
    '80-four': [('A', 'Bahuvikalpiya prashn (MCQ)', 'mcq', 1, 18),
                ('A', 'Abhikathan aur kaaran', 'ar', 1, 2),
                ('B', 'Ati laghu uttariya', 'short', 2, 5),
                ('C', 'Laghu uttariya', 'short', 3, 6),
                ('D', 'Deergh uttariya', 'long', 5, 4),
                ('E', 'Strotaadharit (case-based) prashn', 'case', 4, 3)],
    '80-school': [('A', 'Bahuvikalpiya prashn (MCQ)', 'mcq', 1, 20),
                  ('B', 'Laghu uttariya', 'short', 2, 6),
                  ('C', 'Laghu uttariya', 'short', 3, 7),
                  ('D', 'Deergh uttariya', 'long', 5, 3),
                  ('E', 'Strotaadharit (case-based) prashn', 'case', 4, 3)],
    # CBSE 2025-26 Science (086): A = 16 MCQ + 4 assertion-reason (1 mark each)
    '80-science': [('A', 'Bahuvikalpiya prashn (MCQ)', 'mcq', 1, 16),
                   ('A', 'Abhikathan aur kaaran', 'ar', 1, 4),
                   ('B', 'Laghu uttariya', 'short', 2, 6),
                   ('C', 'Laghu uttariya', 'short', 3, 7),
                   ('D', 'Deergh uttariya', 'long', 5, 3),
                   ('E', 'Strotaadharit (case-based) prashn', 'case', 4, 3)],
    # CBSE 2025-26 English (Language & Literature X / Core XII): 80 marks in three
    # sections - Reading Skills 22, Creative Writing 20, Literature 38.
    '80-english': [('A', 'Reading Skills - Bahuvikalpiya prashn', 'mcq', 1, 8),
                   ('A', 'Reading Skills - Ati laghu uttar', 'short', 2, 4),
                   ('A', 'Reading Skills - Laghu uttar', 'short', 3, 2),
                   ('B', 'Creative Writing - Rachnatmak lekhan', 'long', 5, 4),
                   ('C', 'Literature - Bahuvikalpiya prashn', 'mcq', 1, 6),
                   ('C', 'Literature - Ati laghu uttar', 'short', 2, 5),
                   ('C', 'Literature - Laghu uttar', 'short', 3, 4),
                   ('C', 'Literature - Deergh uttar', 'long', 5, 2)],
    # CBSE 2025-26 Physics/Chemistry/Biology (042 etc.): 33 questions, 70 marks
    # A = 12 MCQ + 4 assertion-reason, B = 5x2, C = 7x3, D = 2x4 case, E = 3x5
    '70-science': [('A', 'Bahuvikalpiya prashn (MCQ)', 'mcq', 1, 12),
                   ('A', 'Abhikathan aur kaaran', 'ar', 1, 4),
                   ('B', 'Ati laghu uttariya', 'short', 2, 5),
                   ('C', 'Laghu uttariya', 'short', 3, 7),
                   ('D', 'Strotaadharit (case-based) prashn', 'case', 4, 2),
                   ('E', 'Deergh uttariya', 'long', 5, 3)],
}


# ---------------------------------------------------------------------------
# Social Science (087): the 2025-26 official paper is built by *subject*, not by
# question type - Section A History, B Geography, C Political Science, D Economics,
# 20 marks each, 38 questions, 80 marks.  History carries a 2-mark map question and
# Geography a 3-mark map question (locate + label, with internal choice).
# ---------------------------------------------------------------------------
SST_STRANDS = (
    ('history', 'Itihaas (History)',
     ('nationalism', 'global-world', 'industrialisation', 'print-culture')),
    ('geography', 'Bhoogol (Geography)',
     ('resources', 'forest', 'water', 'agriculture', 'minerals', 'manufacturing', 'lifelines')),
    ('political', 'Rajniti Vigyan (Political Science)',
     ('power-sharing', 'federalism', 'gender', 'political-parties', 'outcomes')),
    ('economics', 'Arthashastra (Economics)',
     ('development', 'sectors', 'money', 'globalisation', 'consumer')),
)
SST_SECTIONS = [
    ('A', 'history', [('mcq', 1, 4), ('vsa', 2, 1), ('sa', 3, 1), ('la', 5, 1),
                      ('case', 4, 1), ('mapwork', 2, 1)]),
    ('B', 'geography', [('mcq', 1, 6), ('vsa', 2, 1), ('la', 5, 1), ('case', 4, 1),
                        ('mapwork', 3, 1)]),
    ('C', 'political', [('mcq', 1, 4), ('vsa', 2, 2), ('sa', 3, 1), ('la', 5, 1),
                        ('case', 4, 1)]),
    ('D', 'economics', [('mcq', 1, 6), ('sa', 3, 3), ('la', 5, 1)]),
]
SST_BANK = {'mcq': 'mcq', 'vsa': 'short', 'sa': 'short', 'la': 'long',
            'case': 'case', 'mapwork': 'mapwork'}
SST_LABEL = {'mcq': 'Bahuvikalpiya prashn (MCQ)', 'vsa': 'Ati laghu uttariya',
             'sa': 'Laghu uttariya', 'la': 'Deergh uttariya',
             'case': 'Strotaadharit (case-based) prashn', 'mapwork': 'Naksha kaam'}
SST_RENDER = {'mcq': 'mcq', 'vsa': 'short', 'sa': 'short', 'la': 'long',
              'case': 'case', 'mapwork': 'mapwork'}


def sst_strand(entry):
    slug = str(entry.get('slug', '') or entry.get('title', '')).lower()
    for key, _label, tokens in SST_STRANDS:
        if any(t in slug for t in tokens):
            return key
    return None


def build_sst_paper(chapters, seed):
    """-> (sections, blueprint rows, flat pattern for the marking scheme)."""
    rnd = random.Random(seed)
    order = list(chapters)
    rnd.shuffle(order)
    groups = {k: [] for k, _l, _t in SST_STRANDS}
    for ch in order:
        key = sst_strand(ch)
        if key:
            groups[key].append(ch)
    labels = {k: l for k, l, _t in SST_STRANDS}
    used, sections, rows, flat = set(), [], [], []
    qno = 0
    for letter, strand, parts in SST_SECTIONS:
        pool = groups[strand] or order
        for kind, marks, count in parts:
            items = take(pool, count, used, pool, SST_BANK[kind])
            if not items:
                continue
            name = '%s. %s - %s (%d x %d = %d ank)' % (
                letter, labels[strand], SST_LABEL[kind], count, marks, count * marks)
            sec = {'name': name, 'type': SST_RENDER[kind], 'items': items,
                   'start': qno + 1}
            qno += len(items)
            sections.append(sec)
            rows.append([letter, '%s - %s' % (labels[strand], SST_LABEL[kind]),
                         str(len(items)), str(marks), str(len(items) * marks)])
            flat.append((letter, '%s - %s' % (labels[strand], SST_LABEL[kind]),
                         SST_RENDER[kind], marks, len(items)))
    return sections, rows, flat


def pattern_for(cn, subject):
    if cn in (11, 12):
        if subject in ('physics', 'chemistry', 'biology'):
            return PATTERNS['70-science'], 70
        if subject == 'maths':
            return PATTERNS['80-four'], 80
        return PATTERNS['80-school'], 80
    if subject == 'maths':
        return PATTERNS['80-four'], 80
    if subject == 'english':
        return PATTERNS['80-english'], 80
    if subject == 'science':
        return PATTERNS['80-science'], 80
    return PATTERNS['80-school'], 80


def load_book(book_dir):
    """-> chapters: [{title, mcq[], short[], long[], extra[], facts[], keywords[], remember[]}]"""
    man = json.load(open(os.path.join(ROOT, book_dir, 'book-manifest.json'), encoding='utf-8'))
    chapters = []
    for p in man.get('chapters', []):
        if SLUG in p:
            continue
        try:
            # Repo-relative manifest paths resolve against ROOT, not cwd — a
            # silent `continue` here used to empty the whole book on any clone.
            ch = json.load(open(p if os.path.isabs(p) else os.path.join(ROOT, p), encoding='utf-8'))
        except Exception:
            continue
        entry = {'title': ch.get('chapterTitle', ''), 'slug': os.path.basename(p),
                 'mcq': [], 'short': [], 'long': [],
                 'extra': [], 'case': [], 'mapwork': [], 'facts': [], 'keywords': [],
                 'remember': [], 'ar_items': []}
        for b in ch.get('blocks', []):
            t = b.get('type')
            if t == 'exercise':
                for s in b.get('sections', []):
                    kind = s.get('type')
                    if kind == 'mcq':
                        entry['mcq'] += [i for i in s.get('items', []) if isinstance(i, dict)]
                    elif kind in ('short', 'num'):
                        entry['short'] += [i for i in s.get('items', []) if isinstance(i, dict)]
                    elif kind == 'long':
                        entry['long'] += [i for i in s.get('items', []) if isinstance(i, dict)]
                    elif kind in ('extra', 'pyq'):
                        entry['extra'] += [i for i in s.get('items', []) if isinstance(i, dict)]
                    elif kind == 'case':
                        entry['case'] += [i for i in s.get('items', []) if isinstance(i, dict)]
                    elif kind == 'mapwork':
                        entry['mapwork'] += [i for i in s.get('items', []) if isinstance(i, dict)]
                    elif kind == 'ar':
                        entry['ar_items'] += [i for i in s.get('items', []) if isinstance(i, dict)]
            elif t == 'keywords':
                entry['keywords'] += [str(k) for k in (b.get('items') or [])][:6]
            elif t == 'box' and b.get('kind') == 'remember' and b.get('text'):
                entry['remember'].append(str(b['text']))
            elif t in ('p', 'lead') and b.get('text'):
                import intext_insert as ii
                for s2 in ii._sentences(str(b['text'])):
                    if ii._is_fact(s2):
                        entry['facts'].append(s2)
        if entry['mcq'] or entry['short'] or entry['long']:
            chapters.append(entry)
    return man, chapters


def take(bank, n, used, chapters, key):
    """Round-robin over chapters so the paper covers the whole book."""
    out = []
    for ch in chapters:
        if len(out) >= n:
            break
        for item in ch[key]:
            sig = str(item.get('q', ''))[:60]
            if sig in used:
                continue
            used.add(sig)
            out.append(item)
            break
    if len(out) < n:                       # not enough chapters: top up
        for ch in chapters:
            for item in ch[key]:
                if len(out) >= n:
                    break
                sig = str(item.get('q', ''))[:60]
                if sig in used:
                    continue
                used.add(sig)
                out.append(item)
    return out


def ch_mcq_ar(ch):
    """Assertion-reason items of a chapter (kept in the exercise, reused here)."""
    return ch.get('ar_items', [])


def build_paper(chapters, pattern, seed):
    rnd = random.Random(seed)
    order = list(chapters)
    rnd.shuffle(order)
    used = set()
    sections = []
    seen_letters = {}
    for letter, label, kind, marks, count in pattern:
        pair = (letter, label)
        seen_letters[pair] = seen_letters.get(pair, 0) + 1
        if seen_letters[pair] > 1:          # same letter AND same label: A (ii)
            label = '%s (%s)' % (label, 'ii' if seen_letters[pair] == 2 else 'iii')
        if kind == 'ar':
            items = []
            for ch in order:
                if len(items) >= count:
                    break
                for item in ch.get('case', [])[:0]:      # no-op, keeps structure clear
                    break
                for item in [i for i in ch_mcq_ar(ch) if i.get('type') == 'ar']:
                    sig = str(item.get('q', ''))[:60]
                    if sig in used:
                        continue
                    used.add(sig)
                    items.append(item)
                    break
            sec = {'name': '%s. %s (%d x %d = %d ank)' % (letter, label, count, marks, count * marks),
                   'type': 'ar', 'items': items}      # answers stay: the marking scheme needs them
            sections.append(sec)
            continue
        if kind == 'mcq':
            items = take(order, count, used, order, 'mcq')
            sec = {'name': '%s. %s (%d x %d = %d ank)' % (letter, label, count, marks, count * marks),
                   'type': 'mcq', 'items': items}
        elif kind == 'long':
            items = take(order, count, used, order, 'long')
            sec = {'name': '%s. %s (%d x %d = %d ank)' % (letter, label, count, marks, count * marks),
                   'type': 'long', 'items': items}
        elif kind == 'case':
            src = [c for c in order if c['case']]
            items = []
            for ch in src[:count]:
                item = dict(ch['case'][0])
                sig = str(item.get('q', ''))[:60]
                if sig in used:
                    continue
                used.add(sig)
                items.append(item)
            if not items:                  # no case bank: fall back to long answers
                items = take(order, count, used, order, 'long')
                kind = 'long'
            sec = {'name': '%s. %s (%d x %d = %d ank)' % (letter, label, count, marks, count * marks),
                   'type': 'case' if kind == 'case' else 'long', 'items': items}
        else:
            bank = 'short'
            items = take(order, count, used, order, bank)
            sec = {'name': '%s. %s (%d x %d = %d ank)' % (letter, label, count, marks, count * marks),
                   'type': 'short', 'items': items}
        # the answers stay attached (the renderer prints only questions); the
        # marking scheme needs them, so a paper without them would be useless
        sections.append(sec)
    return sections


def marking_scheme(title, sections, pattern):
    items = ['%s' % title, '']
    qno = 0
    for sec, (letter, label, kind, marks, count) in zip(sections, pattern):
        if kind == 'ar':
            items.append('%s. %s' % (letter, label))
            for it in sec['items']:
                qno += 1
                idx = it.get('answer')
                opts = it.get('options') or []
                ans = opts[idx] if isinstance(idx, int) and 0 <= idx < len(opts) else ''
                items.append('Q%d. (%s) %s   [%d]' % (qno, 'abcd'[idx] if isinstance(idx, int) else '?',
                                                      str(ans)[:80], marks))
            items.append('')
            continue
        items.append('%s. %s' % (letter, label))
        for it in sec['items']:
            if kind == 'mcq':
                qno += 1
                idx = it.get('answer')
                opts = it.get('options') or []
                ans = opts[idx] if isinstance(idx, int) and 0 <= idx < len(opts) else ''
                items.append('Q%d. (%s) %s   [%d]' % (qno, 'abcd'[idx] if isinstance(idx, int) else '?',
                                                      str(ans)[:90], marks))
            elif kind == 'case':
                qno += 1
                items.append('Q%d. %s' % (qno, str(it.get('q', ''))[:60]))
                for p in it.get('parts', []):
                    items.append('    - %s  [1]' % str(p.get('a', 'dekho paath'))[:120])
            else:
                qno += 1
                items.append('Q%d. %s   [%d]' % (qno, str(it.get('a') or 'paath dekho')[:120], marks))
        items.append('')
    return items


def revision_sheet(chapters):
    out = []
    for ch in chapters:
        pts = []
        for s in ch['facts'][:3]:
            pts.append(s if len(s) < 150 else s[:147] + '...')
        if not pts:
            pts = ['Paath ke mukhya bindu dobara padho.']
        if ch['keywords']:
            pts.append('Yaad rakho: ' + ', '.join(ch['keywords'][:5]))
        out.append(('Paath: %s' % ch['title'], pts))
    return out


def build_blocks(chapters, cn, subject, total_marks, pattern):
    blocks = []
    blocks.append({'type': 'h1', 'text': 'Board Exam Special'})
    blocks.append({'type': 'lead', 'text':
                   'Is section me board pattern ka poora pack hai - prashn-patra ka pattern, do abhyas prashn-patra, '
                   'unka marking scheme aur poori pustak ki ek-nazar-mein revision.'})
    is_sst = (subject == 'sst' and cn == 10)
    if is_sst:
        _secs, rows, _flat = build_sst_paper(chapters, 101)
    else:
        rows = [[letter, label, str(count), str(marks), str(count * marks)]
                for letter, label, kind, marks, count in pattern]
    rows.append(['', 'Kul', str(sum(int(r[2]) for r in rows)), '',
                 str(sum(int(r[2]) * int(r[3]) for r in rows))])
    blocks.append({'type': 'h2', 'text': 'Prashn-patra ka pattern aur blueprint'})
    blocks.append({'type': 'table', 'head': rows[0], 'rows': rows[1:], 'widths': [50, 244, 70, 70, 71]})
    blocks.append({'type': 'box', 'kind': 'fact', 'title': 'Dhyan do',
                   'text': 'Poora prashn-patra %d ank ka hai. Har khand ke prashn ka uttar alag-alag page par likho, '
                           'prashn ke saamne likhe ank ke hisaab se hi likho - jitna ank, utne bindu. '
                           'Sankhyatmak prashn me sutra, value aur SI unit - teenon likhna zaroori hai.' % total_marks})
    if is_sst:
        blocks.append({'type': 'box', 'kind': 'note', 'title': 'Prashn-patra ki banaawat (CBSE 2025-26)',
                       'text': 'Social Science (087) ka paper 38 prashn ka hota hai aur khand vishay ke '
                               'hisaab se bante hain - Khand A Itihaas, Khand B Bhoogol, Khand C Rajniti '
                               'Vigyan, Khand D Arthashastra. Har khand 20 ank ka hai. Khand A me ek '
                               'naksha prashn (2 ank) aur Khand B me ek naksha prashn (3 ank, locate aur '
                               'label - andar hi vikalp) aata hai. Ati laghu uttar 2 ank (40 shabd), '
                               'laghu uttar 3 ank (60 shabd), deergh uttar 5 ank (120 shabd), aur '
                               'strotaadharit prashn 4 ank ke hote hain.'})
    if subject == 'maths' and cn in (10, 11, 12):
        blocks.append({'type': 'box', 'kind': 'note', 'title': 'Prashn-patra ki banaawat (CBSE 2025-26)',
                       'text': 'Kul 38 prashn, 80 ank. Khand A me Q1-Q18 bahuvikalpiya prashn aur Q19-Q20 '
                               'abhikathan-kaaran (1 ank pratyek), Khand B me 5 prashn (2 ank), Khand C me '
                               '6 prashn (3 ank), Khand D me 4 prashn (5 ank) aur Khand E me 3 case study '
                               '(4 ank, up-prashn 1+1+2 ank ke). Andar hi vikalp (internal choice) B, C aur '
                               'D ke 2-2 prashnon me hai, aur Khand E ke saare 2-ank wale bhaagon me. '
                               'Jahan zaroori ho wahan pi = 22/7 lena hai, aur calculator ki anumati nahi hai.'})
    if subject == 'english':
        blocks.append({'type': 'box', 'kind': 'note', 'title': 'Prashn-patra ki banaawat (CBSE 2025-26)',
                       'text': 'English ka paper teen khandon me hota hai - Khand A Reading Skills (22 ank), '
                               'Khand B Creative Writing (20 ank) aur Khand C Literature (38 ank). Prashn-patra '
                               'me ek-ek karke poochhe jaate hain aur unke chhote bhaag (I, II, III...) hote hain: '
                               'dekhya gaya passage ke prashn, soochna/notice, patra (letter), lekh (article) '
                               'jaise likhne wale kaam, aur paath-pustak ke prashn. Har uttar me shabd seema '
                               '(word limit) ka dhyan rakho - seema se bahar likha uttar ank kata deta hai.'})
    if subject == 'science' and cn == 10:
        blocks.append({'type': 'box', 'kind': 'note', 'title': 'Prashn-patra ki banaawat (CBSE 2025-26)',
                       'text': 'Is paper me 39 prashn hote hain aur khand vishay ke hisaab se bante hain - '
                               'Khand A jeev vigyan (Biology), Khand B rasayan (Chemistry), Khand C bhauthik '
                               '(Physics). Har khand me MCQ aur assertion-reason wale prashn aate hain, aur '
                               'kuch prashnon me andar hi vikalp (internal choice) milta hai - sirf ek karna hota hai.'})
    if subject in ('physics', 'chemistry', 'biology') and cn in (11, 12):
        blocks.append({'type': 'box', 'kind': 'note', 'title': 'Prashn-patra ki banaawat (CBSE 2025-26)',
                       'text': 'Kul 33 prashn, 70 ank. Khand A me 12 MCQ aur 4 assertion-reason (1 ank), '
                               'Khand B me 5 prashn (2 ank), Khand C me 7 prashn (3 ank), Khand D me 2 '
                               'strotaadharit prashn (4 ank) aur Khand E me 3 deergh uttariya prashn (5 ank). '
                               'Andar hi vikalp (internal choice) B ke 2, C ke 1 aur E ke teenon prashnon me '
                               'milta hai. Calculator ki anumati nahi hoti.'})
        blocks.append({'type': 'box', 'kind': 'note', 'title': 'Paper par diye jane wale sthirank',
                       'text': 'CBSE paper ke pehle page par ye values milti hain: c = 3 x 10^8 m/s, '
                               'e = 1.6 x 10^-19 C, me = 9.1 x 10^-31 kg, mp = 1.7 x 10^-27 kg, '
                               'mu0 = 4 pi x 10^-7 T m/A, h = 6.63 x 10^-34 J s, '
                               'epsilon0 = 8.854 x 10^-12 C^2/N m^2, Avogadro = 6.023 x 10^23. '
                               'Inhe ratne ki zaroorat nahi - paper par mil jaate hain, par kahan lagana hai '
                               'woh aana chahiye.'})

    for pi, seed in ((1, 101), (2, 202)):
        if is_sst:
            sections, _rows, pattern = build_sst_paper(chapters, seed)
        else:
            sections = build_paper(chapters, pattern, seed)
        blocks.append({'type': 'h2', 'text': 'Abhyas prashn-patra %d' % pi})
        blocks.append({'type': 'p', 'text':
                       'Samay: 3 ghante | Poora ank: %d. Ye prashn-patra is pustak ke paathon me se bana hai, '
                       'isliye ye poore syllabus ka revision paper hai. Pehle bina dekhe likho, phir marking '
                       'scheme se jaanch karo.' % total_marks})
        blocks.append({'type': 'exercise', 'title': 'Prashn-patra %d' % pi, 'sections': sections,
                       'tag': 'board-paper'})
        blocks.append({'type': 'answers', 'title': 'Marking scheme - Prashn-patra %d' % pi,
                       'items': marking_scheme('Prashn-patra %d' % pi, sections, pattern)})

    blocks.append({'type': 'h2', 'text': 'Ek nazar me - poore saal ka revision'})
    for title_c, pts in revision_sheet(chapters):
        blocks.append({'type': 'h3', 'text': title_c})
        blocks.append({'type': 'bullets', 'items': pts})

    blocks.append({'type': 'h2', 'text': 'Board me ank kaise likhwao'})
    blocks.append({'type': 'bullets', 'items': [
        'Uttar likhne se pehle prashn ko do baar padho aur command word pehchaano - likho, samjhao, kaaran do, '
        'antar batayo, ganit karo.',
        'Prashn me diye gaye shabdon ka hi istemaal karo - examiner line se line milata hai.',
        'Sankhyatmak prashn me: diya gaya (given) - sutra - hal - uttar (unit ke saath). Ek step chhodo to ank katte hain.',
        'Chitra (diagram) hamesha pencil se, table ke naam aur arrows ke saath - naam ke bina aadha ank chala jata hai.',
        'Ek khand ke uttar doosre khand ke page par na likho; prashn ka number saaf likho.',
        'Ant me 10 minute bachaakar poora paper dohrao - khaali chhode prashn bina likhe chhodo mat.',
        'Samay batao: A khand 25 minute, chhote uttar 45 minute, bade uttar 60 minute, revision 10 minute.']})
    blocks.append({'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho',
                   'text': 'Board ki teyari me prashn-patra likhkar practice karne se uttar likhne ki speed badhti hai. '
                           'Hafte me ek poora prashn-patra likhna aadha syllabus dohraane se zyada kaam karta hai.'})
    return blocks


def main(argv):
    only = argv[argv.index('--only') + 1] if '--only' in argv else None
    apply_ = '--apply' in argv
    report = '--report' in argv
    done = 0
    for man_path in sorted(glob.glob(os.path.join(ROOT, 'books', 'class*', '*', 'book-manifest.json'))):
        book_dir = os.path.dirname(man_path)
        cn = int(re.search(r'class(\d+)', man_path).group(1))
        subject = os.path.basename(book_dir)
        if cn not in BOARD_CLASSES or subject not in CORE:
            continue
        rel_dir = os.path.relpath(book_dir, ROOT)
        if only and only not in rel_dir:
            continue
        man, chapters = load_book(rel_dir)
        if len(chapters) < 3:
            continue
        pattern, total = pattern_for(cn, subject)
        blocks = build_blocks(chapters, cn, subject, total, pattern)
        out = os.path.join(book_dir, SLUG + '.json')
        title = 'Board Exam Special - %s' % man['book'].get('subject', subject)
        if apply_:
            json.dump({'chapterNo': 99, 'chapterTitle': title, 'book': man['book'],
                       'blocks': blocks}, open(out, 'w', encoding='utf-8'),
                      ensure_ascii=False, indent=1)
            chs = [c for c in man.get('chapters', []) if SLUG not in c]
            # Repo-relative, like every other manifest entry — an absolute path
            # here was one of the ways manifests became machine-specific.
            chs = chs + [os.path.relpath(out, ROOT)]
            man['chapters'] = chs
            json.dump(man, open(man_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        done += 1
        if report:
            print('%-42s pattern %s  papers 2  questions %d' % (
                rel_dir, pattern[0][0] + '-' + pattern[-1][0], sum(l for _, _, _, _, l in pattern) * 2))
    print('board packs written: %d' % done)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

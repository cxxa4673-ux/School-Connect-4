#!/usr/bin/env python3
"""
board_enrich.py — turn classes 9-12 exercises into the CBSE board pattern.

What it does to every chapter of a board class (9, 10, 11, 12):

  * renames the sections the way a board paper does and prints the marks -
    A. Bahuvikalpiya (1), B. Abhikathan-kaaran (1), C. Ati laghu, D. Laghu (2),
    E. Sankhyatmak (2-3), F. Deergh (5), G. Strotaadharit (4), H. HOTS
  * adds **assertion-reason** questions (the pattern CBSE made compulsory) built
    from the chapter's own statements, so every answer is checkable
  * adds a **case/source-based** question (4 marks) whose passage is the
    chapter's own lead + opening lines and whose parts come from the chapter
  * moves the questions that carry numbers/units into the numericals section

Nothing is invented: assertions, reasons, answers and passages all come from the
text the student is reading.  The tool is idempotent (tagged blocks are rebuilt).

    python3 scripts/bookgen/board_enrich.py --report
    python3 scripts/bookgen/board_enrich.py --apply [--only class10]
"""
import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

import intext_insert as ii                                  # noqa: E402

BOARD_CLASSES = (9, 10, 11, 12)
BOARD_SUBJECTS = ('science', 'maths', 'sst', 'english', 'hindi', 'sanskrit',
                  'physics', 'chemistry', 'biology', 'school-extra', 'social-science')
TAG = 'board-enriched'
NUMERIC_SUBJECTS = ('science', 'maths', 'physics', 'chemistry', 'biology', 'sst')

CAUSE = ('isliye', 'kyunki', 'ke karan', 'se hota', 'se hoti', 'ke kaaran', 'is karan',
         'ki vajah', 'faisla', 'badhata', 'ghatata', 'kam kar', 'zyada kar')
NUMBERISH = re.compile(r'(\d|\bN\b|C\b|=|->|\^|%)')

SECTION_MAP = {
    'mcq': 'A. Bahuvikalpiya prashn (1 ank)',
    'ar': 'B. Abhikathan aur kaaran (1 ank)',
    'vsa': 'C. Ati laghu uttariya (1 ank)',
    'short': 'D. Laghu uttariya (2 ank)',
    'num': 'E. Sankhyatmak prashn (2-3 ank)',
    'long': 'F. Deergh uttariya (5 ank)',
    'case': 'G. Strotaadharit (case-based) prashn (4 ank)',
    'pyq': 'H. Board-shaili prashn',
    'extra': 'I. HOTS - uchchtar chintan prashn',
}


def _facts(ch, limit=14):
    out = []
    for b in ch.get('blocks', []):
        if b.get('type') == 'p' and b.get('text'):
            for s in ii._sentences(str(b['text'])):
                if ii._is_fact(s) and '->' not in s and len(s) < 170:
                    out.append(s)
    return out[:limit]


def _tables(ch):
    return [b for b in ch.get('blocks', []) if b.get('type') == 'table' and b.get('rows')]


def _words(s):
    return set(w for w in re.findall(r'[A-Za-z]{4,}', s.lower()))


def assertion_reason(ch, want=3):
    facts = _facts(ch)
    items, used_a, used_r = [], set(), set()

    def add(a, r, code, why):
        if a in used_a or r in used_r or a == r:
            return False
        used_a.add(a)
        used_r.add(r)
        items.append((a, r, code, why))
        return True

    # (a) a cause pair printed in the book itself
    for i in range(len(facts) - 1):
        a, r = facts[i], facts[i + 1]
        if any(c in r.lower() for c in CAUSE) and len(r) < 150 and len(a) < 150:
            if add(a, r, 'a', 'Paath kehta hai: %s' % r):
                break
    # (b) both true but the reason belongs to another part of the chapter
    for i in range(len(facts)):
        for j in range(len(facts) - 1, -1, -1):
            if abs(i - j) < 3:
                continue
            a, r = facts[i], facts[j]
            if len(a) > 140 or len(r) > 140:
                continue
            if _words(a) & _words(r):
                continue                       # same topic: may really explain
            if add(a, r, 'b', 'Dono kathan sahi hain, par R, A ki vyakhya nahi karta - ye do alag baaton ke baare me hain.'):
                break
        if len(items) >= 2:
            break
    # (a) again from the later half, so the answer key is not all one letter
    for i in range(len(facts) // 2, len(facts) - 1):
        a, r = facts[i], facts[i + 1]
        if any(c in r.lower() for c in CAUSE) and len(a) < 140 and len(r) < 140:
            if add(a, r, 'a', 'Paath kehta hai: %s' % r):
                break
    # top up with plain (a) pairs from the book's own explanation style
    for i in range(1, len(facts) - 1):
        if len(items) >= want:
            break
        a, r = facts[i], facts[i + 1]
        if len(a) > 130 or len(r) > 130:
            continue
        add(a, r, 'b', 'Dono sahi hain; R is chapter ke doosre hisse ki baat hai.')
    return items[:want]


def case_based(ch):
    facts = _facts(ch, limit=8)
    if len(facts) < 3:
        return None
    lead = ''
    for b in ch.get('blocks', []):
        if b.get('type') == 'lead' and b.get('text'):
            lead = str(b['text'])
            break
    passage = ' '.join(facts[:3] if not lead else facts[:2]).strip()
    passage = ' '.join(passage.split()[:75])
    term = None
    for b in ch.get('blocks', []):
        if b.get('type') == 'keywords':
            for k in b.get('items') or []:
                if re.search(r'\b%s\b' % re.escape(str(k)), passage, re.I):
                    term = str(k)
                    break
        if term:
            break
    parts = []
    if term:
        parts.append(('Passage me aaye "%s" shabd ka arth apne shabdon me likho.' % term,
                      facts[0] if term.lower() in facts[0].lower() else
                      'Paath me likha hai: %s' % facts[0]))
    parts.append(('Passage / paath ke aadhaar par ek line me likho: %s' % facts[-1][:90],
                  facts[-1]))
    tables = _tables(ch)
    if tables:
        head, rows = tables[0].get('head') or [], tables[0].get('rows') or []
        if len(head) >= 2 and rows:
            parts.append(('Table ke aadhaar par batao: %s ke liye kya diya gaya hai?'
                          % str(rows[0][0]), str(rows[0][1])))
    parts.append(('Is topic ka rozana jeevan me ek udaharan likho.', 'Paath ke udaharan dekho aur apna udaharan likho.'))
    return ('Aadhaar paath: %s' % str(ch.get('chapterTitle', ''))[:60], passage, parts[:4])


def _kind_from_name(name):
    """Old chapter files carry a friendly section name but no type."""
    n = str(name or '').lower()
    if 'option' in n or 'mcq' in n or 'bahuvikalpiya' in n:
        return 'mcq'
    if 'ati laghu' in n or 'ek shabd' in n:
        return 'vsa'
    if 'bade jawab' in n or 'deergh' in n:
        return 'long'
    if 'sochne' in n or 'hots' in n:
        return 'extra'
    if 'sankhya' in n:
        return 'num'
    if 'strotaadharit' in n or 'case' in n:
        return 'case'
    return 'short'


def enrich(ch, subject):
    """Rebuild the exercise of one board-class chapter."""
    ex_blocks = [b for b in ch.get('blocks', []) if b.get('type') == 'exercise']
    if not ex_blocks:
        return 0
    ex = ex_blocks[0]
    sections = ex.get('sections') or []
    have = {s.get('type') for s in sections}
    new_sections = []
    for s in sections:
        kind = s.get('type') or _kind_from_name(s.get('name'))
        s['type'] = kind
        s['name'] = SECTION_MAP.get(kind, s.get('name'))
        new_sections.append(s)
    by_type = {s.get('type'): s for s in new_sections}
    # assertion-reason (board pattern B)
    if 'ar' not in have:
        ar = assertion_reason(ch)
        if ar:
            items = []
            for a, r, code, why in ar:
                items.append({'q': 'Abhikathan (A): %s\nKaaran (R): %s' % (a, r),
                              'a': '%s - %s' % (code, why),
                              'options': ['Dono sahi hain aur R, A ki sahi vyakhya hai',
                                          'Dono sahi hain, par R, A ki vyakhya nahi hai',
                                          'A sahi hai, R galat hai', 'A galat hai, R sahi hai'],
                              'answer': 'abcd'.index(str(code)[0].lower()), 'type': 'ar'})
            new_sections.append({'name': SECTION_MAP['ar'], 'type': 'ar', 'items': items})
    # case-based (board pattern G)
    if 'case' not in have:
        cb = case_based(ch)
        if cb:
            title_c, passage, parts = cb
            new_sections.append({'name': SECTION_MAP['case'], 'type': 'case', 'items': [
                {'q': title_c, 'passage': passage,
                 'parts': [{'q': q, 'a': a} for q, a in parts], 'type': 'case'}]})
    # numericals (board pattern E): move the questions that carry numbers
    if subject in NUMERIC_SUBJECTS and 'num' not in have:
        moved = []
        for kind in ('short', 'long'):
            sec = by_type.get(kind)
            if not sec:
                continue
            keep, move = [], []
            for it in sec['items']:
                q = str(it.get('q') if isinstance(it, dict) else it)
                (move if NUMBERISH.search(q) else keep).append(it)
            if move and len(keep) >= 1:
                sec['items'] = keep
                moved += move
        if moved:
            new_sections.append({'name': SECTION_MAP['num'], 'type': 'num', 'items': moved})
    order = ['mcq', 'ar', 'vsa', 'short', 'num', 'long', 'case', 'pyq', 'extra']
    new_sections.sort(key=lambda s: order.index(s['type']) if s.get('type') in order else 99)
    ex['sections'] = new_sections
    ex['tag'] = TAG
    return len(new_sections)


def chapter_files(only=None):
    for f in sorted(glob.glob(os.path.join(ROOT, 'books', 'class*', '*', 'ch*.json'))):
        if only and only not in f:
            continue
        cn = int(re.search(r'class(\d+)', f).group(1))
        subj = f.split('/')[-2]
        if cn in BOARD_CLASSES and subj in BOARD_SUBJECTS:
            yield f, subj


def main(argv):
    only = argv[argv.index('--only') + 1] if '--only' in argv else None
    apply_ = '--apply' in argv
    report = '--report' in argv
    n_ch, n_ar, n_case, n_num = 0, 0, 0, 0
    for f, subj in chapter_files(only):
        ch = json.load(open(f, encoding='utf-8'))
        before = sum(len(s.get('items', [])) for b in ch.get('blocks', [])
                     if b.get('type') == 'exercise' for s in b.get('sections', []))
        enrich(ch, subj)
        after = sum(len(s.get('items', [])) for b in ch.get('blocks', [])
                    if b.get('type') == 'exercise' for s in b.get('sections', []))
        kinds = {s.get('type') for b in ch.get('blocks', []) if b.get('type') == 'exercise'
                 for s in b.get('sections', [])}
        n_ch += 1
        n_ar += 'ar' in kinds
        n_case += 'case' in kinds
        n_num += 'num' in kinds
        if report and n_ch <= 5:
            print('%-56s sections=%d questions %d -> %d' % (f.replace(ROOT + '/', ''), len(kinds), before, after))
        if apply_:
            json.dump(ch, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('board chapters %d | with assertion-reason %d | case-based %d | numericals %d'
          % (n_ch, n_ar, n_case, n_num))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

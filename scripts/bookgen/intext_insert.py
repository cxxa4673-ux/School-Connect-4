#!/usr/bin/env python3
"""
intext_insert.py — in-text questions through the chapter, like NCERT prints.

Every chapter currently has *one* "Socho aur batao" box.  A real textbook asks
small questions again and again while the student is reading, so that revision
happens on the spot.  This tool adds two more question boxes (at roughly one
third and two thirds of the chapter) for **every** subject and class.

The questions are mined from the chapter's own text, never invented:

  * fill in the blank - the sentence with its key term removed (answer = term)
  * definition - "X kya hai?" answered by the exact sentence of the book
  * true / false - a statement of the book, answer says why
  * table look-up - "table se batao: <row> ka <column> kya hai?"

Answers travel with the question, so they land in the chapter answer key
("Paath ke beech ke prashn") - the student can check without a teacher.

    python3 scripts/bookgen/intext_insert.py --report
    python3 scripts/bookgen/intext_insert.py --apply [--only class10]
"""
import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

import deva_books                                            # noqa: E402

MARK = 'intext-mined'          # tag so a rebuild replaces its own boxes
SKIP_SUBJECTS = ()             # every subject gets in-text questions

# sentence helpers -----------------------------------------------------------
WRONG_START = ('jab', 'yadi', 'isliye', 'kyunki', 'jaise', 'aur', 'par', 'lekin',
               'yahi', 'kuch', 'in ', 'un ', 'ye ', 'wo ', 'isake', 'usake')
# a sentence that tells the student to *do* something is an activity, not a fact
IMPERATIVE = ('likho', 'banao', 'karo', 'karो', 'daalo', 'dekho', 'socho', 'chuno', 'jao', 'rakho',
              'guzaro', 'uthao', 'ragad', 'suno', 'bolo', 'padho', 'gao', 'dikhao', 'poochho',
              'chipo', 'sekho', 'try', 'draw', 'write', 'colour', 'read', 'say', 'make', 'take',
              'point', 'paint', 'measure', 'collect', 'ask', 'look', 'help', 'keep', 'visit')


def _sentences(text):
    parts = re.split(r'(?<=[.!?])\s+', str(text).strip())
    return [p.strip() for p in parts if len(p.strip()) > 30]


def _is_fact(s):
    low = s.lower()
    if low.startswith(WRONG_START):
        return False
    if '?' in s or s.count('=') > 2:
        return False
    words = re.findall(r"[a-z']+", low)
    if words and words[-1].rstrip('.') in IMPERATIVE:      # an instruction
        return False
    if any(w in ('likho', 'banao', 'karo', 'daalo', 'dekho', 'socho', 'chuno', 'rakho')
           for w in words[:3]):
        return False
    if '________' in s or '____' in s:
        return False
    return 4 <= len(s.split()) <= 34


def _key_term(s):
    """The most 'nameable' term of a sentence: longest capitalised / bracketed word."""
    words = re.findall(r'[A-Za-z][A-Za-z0-9()+\-\.]{3,}', s)
    words = [w for w in words if w.lower() not in ('kehte', 'hoti', 'hota', 'hai', 'hain', 'karte', 'liye')]
    if not words:
        return None
    words.sort(key=lambda w: (-len(w), w))
    return words[0]


class ChapterFacts(object):
    """Everything an in-text question needs from one chapter."""

    def __init__(self, ch):
        self.ch = ch
        self.title = ch.get('chapterTitle', '')
        self.paras, self.boxes, self.tables, self.terms = [], [], [], []
        for b in ch.get('blocks', []):
            t = b.get('type')
            if t in ('p', 'lead') and b.get('text'):
                text = str(b['text'])
                if t == 'p':                       # lead is an intro, not a fact
                    self.paras.append(text)
            elif t == 'box' and b.get('text'):
                title = str(b.get('title', '')).lower()
                if b.get('kind') in ('remember', 'activity', 'fun'):
                    continue                      # a tip / task, not a fact statement
                if 'tip' in title or 'yaad' in title or 'activity' in title or 'kaam' in title:
                    continue
                self.boxes.append(str(b['text']))
            elif t == 'table' and b.get('rows'):
                head = [str(h).lower() for h in (b.get('head') or [])]
                if head and (head[0] in ('shabd', 'word') or
                             any(h in ('arth', 'meaning', 'matlab') for h in head)):
                    continue                      # a glossary: not a look-up table
                self.tables.append(b)
            elif t == 'keywords':
                for k in b.get('items') or []:
                    k = str(k).strip()
                    if 4 <= len(k) <= 42:
                        self.terms.append(k)

    def sentences(self):
        out = []
        for txt in self.paras + self.boxes:
            for s in _sentences(txt):
                if _is_fact(s):
                    out.append(s)
        return out

    def _blank(self, used):
        """Fill in the blank - the term comes from the word bank when possible."""
        for term in self.terms + [None]:
            for s in self.sentences():
                if s in used:
                    continue
                pick = term if (term and re.search(r'\b%s\b' % re.escape(term), s)) else _key_term(s)
                if not pick or len(pick) < 4 or pick.lower() in ('sahi', 'galat'):
                    continue
                blanked = re.sub(r'\b%s\b' % re.escape(pick), '________', s, count=1)
                if '________' in blanked and len(blanked) < 190:
                    used.add(s)
                    return {'q': 'Khaali sthaan bharo: %s' % blanked, 'a': pick}
            if term is None:
                break
        return None

    def _definition(self, used):
        """'<X> kya hai?' - X is a word-bank term, the answer is the book's own line."""
        for term in self.terms:
            for s in self.sentences():
                if s in used or not re.search(r'\b%s\b' % re.escape(term), s):
                    continue
                low = s.lower()
                defines = any(mark in low for mark in (
                    ' hota hai', ' hoti hai', ' hote hain', ' kehte hain', ' kahlata hai',
                    ' kaha jata hai', 'shabd ka matlab', ' ka matlab hai', ' ek ', ' hai ek '))
                if defines and 'kahani' not in low and '"' not in s:
                    used.add(s)
                    return {'q': '%s kya hai? Apne shabdon me likho.' % term, 'a': s}
        return None

    def _table(self, used, row=0):
        for t in self.tables:
            head, rows = t.get('head') or [], t.get('rows') or []
            if len(head) >= 2 and len(rows) > row and len(rows[row]) > 1:
                key = str(rows[row][0])
                ans = str(rows[row][1])[:90]
                if ans and ans.lower() not in ('-', 'nahi'):
                    if (key, row) in used:
                        continue
                    used.add((key, row))
                    return {'q': 'Table dekhkar batao: %s ka %s kya hai?'
                                 % (key, str(head[1]).lower()), 'a': ans}
        return None

    def _true_false(self, used):
        pool = [_s for txt in self.paras for _s in _sentences(txt) if _is_fact(_s)] or self.sentences()
        for s in reversed(pool):
            if s in used:
                continue
            used.add(s)
            return {'q': 'Sahi ya galat batao: %s' % s, 'a': 'Sahi - ye baat paath me likhi hai.'}
        return None

    def questions(self, limit=3, part=0, used=None):
        """-> [{q, a}] mined from this chapter's own text.  part 0 / 1 pick
        different sentences so the two in-text boxes never repeat themselves."""
        used = used if used is not None else set()
        pool = (self._blank, self._definition, lambda u: self._table(u, row=part),
                self._true_false)
        if part == 1:
            pool = (self._table, self._definition, self._blank, self._true_false)
        qs = []
        for fn in pool:
            if len(qs) >= limit:
                break
            if fn is self._table:
                q = fn(used)
            else:
                q = fn(used)
            if q:
                qs.append(q)
        return qs


# ---------------------------------------------------------------------------
def chapter_files(only=None, subject_filter=None):
    for f in sorted(glob.glob(os.path.join(ROOT, 'books', 'class*', '*', 'ch*.json'))):
        if only and only not in f:
            continue
        group = f.split('/')[-2]
        if group in ('school-extra', 'extra') or group in SKIP_SUBJECTS:
            continue
        if subject_filter and group not in subject_filter:
            continue
        yield f


def strip_mined(ch):
    keep = []
    for b in ch.get('blocks', []):
        if b.get('tag') == MARK:
            continue
        keep.append(b)
    ch['blocks'] = keep
    return ch


def insert_boxes(ch, lang='en'):
    """Insert two question boxes: after ~1/3 and ~2/3 of the prose."""
    facts = ChapterFacts(ch)
    blocks = ch['blocks']
    if not facts.paras:
        return 0, 0
    total = len([b for b in blocks if b.get('type') in ('p', 'lead')]) or 1
    targets = [max(1, int(total / 3)), max(2, int(2 * total / 3))]
    used = set()
    first = facts.questions(limit=3, part=0, used=used)
    second = facts.questions(limit=3, part=1, used=used)
    if not first or not second:
        return 0, 0
    boxes = [{'type': 'qbox', 'kind': 'intext', 'title': 'Ruko aur socho',
              'items': first, 'tag': MARK},
             {'type': 'qbox', 'kind': 'intext', 'title': 'Paath ke beech ke prashn',
              'items': second, 'tag': MARK}]
    out, seen_p, bi = [], 0, 0
    for b in blocks:
        if b.get('type') in ('p', 'lead') and b.get('text'):
            seen_p += 1
        if 'tag' in b and b.get('tag') == MARK:
            continue                      # replace an older mined box
        if bi < 2 and seen_p >= targets[bi] and b.get('type') in ('p', 'lead'):
            out.append(boxes[bi])
            bi += 1
        out.append(b)
    while bi < 2:                          # short chapter: keep both boxes at the end
        out.append(boxes[bi])
        bi += 1
    ch['blocks'] = out
    return len(first), len(second)


def main(argv):
    only = argv[argv.index('--only') + 1] if '--only' in argv else None
    apply_ = '--apply' in argv
    report = '--report' in argv
    changed, total_q, files = 0, 0, 0
    for f in chapter_files(only):
        files += 1
        ch = json.load(open(f, encoding='utf-8'))
        strip_mined(ch)
        n1, n2 = insert_boxes(ch)
        if not n1:
            continue
        total_q += n1 + n2
        changed += 1
        if apply_:
            json.dump(ch, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        if report and changed <= 6:
            print('%-58s +%d in-text questions' % (f.replace(ROOT + '/', ''), n1 + n2))
    print('chapters: %d | with in-text questions: %d | questions added: %d'
          % (files, changed, total_q))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

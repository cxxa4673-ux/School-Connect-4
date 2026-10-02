#!/usr/bin/env python3
"""
build_book.py — assemble a whole book PDF from chapter JSON files.

Usage:
    python3 scripts/bookgen/build_book.py <manifest.json> <out.pdf>

Manifest:
{
  "book": { series, classLabel, subject, tagline, level, author, edition },
  "coverArt": "books/assets/....jpg",
  "howToUse": "optional paragraph for the teacher/parent page",
  "chapters": ["books/class1/maths/ch01-....json", ...]
}

Extras over the single-chapter engine (bookgen.py):
  * in-text question boxes ("Socho aur batao") like a real school book
  * MCQ / short / long / HOTS exercise sections
  * word bank ("Naye shabd")
  * count-the-objects activity (vector-drawn: ball, apple, star, flower, kite, leaf)
  * number line (addition / subtraction / patterns)
  * contents page with real page numbers (two-pass render)
  * chapter header carries the current chapter name
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bookgen
from bookgen import (ACCENT, CONTENT_W, INK, MARGIN_BOTTOM, MARGIN_TOP, MARGIN_X,
                     MUTED, PAGE_H, PAGE_W, RULE, Book, PDF, case_parts, draw_cover,
                     num, option_letter, text_width, wrap)

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))


def root_path(p):
    """Manifest chapter paths are repo-relative (older manifests were written
    with machine-specific absolute paths — resolve those too, but never let a
    relative one depend on the caller's cwd)."""
    return p if os.path.isabs(p) else os.path.join(ROOT, p)

# extra box styles used by school books
bookgen.BOX_STYLES.update({
    'intext': {'fill': (1.0, 0.985, 0.94), 'stroke': (0.83, 0.62, 0.16), 'title': (0.60, 0.42, 0.05)},
    'board': {'fill': (0.94, 0.96, 1.0), 'stroke': (0.20, 0.38, 0.72), 'title': (0.10, 0.24, 0.55)},
    'question': {'fill': (0.95, 0.94, 1.0), 'stroke': (0.42, 0.31, 0.78), 'title': (0.28, 0.19, 0.58)},
    'keywords': {'fill': (0.94, 0.97, 1.0), 'stroke': (0.20, 0.52, 0.72), 'title': (0.10, 0.33, 0.50)},
    'remember': {'fill': (0.96, 0.98, 0.93), 'stroke': (0.45, 0.62, 0.20), 'title': (0.28, 0.40, 0.10)},
    'fun': {'fill': (1.0, 0.95, 0.97), 'stroke': (0.85, 0.35, 0.55), 'title': (0.62, 0.18, 0.36)},
    'note': {'fill': (0.97, 0.97, 0.94), 'stroke': (0.55, 0.55, 0.45), 'title': (0.36, 0.36, 0.28)},
    'mistake': {'fill': (1.0, 0.95, 0.95), 'stroke': (0.78, 0.24, 0.22), 'title': (0.58, 0.13, 0.12)},
    'formula': {'fill': (0.94, 0.98, 0.97), 'stroke': (0.10, 0.48, 0.44), 'title': (0.04, 0.30, 0.28)},
    'revision': {'fill': (0.96, 0.98, 0.93), 'stroke': (0.42, 0.58, 0.18), 'title': (0.25, 0.36, 0.08)},
    'pyq': {'fill': (1.0, 0.97, 0.90), 'stroke': (0.80, 0.52, 0.10), 'title': (0.52, 0.33, 0.02)},
})

SHAPES = ('ball', 'apple', 'star', 'flower', 'kite', 'leaf', 'pencil', 'mango')

# --- UI strings (the bits that live in code, not in the chapter JSON) --------
# The Devanagari driver fills this in so a Hindi book says "पाठ 3" and
# "अभ्यास" instead of "Chapter 3" / "Abhyas".
UI = {'Paath ke beech ke prashnon ke uttar': 'In-text questions - answers',
      'Ruko aur socho': 'Stop and think', 'Paath ke beech ke prashn': 'Questions in the middle'}


def t(s):
    return UI.get(s, s)


def mark_words(n):
    """(2 marks) / (1 mark) - a printed book spells it out."""
    try:
        n = int(n)
    except (TypeError, ValueError):
        return str(n)
    unit_word = t('marks')
    if unit_word == 'marks':            # English UI
        return '%d %s' % (n, 'mark' if n == 1 else 'marks')
    return '%d %s' % (n, unit_word)


MODERN_FONTS = ('DR', 'DB')          # Mukta: the friendly school-book face


def use_modern_fonts():
    """English-medium books get the same embedded modern font the Hindi books
    use (Mukta), instead of the built-in Times.  Called by build() unless the
    caller has already chosen fonts (the Devanagari driver does)."""
    if bookgen.UNICODE_FONTS:
        return
    try:
        import ttfpdf
        here = os.path.dirname(os.path.abspath(__file__))
        fonts = os.path.join(os.path.dirname(os.path.dirname(here)), 'books', 'assets', 'fonts')
        reg = os.path.join(fonts, 'Mukta-Regular.ttf')
        bold = os.path.join(fonts, 'Mukta-Bold.ttf')
        if not (os.path.exists(reg) and os.path.exists(bold)):
            return
        ttfpdf.register('DR', reg)
        ttfpdf.register('DB', bold)
        bookgen.use_unicode_fonts({'T': 'DR', 'TB': 'DB', 'TI': 'DR', 'H': 'DB', 'HB': 'DB'},
                                  {k: ttfpdf.get(k) for k in MODERN_FONTS})
    except Exception:
        pass                                              # built-in fonts still work


class SchoolBook(Book):
    """Book + the block types a real school textbook uses."""

    # ---------- extra blocks ----------
    def question_box(self, block):
        items = [str(i.get('q')) if isinstance(i, dict) else str(i) for i in (block.get('items') or [])]
        style = 'intext' if block.get('kind') == 'intext' else 'question'
        self.box(style, block.get('title', 'Socho aur batao'), block.get('text', ''), items=items)

    def word_bank(self, block):
        self.box('keywords', block.get('title', 'Naye shabd'), '', items=block.get('items'))

    def mcq_block(self, items, start=1):
        size = self.body_size - 0.5
        for i, item in enumerate(items, start):
            for line in wrap('Q%d. %s' % (i, item.get('q', '')), size, 'TB', CONTENT_W):
                self.need(20)
                self.pdf.text(MARGIN_X, self.y, size, 'TB', line, INK)
                self.y += size + 4.5
            opts = [str(o) for o in item.get('options', [])]
            col_w = (CONTENT_W - 18) / 2.0
            letters = UI.get('mcq_letters', 'abcd')
            for r in range(0, len(opts), 2):
                self.need(18)
                for k in range(2):
                    idx = r + k
                    if idx >= len(opts):
                        break
                    # a 5th (or 26th) option must not IndexError the build.
                    letter = letters[idx] if idx < len(letters) else option_letter(idx)
                    label = '(%s) %s' % (letter, opts[idx])
                    limit = col_w - 14
                    if text_width(label, size, 'T') > limit:      # keep the columns apart
                        while label and text_width(label + '...', size, 'T') > limit:
                            label = label[:-1]
                        label = label.rstrip() + '...'
                    self.pdf.text(MARGIN_X + 14 + k * (col_w + 18), self.y, size, 'T', label, INK)
                self.y += size + 5
            self.y += 6

    @staticmethod
    def _qt(item):
        """Exercise items may be plain strings or {q, a} / {q, options, answer} dicts."""
        if isinstance(item, dict):
            return str(item.get('q') or item.get('text') or '')
        return str(item)

    def case_block(self, items, start=1):
        size = self.body_size - 1.0
        for i, item in enumerate(items, start):
            self.need(46)
            self.pdf.text(MARGIN_X, self.y, size, 'TB', 'Q%d. %s' % (i, item.get('q', '')), INK)
            self.y += size + 4
            passage = str(item.get('passage', ''))
            lines = wrap(passage, size - 0.4, 'TI', CONTENT_W - 24)
            box_h = len(lines) * (size + 3.4) + 14
            self.need(box_h + 12)
            top = self.y
            self.pdf.round_rect(MARGIN_X + 8, top, CONTENT_W - 8, box_h, 5,
                                fill=(0.985, 0.985, 0.975), stroke=(0.78, 0.80, 0.84), line=0.7)
            yy = top + 10
            for line in lines:
                self.pdf.text(MARGIN_X + 18, yy, size - 0.4, 'TI', line, (0.24, 0.28, 0.34))
                yy += size + 3.4
            self.y = top + box_h + 6
            # case_parts(): school-extra sample papers key their sub-questions
            # as `sub`, board chapters as `parts` — reading only `parts` printed
            # the passage and then dropped every sub-question.
            for pi, part in enumerate(case_parts(item), 1):
                for line in wrap('%d. %s' % (pi, self._qt(part)), size, 'T', CONTENT_W - 18):
                    self.need(18)
                    self.pdf.text(MARGIN_X + 16, self.y, size, 'T', line, INK)
                    self.y += size + 4
            self.y += 8

    def exercise(self, block):
        self.heading(block.get('title', 'Abhyas'), 2)
        # flat exercise (one list of questions) — used by the older chapter format
        if block.get('items') and not block.get('sections'):
            self.bullets([self._qt(i) for i in block['items']], numbered=True, size=self.body_size - 1.0)
            return
        for section in block.get('sections', []):
            if section.get('name'):
                self.heading(section['name'], 3)
            kind = section.get('type')
            start = int(section.get('start') or 1)      # papers number Q1..Q38
            if kind == 'mcq':
                self.mcq_block(section.get('items', []), start=start)
            elif kind == 'case':
                self.case_block(section.get('items', []), start=start)
            elif kind in ('ar', 'num', 'vsa', 'pyq', 'mapwork'):
                self.qa_block(section.get('items', []), start=start)
            else:
                self.bullets([self._qt(i) for i in section.get('items', [])], numbered=True, size=self.body_size - 1.0)

    def qa_block(self, items, show_options=True, start=1):
        """Numbered question list; keeps line breaks inside a question and prints
        the standard four options for assertion-reason items."""
        size = self.body_size - 1.0
        for i, item in enumerate(items, start):
            text = self._qt(item)
            first = True
            for chunk in str(text).split('\n'):
                for line in wrap(('Q%d. ' % i if first else '') + chunk, size, 'T', CONTENT_W):
                    self.need(16)
                    self.pdf.text(MARGIN_X, self.y, size, 'T', line, INK)
                    self.y += size + 4
                    first = False
            opts = item.get('options') if isinstance(item, dict) and show_options else None
            if opts:
                for oi, opt in enumerate(opts):
                    label = '(%s) %s' % ('abcd'[oi], opt)
                    for line in wrap(label, size - 0.4, 'T', CONTENT_W - 18):
                        self.need(15)
                        self.pdf.text(MARGIN_X + 16, self.y, size - 0.4, 'T', line, (0.30, 0.33, 0.40))
                        self.y += size + 3.6
            self.y += 4

    def collect_intext_answers(self, chapter):
        out = []
        for block in chapter.get('blocks', []):
            if block.get('type') != 'qbox':
                continue
            for qi, item in enumerate(block.get('items') or [], 1):
                if isinstance(item, dict) and item.get('a'):
                    out.append('%d. %s' % (qi, str(item['a'])[:150]))
        return out

    def collect_answers(self, chapter):
        """Every question that carries its own answer lands in the chapter answer key."""
        out = []
        for block in chapter.get('blocks', []):
            if block.get('type') != 'exercise':
                continue
            for si, section in enumerate(block.get('sections', []), 1):
                letters = UI.get('section_letters', 'ABCDEFGH')
                letter = letters[si - 1] if si <= len(letters) else str(si)
                stype = section.get('type')
                try:
                    start = int(section.get('start') or 1)   # sections can continue numbering (Q19..)
                except (TypeError, ValueError):
                    start = 1
                for qi, item in enumerate(section.get('items', []), start):
                    if not isinstance(item, dict):
                        continue
                    if stype == 'mcq':
                        idx = item.get('answer')
                        opts = item.get('options', [])
                        if isinstance(idx, int) and 0 <= idx < len(opts):
                            out.append('%s%d. (%s) %s' % (letter, qi, option_letter(idx), str(opts[idx])[:70]))
                    elif stype == 'ar' or item.get('type') == 'ar':
                        idx = item.get('answer')
                        out.append('%s%d. (%s) %s' % (letter, qi, option_letter(idx) if isinstance(idx, int) else '?',
                                                      str(item.get('a', '')).replace('\n', ' - ')[:110]))
                    elif stype == 'case' or item.get('type') == 'case':
                        # case_parts() so `sub`-keyed sample papers also answer;
                        # an item-level `a` still answers parts-less entries.
                        parts = case_parts(item)
                        for pi, part in enumerate(parts, 1):
                            if part.get('a'):
                                out.append('%s%d(%d). %s' % (letter, qi, pi, str(part['a'])[:110]))
                        if not parts and item.get('a'):
                            out.append('%s%d. %s' % (letter, qi, str(item['a'])[:110]))
                    elif item.get('a'):
                        out.append('%s%d. %s' % (letter, qi, str(item['a'])))
        return out

    def objects(self, block):
        shape = block.get('shape', 'ball')
        total = int(block.get('count', 5))
        per_row = int(block.get('perRow', min(5, total)))
        per_row = max(1, min(per_row, total))
        rows = int(math.ceil(total / float(per_row)))
        box_h = rows * 56 + 20
        self.need(box_h + 26)
        top = self.y
        self.pdf.round_rect(MARGIN_X, top, CONTENT_W, box_h, 8, fill=(1, 1, 0.98), stroke=(0.90, 0.74, 0.30), line=0.9)
        gap = (CONTENT_W - 90) / max(1, per_row - 1) if per_row > 1 else 0
        for i in range(total):
            r, c = divmod(i, per_row)
            cx = MARGIN_X + 45 + c * gap
            cy = top + 34 + r * 56
            self.draw_shape(shape, cx, cy, 18)
        self.y = top + box_h + 8
        if block.get('caption'):
            for line in wrap(block['caption'], self.body_size - 2, 'TI', CONTENT_W):
                self.pdf.text_center(PAGE_W / 2, self.y, self.body_size - 2, 'TI', line, MUTED)
                self.y += self.body_size + 3
        self.y += 10

    def draw_shape(self, shape, cx, cy, r):
        p = self.pdf
        if shape in ('ball', 'apple'):
            colour = (0.94, 0.36, 0.32) if shape == 'apple' else (0.27, 0.62, 0.92)
            p.circle(cx, cy, r, fill=colour)
            if shape == 'apple':
                p.line(cx, cy - r, cx + 3, cy - r - 8, (0.45, 0.30, 0.15), 2.0)
            else:
                p.circle(cx - r * 0.35, cy - r * 0.35, r * 0.28, fill=(1, 1, 1))
        elif shape == 'star':
            pts = []
            for k in range(10):
                ang = -math.pi / 2 + k * math.pi / 5
                rad = r if k % 2 == 0 else r * 0.45
                pts.append((cx + rad * math.cos(ang), cy + rad * math.sin(ang)))
            path = ['%s %s m' % (num(pts[0][0]), num(PAGE_H - pts[0][1]))]
            for x, y in pts[1:]:
                path.append('%s %s l' % (num(x), num(PAGE_H - y)))
            path.append('h f')
            p._buf.append('%s %s %s rg ' % (num(0.99), num(0.80), num(0.20)) + ' '.join(path))
        elif shape == 'flower':
            for k in range(6):
                ang = k * math.pi / 3
                p.circle(cx + r * 0.62 * math.cos(ang), cy + r * 0.62 * math.sin(ang), r * 0.42, fill=(0.95, 0.62, 0.85))
            p.circle(cx, cy, r * 0.34, fill=(0.99, 0.85, 0.25))
        elif shape in ('kite', 'leaf'):
            colour = (0.95, 0.55, 0.20) if shape == 'kite' else (0.35, 0.70, 0.35)
            pts = [(cx, cy - r), (cx + r * 0.75, cy), (cx, cy + r), (cx - r * 0.75, cy)]
            path = ['%s %s m' % (num(pts[0][0]), num(PAGE_H - pts[0][1]))]
            for x, y in pts[1:]:
                path.append('%s %s l' % (num(x), num(PAGE_H - y)))
            path.append('h f')
            p._buf.append('%s %s %s rg ' % tuple(num(c) for c in colour) + ' '.join(path))
        elif shape == 'pencil':
            p.rect(cx - r * 0.22, cy - r, r * 0.44, r * 1.4, fill=(0.95, 0.72, 0.25))
            p._buf.append('%s %s %s rg %s %s m %s %s l %s %s l f' % (
                num(0.85), num(0.45), num(0.30), num(cx - r * 0.22), num(PAGE_H - (cy + r * 0.4)),
                num(cx + r * 0.22), num(PAGE_H - (cy + r * 0.4)), num(cx), num(PAGE_H - (cy + r * 0.95))))
        else:  # mango
            p.circle(cx, cy, r, fill=(0.99, 0.75, 0.20))
            p.line(cx, cy - r * 0.9, cx + 3, cy - r * 1.3, (0.45, 0.30, 0.15), 1.6)

    def number_line(self, block):
        lo = int(block.get('from', 0))
        hi = int(block.get('to', 10))
        step = max(1, int(block.get('step', 1)))
        self.need(78)
        y = self.y + 34
        self.pdf.line(MARGIN_X + 12, y, PAGE_W - MARGIN_X - 12, y, INK, 1.3)
        count = max(1, (hi - lo) // step)
        for i in range(count + 1):
            v = lo + i * step
            x = MARGIN_X + 12 + i * ((CONTENT_W - 24) / count)
            self.pdf.line(x, y - 6, x, y + 6, INK, 1.0)
            self.pdf.text_center(x, y + 24, self.body_size - 3, 'HB', str(v), INK)
        self.y = y + 40
        if block.get('caption'):
            for line in wrap(block['caption'], self.body_size - 2, 'TI', CONTENT_W):
                self.pdf.text_center(PAGE_W / 2, self.y, self.body_size - 2, 'TI', line, MUTED)
                self.y += self.body_size + 3
        self.y += 8

    def clock(self, block):
        """A friendly teaching clock: 12 hour marks, 4 big numbers, two hands."""
        t = str(block.get('time', '12:00'))
        try:
            hh, mm = [int(x) for x in t.split(':')]
        except Exception:
            hh, mm = 12, 0
        self.need(196)
        top = self.y
        r = 66
        cx = PAGE_W / 2
        cy = top + r + 14
        self.pdf.circle(cx, cy, r + 8, fill=(0.99, 0.98, 0.94), stroke=(0.25, 0.30, 0.40), width=1.8)
        for k in range(12):
            ang = -math.pi / 2 + k * math.pi / 6
            self.pdf.line(cx + (r - 5) * math.cos(ang), cy + (r - 5) * math.sin(ang),
                          cx + r * math.cos(ang), cy + r * math.sin(ang), (0.38, 0.43, 0.52), 1.2)
        for label, deg in (('12', -90), ('3', 0), ('6', 90), ('9', 180)):
            rad = math.radians(deg)
            self.pdf.text_center(cx + (r - 22) * math.cos(rad), cy + (r - 22) * math.sin(rad), 9.5, 'HB', label, INK)
        hour_ang = math.radians((hh % 12) * 30 + mm * 0.5 - 90)
        min_ang = math.radians(mm * 6 - 90)
        self.pdf.line(cx, cy, cx + (r * 0.48) * math.cos(hour_ang), cy + (r * 0.48) * math.sin(hour_ang), (0.15, 0.25, 0.45), 3.2)
        self.pdf.line(cx, cy, cx + (r * 0.76) * math.cos(min_ang), cy + (r * 0.76) * math.sin(min_ang), (0.85, 0.30, 0.25), 2.0)
        self.pdf.circle(cx, cy, 3.2, fill=(0.15, 0.25, 0.45))
        self.y = cy + r + 24
        if block.get('caption'):
            for line in wrap(block['caption'], self.body_size - 2, 'TI', CONTENT_W):
                self.pdf.text_center(PAGE_W / 2, self.y, self.body_size - 2, 'TI', line, MUTED)
                self.y += self.body_size + 3
        self.y += 8

    # ---------- board-layer blocks (classes 9-12) ----------
    def board_focus(self, block):
        """What the chapter is worth in the board paper, and how it is asked."""
        rows = []
        if block.get('unit'):
            rows.append(('Unit', block['unit']))
        if block.get('marks'):
            rows.append(('Ank', block['marks']))
        if block.get('asked'):
            rows.append(('Paper me kaise', block['asked']))
        if block.get('tip'):
            rows.append(('Tip', block['tip']))
        self.box('board', block.get('title', 'Board ki nazar me'), '',
                 items=['%s: %s' % r for r in rows])

    def pyq_block(self, block):
        self.box('pyq', block.get('title', 'Board me aise poochha jaata hai'), '',
                 items=['%s%s' % (it.get('q', ''), ' [%s]' % mark_words(it.get('marks', 1)))
                        for it in block.get('items', [])])

    def mistakes_block(self, block):
        self.box('mistake', block.get('title', 'Yahan galti hoti hai'), '', items=block.get('items'))

    def formula_block(self, block):
        self.box('formula', block.get('title', 'Yaad rakhne wale sutra'), '', items=block.get('items'))

    def revision_block(self, block):
        """'Ek nazar me' - a compact revision table."""
        self.heading(block.get('title', 'Ek nazar me'), 3)
        rows = block.get('rows', [])
        head = block.get('head') or ['Bindu', 'Yaad rakhne wali baat']
        self.table(head, rows, block.get('widths'))

    # ---------- dispatch ----------
    EXTRA = {'qbox': 'question_box', 'keywords': 'word_bank', 'exercise': 'exercise',
             'objects': 'objects', 'numberline': 'number_line', 'clock': 'clock',
             'boardfocus': 'board_focus', 'pyq': 'pyq_block', 'mistakes': 'mistakes_block',
             'formula': 'formula_block', 'revision': 'revision_block'}

    def render_block(self, block):
        kind = block.get('type')
        if kind in self.EXTRA:
            getattr(self, self.EXTRA[kind])(block)
        else:
            self.render([block])

    def render_chapter(self, chapter):
        self.meta['chapterTitle'] = chapter.get('chapterTitle', self.meta.get('chapterTitle', ''))
        self.new_page()
        if chapter.get('chapterNo') is not None:
            kicker = t('Chapter %s') % chapter['chapterNo']
            self.pdf.text(MARGIN_X, self.y, 9.5, 'HB', kicker.upper(), ACCENT)
            self.y += 14
        for block in chapter['blocks']:
            self.render_block(block)
        # answer key at the end of every chapter (built from the questions themselves)
        keys = self.collect_answers(chapter)
        explicit = any(b.get('type') == 'answers' for b in chapter['blocks'])
        if keys and not explicit:
            self.render([{'type': 'answers', 'title': t('Jawab - Answer key'), 'items': keys}])

    def page_index(self):
        return len(self.pdf.pages) + 1


def draw_book_cover(b, art_path, meta, n_chapters):
    """Whole-book front cover (a chapter cover would show the chapter name instead)."""
    pdf = b.pdf
    pdf.rect(0, 0, PAGE_W, PAGE_H, fill=(0.10, 0.16, 0.30))
    if art_path and os.path.exists(art_path):
        pdf.image_cover(art_path, 0, 0, PAGE_W, PAGE_H)
    pdf.rect(0, 0, PAGE_W, 352, fill=(1, 1, 1))
    pdf.rect(0, 350, PAGE_W, 3.4, fill=ACCENT)
    pdf.rect(0, PAGE_H - 62, PAGE_W, 62, fill=(1, 1, 1))
    pdf.text_center(PAGE_W / 2, 74, 12, 'HB', meta.get('series', 'School-Connect Books'), ACCENT)
    pdf.text_center(PAGE_W / 2, 100, 40, 'HB', meta.get('classLabel', 'Class'), INK)
    pdf.text_center(PAGE_W / 2, 152, 24, 'HB', meta.get('subject', 'Subject'), INK)
    pdf.line(PAGE_W / 2 - 70, 178, PAGE_W / 2 + 70, 178, ACCENT, 2.4)
    pdf.text_center(PAGE_W / 2, 194, 15, 'HB', t('Complete Textbook  \u2022  %d Chapters') % n_chapters, MUTED)
    y = 226
    for line in wrap(meta.get('tagline', ''), 13.5, 'T', PAGE_W - 130):
        pdf.text_center(PAGE_W / 2, y, 13.5, 'T', line, INK)
        y += 19
    pdf.text_center(PAGE_W / 2, 288, 11, 'T', t('Theory \u2022 diagrams \u2022 in-text questions \u2022 exercises \u2022 answer key'), MUTED)
    pdf.text_center(PAGE_W / 2, 306, 11, 'T', t('Written on the NCERT chapter list \u2014 original explanation'), MUTED)
    pdf.text_center(PAGE_W / 2, 330, 10.5, 'TI', meta.get('author', 'School-Connect Book Studio'), MUTED)
    pdf.text_center(PAGE_W / 2, PAGE_H - 40, 11, 'HB', meta.get('edition', 'First edition'), INK)
    pdf.text_center(PAGE_W / 2, PAGE_H - 24, 9, 'T', t('NOT for sale \u2014 study material for School-Connect learners'), MUTED)


def how_to_page(b, text, meta):
    """'How to use this book' + what the icons/blocks mean — a real book's front matter."""
    b.new_page()
    b.pdf.text(MARGIN_X, b.y, 20, 'HB', t('How to use this book'), INK)
    b.y += 18
    b.pdf.line(MARGIN_X, b.y, MARGIN_X + 54, b.y, ACCENT, 2.2)
    b.y += 24
    for para in text.split('\n'):
        if para.strip():
            b.para(para.strip(), size=b.body_size - 0.5)
    b.y += 6
    b.heading(t('Book ke andar kya-kya milega'), 2)
    rows = UI.get('how_to_rows') or [
        ['Lead', 'Chapter ki shuruaat me chhota, dilchasp parichay'],
        ['Diagrams', 'Bina kaam ki lines nahi — sirf samajhne wale chitra'],
        ['"Socho aur batao"', 'In-text sawaal: padhte-padhte muh se jawaab do'],
        ['Activity', 'Haath se karne wala kaam (ghar ya class me)'],
        ['Example', 'Hal kiya hua sawaal — step-by-step tarika'],
        ['Remember', 'Exam se pehle aakhri minute ka revision'],
        ['Fun fact', 'Mazedaar baat jo yaad reh jaati hai'],
        ['Naye shabd', 'Word bank — chapter ke zaroori shabd'],
        ['Abhyas', 'MCQ + chhote + lambe sawaal (board pattern)'],
        ['Answers', 'Chapter ke ant me har sawaal ka jawaab'],
    ]
    b.table([t('Naam'), t('Kaam')], rows, widths=[150, 333], size=9.6)
    if meta.get('level') == 'primary':
        b.box('fact', t('Bade logon ke liye'), t('Chhote bachche padh kar nahi, sunkar aur karke seekhte hain. '
              'Har chapter me pehle dekhna, phir ginti, phir likhna - isi kram me aage badhein. '
              'Sawaal ka jawaab jaldi na dein; bachche ko ginein, phir dekhein.'))


def end_page(b, meta, note=None):
    """Back matter: index of skills + a small 'what next' page."""
    b.new_page()
    b.pdf.text(MARGIN_X, b.y, 20, 'HB', t('Kya seekha - ek nazar me'), INK)
    b.y += 18
    b.pdf.line(MARGIN_X, b.y, MARGIN_X + 54, b.y, ACCENT, 2.2)
    b.y += 24
    b.para(meta.get('backNote', t('Har chapter me theory, sawaal aur jawab ek saath hain. '
                  'Revision ke liye pehle "Yaad rakho" box padho, phir "Abhyas" ke sawaal khud se karo.')))
    if note:
        b.box('remember', t('Aage kya?'), note)
    b.box('fact', t('%s - %s ke liye') % (meta.get('classLabel', ''), meta.get('subject', '')),
          t('Yeh book %s ke adhyayon ke hisaab se likhi gayi hai. Agli class ki book me inhi ideas '
            'ko gehraai se khola jaayega - isliye abhi base mazboot karo.') % meta.get('classLabel', ''))
    b.y += 4
    for line in wrap(t('Likha gaya: School-Connect Book Studio \u2022 Sabhi chitra original \u2022 '
                       'Bina kisi prakaashak ki anumati ke ise bechna mana hai.'), 9, 'TI', CONTENT_W):
        b.pdf.text(MARGIN_X, b.y, 9, 'TI', line, MUTED)
        b.y += 13


def contents_page(b, rows, how_to_use=None):
    """rows = [(title, page)] — drawn after the first pass knows the page numbers."""
    b.new_page()
    b.pdf.text(MARGIN_X, b.y, 20, 'HB', t('Index / Contents'), INK)
    b.y += 18
    b.pdf.line(MARGIN_X, b.y, MARGIN_X + 54, b.y, ACCENT, 2.2)
    b.y += 24
    for title, page in rows:
        for i, line in enumerate(wrap(title, b.body_size, 'T', CONTENT_W - 60)):
            b.pdf.text(MARGIN_X, b.y, b.body_size, 'T', line, INK)
            if i == 0:
                b.pdf.text(MARGIN_X + CONTENT_W - 24, b.y, b.body_size, 'TB', str(page), ACCENT)
            b.y += b.body_size + 5
        b.y += 3
    if how_to_use:
        b.y += 14
        for line in wrap(how_to_use, b.body_size - 1.5, 'TI', CONTENT_W):
            b.pdf.text(MARGIN_X, b.y, b.body_size - 1.5, 'TI', line, MUTED)
            b.y += b.body_size + 2


LAST_BOOK = None          # the book object of the last build (for QA)


def _build(manifest, out_path, page_map=None):
    global LAST_BOOK
    manifest = json.load(open(manifest))
    meta = dict(manifest['book'])
    meta.setdefault('bookTitle', '%s %s' % (meta.get('classLabel', ''), meta.get('subject', '')))
    meta.setdefault('series', 'School-Connect Books')
    meta.setdefault('chapterTitle', meta['bookTitle'])

    b = SchoolBook(meta)
    LAST_BOOK = b
    chapters = [json.load(open(root_path(p), encoding='utf-8')) for p in manifest['chapters']]
    draw_book_cover(b, manifest.get('coverArt'), meta, len(chapters))
    if manifest.get('howToUse'):
        how_to_page(b, manifest['howToUse'], meta)
    contents_page(b, page_map or [(c.get('chapterTitle', ''), '') for c in chapters])

    starts = []
    for chapter in chapters:
        starts.append(b.page_index())
        b.render_chapter(chapter)
    end_page(b, meta, manifest.get('endNote'))
    pages = b.pdf.save(out_path)
    return pages, starts


def build(manifest, out_path):
    use_modern_fonts()
    _, starts = _build(manifest, out_path)                       # pass 1: learn page numbers
    chapters = [json.load(open(root_path(p), encoding='utf-8'))
                for p in json.load(open(manifest))['chapters']]
    rows = [(c.get('chapterTitle', ''), starts[i]) for i, c in enumerate(chapters)]
    pages, _ = _build(manifest, out_path, rows)                  # pass 2: real page numbers
    return pages, rows


if __name__ == '__main__':
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(1)
    n, rows = build(sys.argv[1], sys.argv[2])
    print('wrote %s (%d pages)' % (sys.argv[2], n))
    for title, page in rows:
        print('   p%-4s %s' % (page, title))

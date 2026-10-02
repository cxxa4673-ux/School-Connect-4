#!/usr/bin/env python3
"""
bookgen.py — School-Connect book typesetter.

A dependency-free typesetter: takes a chapter JSON (see books/README.md) and
writes a real print-ready A4 PDF — cover page, contents, chapter pages with
headings, activity/example/fact boxes, vector diagrams, tables, exercises and
an answer key.

Why hand-rolled: the sandbox has no reportlab / pandoc / LaTeX / headless
browser and no network, so the PDF is written directly (PDF is a text format).
Base-14 fonts (Helvetica, Times) are built into every reader, so no font files
are needed; cover art is embedded as JPEG with the DCTDecode filter.

Usage:
    python3 scripts/bookgen/bookgen.py <chapter.json> <out.pdf>
"""

import json
import os
import sys

PAGE_W, PAGE_H = 595.28, 841.89          # A4 portrait, points
MARGIN_X = 56.0
MARGIN_TOP = 64.0
MARGIN_BOTTOM = 62.0
CONTENT_W = PAGE_W - 2 * MARGIN_X

FONTS = {
    'H': 'Helvetica', 'HB': 'Helvetica-Bold', 'HI': 'Helvetica-Oblique', 'HBI': 'Helvetica-BoldOblique',
    'T': 'Times-Roman', 'TB': 'Times-Bold', 'TI': 'Times-Italic',
}
# stable resource names -> base font names
FONT_RES = {name: 'F%d' % (i + 1) for i, name in enumerate(dict.fromkeys(FONTS.values()))}

INK = (0.11, 0.13, 0.18)
MUTED = (0.36, 0.40, 0.46)
ACCENT = (0.16, 0.36, 0.72)
RULE = (0.84, 0.86, 0.90)

BOX_STYLES = {
    'activity': {'fill': (1.0, 0.97, 0.88), 'stroke': (0.88, 0.63, 0.09), 'title': (0.55, 0.38, 0.03)},
    'example': {'fill': (0.92, 0.95, 1.0), 'stroke': (0.16, 0.36, 0.72), 'title': (0.10, 0.24, 0.52)},
    'fact': {'fill': (0.92, 0.98, 0.94), 'stroke': (0.12, 0.55, 0.33), 'title': (0.05, 0.35, 0.20)},
    'warning': {'fill': (1.0, 0.94, 0.94), 'stroke': (0.83, 0.20, 0.16), 'title': (0.60, 0.11, 0.09)},
}

_CHAR_W = {
    ' ': 278, '!': 278, '"': 355, '#': 556, '$': 556, '%': 889, '&': 667, "'": 191,
    '(': 333, ')': 333, '*': 389, '+': 584, ',': 278, '-': 333, '.': 278, '/': 278,
    ':': 278, ';': 278, '<': 584, '=': 584, '>': 584, '?': 556, '@': 1015,
    '[': 278, '\\': 278, ']': 278, '^': 469, '_': 556, '`': 333, '{': 334, '|': 260, '}': 334, '~': 584,
}


# ---------------------------------------------------------------------------
# optional embedded Unicode fonts (Devanagari books) — see ttfpdf.py
# ---------------------------------------------------------------------------
FONT_KEY_MAP = {}          # e.g. {'H': 'DR', 'HB': 'DB', ...} set by the driver
UNICODE_FONTS = {}         # key -> ttfpdf.UnicodeFont

try:
    import ttfpdf
except Exception:                                     # pragma: no cover
    ttfpdf = None


def use_unicode_fonts(mapping, fonts=None):
    """Route the base-14 font keys to embedded TrueType fonts."""
    FONT_KEY_MAP.clear()
    FONT_KEY_MAP.update(mapping)
    if fonts:
        UNICODE_FONTS.update(fonts)


def font_key(font):
    return FONT_KEY_MAP.get(font, font)


def text_width(text, size, font):
    """Approximate advance width — good enough for wrapping and centring."""
    font = font_key(font)
    uf = UNICODE_FONTS.get(font)
    if uf is not None:
        return uf.width(str(text), size)
    total = 0.0
    for ch in text:
        w = _CHAR_W.get(ch)
        if w is None:
            if ch.isdigit():
                w = 556
            elif ch.isupper():
                w = 690
            elif ch.islower():
                w = 520
            else:
                w = 500
        if 'Bold' in font:
            w *= 1.06
        if font.startswith('Times'):
            w *= 0.93
        total += w
    return total * size / 1000.0


def wrap(text, size, font, width):
    words = str(text).split()
    lines, cur = [], ''
    for word in words:
        probe = word if not cur else cur + ' ' + word
        if text_width(probe, size, font) <= width or not cur:
            cur = probe
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines or ['']


# ----------------------------------------------------------------------------
# Exercise item helpers — shared by bookgen.py and build_book.py
# ----------------------------------------------------------------------------
def option_letter(i):
    """Option label letter: a, b, c, ... — never an IndexError, even above 26."""
    return chr(ord('a') + i) if 0 <= i < 26 else 'a%d' % (i - 25)


def exercise_q(item):
    """Exercise items may be plain strings or {q, a} / {q, options, answer} dicts."""
    if isinstance(item, dict):
        return str(item.get('q') or item.get('text') or '')
    return str(item)


def case_parts(item):
    """Sub-questions of a case-based item. Board chapters use `parts`, the
    school-extra sample papers use `sub` — reading only `parts` used to drop
    every sub-question of those papers from both the page and the answer key."""
    if not isinstance(item, dict):
        return []
    parts = item.get('parts') or item.get('sub') or []
    return [p for p in parts if isinstance(p, dict)]


def enc_cp(s):
    """Keep only characters the WinAnsi (cp1252) built-in fonts can show."""
    out = []
    for ch in str(s):
        try:
            ch.encode('cp1252')
            out.append(ch)
        except UnicodeEncodeError:
            out.append('?')
    return ''.join(out)


def esc(s):
    s = enc_cp(s)
    return s.replace('\\', r'\\').replace('(', r'\(').replace(')', r'\)')


def num(v):
    out = '%.2f' % v
    return out.rstrip('0').rstrip('.') if '.' in out else out


def jpeg_size(path):
    with open(path, 'rb') as fh:
        data = fh.read()
    if data[:8] == b'\x89PNG\r\n\x1a\n':                 # PNG: IHDR holds the size
        w = int.from_bytes(data[16:20], 'big')
        h = int.from_bytes(data[20:24], 'big')
        return w, h, 4
    i = 2
    while i < len(data) - 1:
        if data[i] != 0xFF:
            i += 1
            continue
        marker = data[i + 1]
        if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            h = data[i + 5] << 8 | data[i + 6]
            w = data[i + 7] << 8 | data[i + 8]
            comps = data[i + 9]
            return w, h, comps
        if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
            i += 2
        else:
            i += 2 + (data[i + 2] << 8 | data[i + 3])
    raise ValueError('could not read JPEG size: %s' % path)


class PDF:
    """Minimal PDF writer: pages of vector/text content plus embedded JPEGs."""

    def __init__(self):
        self.pages = []           # list of {'content': str, 'images': [names]}
        self._buf = []
        self._imgs = []           # [{'name','path','w','h'}]
        self.violations = []      # text drawn outside the printable band
        self.used_unicode = set()  # font keys that need embedding
        self.runs = []            # (page, x, y_top, width, size, text) for the overlap check
        self.new_page()

    # ---------- page & graphics ----------
    def new_page(self):
        if self._buf:
            self.pages.append({'content': '\n'.join(self._buf), 'images': list(self._page_images)})
        self._buf = []
        self._page_images = []

    def image(self, path, x, y, w, h):
        name = 'Im%d' % (len(self._imgs) + 1)
        iw, ih, comps = jpeg_size(path)
        self._imgs.append({'name': name, 'path': path, 'w': iw, 'h': ih, 'comps': comps})
        self._page_images.append(name)
        # y is the top edge in our layout space -> convert
        self._buf.append('q %s 0 0 %s %s %s cm /%s Do Q' % (
            num(w), num(h), num(x), num(PAGE_H - y - h), name))

    def image_cover(self, path, x, y_top, w, h):
        """Place a JPEG so it covers the given box (aspect kept, overflow clipped)."""
        name = 'Im%d' % (len(self._imgs) + 1)
        iw, ih, comps = jpeg_size(path)
        self._imgs.append({'name': name, 'path': path, 'w': iw, 'h': ih, 'comps': comps})
        self._page_images.append(name)
        scale = max(w / float(iw), h / float(ih))
        dw, dh = iw * scale, ih * scale
        dx, dy_top = x + (w - dw) / 2.0, y_top + (h - dh) / 2.0
        x0, y0 = x, PAGE_H - y_top - h
        self._buf.append('q %s %s %s %s re W n %s 0 0 %s %s %s cm /%s Do Q' % (
            num(x0), num(y0), num(w), num(h), num(dw), num(dh), num(dx), num(PAGE_H - dy_top - dh), name))

    def text(self, x, y_top, size, font, s, color=INK):
        if y_top < 26 or y_top > 812 or x < 40 or x > PAGE_W - 40:
            self.violations.append((round(x, 1), round(y_top, 1), str(s)[:48]))
        self.runs.append((len(self.pages), x, y_top, text_width(s, size, font), size, str(s)))
        key = font_key(font)
        uf = UNICODE_FONTS.get(key)
        if uf is not None:                       # Devanagari / Unicode path
            gids, _adv, positions = uf.shape(str(s), record=True, want_positions=True)
            if not gids:
                return
            self.used_unicode.add(key)
            res = 'U%s' % (sorted(UNICODE_FONTS).index(key) + 1)
            scale = size / float(uf.upem)
            baseline = PAGE_H - y_top
            self._buf.append('%s %s %s rg' % (num(color[0]), num(color[1]), num(color[2])))
            pen = 0.0
            run_hex, run_x = [], None

            def flush():
                if run_hex:
                    self._buf.append('BT /%s %s Tf 1 0 0 1 %s %s Tm <%s> Tj ET' % (
                        res, num(size), num(run_x), num(baseline), ''.join(run_hex)))
                    run_hex[:] = []

            for gid, (x_adv, x_off, y_off) in zip(gids, positions):
                if x_off == 0 and y_off == 0:
                    if not run_hex:
                        run_x = x + pen * scale
                    run_hex.append('%04X' % gid)
                else:                            # mark / reph / matra needs exact placing
                    flush()
                    self._buf.append('BT /%s %s Tf 1 0 0 1 %s %s Tm <%04X> Tj ET' % (
                        res, num(size), num(x + (pen + x_off) * scale),
                        num(baseline + y_off * scale), gid))
                pen += x_adv
            flush()
            return
        f = FONT_RES[FONTS[font]]
        self._buf.append('BT %s %s %s rg /%s %s Tf %s %s Td (%s) Tj ET' % (
            num(color[0]), num(color[1]), num(color[2]), f, num(size), num(x), num(PAGE_H - y_top), esc(s)))

    def text_center(self, cx, y_top, size, font, s, color=INK):
        self.text(cx - text_width(s, size, font) / 2.0, y_top, size, font, s, color)

    def rect(self, x, y_top, w, h, fill=None, stroke=None, line=0.8):
        ops = []
        if fill:
            ops.append('%s %s %s rg' % tuple(num(c) for c in fill))
        if stroke:
            ops.append('%s %s %s RG %s w' % (num(stroke[0]), num(stroke[1]), num(stroke[2]), num(line)))
        ops.append('%s %s %s %s re %s' % (num(x), num(PAGE_H - y_top - h), num(w), num(h), 'B' if (fill and stroke) else ('f' if fill else 'S')))
        self._buf.append(' '.join(ops))

    def round_rect(self, x, y_top, w, h, r, fill=None, stroke=None, line=0.8):
        k = 0.5523 * r
        x0, y0 = x, PAGE_H - y_top - h          # bottom-left in PDF space
        x1, y1 = x + w, PAGE_H - y_top          # top-right
        p = []
        p.append('%s %s m' % (num(x0 + r), num(y0)))
        p.append('%s %s l' % (num(x1 - r), num(y0)))
        p.append('%s %s %s %s %s %s c' % (num(x1 - r + k), num(y0), num(x1), num(y0 + r - k), num(x1), num(y0 + r)))
        p.append('%s %s l' % (num(x1), num(y1 - r)))
        p.append('%s %s %s %s %s %s c' % (num(x1), num(y1 - r + k), num(x1 - r + k), num(y1), num(x1 - r), num(y1)))
        p.append('%s %s l' % (num(x0 + r), num(y1)))
        p.append('%s %s %s %s %s %s c' % (num(x0 + r - k), num(y1), num(x0), num(y1 - r + k), num(x0), num(y1 - r)))
        p.append('%s %s l' % (num(x0), num(y0 + r)))
        p.append('%s %s %s %s %s %s c' % (num(x0), num(y0 + r - k), num(x0 + r - k), num(y0), num(x0 + r), num(y0)))
        ops = []
        if fill:
            ops.append('%s %s %s rg' % tuple(num(c) for c in fill))
        if stroke:
            ops.append('%s %s %s RG %s w' % (num(stroke[0]), num(stroke[1]), num(stroke[2]), num(line)))
        ops.append(' '.join(p))
        ops.append('B' if (fill and stroke) else ('f' if fill else 'S'))
        self._buf.append(' '.join(ops))

    def line(self, x1, y1_top, x2, y2_top, color=RULE, width=0.8):
        self._buf.append('%s %s %s RG %s w %s %s m %s %s l S' % (
            num(color[0]), num(color[1]), num(color[2]), num(width),
            num(x1), num(PAGE_H - y1_top), num(x2), num(PAGE_H - y2_top)))

    def circle(self, cx, cy_top, r, fill=None, stroke=None, width=0.8):
        k = 0.5523 * r
        x, y = cx, PAGE_H - cy_top
        ops = []
        if fill:
            ops.append('%s %s %s rg' % tuple(num(c) for c in fill))
        if stroke:
            ops.append('%s %s %s RG %s w' % (num(stroke[0]), num(stroke[1]), num(stroke[2]), num(width)))
        ops.append('%s %s m' % (num(x + r), num(y)))
        ops.append('%s %s %s %s %s %s c' % (num(x + r), num(y + k), num(x + k), num(y + r), num(x), num(y + r)))
        ops.append('%s %s %s %s %s %s c' % (num(x - k), num(y + r), num(x - r), num(y + k), num(x - r), num(y)))
        ops.append('%s %s %s %s %s %s c' % (num(x - r), num(y - k), num(x - k), num(y - r), num(x), num(y - r)))
        ops.append('%s %s %s %s %s %s c' % (num(x + k), num(y - r), num(x + r), num(y - k), num(x + r), num(y)))
        ops.append('B' if (fill and stroke) else ('f' if fill else 'S'))
        self._buf.append(' '.join(ops))

    def arrow(self, x1, y1_top, x2, y2_top, color=ACCENT, width=1.2, head=5.0):
        import math
        self.line(x1, y1_top, x2, y2_top, color, width)
        ang = math.atan2(-(y2_top - y1_top), x2 - x1)
        for side in (0.6, -0.6):
            hx = x2 - head * math.cos(ang - side)
            hy = y2_top + head * math.sin(ang - side)
            self.line(x2, y2_top, hx, hy, color, width)

    # ---------- output ----------
    def save(self, path):
        self.new_page()
        objects = []

        def add(body):
            objects.append(body)
            return len(objects)

        catalog_id = add(None)   # 1
        pages_id = add(None)     # 2
        font_ids = {}
        for res, base in FONT_RES.items():
            font_ids[base] = add('<< /Type /Font /Subtype /Type1 /BaseFont /%s /Encoding /WinAnsiEncoding >>' % base)
        img_ids = {}
        for img in self._imgs:
            with open(img['path'], 'rb') as fh:
                raw = fh.read()
            cs = '/DeviceRGB' if img['comps'] == 3 else '/DeviceGray'
            header = ('<< /Type /XObject /Subtype /Image /Width %d /Height %d /ColorSpace %s '
                      '/BitsPerComponent 8 /Filter /DCTDecode /Length %d >>\nstream\n' % (
                          img['w'], img['h'], cs, len(raw)))
            img_id = len(objects) + 1
            objects.append(header.encode('cp1252', errors='replace') + raw + b'\nendstream')
            img_ids[img['name']] = img_id

        # ---- embedded Unicode fonts (one subset per used font) ----
        uni_ids = {}
        for ik, key in enumerate(sorted(UNICODE_FONTS)):
            if key not in self.used_unicode:
                continue
            uf = UNICODE_FONTS[key]
            res = 'U%d' % (ik + 1)
            program = uf.subset_bytes()
            flags = 4                              # symbolic: glyph ids, Identity-H
            bbox, asc, desc, cap = uf.font_bbox()
            scale = 1000.0 / float(uf.upem)
            ff = add(b'<< /Length %d /Length1 %d >>\nstream\n' % (len(program), len(program)) + program + b'\nendstream')
            descr = add('<< /Type /FontDescriptor /FontName /%s /Flags %d /FontBBox [%s] '
                        '/ItalicAngle 0 /Ascent %d /Descent %d /CapHeight %d /StemV 80 /FontFile2 %d 0 R >>' % (
                            uf.name, flags,
                            ' '.join('%d' % int(v * scale) for v in bbox),
                            int(asc * scale), int(desc * scale), int(cap * scale), ff))
            cid = add('<< /Type /Font /Subtype /CIDFontType2 /BaseFont /%s /CIDSystemInfo '
                      '<< /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor %d 0 R '
                      '/DW 1000 /W %s /CIDToGIDMap /Identity >>' % (uf.name, descr, uf.w_array()))
            cmap = uf.to_unicode_cmap().encode('ascii', 'replace')
            tu = add(b'<< /Length %d >>\nstream\n' % len(cmap) + cmap + b'\nendstream')
            uni_ids[key] = add('<< /Type /Font /Subtype /Type0 /BaseFont /%s /Encoding /Identity-H '
                               '/DescendantFonts [%d 0 R] /ToUnicode %d 0 R >>' % (uf.name, cid, tu))

        font_res = ' '.join('/%s %d 0 R' % (res, font_ids[base]) for res, base in FONT_RES.items())
        if uni_ids:
            font_res += ' ' + ' '.join('/U%d %d 0 R' % (sorted(UNICODE_FONTS).index(key) + 1, oid)
                                       for key, oid in uni_ids.items())
        xobj_res = ' '.join('/%s %d 0 R' % (name, oid) for name, oid in img_ids.items())
        resources = '<< /Font << %s >>%s >>' % (font_res, (' /XObject << %s >>' % xobj_res) if xobj_res else '')

        first_page_id = len(objects) + 1
        for page in self.pages:
            content = page['content']
            stream = content.encode('cp1252', errors='replace')
            stream_id = len(objects) + 2
            page_id = len(objects) + 1
            objects.append(
                '<< /Type /Page /Parent %d 0 R /MediaBox [0 0 %s %s] /Resources %s /Contents %d 0 R >>' % (
                    pages_id, num(PAGE_W), num(PAGE_H), resources, stream_id))
            objects.append(b'<< /Length %d >>\nstream\n' % len(stream) + stream + b'\nendstream')

        objects[catalog_id - 1] = '<< /Type /Catalog /Pages %d 0 R >>' % pages_id
        objects[pages_id - 1] = '<< /Type /Pages /Count %d /Kids [%s] >>' % (
            len(self.pages), ' '.join('%d 0 R' % (first_page_id + 2 * i) for i in range(len(self.pages))))

        out = bytearray(b'%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')
        offsets = [0] * (len(objects) + 1)
        for i, body in enumerate(objects, start=1):
            offsets[i] = len(out)
            data = body.encode('cp1252', errors='replace') if isinstance(body, str) else body
            out += b'%d 0 obj\n' % i + data + b'\nendobj\n'
        xref_at = len(out)
        out += b'xref\n0 %d\n' % (len(objects) + 1)
        out += b'0000000000 65535 f \n'
        for i in range(1, len(objects) + 1):
            out += b'%010d 00000 n \n' % offsets[i]
        out += b'trailer\n<< /Size %d /Root %d 0 R >>\nstartxref\n%d\n%%%%EOF\n' % (
            len(objects) + 1, catalog_id, xref_at)
        with open(path, 'wb') as fh:
            fh.write(bytes(out))
        return len(self.pages)


# ----------------------------------------------------------------------------
# Page furniture
# ----------------------------------------------------------------------------
def _layout_example_lines(pairs, inner_w):
    """-> [(font, text, x_offset), ...] so a box can wrap long example lines."""
    out = []
    for pair in pairs:
        if isinstance(pair, (list, tuple)) and len(pair) == 2:
            label, value = str(pair[0]), str(pair[1])
        else:
            label, value = str(pair), ''
        if not value:
            out += [('T', ln, 0) for ln in wrap(label, 10.2, 'T', inner_w)]
            continue
        lw = text_width(label, 10.2, 'TB')
        val_lines = wrap(value, 10.2, 'T', inner_w - lw - 5)
        if len(val_lines) == 1:
            out.append(('TB', label, 0))
            out.append(('T', val_lines[0], lw + 5))
        else:
            out += [('TB', ln, 0) for ln in wrap(label, 10.2, 'TB', inner_w)]
            out += [('T', ln, 0) for ln in wrap(value, 10.2, 'T', inner_w)]
    return out


class Book:
    """Flows chapter blocks onto pages, adding headers, footers and boxes."""

    def __init__(self, meta, pdf=None):
        self.meta = meta
        self.pdf = pdf or PDF()
        # Class 1-5 books use bigger, friendlier type (sans, more leading).
        self.primary = str(meta.get('level', '')).lower() == 'primary'
        self.body_font = 'H' if self.primary else 'T'
        self.body_size = 14.0 if self.primary else 11.0
        self.body_leading = 22.0 if self.primary else 15.4
        self.y = MARGIN_TOP + 24      # cursor, measured from page top
        self.page_no = 0
        self.body_pages = 0

    # ---------- structure ----------
    def _footer_header(self, chapter_label=None, first=False):
        self.page_no += 1
        if first:
            return
        self.body_pages += 1
        self.pdf.line(MARGIN_X, MARGIN_TOP - 22, PAGE_W - MARGIN_X, MARGIN_TOP - 22, RULE, 0.7)
        self.pdf.text(MARGIN_X, MARGIN_TOP - 32, 8.5, 'H', self.meta['bookTitle'], MUTED)
        label = chapter_label or self.meta['chapterTitle']
        while label and text_width(label, 8.5, 'H') > 250:      # keep the header on the page
            label = label[:-2]
        if label != (chapter_label or self.meta['chapterTitle']):
            label += '...'
        self.pdf.text(PAGE_W - MARGIN_X - text_width(label, 8.5, 'H'), MARGIN_TOP - 32, 8.5, 'H', label, MUTED)
        self.pdf.line(MARGIN_X, PAGE_H - MARGIN_BOTTOM + 22, PAGE_W - MARGIN_X, PAGE_H - MARGIN_BOTTOM + 22, RULE, 0.7)
        self.pdf.text_center(PAGE_W / 2, PAGE_H - MARGIN_BOTTOM + 30, 9, 'H', str(self.page_no), MUTED)

    def new_page(self, first=False):
        self.pdf.new_page()
        self._footer_header(first=first)
        self.y = MARGIN_TOP + 24

    def space(self, amount):
        self.y += amount

    def need(self, height):
        if self.y + height > PAGE_H - MARGIN_BOTTOM:
            self.new_page()

    # ---------- text blocks ----------
    def para(self, text, size=None, font=None, leading=None, color=INK, indent=0, gap=7):
        size = self.body_size if size is None else size
        font = self.body_font if font is None else font
        leading = self.body_leading if leading is None else leading
        for line in wrap(text, size, font, CONTENT_W - indent):
            if self.y + leading > PAGE_H - MARGIN_BOTTOM:
                self.new_page()
            self.pdf.text(MARGIN_X + indent, self.y, size, font, line, color)
            self.y += leading
        self.y += gap

    def heading(self, text, level=1):
        """Headings wrap when they are long (end-matter titles can be a whole line)."""
        if level == 1:
            self.need(120)
            self.y += 8
            for line in wrap(text, 21, 'HB', CONTENT_W):
                self.pdf.text(MARGIN_X, self.y, 21, 'HB', line, INK)
                self.y += 25
            self.y -= 13
            self.pdf.line(MARGIN_X, self.y, MARGIN_X + 64, self.y, ACCENT, 2.4)
            self.y += 20
        elif level == 2:
            self.need(80)
            self.y += 10
            for line in wrap(text, 14.5, 'HB', CONTENT_W):
                self.pdf.text(MARGIN_X, self.y, 14.5, 'HB', line, ACCENT)
                self.y += 18
            self.y -= 9
            self.pdf.line(MARGIN_X, self.y, MARGIN_X + 36, self.y, RULE, 1.6)
            self.y += 16
        else:
            self.need(60)
            self.y += 6
            for line in wrap(text, 11.5, 'HB', CONTENT_W):
                self.pdf.text(MARGIN_X, self.y, 11.5, 'HB', line, INK)
                self.y += 15

    def bullets(self, items, numbered=False, size=None):
        size = (self.body_size - 1.2) if size is None else size
        for i, item in enumerate(items, start=1):
            lines = wrap(item, size, 'T', CONTENT_W - 20)
            self.need(15 * len(lines) + 4)
            if numbered:
                self.pdf.text(MARGIN_X + 2, self.y, size, 'TB', '%d.' % i, ACCENT)
            else:
                self.pdf.circle(MARGIN_X + 5, self.y - 3.4, 1.9, fill=ACCENT)
            for j, line in enumerate(lines):
                self.pdf.text(MARGIN_X + 20, self.y, size, 'T', line, INK)
                self.y += (size + 4) if j < len(lines) - 1 else (size + 4.8)
            self.y += 4
        self.y += 4

    def box(self, kind, title, text, items=None, example_lines=None):
        style = BOX_STYLES.get(kind, BOX_STYLES['fact'])
        pad = 11
        inner_w = CONTENT_W - 2 * pad
        lines = wrap(text, 10.4, 'T', inner_w) if text else []
        item_lines = []
        for it in items or []:
            item_lines.append(wrap(it, 10.2, 'T', inner_w - 14))
        ex_lines = _layout_example_lines(example_lines or [], inner_w)
        height = pad + 15
        height += len(lines) * 14.2
        for chunk in item_lines:
            height += len(chunk) * 14.2 + 3
        height += len(ex_lines) * 14.6
        height += pad - 2
        self.need(height + 8)
        top = self.y
        self.pdf.round_rect(MARGIN_X, top, CONTENT_W, height, 7, fill=style['fill'], stroke=style['stroke'], line=0.9)
        self.pdf.rect(MARGIN_X, top, 3.6, height, fill=style['stroke'])
        self.y = top + pad + 10
        self.pdf.text(MARGIN_X + pad, self.y, 10.8, 'HB', title.upper(), style['title'])
        self.y += 15
        for font, text_, x_off in ex_lines:
            self.pdf.text(MARGIN_X + pad + x_off, self.y, 10.2, font, text_,
                          style['title'] if font == 'TB' else INK)
            self.y += 14.6
        for line in lines:
            self.pdf.text(MARGIN_X + pad, self.y, 10.4, 'T', line, INK)
            self.y += 14.2
        for chunk in item_lines:
            self.pdf.circle(MARGIN_X + pad + 3, self.y - 3.2, 1.7, fill=style['stroke'])
            for line in chunk:
                self.pdf.text(MARGIN_X + pad + 14, self.y, 10.2, 'T', line, INK)
                self.y += 14.2
            self.y += 3
        self.y = top + height + 12

    def table(self, head, rows, widths=None, size=9.8):
        rows = [list(r) for r in rows]
        cols = max([len(head)] + [len(r) for r in rows])
        if len(head) < cols:
            head = list(head) + [''] * (cols - len(head))
        rows = [r + [''] * (cols - len(r)) for r in rows]
        widths = list(widths or [])
        if len(widths) != cols:
            widths = [CONTENT_W / cols] * cols
        total = sum(widths) or 1.0
        if abs(total - CONTENT_W) > 0.5:            # kabhi page ke bahar na jaaye
            widths = [max(44.0, w * CONTENT_W / total) for w in widths]
            scale = CONTENT_W / sum(widths)
            widths = [w * scale for w in widths]
        head_h = 22
        self.need(head_h + 30)
        self.pdf.rect(MARGIN_X, self.y, CONTENT_W, head_h, fill=(0.16, 0.22, 0.36))
        cx = MARGIN_X + 6
        for i, cell in enumerate(head):
            self.pdf.text(cx, self.y + 14.5, size, 'HB', str(cell), (1, 1, 1))
            cx += widths[i]
        self.y += head_h
        for r, row in enumerate(rows):
            cell_lines = [wrap(str(c), size, 'T', widths[i] - 12) for i, c in enumerate(row)]
            row_h = max(len(cl) for cl in cell_lines) * 13.2 + 10
            if self.y + row_h > PAGE_H - MARGIN_BOTTOM:
                self.new_page()
                self.pdf.rect(MARGIN_X, self.y, CONTENT_W, head_h, fill=(0.16, 0.22, 0.36))
                cx = MARGIN_X + 6
                for i, cell in enumerate(head):
                    self.pdf.text(cx, self.y + 14.5, size, 'HB', str(cell), (1, 1, 1))
                    cx += widths[i]
                self.y += head_h
            if r % 2 == 1:
                self.pdf.rect(MARGIN_X, self.y, CONTENT_W, row_h, fill=(0.965, 0.97, 0.98))
            cx = MARGIN_X + 6
            for i, cl in enumerate(cell_lines):
                for j, line in enumerate(cl):
                    self.pdf.text(cx, self.y + 11 + j * 13.2, size, 'T', line, INK)
                cx += widths[i]
            self.y += row_h
        self.y += 10

    def image_block(self, path, caption=None, frac=0.72, framed=True):
        iw, ih = jpeg_size(path)[:2]
        w = CONTENT_W * frac
        h = w * ih / float(iw)
        cap_lines = wrap(caption, 10.0 if not self.primary else 11.5, 'TI', CONTENT_W) if caption else []
        self.need(h + len(cap_lines) * 14 + 16)
        x = MARGIN_X + (CONTENT_W - w) / 2.0
        if framed:
            self.pdf.round_rect(x - 6, self.y - 6, w + 12, h + 12, 8, fill=(0.99, 0.99, 1.0), stroke=RULE, line=0.8)
        self.pdf.image(path, x, self.y, w, h)
        self.y += h + 14
        for line in cap_lines:
            self.pdf.text_center(PAGE_W / 2, self.y, 10.0 if not self.primary else 11.5, 'TI', line, MUTED)
            self.y += 14.0
        self.y += 12

    def diagram(self, name, caption=None):
        drawer = DIAGRAMS.get(name)
        if not drawer:
            return
        declared = DIAGRAM_HEIGHTS.get(name, 120)
        caption_lines = wrap(caption, 9.4, 'TI', CONTENT_W) if caption else []
        self.need(declared + 8 + len(caption_lines) * 12.4 + 12)
        h = drawer(self, MARGIN_X, self.y, CONTENT_W)
        self.y += h + 6
        for line in caption_lines:
            self.pdf.text_center(PAGE_W / 2, self.y, 9.4, 'TI', line, MUTED)
            self.y += 12.4
        self.y += 10

    # ---------- exercises ----------
    def exercise_block(self, block, collected):
        """One exercise block. Modern chapters carry `sections` (named groups of
        MCQ / case-based / short-long-answer items); the legacy format is one
        flat `items` list. Answers the items carry inline are collected for the
        chapter answer key — the same question-in-place / key-at-the-end
        contract build_book.py uses, so single-chapter and whole-book PDFs
        agree."""
        self.heading(block.get('title', 'Exercises'), 2)
        if block.get('items') and not block.get('sections'):
            self.bullets([exercise_q(i) for i in block['items']], numbered=True, size=10.5)
            return
        letters = 'ABCDEFGH'
        for si, section in enumerate(block.get('sections') or [], 1):
            name = section.get('name')
            if name:
                self.heading(str(name), 3)
            kind = section.get('type')
            letter = letters[si - 1] if si <= len(letters) else str(si)
            try:
                start = int(section.get('start') or 1)   # papers number Q1..Q38
            except (TypeError, ValueError):
                start = 1
            items = [i for i in (section.get('items') or []) if i is not None]
            if kind == 'mcq':
                for qi, item in enumerate(items, start):
                    self.exercise_mcq(item, qi)
                    if isinstance(item, dict):
                        idx = item.get('answer')
                        opts = item.get('options') or []
                        if isinstance(idx, int) and 0 <= idx < len(opts):
                            collected.append('%s%d. (%s) %s' % (letter, qi, option_letter(idx), str(opts[idx])[:70]))
            elif kind == 'case':
                for qi, item in enumerate(items, start):
                    self.exercise_case(item, qi)
                    parts = case_parts(item)
                    for pi, part in enumerate(parts, 1):
                        if part.get('a'):
                            collected.append('%s%d(%d). %s' % (letter, qi, pi, str(part['a'])[:110]))
                    if not parts and isinstance(item, dict) and item.get('a'):
                        collected.append('%s%d. %s' % (letter, qi, str(item['a'])[:110]))
            else:
                for qi, item in enumerate(items, start):
                    self.exercise_mcq(item, qi)   # stem + options when present
                    if isinstance(item, dict) and item.get('a'):
                        collected.append('%s%d. %s' % (letter, qi, str(item['a']).replace('\n', ' - ')[:110]))

    def exercise_mcq(self, item, qno):
        """Question stem, then any options on indented (a) (b) (c) lines."""
        size = self.body_size - 1.2
        for line in wrap('Q%d. %s' % (qno, exercise_q(item)), size, 'T', CONTENT_W):
            self.need(size + 5)
            self.pdf.text(MARGIN_X, self.y, size, 'T', line, INK)
            self.y += size + 4
        opts = item.get('options') if isinstance(item, dict) else None
        for oi, opt in enumerate(opts or []):
            label = '(%s) %s' % (option_letter(oi), opt)
            for line in wrap(label, size - 0.4, 'T', CONTENT_W - 18):
                self.need(size + 4)
                self.pdf.text(MARGIN_X + 16, self.y, size - 0.4, 'T', line, (0.30, 0.33, 0.40))
                self.y += size + 3.6
        self.y += 5

    def exercise_case(self, item, qno):
        """Case-based item: stem, the passage in a shaded box, then its parts."""
        size = self.body_size - 1.2
        for line in wrap('Q%d. %s' % (qno, exercise_q(item)), size, 'TB', CONTENT_W):
            self.need(size + 5)
            self.pdf.text(MARGIN_X, self.y, size, 'TB', line, INK)
            self.y += size + 4
        passage = str(item.get('passage', '')) if isinstance(item, dict) else ''
        if passage:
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
        for pi, part in enumerate(case_parts(item), 1):
            for line in wrap('%d. %s' % (pi, exercise_q(part)), size, 'T', CONTENT_W - 18):
                self.need(size + 5)
                self.pdf.text(MARGIN_X + 16, self.y, size, 'T', line, INK)
                self.y += size + 4
        self.y += 8

    def render(self, blocks):
        collected_keys = []
        for block in blocks:
            kind = block.get('type')
            if kind == 'pagebreak':
                self.new_page()
            elif kind == 'h1':
                self.heading(block.get('text', ''), 1)
            elif kind == 'h2':
                self.heading(block.get('text', ''), 2)
            elif kind == 'h3':
                self.heading(block.get('text', ''), 3)
            elif kind == 'p':
                self.para(block.get('text', ''))
            elif kind == 'lead':
                self.para(block.get('text', ''), size=12, font='TI', leading=17, color=(0.24, 0.28, 0.34))
            elif kind == 'bullets':
                self.bullets(block.get('items') or [])
            elif kind == 'numbered':
                self.bullets(block.get('items') or [], numbered=True)
            elif kind == 'box':
                self.box(block.get('kind', 'fact'), block.get('title', 'Note'), block.get('text', ''),
                         items=block.get('items'), example_lines=block.get('lines'))
            elif kind == 'table':
                self.table(block.get('head') or [], block.get('rows') or [], block.get('widths'))
            elif kind == 'diagram':
                self.diagram(block.get('name', ''), block.get('caption'))
            elif kind == 'image':
                self.image_block(block.get('path', ''), block.get('caption'), block.get('frac', 0.72))
            elif kind == 'exercise':
                self.exercise_block(block, collected_keys)
            elif kind == 'answers':
                self.heading(block.get('title', 'Answers'), 2)
                for item in block.get('items') or []:
                    self.para(item, size=9.8, leading=13.6, gap=3)
        # No explicit answer block but the items carried answers — print the
        # collected key so solutions are never silently dropped from the PDF.
        if collected_keys and not any(b.get('type') == 'answers' for b in blocks):
            self.heading('Answer key', 2)
            for line in collected_keys:
                self.para(line, size=9.8, leading=13.6, gap=3)


# ----------------------------------------------------------------------------
# Vector diagrams (drawn, not scanned — labels can never garble)
# ----------------------------------------------------------------------------
def _fig_title(book, x, y, text):
    book.pdf.text(x, y, 10.4, 'HB', text, INK)


def diagram_types_of_reactions(book, x, y, w):
    rows = [
        ('Combination', 'A + B -> AB', 'CaO(s) + H2O(l) -> Ca(OH)2(aq)', (0.92, 0.95, 1.0), (0.16, 0.36, 0.72)),
        ('Decomposition', 'AB -> A + B', 'CaCO3(s) --heat--> CaO(s) + CO2(g)', (1.0, 0.97, 0.88), (0.88, 0.63, 0.09)),
        ('Displacement', 'A + BC -> AC + B', 'Fe(s) + CuSO4(aq) -> FeSO4(aq) + Cu(s)', (0.92, 0.98, 0.94), (0.12, 0.55, 0.33)),
        ('Double displacement', 'AB + CD -> AD + CB', 'AgNO3(aq) + NaCl(aq) -> AgCl(s) + NaNO3(aq)', (1.0, 0.94, 0.94), (0.83, 0.20, 0.16)),
    ]
    h = 0
    for name, pattern, example, fill, stroke in rows:
        top = y + h
        book.pdf.round_rect(x, top, w, 46, 6, fill=fill, stroke=stroke, line=0.9)
        book.pdf.text(x + 12, top + 18, 10.6, 'HB', name, stroke)
        book.pdf.text(x + 12, top + 34, 10.0, 'T', pattern, INK)
        book.pdf.text(x + w * 0.44, top + 34, 10.0, 'T', example, INK)
        h += 54
    return h


def diagram_redox(book, x, y, w):
    mid = x + w / 2
    book.pdf.round_rect(x, y, w / 2 - 10, 78, 6, fill=(0.92, 0.98, 0.94), stroke=(0.12, 0.55, 0.33), line=0.9)
    book.pdf.round_rect(mid + 10, y, w / 2 - 10, 78, 6, fill=(1.0, 0.94, 0.94), stroke=(0.83, 0.20, 0.16), line=0.9)
    book.pdf.text(x + 12, y + 20, 10.6, 'HB', 'OXIDATION (loses electrons)', (0.05, 0.35, 0.20))
    book.pdf.text(x + 12, y + 38, 10.2, 'T', 'Mg -> Mg2+ + 2e-', INK)
    book.pdf.text(x + 12, y + 54, 9.6, 'TI', 'Oxidation number increases', MUTED)
    book.pdf.text(mid + 22, y + 20, 10.6, 'HB', 'REDUCTION (gains electrons)', (0.60, 0.11, 0.09))
    book.pdf.text(mid + 22, y + 38, 10.2, 'T', 'O2 + 4e- -> 2O2-', INK)
    book.pdf.text(mid + 22, y + 54, 9.6, 'TI', 'Oxidation number decreases', MUTED)
    book.pdf.arrow(x + w / 2 - 14, y + 92, x + 40, y + 92, (0.12, 0.55, 0.33), 1.2, 5)
    book.pdf.arrow(x + w / 2 + 14, y + 92, x + w - 40, y + 92, (0.83, 0.20, 0.16), 1.2, 5)
    book.pdf.text_center(x + w / 2, y + 96, 9.6, 'TB', 'LEO says GER: Lose Electrons = Oxidation, Gain Electrons = Reduction', MUTED)
    return 106


def diagram_energy_profiles(book, x, y, w):
    box_w = (w - 16) / 2
    for i, (title, delta, stroke) in enumerate([
        ('Exothermic reaction', 'products have less energy', (0.12, 0.55, 0.33)),
        ('Endothermic reaction', 'products have more energy', (0.83, 0.20, 0.16)),
    ]):
        bx = x + i * (box_w + 16)
        book.pdf.round_rect(bx, y, box_w, 118, 6, fill=(0.975, 0.98, 0.985), stroke=RULE, line=0.8)
        book.pdf.text(bx + 10, y + 16, 10.2, 'HB', title, INK)
        base = y + 96
        book.pdf.line(bx + 14, base, bx + box_w - 14, base, MUTED, 0.9)
        book.pdf.line(bx + 14, base, bx + 14, y + 30, MUTED, 0.9)
        book.pdf.text(bx + 6, y + 58, 8.4, 'H', 'E', MUTED)
        book.pdf.text(bx + box_w - 26, y + 104, 8.4, 'H', 'time', MUTED)
        r_y = y + 50
        p_y = y + (72 if i == 0 else 34)
        book.pdf.line(bx + 22, r_y, bx + box_w * 0.42, r_y, stroke, 2.2)
        book.pdf.line(bx + box_w * 0.42, r_y, bx + box_w - 24, p_y, stroke, 2.2)
        book.pdf.line(bx + box_w - 24, p_y, bx + box_w - 14, p_y, stroke, 2.2)
        book.pdf.text(bx + 22, r_y - 10, 8.6, 'T', 'reactants', MUTED)
        book.pdf.text(bx + box_w - 60, p_y + 14, 8.6, 'T', 'products', MUTED)
    return 132


def diagram_balancing_steps(book, x, y, w):
    steps = [
        ('1', 'Write the word equation', 'Iron + Steam -> Iron oxide + Hydrogen'),
        ('2', 'Write the skeletal equation', 'Fe + H2O -> Fe3O4 + H2'),
        ('3', 'Count atoms on both sides', 'Fe 1/3, H 2/2, O 1/4'),
        ('4', 'Balance with smallest whole numbers', '3Fe + 4H2O -> Fe3O4 + 4H2'),
    ]
    h = 0
    for i, (n, title, example) in enumerate(steps):
        top = y + h
        book.pdf.circle(x + 12, top + 14, 10, fill=(0.16, 0.36, 0.72))
        book.pdf.text_center(x + 12, top + 17.5, 10, 'HB', n, (1, 1, 1))
        book.pdf.text(x + 30, top + 12, 10.4, 'HB', title, INK)
        book.pdf.text(x + 30, top + 27, 10.0, 'T', example, MUTED)
        if i < len(steps) - 1:
            book.pdf.line(x + 12, top + 26, x + 12, top + 44, RULE, 1.4)
        h += 46
    return h + 4


def diagram_shapes_board(book, x, y, w):
    cells = [
        ('circle', (0.98, 0.86, 0.30), 'Circle', 'no corner'),
        ('square', (0.55, 0.83, 0.98), 'Square', '4 equal sides'),
        ('triangle', (0.62, 0.91, 0.62), 'Triangle', '3 sides'),
        ('rectangle', (0.99, 0.72, 0.62), 'Rectangle', '2 long, 2 short'),
    ]
    cw = (w - 3 * 10) / 4.0
    for i, (kind, colour, name, note) in enumerate(cells):
        cx = x + i * (cw + 10)
        book.pdf.round_rect(cx, y, cw, 116, 8, fill=(1, 1, 1), stroke=colour, line=1.4)
        mid = cx + cw / 2.0
        if kind == 'circle':
            book.pdf.circle(mid, y + 48, 26, fill=colour)
        elif kind == 'square':
            book.pdf.rect(mid - 24, y + 22, 48, 48, fill=colour)
        elif kind == 'triangle':
            book.pdf._buf.append('%s %s m %s %s l %s %s l h f' % (
                num(mid), num(PAGE_H - (y + 20)), num(mid - 28), num(PAGE_H - (y + 72)),
                num(mid + 28), num(PAGE_H - (y + 72))))
            book.pdf._buf[-1] = '%s %s %s rg ' % tuple(num(c) for c in colour) + book.pdf._buf[-1]
        else:
            book.pdf.rect(mid - 30, y + 28, 60, 38, fill=colour)
        book.pdf.text_center(mid, y + 86, 11.5, 'HB', name, INK)
        book.pdf.text_center(mid, y + 102, 9.6, 'T', note, MUTED)
    return 128


def diagram_shape_hunt(book, x, y, w):
    """A scene whose parts are named shapes — sun, house, tree, kite."""
    h = 190
    book.pdf.round_rect(x, y, w, h, 8, fill=(0.96, 0.99, 1.0), stroke=RULE, line=0.9)

    # sun = circle
    book.pdf.circle(x + 60, y + 52, 24, fill=(0.99, 0.83, 0.25))
    book.pdf.text(x + 30, y + 96, 10.5, 'T', 'sun = circle', MUTED)

    # house = square walls + triangle roof + rectangular door
    book.pdf.rect(x + 150, y + 96, 90, 62, fill=(0.98, 0.90, 0.72))
    book.pdf._buf.append('%s %s %s rg %s %s m %s %s l %s %s l f' % (
        num(0.85), num(0.35), num(0.30),
        num(x + 142), num(PAGE_H - (y + 96)), num(x + 195), num(PAGE_H - (y + 48)),
        num(x + 248), num(PAGE_H - (y + 96))))
    book.pdf.rect(x + 178, y + 122, 30, 36, fill=(0.55, 0.78, 0.95))
    book.pdf.text(x + 142, y + 168, 10.5, 'T', 'roof = triangle', MUTED)
    book.pdf.text(x + 142, y + 182, 10.5, 'T', 'walls = square', MUTED)

    # tree = rectangle trunk + triangle leaves
    book.pdf.rect(x + 300, y + 110, 12, 48, fill=(0.55, 0.40, 0.25))
    book.pdf._buf.append('%s %s %s rg %s %s m %s %s l %s %s l f' % (
        num(0.35), num(0.72), num(0.40),
        num(x + 288), num(PAGE_H - y - 110), num(x + 306), num(PAGE_H - (y + 60)),
        num(x + 324), num(PAGE_H - y - 110)))
    book.pdf.text(x + 286, y + 168, 10.5, 'T', 'tree = triangle', MUTED)
    book.pdf.text(x + 286, y + 182, 10.5, 'T', '+ rectangle', MUTED)

    # kite = diamond (rotated square)
    book.pdf.line(x + 380, y + 60, x + 410, y + 90, (0.98, 0.60, 0.30), 1.6)
    book.pdf.line(x + 410, y + 90, x + 440, y + 60, (0.98, 0.60, 0.30), 1.6)
    book.pdf.line(x + 440, y + 60, x + 410, y + 30, (0.98, 0.60, 0.30), 1.6)
    book.pdf.line(x + 410, y + 30, x + 380, y + 60, (0.98, 0.60, 0.30), 1.6)
    book.pdf.text(x + 372, y + 120, 10.5, 'T', 'kite = diamond', MUTED)

    # grass line for warmth
    book.pdf.line(x + 10, y + 176, x + w - 10, y + 176, (0.85, 0.93, 0.86), 1.0)
    return h + 8


def diagram_colour_page(book, x, y, w):
    book.pdf.text(x, y, 12.5, 'HB', 'Colour the shapes!', INK)
    top = y + 22
    cells = [('circle', (0.62, 0.91, 0.62)), ('square', (0.55, 0.83, 0.98)),
             ('triangle', (0.99, 0.83, 0.25)), ('rectangle', (0.99, 0.72, 0.62))]
    cw = (w - 3 * 10) / 4.0
    for i, (kind, colour) in enumerate(cells):
        cx = x + i * (cw + 10)
        book.pdf.round_rect(cx, top, cw, 100, 8, fill=None, stroke=colour, line=1.6)
        mid = cx + cw / 2.0
        if kind == 'circle':
            book.pdf.circle(mid, top + 50, 26, stroke=colour, width=1.6)
        elif kind == 'square':
            book.pdf.rect(mid - 24, top + 26, 48, 48, stroke=colour, line=1.6)
        elif kind == 'triangle':
            path = '%s %s m %s %s l %s %s l h S' % (
                num(mid), num(PAGE_H - (top + 24)), num(mid - 28), num(PAGE_H - (top + 76)),
                num(mid + 28), num(PAGE_H - (top + 76)))
            book.pdf._buf.append('%s %s %s RG 1.6 w %s' % (num(colour[0]), num(colour[1]), num(colour[2]), path))
        else:
            book.pdf.rect(mid - 30, top + 32, 60, 38, stroke=colour, line=1.6)
    return 116


DIAGRAMS = {
    'shapes_board': diagram_shapes_board,
    'shape_hunt': diagram_shape_hunt,
    'colour_page': diagram_colour_page,
    'types_of_reactions': diagram_types_of_reactions,
    'redox': diagram_redox,
    'energy_profiles': diagram_energy_profiles,
    'balancing_steps': diagram_balancing_steps,
}

# declared heights — measured once so `diagram()` can page-break *before* drawing
DIAGRAM_HEIGHTS = {
    'shapes_board': 128,
    'shape_hunt': 198,
    'colour_page': 124,
    'types_of_reactions': 216,
    'redox': 106,
    'energy_profiles': 132,
    'balancing_steps': 188,
}


# ----------------------------------------------------------------------------
# Cover, contents, front matter
# ----------------------------------------------------------------------------
def draw_cover(book, art_path=None):
    meta = book.meta
    book.pdf.rect(0, 0, PAGE_W, PAGE_H, fill=(0.10, 0.16, 0.30))
    if art_path and os.path.exists(art_path):
        book.pdf.image_cover(art_path, 0, 0, PAGE_W, PAGE_H)
        book.pdf.rect(0, 0, PAGE_W, 330, fill=(1, 1, 1))
        book.pdf.rect(0, 328, PAGE_W, 3.2, fill=ACCENT)
        book.pdf.rect(0, PAGE_H - 54, PAGE_W, 54, fill=(1, 1, 1))
    book.pdf.text_center(PAGE_W / 2, 96, 12, 'HB', meta.get('series', 'School-Connect Books'), ACCENT)
    book.pdf.text_center(PAGE_W / 2, 124, 34, 'HB', meta['classLabel'], INK)
    book.pdf.text_center(PAGE_W / 2, 166, 22, 'HB', meta['subject'], INK)
    book.pdf.line(PAGE_W / 2 - 60, 184, PAGE_W / 2 + 60, 184, ACCENT, 2.4)
    kicker = meta.get('coverKicker') or ('Chapter %d' % meta['chapterNo'])
    book.pdf.text_center(PAGE_W / 2, 216, 16, 'HB', kicker, INK)
    for i, line in enumerate(wrap(meta['chapterTitle'], 26, 'HB', PAGE_W - 160)):
        book.pdf.text_center(PAGE_W / 2, 248 + i * 30, 26, 'HB', line, INK)
    book.pdf.text_center(PAGE_W / 2, 312
                         , 10.5, 'T', meta.get('tagline', 'Aligned to the NCERT syllabus — written in simple classroom language'), MUTED)


def draw_contents(book, blocks):
    book.pdf.new_page()
    book._footer_header(first=False)
    book.y = MARGIN_TOP + 24
    book.pdf.text(MARGIN_X, book.y, 20, 'HB', 'Contents', INK)
    book.y += 18
    book.pdf.line(MARGIN_X, book.y, MARGIN_X + 54, book.y, ACCENT, 2.2)
    book.y += 22
    for block in blocks:
        if block.get('type') in ('h2', 'exercise', 'answers'):
            title = block.get('text') or block.get('title')
            if not title:
                continue
            is_ex = block.get('type') != 'h2'
            book.pdf.text(MARGIN_X + (0 if not is_ex else 0), book.y, 11 if not is_ex else 10.4,
                          'HB' if not is_ex else 'HB', title, INK if not is_ex else ACCENT)
            book.y += 17
    book.y += 6
    for line in wrap('Har chapter me: learning goals, theory, solved examples, activity boxes, labelled diagrams, '
                     'summary, exercises aur answer key — bilkul ek asli textbook ki tarah.', 10, 'TI', CONTENT_W):
        book.pdf.text(MARGIN_X, book.y, 10, 'TI', line, MUTED)
        book.y += 14


def build(chapter_path, out_path, art_path=None):
    with open(chapter_path) as fh:
        data = json.load(fh)
    if not isinstance(data.get('blocks'), list):
        # A book-manifest.json was the old `KeyError: 'blocks'` crash; say what
        # the file actually is and which tool builds it.
        if isinstance(data.get('chapters'), list):
            raise SystemExit(
                '%s is a book manifest, not a chapter — build whole books with '
                'build_book.py: python3 scripts/bookgen/build_book.py %s <out.pdf>' % (chapter_path, chapter_path))
        raise SystemExit('%s has no "blocks" list — is this a chapter JSON?' % chapter_path)
    meta = data['book']
    meta.setdefault('bookTitle', '%s %s' % (meta['classLabel'], meta['subject']))
    meta.setdefault('series', 'School-Connect Books')
    meta['chapterTitle'] = data.get('chapterTitle', meta.get('chapterTitle', 'Chapter'))
    meta['chapterNo'] = data.get('chapterNo', meta.get('chapterNo', 1))

    book = Book(meta)
    draw_cover(book, art_path)
    draw_contents(book, data['blocks'])
    book.pdf.new_page()
    book._footer_header(first=True)
    book.y = MARGIN_TOP + 24
    book.render(data['blocks'])
    pages = book.pdf.save(out_path)
    if book.pdf.violations:
        print('WARNING: %d text runs outside the printable band:' % len(book.pdf.violations))
        for v in book.pdf.violations[:8]:
            print('   x=%s y=%s :: %s' % v)
    clashes = []
    runs = book.pdf.runs
    for i in range(len(runs)):
        p1, x1, y1, w1, s1, t1 = runs[i]
        for j in range(i + 1, len(runs)):
            p2, x2, y2, w2, s2, t2 = runs[j]
            if p1 != p2 or abs(y1 - y2) > 0.72 * max(s1, s2):
                continue
            if x1 < x2 + w2 - 1 and x2 < x1 + w1 - 1:
                clashes.append((p1 + 1, t1[:30], t2[:30]))
    if clashes:
        print('WARNING: %d overlapping text runs (layout clash):' % len(clashes))
        for c in clashes[:8]:
            print('   page %s: %r <-> %r' % c)
    return pages


if __name__ == '__main__':
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(1)
    art = sys.argv[3] if len(sys.argv) > 3 else None
    n = build(sys.argv[1], sys.argv[2], art)
    print('wrote %s (%d pages)' % (sys.argv[2], n))

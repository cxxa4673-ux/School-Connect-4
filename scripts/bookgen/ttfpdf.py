#!/usr/bin/env python3
"""
ttfpdf.py — TrueType (Unicode) text support for the School-Connect book engine.

The base engine (bookgen.py) draws with the PDF base-14 fonts, which can only
show the cp1252 characters.  Devanagari (Hindi / Sanskrit book) needs a real
embedded font, and Devanagari needs *shaping*: matras that move before the
consonant, reph/half forms, conjuncts, anusvara placement.  So:

  * text is shaped with HarfBuzz (uharfbuzz) into glyph ids + advances,
  * the glyph ids are written into the content stream as a hex string with
    Identity-H encoding (so the PDF stores glyph ids, not characters),
  * a subset of the TrueType font is embedded as FontFile2 (CIDFontType2),
  * a ToUnicode CMap is written so text can still be searched / copied,
  * per-glyph widths go into the /W array so layout stays exact.

Only the used glyphs are embedded (fontTools subset with retained glyph ids),
which keeps a book around a few hundred kB instead of a few MB.

Dependencies (dev-time only, the PDFs themselves are standalone):
    pip install uharfbuzz fonttools
If fontTools is missing the full font file is embedded instead of a subset.
"""
import os
import re

try:
    import uharfbuzz as hb
except Exception:                                    # pragma: no cover
    hb = None

_ASCII_RUN = re.compile(r'[\x20-\x7e]+')
# the shaper feature set we ask for on top of HarfBuzz's script defaults
_FEATURES = {'kern': True, 'liga': True, 'calt': True, 'mark': True, 'mkmk': True, 'rlig': True, 'clig': True}


class UnicodeFont:
    """A TTF plus cached HarfBuzz shaping."""

    def __init__(self, key, path):
        if hb is None:
            raise RuntimeError('uharfbuzz is required for Devanagari books: pip install uharfbuzz fonttools')
        self.key = key
        self.path = path
        self.name = os.path.splitext(os.path.basename(path))[0].replace(' ', '')
        with open(path, 'rb') as fh:
            self.data = fh.read()
        self.face = hb.Face(self.data)
        self.font = hb.Font(self.face)
        self.upem = float(self.face.upem or 1000)
        self.used = set()            # glyph ids that ended up in the book
        self.used_text = {}          # glyph id -> source text (for ToUnicode)
        self._wcache = {}            # text -> width in glyph units
        self._adv = {}               # glyph id -> advance in glyph units

    # ---------- shaping ----------
    @staticmethod
    def _runs(text):
        """Split into ASCII (Latin/digits) and non-ASCII runs so both get the
        right script; Devanagari and Latin live happily in the same font."""
        runs, i = [], 0
        while i < len(text):
            m = _ASCII_RUN.match(text, i)
            if m:
                runs.append(('Latn', m.group()))
                i = m.end()
            else:
                j = i
                while j < len(text) and not _ASCII_RUN.match(text, j):
                    j += 1
                runs.append(('Deva', text[i:j]))
                i = j
        return runs

    def shape(self, text, record=False, want_positions=False):
        """-> (glyph_ids, x_advance_total) or with positions:
        (glyph_ids, total, [(x_advance, x_offset, y_offset), ...]) in font units."""
        if not text:
            return ([], 0.0, []) if want_positions else ([], 0.0)
        gids, total, pos_out = [], 0.0, []
        for script, run in self._runs(str(text)):
            buf = hb.Buffer()
            buf.add_str(run)
            buf.direction = 'ltr'
            buf.script = script
            buf.language = 'hi' if script == 'Deva' else 'en'
            hb.shape(self.font, buf, _FEATURES)
            infos, positions = buf.glyph_infos, buf.glyph_positions
            for k, info in enumerate(infos):
                gid = info.codepoint
                gpos = positions[k]
                gids.append(gid)
                total += gpos.x_advance
                pos_out.append((gpos.x_advance, gpos.x_offset, gpos.y_offset))
                if record:
                    self.used.add(gid)
            if record:
                # ToUnicode: each *cluster* of glyphs maps to its source text,
                # attached to the first glyph of the cluster (so the extracted
                # text reads as the original word and not doubled).
                clusters = {}
                for k, info in enumerate(infos):
                    clusters.setdefault(info.cluster, []).append(k)
                order = sorted(clusters)
                for ci, start in enumerate(order):
                    end = order[ci + 1] if ci + 1 < len(order) else len(run)
                    src = run[min(start, len(run)):max(end, min(start, len(run)))]
                    if not src:
                        continue
                    first = min(clusters[start])
                    gid = infos[first].codepoint
                    if gid not in self.used_text:
                        self.used_text[gid] = src
                del infos, positions
        if want_positions:
            return gids, total, pos_out
        return gids, total

    def width(self, text, size):
        """Text width in points, exactly as the shaper sees it."""
        key = str(text)
        if key not in self._wcache:
            self._wcache[key] = self.shape(key)[1] / self.upem * 1000.0
        return self._wcache[key] * size / 1000.0

    def advance(self, gid):
        if gid not in self._adv:
            self._adv[gid] = self.font.get_glyph_h_advance(gid)
        return self._adv[gid]

    # ---------- embedding ----------
    def subset_bytes(self):
        """Font program to embed.  Subset to the used glyphs when fontTools is
        available (glyph ids are *kept* so the content stream stays valid)."""
        gids = sorted(self.used) or [0]
        try:
            from fontTools import subset
        except Exception:
            return self.data
        try:
            opts = subset.Options()
            opts.retain_gids = True          # keep the ids HarfBuzz gave us
            opts.glyph_names = False
            opts.notdef_outline = True
            opts.recalc_bounds = False
            opts.recalc_timestamp = False
            opts.hinting = False
            opts.desubroutinize = False
            opts.layout_features = []
            opts.drop_tables += ['GSUB', 'GPOS', 'GDEF', 'kern', 'BASE', 'JSTF', 'MATH', 'gasp',
                                 'prep', 'fpgm', 'cvt ', 'vhea', 'vmtx', 'VORG', 'DSIG', 'LTSH',
                                 'hdmx', 'VDMX', 'PCLT', 'FFTM']
            font = subset.load_font(self.path, opts)
            sub = subset.Subsetter(options=opts)
            sub.populate(gids=gids)
            sub.subset(font)
            import io
            buf = io.BytesIO()
            subset.save_font(font, buf, opts)
            font.close()
            out = buf.getvalue()
            return out if out else self.data
        except Exception:
            return self.data

    def w_array(self):
        """PDF /W array.  One array entry = a run of *consecutive* glyph ids, so
        the widths always line up with the glyphs that follow the first CID."""
        gids = sorted(self.used)
        parts, i = [], 0
        while i < len(gids):
            j = i
            while j + 1 < len(gids) and gids[j + 1] == gids[j] + 1:
                j += 1
            run = gids[i:j + 1]
            widths = ' '.join(str(int(round(self.advance(g) / self.upem * 1000.0))) for g in run)
            parts.append('%d [ %s ]' % (run[0], widths))
            i = j + 1
        return '[ %s ]' % ' '.join(parts)

    def font_bbox(self):
        try:
            from fontTools.ttLib import TTFont
            tt = TTFont(self.path, lazy=True)
            h = tt['head']
            bbox = [h.xMin, h.yMin, h.xMax, h.yMax]
            asc, desc = tt['hhea'].ascent, tt['hhea'].descent
            cap = getattr(tt['OS/2'], 'sCapHeight', int(asc * 0.7))
            tt.close()
            return bbox, asc, desc, cap
        except Exception:
            return [-600, -400, 1600, 1000], int(self.upem * 0.8), -int(self.upem * 0.25), int(self.upem * 0.7)

    def to_unicode_cmap(self):
        """A ToUnicode CMap so readers can search/copy the Devanagari text."""
        def hexsrc(s):
            return ''.join('%04X' % ord(c) for c in s)

        lines = ['/CIDInit /ProcSet findresource begin', '12 dict begin', 'begincmap',
                 '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
                 '/CMapName /Adobe-Identity-UCS def', '/CMapType 2 def',
                 '1 begincodespacerange', '<0000> <FFFF>', 'endcodespacerange']
        items = [(g, self.used_text.get(g, '')) for g in sorted(self.used)]
        items = [(g, t) for g, t in items if t and ord(t[0]) >= 32]
        for head in range(0, len(items), 100):
            chunk = items[head:head + 100]
            lines.append('%d beginbfchar' % len(chunk))
            for g, t in chunk:
                lines.append('<%04X> <%s>' % (g, hexsrc(t)))
            lines.append('endbfchar')
        lines += ['endcmap', 'CMapName currentdict /CMap defineresource pop', 'end', 'end']
        return '\n'.join(lines) + '\n'


# ---------------------------------------------------------------------------
# registry used by bookgen
# ---------------------------------------------------------------------------
FONTS = {}          # key -> UnicodeFont


def register(key, path):
    if not os.path.exists(path):
        raise RuntimeError('font not found: %s' % path)
    FONTS[key] = UnicodeFont(key, path)
    return FONTS[key]


def get(key):
    return FONTS.get(key)


def have(key):
    return key in FONTS

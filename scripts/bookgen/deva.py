#!/usr/bin/env python3
"""
deva.py — roman ("school roman" / Hinglish) -> Devanagari.

Why this is not a simple letter table
-------------------------------------
Roman Hindi drops the inherent vowel: "karta" is करता (क र त ा) but "kaksha" is
कक्षा (क क ् ष ा) — the same roman shape "C C" means halant in one word and two
plain consonants in the other.  "d" can be द, ड or ड़; "i" can be इ or ई.  So the
converter works in three layers:

  1. a rule engine that turns a roman word into an *atom list* and can render it
     under a set of spelling decisions (halant on/off per pair, alternative
     letters, vowel length, final -aa, anusvara vs full nasal);
  2. a search over those decisions, scored with a Hindi frequency model
     (wordfreq) — "झूलते" beats the impossible "झूल्ते", "करता" beats "कर्ता";
  3. an override dictionary (deva_dict.py) for everything a frequency model
     cannot know: function words, English glosses, Sanskrit forms, proper names.

A word the model cannot decide (all candidates unknown, or two candidates almost
tied) is reported by `deva_review.py` for a human call; the fix goes into the
dictionary, so the pass is reproducible.

CLI
    python3 scripts/bookgen/deva.py selftest
    python3 scripts/bookgen/deva.py text "bade bhai ka ghar theek hai."
    python3 scripts/bookgen/deva.py tokens books/class*/hindi/ch*.json
"""
import collections
import functools
import glob
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

try:
    from deva_dict import DICT, DICT_SA, KEEP_LATIN, HINDI_HINT, PHRASES
except Exception:                                     # pragma: no cover
    DICT, DICT_SA, KEEP_LATIN, HINDI_HINT, PHRASES = {}, {}, set(), set(), {}

try:
    from deva_english import EN_HI, EN_KEEP, en_to_deva
    from deva_fixups import FIX as CURATED          # hand-checked spellings
    from deva_titles import EN_TITLE as _EN_TITLE_RAW, title_key
    EN_TITLE = {title_key(k): v for k, v in _EN_TITLE_RAW.items()}   # whole English phrases
except Exception:                                     # pragma: no cover
    EN_HI, EN_KEEP = {}, set()
    EN_TITLE = {}

    def en_to_deva(word):
        return word

    def title_key(text):
        return str(text).lower()

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))

# frozen roman -> Devanagari decisions (see make_readings.py): the frequency
# model is only consulted for words that are not in here yet.
READINGS = {'hi': {}, 'sa': {}}
_readings_path = os.path.join(ROOT, 'data', 'reference', 'deva-readings.json')
if os.path.exists(_readings_path):
    try:
        with open(_readings_path, encoding='utf-8') as _fh:
            _data = json.load(_fh)
        READINGS['hi'] = _data.get('hi', {})
        READINGS['sa'] = _data.get('sa', {})
    except Exception:                                 # pragma: no cover
        pass

# ---------------------------------------------------------------------------
# letter tables (longest match first)
# ---------------------------------------------------------------------------
CONSONANTS = [
    ('kshh', 'क्ष'), ('shch', 'श्च'), ('sch', 'श्च'), ('rsh', 'र्ष'),
    ('ksh', 'क्ष'), ('chh', 'छ'), ('gny', 'ज्ञ'), ('gn', 'ज्ञ'), ('gy', 'ज्ञ'),
    ('shr', 'श्र'), ('sh', 'श'), ('ss', 'ष'), ('kh', 'ख'), ('gh', 'घ'),
    ('ch', 'च'), ('jh', 'झ'), ('th', 'थ'), ('dh', 'ध'), ('ph', 'फ'),
    ('bh', 'भ'), ('ny', 'ञ'),
    ('k', 'क'), ('g', 'ग'), ('j', 'ज'), ('t', 'त'), ('d', 'द'), ('n', 'न'),
    ('p', 'प'), ('b', 'ब'), ('m', 'म'), ('y', 'य'), ('r', 'र'), ('l', 'ल'),
    ('v', 'व'), ('w', 'व'), ('s', 'स'), ('h', 'ह'), ('z', 'ज़'), ('f', 'फ़'),
    ('q', 'क़'), ('x', 'क्स'), ('c', 'क'),
]

# alternative letters the model may pick instead (roman -> [alt, alt...])
ALT_CONS = {
    't': ['ट'], 'd': ['ड', 'ड़'], 'dh': ['ढ', 'ढ़'], 'n': ['ण'], 'sh': ['ष'],
    's': ['ष'], 'th': ['ठ'], 'jh': ['झ'],
}

VOWELS = [                    # (roman, independent, matra)
    ('aa', 'आ', 'ा'), ('ai', 'ऐ', 'ै'), ('au', 'औ', 'ौ'),
    ('ee', 'ई', 'ी'), ('ii', 'ई', 'ी'), ('oo', 'ऊ', 'ू'), ('uu', 'ऊ', 'ू'),
    ('ri', 'ऋ', 'ृ'), ('ea', 'ए', 'े'), ('ei', 'ऐ', 'ै'), ('oa', 'ओ', 'ो'),
    ('a', 'अ', ''), ('i', 'इ', 'ि'), ('u', 'उ', 'ु'), ('e', 'ए', 'े'),
    ('o', 'ओ', 'ो'),
]
LONG_OF = {'a': ('aa', 'ा'), 'i': ('ee', 'ी'), 'u': ('oo', 'ू')}

_LATIN_ONLY = re.compile(r'^[A-Z0-9.+\-*/=%"\']+$')
_WORD_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9'’\-\./]*[A-Za-z0-9]|[A-Za-z0-9]")
_PAREN = re.compile(r'\(([^()]*)\)')

_CONSONANT_LETTERS = ''.join(sorted({d for _r, d in CONSONANTS if len(d) == 1}))


def sa_fix(word, deva):
    """Sanskrit endings: -ah -> विसर्ग, -am/consonant -> halant (धर्मah -> धर्मः)."""
    w = word.lower()
    if not deva:
        return deva
    if w.endswith('ah') and deva.endswith('ह'):
        return deva[:-1] + 'ः'
    if w.endswith(('ih', 'uh', 'eh', 'oh')) and deva.endswith('ह'):
        return deva[:-1] + 'ः'
    if w.endswith('am') and deva.endswith('म'):
        return deva + '्'
    if deva[-1] in _CONSONANT_LETTERS and w[-1] not in 'aeiou' and not w.endswith(('sh', 'ch', 'jh')):
        return deva + '्'
    return deva


_EN_WORDS = None
_zf = None


def _english_words():
    global _EN_WORDS
    if _EN_WORDS is None:
        path = os.path.join(ROOT, 'data', 'reference', 'english-words.txt')
        _EN_WORDS = set(open(path, encoding='utf-8').read().split()) if os.path.exists(path) else set()
    return _EN_WORDS


@functools.lru_cache(maxsize=100000)
def _en_ok(word):
    """Is this a real, common English word?  (The raw word list contains too
    many transliterated Indian words, so it is only a cheap pre-filter: the
    frequency model decides.)"""
    w = word.lower()
    if len(w) < 1:
        return False
    if w not in _english_words() and not w.isalpha():
        return False
    z = _zipf()
    if z is None:
        return w in _english_words() and len(w) > 3
    return z(w, 'en') >= 3.2


def _zipf():
    """Hindi frequency model, loaded once (None when wordfreq is missing)."""
    global _zf
    if _zf is None:
        try:
            from wordfreq import zipf_frequency
            _zf = zipf_frequency
        except Exception:
            _zf = False
    return _zf or None


# ---------------------------------------------------------------------------
# atoms & rendering
# ---------------------------------------------------------------------------
def _match(table, s, i):
    for entry in table:
        if s.startswith(entry[0], i):
            return entry
    return None


def _is_cons(s, i):
    return _match(CONSONANTS, s, i)


def _is_vowel(s, i):
    return _match(VOWELS, s, i)


def atoms(word):
    """roman word -> [('C', roman, deva), ('V', roman, indep, matra), ('X', ch)]"""
    s = word.lower().strip('’\'"')
    s = re.sub(r'([a-z])\1{2,}', r'\1\1', s)
    out, i, n = [], 0, len(s)
    # word-initial "ri" + consonant is the vowel ऋ (rishi -> ऋषि)
    if s.startswith('ri') and _is_cons(s, 2):
        out.append(('V', 'ri', 'ऋ', 'ृ'))
        i = 2
    while i < n:
        ch = s[i]
        m = _is_cons(s, i)
        if m:
            out.append(('C', m[0], m[1]))
            i += len(m[0])
            continue
        m = _is_vowel(s, i)
        if m:
            out.append(('V', m[0], m[1], m[2]))
            i += len(m[0])
            continue
        out.append(('X', ch))
        i += 1
    return out


def _next_cons(nodes, i):
    return i + 1 < len(nodes) and nodes[i + 1][0] == 'C'


def atoms_variants(word):
    """Some roman shapes have two legitimate readings ("kriti" = कृति or क्रिति).
    Returns one or two atom lists; the scoring picks the real word."""
    base = atoms(word)
    out = [base]
    # C + "ri" + C  ->  C + ऋ-vowel + C   (प्रकृति, कृति, कृपया ...)
    for i in range(len(base) - 2):
        a, b, c = base[i], base[i + 1], base[i + 2]
        if a[0] == 'C' and b[0] == 'C' and b[1] == 'r' and c[0] == 'V' and c[1] == 'i':
            alt = base[:i + 1] + [('V', 'ri', 'ऋ', 'ृ')] + base[i + 3:]
            out.append(alt)
            break
    return out


def knobs(nodes, lang='hi'):
    """The spelling decisions the search may flip, keyed by atom index."""
    ks = []
    for i, nd in enumerate(nodes):
        if nd[0] == 'C':
            if _next_cons(nodes, i) and nd[1] in 'kgcjtdnpbmyrlvshfzqc':
                ks.append(('halant', i))
            if nd[1] in ALT_CONS:
                ks.append(('alt', i, 0))
                if len(ALT_CONS[nd[1]]) > 1:
                    ks.append(('alt', i, 1))
        if nd[0] == 'V' and nd[1] in LONG_OF:
            ks.append(('vlen', i))
        elif nd[0] == 'V' and nd[1] == 'a' and i < len(nodes) - 1:
            ks.append(('vlen', i))          # interior "a" may be a long आ
    if len(nodes) >= 2 and nodes[-1][0] == 'V' and nodes[-1][1] == 'a' and nodes[-2][0] == 'C':
        ks.append(('finala', len(nodes) - 1))
    for i, nd in enumerate(nodes):
        if nd[0] == 'C' and nd[1] in ('n', 'm') and _next_cons(nodes, i):
            ks.append(('nasal', i))
    return ks


def default_decisions(nodes, lang='hi'):
    dec = {'halant': set(), 'alt': {}, 'vlen': {}, 'finala': 'long' if lang == 'hi' else 'short',
           'nasal': {}}
    for k in knobs(nodes, lang):
        if k[0] == 'halant':
            dec['halant'].add(k[1])                    # conjunct by default
        elif k[0] == 'nasal':
            dec['nasal'][k[1]] = 'anusvara'
    return dec


def render(nodes, dec):
    out, i, n = [], 0, len(nodes)
    while i < n:
        nd = nodes[i]
        if nd[0] == 'X':
            out.append(nd[1])
            i += 1
            continue
        if nd[0] == 'V':
            out.append(nd[2])                          # independent: no consonant before it
            i += 1
            continue
        roman, deva = nd[1], nd[2]
        if i in dec['alt']:
            deva = ALT_CONS[roman][dec['alt'][i]]
        if roman in ('n', 'm') and _next_cons(nodes, i) and dec['nasal'].get(i) == 'anusvara':
            out.append('ं')
            i += 1
            continue
        out.append(deva)
        nxt = nodes[i + 1] if i + 1 < n else None
        if nxt is not None and nxt[0] == 'V':
            roman_v, matra = nxt[1], nxt[3]
            if roman_v in LONG_OF and dec['vlen'].get(i + 1) == 'long':
                matra = LONG_OF[roman_v][1]
            elif roman_v == 'a' and dec['vlen'].get(i + 1) == 'long':
                matra = 'ा'
            if roman_v == 'a' and i + 1 == n - 1 and dec['finala'] == 'long':
                matra = 'ा'
            if matra:
                out.append(matra)
            i += 2
            continue
        if _next_cons(nodes, i) and i in dec['halant']:
            out.append('्')
        i += 1
    text = re.sub(r'्+', '्', ''.join(out))
    return text


def _flip(dec, knob):
    new = {'halant': set(dec['halant']), 'alt': dict(dec['alt']), 'vlen': dict(dec['vlen']),
           'finala': dec['finala'], 'nasal': dict(dec['nasal'])}
    kind = knob[0]
    if kind == 'halant':
        (new['halant'].discard if knob[1] in new['halant'] else new['halant'].add)(knob[1])
    elif kind == 'alt':
        idx, which = knob[1], knob[2]
        if new['alt'].get(idx) == which:
            new['alt'].pop(idx, None)
        else:
            new['alt'][idx] = which
    elif kind == 'vlen':
        if new['vlen'].get(knob[1]) == 'long':
            new['vlen'].pop(knob[1], None)
        else:
            new['vlen'][knob[1]] = 'long'
    elif kind == 'finala':
        new['finala'] = 'short' if new['finala'] == 'long' else 'long'
    elif kind == 'nasal':
        if new['nasal'].get(knob[1]) == 'anusvara':
            new['nasal'][knob[1]] = 'full'
        else:
            new['nasal'][knob[1]] = 'anusvara'
    return new


def best(word, lang='hi'):
    """-> (devanagari, score, margin, n_candidates).

    Beam search over the spelling decisions: start from the default reading,
    then consider flipping each knob, keeping the best few partial states, so a
    word that needs *two* corrections (karni -> करनी: no halant + long ई) is
    still found.  Ties prefer the reading that needs fewer flips, so an unknown
    word falls back to the plain rule output.
    """
    z = _zipf()
    scored = []
    for nodes in atoms_variants(word):
        if not any(nd[0] in ('C', 'V') for nd in nodes):
            continue
        dec0 = default_decisions(nodes, lang)

        def render_score(d, nodes=nodes):
            w = render(nodes, d)
            s = z(w, 'hi') if z else 0.0
            scored.append((s, w))
            return s

        beam = [(dec0, frozenset(), render_score(dec0))]
        for k in knobs(nodes, lang):
            cands = list(beam)
            for dec_i, flips_i, _s in beam:
                if k in flips_i:
                    continue
                d2 = _flip(dec_i, k)
                cands.append((d2, flips_i | {k}, render_score(d2)))
            cands.sort(key=lambda t: (-t[2], len(t[1])))
            beam = cands[:6]
    if not scored:
        return word, 0.0, 9.9, 1
    scored.sort(key=lambda t: -t[0])
    top = scored[0]
    second = next((s for s, w in scored[1:] if w != top[1]), 0.0)
    return top[1], top[0], top[0] - second, len(scored)


# ---------------------------------------------------------------------------
# word / text conversion
# ---------------------------------------------------------------------------
@functools.lru_cache(maxsize=200000)
def convert_word(word, lang='hi'):
    table = DICT_SA if lang == 'sa' else DICT
    raw = word
    key = raw.lower().strip('’\'"“”')
    if key in CURATED:
        return CURATED[key]
    if not key:
        return raw
    if ('/' in raw or '-' in raw) and key not in table and key not in KEEP_LATIN:
        parts = re.split(r'([/\-\u2013])', raw)          # kavita/kahani, yatra-vritant
        return ''.join(convert_word(p, lang) if p not in '/-–' and p else p for p in parts)
    if key in table:
        return table[key]
    if key in KEEP_LATIN and lang == 'hien':
        return raw
    if _LATIN_ONLY.match(raw) or any(c.isdigit() for c in raw):
        return raw
    if lang == 'hien' and raw[:1].isupper() and len(key) > 2 and _en_ok(key):
        return raw                                   # English term in a GK/computer unit
    deva, _s, _m, _n = best(key, lang)
    if deva and lang == 'sa':
        deva = sa_fix(key, deva)
    return deva or raw


def _english_spans(text):
    """Runs of words that are English: keep them in Latin script.

    A Hindi-medium GK / computer book is full of English headings ("My Body
    Parts", "Computer Fundamentals: Data and Information") and English glosses
    ("(raw facts)").  A run of words counts as English when ~2 out of 3 are in
    the English word list and they are not Hindi words, or when the run sits in
    brackets and is not Hindi.
    """
    if not _english_words():
        return []
    words = [(m.start(), m.end(), m.group()) for m in _WORD_RE.finditer(text) if any(c.isalpha() for c in m.group())]
    if not words:
        return []
    spans = []
    run = []

    def flush():
        if not run:
            return
        keys = [w.lower() for _a, _b, w in run]
        clear = sum(1 for k in keys if k not in DICT and k not in HINDI_HINT)
        if clear >= 2:                               # two unambiguous English words
            spans.append((run[0][0], run[-1][1]))
        run[:] = []

    for a, b, w in words:
        k = w.lower()
        if _en_ok(k):
            run.append((a, b, w))
        else:
            flush()
    flush()
    # a whole string that is English (a unit title, a table head)
    keys = [w.lower() for _a, _b, w in words]
    e = sum(1 for k in keys if _en_ok(k))
    # a strong Hindi word (Hindi but not an English word) blocks the shortcut
    strong_hi = sum(1 for k in keys if (k in DICT or k in HINDI_HINT) and not _en_ok(k))
    if words and len(keys) >= 2 and e >= 0.6 * len(keys) and e >= 2 and strong_hi == 0:
        spans = [(0, len(text))]
    return spans


# acronyms keep their familiar printed form: html -> HTML, excel -> Excel
CANON = {'excel': 'Excel', 'windows': 'Windows', 'powerpoint': 'PowerPoint', 'google': 'Google',
         'html': 'HTML', 'cpu': 'CPU', 'url': 'URL', 'www': 'WWW', 'http': 'HTTP',
         'https': 'HTTPS', 'cpr': 'CPR', 'lan': 'LAN', 'wan': 'WAN', 'wifi': 'Wi-Fi',
         'wi-fi': 'Wi-Fi', 'bmi': 'BMI', 'sql': 'SQL', 'gps': 'GPS', 'ip': 'IP',
         'dbms': 'DBMS', 'ms': 'MS', 'pdf': 'PDF', 'gk': 'GK', 'usb': 'USB', 'ram': 'RAM',
         'rom': 'ROM', 'otp': 'OTP', 'cctv': 'CCTV', 'atm': 'ATM', 'hiv': 'HIV', 'pc': 'PC',
         'os': 'OS', 'ict': 'ICT', 'css': 'CSS', 'lcd': 'LCD', 'led': 'LED', 'mp3': 'mp3',
         'mp4': 'mp4', 'qr': 'QR', 'sms': 'SMS', 'tv': 'TV', 'gpu': 'GPU', 'hdmi': 'HDMI',
         'it': 'IT', 'ai': 'AI', 'ac': 'AC', 'dc': 'DC', 'tb': 'TB'}


DROP_WORDS = {'the'}


# grammar words: a heading that contains only English + these is still English
EN_STOP = {'a', 'an', 'the', 'of', 'in', 'on', 'at', 'to', 'and', 'or', 'is', 'are',
           'its', 'it', 'my', 'our', 'your', 'their', 'this', 'that', 'we', 'us',
           'they', 'he', 'she', 'you', 'as', 'be', 'by', 'for', 'with', 'no', 'so',
           'do', 'up', 'if', 'not', 'from', 'into', 'about'}


def _strict_english(text):
    """True when the whole string is English (no roman-Hindi word in it), so a
    word-by-word conversion would produce nonsense like 'रंग आस-पास उस'."""
    if any('\u0900' <= ch <= '\u097f' for ch in text):
        return False
    words = _WORD_RE.findall(str(text))
    if len(words) < 2:
        return False
    englishish = 0
    for w in words:
        k = w.lower()
        english = k in EN_HI or k in EN_KEEP or k in EN_STOP or _en_ok(k)
        if english:
            englishish += 1
            continue
        if k in DICT or k in READINGS['hi'] or k in CURATED or k in HINDI_HINT:
            return False                          # a roman-Hindi word is present
        return False
    return englishish == len(words)


def _hi_score(word):
    """How likely is this Devanagari spelling to be a real printed word?"""
    z = _zipf()
    if z is None or not word:
        return 0.0
    best_s = 0.0
    for form in (word, word.rstrip('ािीुूेैोौंँ'), word.replace('ा', '')):
        try:
            best_s = max(best_s, z(form, 'hi'))
        except Exception:                             # pragma: no cover
            pass
    return best_s


def convert_word_hi(word, lang='hi'):
    """Roman-Hindi *or* English -> Devanagari, the way a Hindi-medium book is
    printed: a Hindi word is transliterated, an English word is translated when
    the glossary knows it and otherwise spelled in Devanagari as a loan word;
    only acronyms (CPU, PDF, GK) stay in Latin.
    """
    raw = word
    key = raw.lower().strip('’\'"“”')
    if key in CURATED:
        return CURATED[key]
    if not key:
        return raw
    if ('/' in raw or '-' in raw) and key not in DICT and key not in EN_HI:
        parts = re.split(r'([/\-\u2013])', raw)          # 2-step, file/folder
        return ''.join(convert_word_hi(p, lang) if p not in '/-–' and p else p for p in parts)
    if any(c.isdigit() for c in raw):
        return raw
    table = DICT_SA if lang == 'sa' else DICT
    if key in table:
        return table[key]
    if raw.isupper() and key.isalpha() and (key in EN_KEEP or key in CANON):
        return CANON.get(key, raw)                     # IT, GK, PDF - acronym first
    if key in EN_HI:
        return EN_HI[key]
    if key in READINGS[lang]:
        return READINGS[lang][key]
    if key.upper() == key and key.isalpha() and key not in DICT:
        return CANON.get(key, raw.upper())            # acronyms keep Latin form
    if key in DROP_WORDS:                             # 'the' has no Hindi word
        return ''
    if key.upper() in EN_KEEP and (len(key) >= 3 and not _en_ok(key) or key in CANON):
        return CANON.get(key, key.upper())            # html -> HTML, excel -> Excel
    if key in EN_KEEP:
        return CANON.get(key, raw)
    if key.endswith('s') and len(key) > 4:            # documents -> document
        sing = key[:-1]
        if sing in EN_HI:
            return EN_HI[sing]
        if sing in READINGS[lang]:
            return READINGS[lang][sing]
        if key.endswith('ies') and key[:-3] + 'y' in EN_HI:
            return EN_HI[key[:-3] + 'y']
    hindi, _score, _m, _n = best(key, lang)
    cands = [c for c in (hindi,) if c]
    if _en_ok(key):                                   # English spelling of it
        out = en_to_deva(key)
        if out and out != key:
            cands.append(out)
    if not cands:
        return raw
    if len(cands) == 1:
        return cands[0]
    return max(cands, key=_hi_score)                  # the likelier printed word


def _protect_english_spans(text):
    """Keep parenthesised English glosses ("(raw facts)") in Latin."""
    if '(' not in text:
        return []
    en = _english_words()
    spans = []
    for m in _PAREN.finditer(text):
        inner = m.group(1)
        words = [w.lower() for w in _WORD_RE.findall(inner) if any(c.isalpha() for c in w)]
        if not words:
            continue
        table = DICT
        known = sum(1 for w in words if w in en)
        hindi = sum(1 for w in words if w in table or w in HINDI_HINT)
        if known >= max(1, len(words) * 0.6) and hindi == 0:
            spans.append((m.start() + 1, m.end() - 1))
    return spans


def _is_english_run(text):
    """True when every word of the text is an English word and none of them is
    a Hindi word that merely looks English (mat, pot, ram ...)."""
    words = [w.lower() for w in _WORD_RE.findall(text)]
    if not words:
        return False
    en = _english_words()
    for w in words:
        # a Hindi word that merely looks English (vidya, mat, ram ...) is Hindi,
        # and a single English word is only a *meaning* when the book uses it
        # that way (KEEP_LATIN) — "moon" as the meaning of चाँद stays Latin,
        # "Vidya" as a keyword becomes विद्या.
        if w in HINDI_HINT or w not in en or not any(c.isalpha() for c in w):
            return False
    return True


def _paren_spans(text):
    """Bracketed English glosses stay in Latin script ("झूला (swing)")."""
    if '(' not in text:
        return []
    spans = []
    for m in _PAREN.finditer(text):
        if _is_english_run(m.group(1)):
            spans.append((m.start() + 1, m.end() - 1))
    return spans


def _convert_segment(text, lang, protect_english, mode='para'):
    """Word-by-word conversion of one chunk of text (no phrase handling).

    mode 'para' — Hindi / Sanskrit prose: only bracketed English glosses stay in
                  Latin; the GK / computer register keeps English headings too.
    mode 'cell' — a table / keyword cell: a cell that is fully English is a
                  meaning or a term and stays in Latin ("chuha | mouse").
    """
    if mode == 'full':
        spans = []
    elif not protect_english:
        spans = []
    elif mode == 'cell':
        spans = [(0, len(text))] if _is_english_run(text) else []
    elif lang == 'hien':
        spans = _english_spans(text)
    else:
        spans = _paren_spans(text)

    def inside(pos):
        return any(a <= pos < b for a, b in spans)

    out, pos = [], 0
    for m in _WORD_RE.finditer(text):
        out.append(text[pos:m.start()])
        keep = inside(m.start()) or (m.start() > 0 and text[m.start() - 1] == '%')   # %d, %s
        if keep:
            out.append(text[m.start():m.end()])
        elif mode == 'full':
            out.append(convert_word_hi(m.group(), lang))
        else:
            out.append(convert_word(m.group(), lang))
        pos = m.end()
    out.append(text[pos:])
    return ''.join(out)


_GLOSS = re.compile(r'\s?\(([^()]*)\)')


def _drop_meaning_glosses(text, lang='hi'):
    """A Hindi-medium book does not need the English meaning in brackets after
    every Hindi word: the Hindi word is already there.  Drop only glosses that
    are fully covered by the glossary (so "(GK)", "(Unit 3)" stay)."""
    def repl(m):
        inner = m.group(1)
        words = [w.lower() for w in _WORD_RE.findall(inner)]
        if not words or any(c.isdigit() for c in inner):
            return m.group(0)
        if all(w in EN_HI or w in HINDI_HINT for w in words):
            return ''
        if all(_en_ok(w) for w in words) and not any(w in EN_KEEP for w in words):
            return ''
        return m.group(0)
    return _GLOSS.sub(repl, text)


def to_deva(text, lang='hi', danda=True, protect_english=True, mode='para'):
    """Roman -> Devanagari for a whole string.

    Fixed labels ("Pad recite", "board-style") come from PHRASES and are dropped
    in literally; everything else is converted segment by segment so English
    runs inside a Hindi book stay in Latin script.
    """
    if text is None:
        return ''
    text = str(text)
    if not any(c.isalpha() for c in text):
        return text
    if mode == 'full':
        phr = EN_TITLE.get(title_key(text))
        if phr:
            return phr
        if PHRASES and text.strip().lower() in PHRASES:
            return PHRASES[text.strip().lower()]     # a known whole phrase
        if _strict_english(text):
            return text                              # never word-by-word English
        text = _drop_meaning_glosses(text, lang)
        text = re.sub(r'\b(\d+)(st|nd|rd|th)\b', r'\1वाँ', text, flags=re.I)
        text = re.sub(r'\b(\d+)\s?v[ie]\b', r'\1वीं', text)          # 7vi sadi -> 7वीं सदी
        text = re.sub(r'\s*&\s*', ' और ', text)                       # Health & PE -> और
    segments = []
    if PHRASES:
        pattern = '|'.join(re.escape(k) for k in sorted(PHRASES, key=len, reverse=True))
        pos = 0
        for m in re.finditer(pattern, text, flags=re.I):
            if m.start() > pos:
                segments.append((False, text[pos:m.start()]))
            segments.append((True, PHRASES[m.group(0).lower()]))
            pos = m.end()
        if pos < len(text):
            segments.append((False, text[pos:]))
    else:
        segments = [(False, text)]
    res = ''.join(dst if literal else _convert_segment(dst, lang, protect_english, mode)
                  for literal, dst in segments)
    if danda:
        res = re.sub(r'(?<=[\u0900-\u097F])\.(?=\s|$)', '।', res)
    return res


# ---------------------------------------------------------------------------
# review helpers
# ---------------------------------------------------------------------------
STRUCT_KEYS = {'slug', 'series', 'type', 'kind', 'level', 'section', 'coverArt', 'path'}


def iter_strings(obj, path=''):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in STRUCT_KEYS:
                continue
            yield from iter_strings(v, path + '/' + str(k))
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            yield from iter_strings(v, path + '/%d' % i)
    elif isinstance(obj, str):
        yield path, obj


def tokens(paths, lang='hi'):
    seen = collections.Counter()
    for pat in paths:
        for f in glob.glob(pat):
            data = json.load(open(f, encoding='utf-8'))
            for _, s in iter_strings(data):
                for m in _WORD_RE.finditer(s):
                    w = m.group()
                    if any(c.isalpha() for c in w):
                        seen[w.lower()] += 1
    return seen


def main(argv):
    if not argv:
        print(__doc__)
        return 0
    mode = argv[0]
    if mode == 'selftest':
        cases = [
            ('bade bhai ka ghar theek hai.', 'बड़े भाई का घर ठीक है।'),
            ('khel rahe hain', 'खेल रहे हैं'),
            ('shikshak ne kaha', 'शिक्षक ने कहा'),
            ('prakriti ki raksha', 'प्रकृति की रक्षा'),
            ('vidyalaya me chhote bachche khel rahe hain', 'विद्यालय में छोटे बच्चे खेल रहे हैं'),
            ('bachche jhule par jhoolte hain', 'बच्चे झूले पर झूलते हैं'),
            ('khet me kisan anaj ugata hai', 'खेत में किसान अनाज उगाता है'),
        ]
        ok = 0
        for src, want in cases:
            got = to_deva(src)
            good = got == want
            ok += good
            print('%s %-42s -> %s%s' % ('OK ' if good else 'CHK', src, got, '' if good else '   (want %s)' % want))
        print('%d/%d' % (ok, len(cases)))
        return 0
    if mode == 'text':
        print(to_deva(' '.join(argv[1:])))
        return 0
    if mode in ('tokens', 'check'):
        paths = [a for a in argv[1:] if not a.startswith('--')]
        lang = 'sa' if '--sa' in argv else 'hi'
        seen = tokens(paths, lang)
        for w, c in seen.most_common():
            print('%6d  %-24s %s' % (c, w, convert_word(w, lang)))
        print('# distinct %d' % len(seen), file=sys.stderr)
        return 0
    print('unknown mode', mode)
    return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

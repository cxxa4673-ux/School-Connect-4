#!/usr/bin/env python3
"""
make_readings.py — freeze the roman -> Devanagari decisions into a data file.

The converter picks the right Devanagari spelling with a Hindi frequency model
(wordfreq).  That library is a development-time dependency; the *decisions* it
produced must survive without it, must stay stable across rebuilds, and should
be reviewable.  So this tool walks every word of the Hindi / Sanskrit /
school-subject sources once, records the reading the model chose together with
its confidence, and writes

    data/reference/deva-readings.json   { "hi": {roman: devanagari}, "sa": {...} }

`deva.py` loads that file and treats it like part of the dictionary; the
frequency model is only needed for words that appear *after* the file was made.

    python3 scripts/bookgen/make_readings.py            # refresh the file
    python3 scripts/bookgen/make_readings.py --report    # how confident are we
"""
import collections
import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

import deva                                                    # noqa: E402

SOURCES = [
    ('hi', 'books/class*/hindi/ch*.json'),
    ('hi', 'books/class1/extra/ch*.json'),
    ('hi', 'books/class*/school-extra/ch*.json'),
    ('sa', 'books/class*/sanskrit/ch*.json'),
]
# UI / manifest strings the builder prints are part of the book too
EXTRA_STRINGS = [
    'Chapter %s', 'Jawab - Answer key', 'Index / Contents', 'How to use this book',
    'Book ke andar kya-kya milega', 'Complete Textbook  \u2022  %d Chapters',
    'Theory \u2022 in-text questions \u2022 exercises \u2022 answer key',
    'Written on the NCERT chapter list - original explanation',
    'NOT for sale - study material for School-Connect learners',
    'Bhumi', 'Chitra', 'Gad', 'Abhyas', 'Sahi option chuno', 'Chhote jawab',
    'Thode bade jawab', 'Sochne wale sawal', 'Naye shabd', 'Yad rakho',
    'Sanket', 'Dhyan do', 'Socho aur batao', 'Karo aur seekho', 'Pehchan',
    'Lagao aur seekho', 'Ghar ka kaam', 'Padho aur samjho',
]
CONFIDENT = 2.5


def corpus_words():
    seen = {}
    for lang, pat in SOURCES:
        for f in sorted(glob.glob(os.path.join(ROOT, pat))):
            data = json.load(open(f, encoding='utf-8'))
            for _, s in deva.iter_strings(data):
                for m in deva._WORD_RE.finditer(s):
                    w = m.group()
                    if len(w) > 1 and any(c.isalpha() for c in w):
                        seen.setdefault(w.lower(), set()).add(lang)
    for s in EXTRA_STRINGS:
        for m in deva._WORD_RE.finditer(s):
            w = m.group()
            if len(w) > 1 and any(c.isalpha() for c in w):
                seen.setdefault(w.lower(), set()).add('hi')
    return seen


def main(argv):
    out = os.path.join(ROOT, 'data', 'reference', 'deva-readings.json')
    old = {}
    if os.path.exists(out):
        old = json.load(open(out, encoding='utf-8'))
    readings = {'hi': dict(old.get('hi', {})), 'sa': dict(old.get('sa', {}))}
    stats = collections.Counter()
    words = corpus_words()
    for w, langs in sorted(words.items()):
        for lang in sorted(langs):
            if w in (deva.DICT_SA if lang == 'sa' else deva.DICT):
                stats['dict'] += 1
                continue
            dev, score, margin, _n = deva.best(w, lang)
            if score >= CONFIDENT:
                readings[lang][w] = dev
                stats['confident'] += 1
            else:
                stats['weak'] += 1
    json.dump(readings, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
    print('words seen %d | %s' % (len(words), dict(stats)))
    print('readings written: hi %d, sa %d -> %s' % (len(readings['hi']), len(readings['sa']),
                                                    os.path.relpath(out, ROOT)))
    if '--report' in argv:
        weak = [(w, deva.best(w, 'hi')[0], round(deva.best(w, 'hi')[1], 2)) for w in words
                if w not in readings['hi'] and w not in deva.DICT]
        weak.sort(key=lambda r: r[2])
        for w, dev, s in weak[:80]:
            print('  weak %-22s -> %s (%s)' % (w, dev, s))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

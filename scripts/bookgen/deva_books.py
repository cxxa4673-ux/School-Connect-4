#!/usr/bin/env python3
"""
deva_books.py — build the Devanagari (Hindi / Sanskrit) editions of the books.

The chapter JSON in this repo is written in school-roman; every Hindi, Sanskrit
and school-subject book is rendered here in real Devanagari with an embedded
OpenType font (Mukta) and proper shaping (HarfBuzz), so matras, half letters,
reph and conjuncts come out the way a printed book has them.

How it works
  1. read the manifest + chapter JSON of a book,
  2. transliterate every *text* field (deva.to_deva) — structure keys, numbers
     and English terms are left alone,
  3. write the transliterated JSON into a scratch directory together with a
     manifest that points at it,
  4. call build_book.build() with the Devanagari font switched on,
  5. the PDF is written to the book's normal path (the roman PDF is replaced by
     the Devanagari edition of the same book).

Usage
    python3 scripts/bookgen/deva_books.py --only class1        # one class
    python3 scripts/bookgen/deva_books.py                      # every book in scope
    python3 scripts/bookgen/deva_books.py --list               # what is in scope
"""
import json
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

import deva                                                    # noqa: E402
import ttfpdf                                                  # noqa: E402

# which books get the Devanagari edition, and in which language register
SCOPE = {
    'hindi': 'hi',            # Hindi-medium book: written in Devanagari
    'sanskrit': 'sa',         # Sanskrit: visarga / halant endings, Sanskrit words
    'school-extra': 'hi',     # Hindi-medium GK / computer: English terms in Devanagari
    'extra': 'hi',            # fun & skills book (GK + drawing + rhymes + computer)
}
FONT_DIR = os.path.join(ROOT, 'books', 'assets', 'fonts')
FONT_MAP = {'H': 'DR', 'HB': 'DB', 'HI': 'DR', 'HBI': 'DB', 'T': 'DR', 'TB': 'DB', 'TI': 'DR'}

SKIP_KEYS = {'type', 'kind', 'shape', 'level', 'slug', 'answer', 'from', 'to', 'step', 'count',
             'perRow', 'frac', 'path', 'widths', 'id', 'class', 'tag'}

# code-side strings that need a Devanagari edition too
UI_HI = {
    'Naam': 'नाम',
    'Kaam': 'काम',
    'Bade logon ke liye': 'बड़ों के लिए',
    'Chhote bachche padh kar nahi, sunkar aur karke seekhte hain. Har chapter me pehle dekhna, phir ginti, phir likhna - isi kram me aage badhein. Sawaal ka jawaab jaldi na dein; bachche ko ginein, phir dekhein.':
        'छोटे बच्चे पढ़ कर नहीं, सुनकर और करके सीखते हैं। हर पाठ में पहले देखना, फिर गिनती, फिर लिखना - इसी क्रम में आगे बढ़ें। प्रश्न का उत्तर जल्दी न दें; बच्चे को गिनने दें, फिर देखें।',
    'Kya seekha - ek nazar me': '\u0915\u094d\u092f\u093e \u0938\u0940\u0916\u093e - \u090f\u0915 \u0928\u091c\u093c\u0930 \u092e\u0947\u0902',
    'Aage kya?': '\u0906\u0917\u0947 \u0915\u094d\u092f\u093e?',
    'Har chapter me theory, sawaal aur jawab ek saath hain. Revision ke liye pehle "Yaad rakho" box padho, phir "Abhyas" ke sawaal khud se karo.':
        '\u0939\u0930 \u092a\u093e\u0920 \u092e\u0947\u0902 \u0938\u093f\u0926\u094d\u0927\u093e\u0902\u0924, \u092a\u094d\u0930\u0936\u094d\u0928 \u0914\u0930 \u0909\u0924\u094d\u0924\u0930 \u090f\u0915 \u0938\u093e\u0925 \u0939\u0948\u0902\u0964 \u0926\u094b\u0939\u0930\u093e\u0935 \u0915\u0947 \u0932\u093f\u090f \u092a\u0939\u0932\u0947 "\u092f\u093e\u0926 \u0930\u0916\u094b" \u092c\u0949\u0915\u094d\u0938 \u092a\u0922\u093c\u094b, \u092b\u093f\u0930 "\u0905\u092d\u094d\u092f\u093e\u0938" \u0915\u0947 \u0938\u0935\u093e\u0932 \u0916\u0941\u0926 \u0938\u0947 \u0915\u0930\u094b\u0964',
    'Yeh book %s ke adhyayon ke hisaab se likhi gayi hai. Agli class ki book me inhi ideas ko gehraai se khola jaayega - isliye abhi base mazboot karo.':
        '\u092f\u0939 \u092a\u0941\u0938\u094d\u0924\u0915 %s \u0915\u0947 \u0905\u0927\u094d\u092f\u093e\u092f\u094b\u0902 \u0915\u0947 \u0939\u093f\u0938\u093e\u092c \u0938\u0947 \u0932\u093f\u0916\u0940 \u0917\u0908 \u0939\u0948\u0964 \u0905\u0917\u0932\u0940 \u0915\u0915\u094d\u0937\u093e \u0915\u0940 \u092a\u0941\u0938\u094d\u0924\u0915 \u092e\u0947\u0902 \u0907\u0928\u094d\u0939\u0940\u0902 \u0935\u093f\u091a\u093e\u0930\u094b\u0902 \u0915\u094b \u0917\u0939\u0930\u093e\u0908 \u0938\u0947 \u0916\u094b\u0932\u093e \u091c\u093e\u090f\u0917\u093e - \u0907\u0938\u0932\u093f\u090f \u0905\u092d\u0940 \u092c\u0947\u0938 \u092e\u091c\u092c\u0942\u0924 \u0915\u0930\u094b\u0964',
    'Likha gaya: School-Connect Book Studio \u2022 Sabhi chitra original \u2022 Bina kisi prakaashak ki anumati ke ise bechna mana hai.':
        '\u0932\u093f\u0916\u093e \u0917\u092f\u093e: \u0938\u094d\u0915\u0942\u0932-\u0915\u0928\u0947\u0915\u094d\u091f \u092c\u0941\u0915 \u0938\u094d\u091f\u0942\u0921\u093f\u092f\u094b \u2022 \u0938\u092d\u0940 \u091a\u093f\u0924\u094d\u0930 \u092e\u094c\u0932\u093f\u0915 \u2022 \u092c\u093f\u0928\u093e \u0915\u093f\u0938\u0940 \u092a\u094d\u0930\u0915\u093e\u0936\u0915 \u0915\u0940 \u0905\u0928\u0941\u092e\u0924\u093f \u0915\u0947 \u0907\u0938\u0947 \u092c\u0947\u091a\u0928\u093e \u092e\u0928\u093e \u0939\u0948\u0964',
    'marks': 'अंक',
    'Chapter %s': 'पाठ %s',
    'Jawab - Answer key': 'उत्तर - उत्तर कुंजी',
    'Paath ke beech ke prashnon ke uttar': 'पाठ के बीच के प्रश्नों के उत्तर',
    'Ruko aur socho': 'रुको और सोचो',
    'Paath ke beech ke prashn': 'पाठ के बीच के प्रश्न',
    'In-text questions - answers': 'पाठ के बीच के प्रश्न - उत्तर',
    'Index / Contents': 'अनुक्रमणिका',
    'How to use this book': 'इस पुस्तक का उपयोग कैसे करें',
    'Book ke andar kya-kya milega': 'पुस्तक में क्या-क्या मिलेगा',
    'Complete Textbook  \u2022  %d Chapters': 'पूर्ण पाठ्यपुस्तक  \u2022  %d पाठ',
    'Theory \u2022 diagrams \u2022 in-text questions \u2022 exercises \u2022 answer key':
        'सिद्धांत \u2022 चित्र \u2022 पाठ-प्रश्न \u2022 अभ्यास \u2022 उत्तर कुंजी',
    'Written on the NCERT chapter list \u2014 original explanation':
        'एनसीईआरटी की पाठ-सूची पर आधारित \u2014 मौलिक व्याख्या',
    'NOT for sale \u2014 study material for School-Connect learners':
        'बिक्री के लिए नहीं \u2014 स्कूल-कनेक्ट विद्यार्थियों के लिए अध्ययन सामग्री',
    '%s - %s ke liye': '%s - %s के लिए',
}
HOW_TO_ROWS_HI = [
    ['भूमिका', 'पाठ की शुरुआत में छोटा, रोचक परिचय'],
    ['चित्र', 'बिना काम की रेखाएँ नहीं \u2014 केवल समझने वाले चित्र'],
    ['"सोचो और बताओ"', 'पाठ-प्रश्न: पढ़ते-पढ़ते मुँह से उत्तर दो'],
    ['गतिविधि', 'हाथ से करने वाला काम (घर या कक्षा में)'],
    ['उदाहरण', 'हल किया हुआ प्रश्न \u2014 step-by-step तरीका'],
    ['याद रखो', 'परीक्षा से पहले आख़िरी मिनट का दोहराव'],
    ['मुख्य शब्द', 'कठिन शब्दों के अर्थ \u2014 भाषा मजबूत होती है'],
    ['अभ्यास', 'MCQ, छोटे और बड़े प्रश्न, सोचने वाले प्रश्न'],
    ['उत्तर कुंजी', 'हर पाठ के अंत में उत्तर \u2014 खुद जाँचो'],
]


def set_fonts():
    ttfpdf.register('DR', os.path.join(FONT_DIR, 'Mukta-Regular.ttf'))
    ttfpdf.register('DB', os.path.join(FONT_DIR, 'Mukta-Bold.ttf'))
    import bookgen
    bookgen.use_unicode_fonts(FONT_MAP, {k: ttfpdf.get(k) for k in ('DR', 'DB')})


def convert_meta(meta, lang):
    out = dict(meta)
    for key in ('classLabel', 'subject', 'chapterTitle', 'tagline', 'author', 'edition',
                'bookTitle', 'series'):
        if isinstance(out.get(key), str):
            out[key] = deva.to_deva(out[key], lang, mode='full')
    return out


FULL_MODE = ('hi', 'sa')


SECTION_LETTERS = 'कखगघङचछजझञ'


BRACKET = re.compile(r'\s*[\(\[]([^()\[\]]+)[\)\]]\s*$')


def _dedupe_title(ch):
    """'लेखाशास्त्र (लेखाशास्त्र)' -> 'लेखाशास्त्र'."""
    t = ch.get('chapterTitle')
    if not isinstance(t, str):
        return ch
    m = BRACKET.search(t)
    if m:
        main = t[:m.start()].strip()
        if main and main.split(':')[-1].strip() == m.group(1).strip():
            ch['chapterTitle'] = main
    return ch


def _prune_tables(ch, lang):
    """In a Hindi-medium book a glossary row that reads 'अनुभव -> अनुभव' is a
    duplicate; drop such rows (and a table that empties out completely)."""
    if lang not in FULL_MODE:
        return ch
    keep = []
    for b in ch.get('blocks', []):
        if b.get('type') == 'table' and b.get('rows'):
            rows = [r for r in b['rows']
                    if not (len(r) >= 2 and all(str(c).strip() == str(r[0]).strip() for c in r))]
            if not rows:
                continue
            b['rows'] = rows
        keep.append(b)
    ch['blocks'] = keep
    return ch


def _fix_section_names(ch, lang):
    """'A. Sahi option chuno' -> 'क. सही विकल्प चुनो' in a Devanagari book."""
    for b in ch.get('blocks', []):
        if b.get('type') != 'exercise':
            continue
        for i, sec in enumerate(b.get('sections', [])):
            name = sec.get('name')
            if isinstance(name, str) and len(name) > 2 and name[1] in '.।':
                # to_deva turns 'A. ...' into 'अ। ...'; restore it as 'क. ...'
                rest = name[2:].lstrip('.। ').strip() or name[2:].strip()
                letter = SECTION_LETTERS[i] if i < len(SECTION_LETTERS) else str(i + 1)
                sec['name'] = '%s. %s' % (letter, rest)
    return ch


def convert_chapter(ch, lang):
    out = {}
    for k, v in ch.items():
        if k == 'book':
            b = dict(v)
            for bk in ('chapterTitle', 'subject', 'classLabel', 'series'):
                if isinstance(b.get(bk), str):
                    b[bk] = deva.to_deva(b[bk], lang, mode='full')
            out[k] = b
        elif k == 'chapterTitle':
            out[k] = deva.to_deva(v, lang, mode='full')
        else:
            out[k] = _walk(v, lang, 'full' if lang in FULL_MODE else 'para')
    if lang in FULL_MODE:
        _fix_section_names(out, lang)
        _prune_tables(out, lang)
        _dedupe_title(out)
    return out


def _table_row(row, lang):
    """A table row in a Hindi book is usually "शब्द | meaning".  A cell that is
    pure English next to a Hindi cell is a meaning, so it stays in Latin script."""
    if not isinstance(row, list):
        return row
    converted, english = [], []
    for cell in row:
        text = cell if isinstance(cell, str) else str(cell)
        english.append(deva._is_english_run(text) if isinstance(cell, str) else False)
        converted.append(deva.to_deva(text, lang, mode='cell'))
    if any(english) and any(not e for e in english):
        return [cell if eng else conv for cell, eng, conv in zip(row, english, converted)]
    return converted


def _walk(node, lang, mode='para'):
    if isinstance(node, dict):
        out = {}
        for k, v in node.items():
            if k in SKIP_KEYS:          # structural value: never transliterated
                out[k] = v
            else:
                out[k] = _walk(v, lang, mode)
        return out
    if isinstance(node, list):
        return [_walk(v, lang, mode) for v in node]
    if isinstance(node, str):
        return deva.to_deva(node, lang, mode=mode)
    return node


def book_lang(path):
    sub = os.path.basename(os.path.dirname(path))
    return SCOPE.get(sub)


def targets(only=None):
    out = []
    pattern = os.path.join(ROOT, 'books', 'class*', '*', 'book-manifest.json')
    import glob
    for man in sorted(glob.glob(pattern)):
        sub = os.path.basename(os.path.dirname(man))
        if sub not in SCOPE:
            continue
        if only and only not in man:
            continue
        pdfs = [f for f in glob.glob(os.path.join(os.path.dirname(man), '*.pdf'))
                if not os.path.basename(f).startswith('stale-')]
        if not pdfs:
            continue
        out.append((man, pdfs[0], SCOPE[sub]))
    return out


def build_one(man_path, pdf_path, lang, verbose=False):
    import bookgen
    import build_book
    old_ui = dict(build_book.UI)
    build_book.UI.clear()
    if lang in ('hi', 'sa'):
        build_book.UI.update({k: deva.to_deva(v, lang, mode='full') for k, v in UI_HI.items()})
        build_book.UI['how_to_rows'] = [[deva.to_deva(c, lang, mode='full') for c in row]
                                        for row in HOW_TO_ROWS_HI]
        build_book.UI['mcq_letters'] = 'कखगघ'
        build_book.UI['section_letters'] = SECTION_LETTERS

    tmp = tempfile.mkdtemp(prefix='deva-book-')
    try:
        man = json.load(open(man_path, encoding='utf-8'))
        new_man = dict(man)
        new_man['book'] = convert_meta(man['book'], lang)
        for key in ('tagline', 'howToUse', 'endNote'):
            if isinstance(man.get(key), str):
                new_man[key] = deva.to_deva(man[key], lang, mode='full')
        new_chapters = []
        for p in man['chapters']:
            ch = json.load(open(os.path.join(ROOT, p) if not os.path.isabs(p) else p, encoding='utf-8'))
            src = os.path.basename(p)
            dst = os.path.join(tmp, src)
            json.dump(convert_chapter(ch, lang), open(dst, 'w', encoding='utf-8'), ensure_ascii=False)
            new_chapters.append(dst)
        new_man['chapters'] = new_chapters
        tmp_man = os.path.join(tmp, 'manifest.json')
        json.dump(new_man, open(tmp_man, 'w', encoding='utf-8'), ensure_ascii=False)
        pages, rows = build_book.build(tmp_man, pdf_path)
        return pages, len(new_chapters)
    finally:
        build_book.UI.clear()
        build_book.UI.update(old_ui)
        shutil.rmtree(tmp, ignore_errors=True)


def main(argv):
    only = None
    if '--only' in argv:
        only = argv[argv.index('--only') + 1]
    todo = targets(only)
    if '--list' in argv or not todo:
        for man, pdf, lang in todo:
            print('%-52s %-4s -> %s' % (os.path.relpath(man, ROOT), lang, os.path.relpath(pdf, ROOT)))
        print('# %d books' % len(todo))
        return 0
    set_fonts()
    done = 0
    for man, pdf, lang in todo:
        try:
            pages, nch = build_one(man, pdf, lang)
            print('%-46s %-4s %3d pages  %3d chapters' % (os.path.relpath(pdf, ROOT), lang, pages, nch))
            done += 1
        except Exception as exc:                                # keep going, report at the end
            print('FAIL %-42s %s: %s' % (os.path.relpath(man, ROOT), type(exc).__name__, str(exc)[:120]))
    print('devanagari books built: %d / %d' % (done, len(todo)))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

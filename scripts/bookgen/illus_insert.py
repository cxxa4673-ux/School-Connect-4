#!/usr/bin/env python3
"""
illus_insert.py — put the illustration set into the books.

The illustrations live in books/assets/illus/ (an-*.jpg animal/scene art,
story-*.jpg literature scenes, ...).  Each one has a caption in school-roman
plus a list of trigger words; a chapter gets the picture whose words best match
its title, lead and first paragraphs.  The picture is inserted as a normal
`image` block, so it flows through the layout engine, and the Devanagari pass
translates the caption along with the rest of the page.

    python3 scripts/bookgen/illus_insert.py --report        # what matches what
    python3 scripts/bookgen/illus_insert.py --apply         # write the JSON
    python3 scripts/bookgen/illus_insert.py --apply --only class3

The tool is idempotent: a chapter that already carries the same picture is left
alone, and a chapter that got a *different* picture is updated in place.
"""
import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))

# image name -> (keywords, caption)
CATALOG = {
    'an-monkey': (('bandar', 'monkey', 'gilhari', 'squirrel', 'mittu', 'mango', 'aam ki'),
                  'Bandar aur gilhari - ped par mazedaar khel.'),
    'an-elephant': (('hathi', 'elephant', 'haathi', 'challam'),
                    'Hathi challam-challam chalte hue paani ke paas.'),
    'an-lion-mouse': (('sher', 'lion', 'chuha', 'mouse', 'saat poochh'),
                      'Sher aur chhota chuha - dono achhe dost ban gaye.'),
    'an-crow': (('kauwa', 'crow', 'pyaasa', 'chakai'),
                'Pyaasa kauwa aur ghat - samajhdari se kaam ban gaya.'),
    'an-squirrel': (('gilhari', 'squirrel', 'gilahari'),
                    'Gilhariyan - ped par uchal-kood karti hain.'),
    'an-parrot-peacock': (('tota', 'parrot', 'mor', 'peacock', 'pakshi', 'bird'),
                          'Tota aur mor - rangeen pakshi.'),
    'an-cat-dog': (('billi', 'cat', 'kutta', 'dog', 'puppy'),
                   'Billi aur kutta - saath khelte hue.'),
    'an-butterfly-bee': (('titali', 'butterfly', 'madhumakkhi', 'bee', 'phool'),
                         'Titali aur madhumakkhi - phoolon ke paas.'),
    'an-pets-farm': (('gaay', 'cow', 'bakri', 'goat', 'murga', 'hen', 'khet', 'farm', 'ghar ke janvar'),
                     'Ghar ke janvar - gaay, bakri aur murge.'),
    'an-fish-water': (('machhli', 'fish', 'talab', 'pond', 'mendhak', 'frog', 'kachhua', 'jal'),
                      'Talab me machhli, kachhua aur mendhak.'),
    'an-night-owl': (('ullu', 'owl', 'raat', 'night', 'chanda', 'moon', 'tara', 'star', 'sannata'),
                     'Ullu raat ko jaagta hai - chanda aur taaron ke beech.'),
    'kids-play': (('khel', 'play', 'khelna', 'khel-kood', 'maidan', 'playground', 'khiladi', 'sports'),
                  'Bacche maidan me khelte hue.'),
    'kids-reading': (('padhna', 'reading', 'pustak', 'book', 'kitab', 'library', 'kitaab', 'kahani sunana'),
                     'Ped ke neeche baithkar padhna.'),
    'story-swing': (('jhula', 'swing', 'jhoola', 'dadi', 'dadima', 'nani', 'aangan'),
                    'Jhule par jhoolti bacchi aur dadi.'),
    'story-mango': (('aam', 'mango', 'aamra', 'ped se', 'pakka aam', 'baura', 'baur'),
                    'Pakke aam aur bacche.'),
    'scene-garden': (('bagiya', 'bagicha', 'garden', 'paudha', 'paudhe', 'phoolon ki', 'compost', 'kheti'),
                     'School ki bagiya me paudhe sinchna.'),
}

# the picture set illustrates *stories and nature*: those subjects only.
# (maths / SST / economics would only get a coincidental match.)
# the picture set illustrates stories, nature and school scenes: maths / SST
# would only get a coincidental match on a word like "play".
ALLOWED = ('hindi', 'english', 'evs', 'sanskrit', 'science', 'extra')
EXCLUDE = ('school-extra',)
MIN_SCORE = 4                    # one title match (4) or four body matches


def chapter_files(only=None):
    for f in sorted(glob.glob(os.path.join(ROOT, 'books', 'class*', '*', 'ch*.json'))):
        if only and only not in f:
            continue
        sub = f.split('/')[-2]
        if sub in EXCLUDE or sub not in ALLOWED:
            continue
        yield f


def chapter_text(ch):
    bits = [ch.get('chapterTitle', ''), ch.get('book', {}).get('subject', '')]
    for b in ch.get('blocks', [])[:8]:
        if b.get('type') in ('lead', 'p', 'box'):
            bits.append(b.get('text', ''))
        elif b.get('type') in ('keywords',):
            bits.append(' '.join(b.get('items', [])))
        elif b.get('type') == 'table':
            bits.append(' '.join(str(c) for row in b.get('rows', []) for c in row))
    return ' '.join(bits).lower()


SUFFIX = r'(?:on|en|ein|iyan|i|e|a|s)?'
W = r'(?<![a-z])%s(?![a-z])'


def _hit(text, k):
    """Word match that also accepts a common Hindi plural/case ending, but never
    matches inside a longer word ('jal' must not match 'Jaldi', 'bee' not 'Beech')."""
    return re.search(W % re.escape(k), text) or re.search(
        r'(?<![a-z])%s(?:on|en|ein|iyan|e|i|a|s)\b' % re.escape(k), text)


def score(ch, keywords):
    """-> (score, title_hit).  Only a keyword in the chapter *title* can
    qualify a chapter on its own (class 2 "Suraj Jaldi Aana Ji" must not get a
    pond picture just because the word jal appears somewhere in the poem)."""
    title = ch.get('chapterTitle', '').lower()
    body = chapter_text(ch)
    total, title_hit = 0, False
    for k in keywords:
        if not k:
            continue
        if _hit(title, k):
            total += 4
            title_hit = True
            continue
        hits = len(re.findall(W % re.escape(k), body))
        if hits:
            total += min(hits, 2) * (2 if ' ' in k else 1)
    return total, title_hit


def best_image(ch, used):
    best, best_score = None, 0
    for name, (keywords, _cap) in CATALOG.items():
        if name in used:                     # one picture per chapter
            continue
        s, title_hit = score(ch, keywords)
        if not title_hit:
            continue                         # body-only match: not sure enough
        if s > best_score:
            best, best_score = name, s
    return best, best_score


def image_path(name):
    """The illustration may be a .jpg or a .png - use whatever is on disk."""
    for ext in ('.jpg', '.jpeg', '.png'):
        rel = 'books/assets/illus/%s%s' % (name, ext)
        if os.path.exists(os.path.join(ROOT, rel)):
            return rel
    return 'books/assets/illus/%s.jpg' % name


def _stem(path):
    return os.path.splitext(os.path.basename(str(path)))[0]


def insert(ch, name, caption):
    path = image_path(name)
    block = {'type': 'image', 'path': path, 'caption': caption,
             'frac': 0.86 if ch.get('book', {}).get('level') == 'primary' else 0.74}
    blocks = ch['blocks']
    # drop image blocks whose file is missing (an older build wrote .jpg)
    blocks[:] = [b for b in blocks if not (
        b.get('type') == 'image' and not os.path.exists(os.path.join(ROOT, str(b.get('path', '')))))]
    for i, b in enumerate(blocks):
        if b.get('type') == 'image' and _stem(b.get('path')) == _stem(path):
            b.update(block)
            return False
    # place it after the first couple of paragraphs, before the first box/qbox
    idx = len(blocks)
    seen_p = 0
    for i, b in enumerate(blocks):
        if b.get('type') in ('lead', 'p'):
            seen_p += 1
        elif b.get('type') in ('qbox', 'box', 'keywords', 'table') and seen_p >= 1:
            idx = i
            break
    blocks.insert(min(idx, len(blocks)), block)
    return True


def main(argv):
    only = argv[argv.index('--only') + 1] if '--only' in argv else None
    apply_ = '--apply' in argv
    report = []
    changed = 0
    for f in chapter_files(only):
        ch = json.load(open(f, encoding='utf-8'))
        used = set()
        name, s = best_image(ch, used)
        title = ch.get('chapterTitle', '')
        if name and s >= MIN_SCORE:
            caption = dict((k, v[1]) for k, v in CATALOG.items())[name]
            if apply_:
                if insert(ch, name, caption):
                    json.dump(ch, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
                    changed += 1
            report.append((f.replace(ROOT + '/', ''), title, name, s))
    if apply_:
        print('chapters updated with an illustration: %d' % changed)
    for rel, title, name, s in report:
        print('%-46s %-34s %-16s %s' % (rel, title[:34], name or '-', s))
    print('# matched %d of %d chapters (min score %d)' % (len(report), sum(1 for _ in chapter_files(only)), MIN_SCORE))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

#!/usr/bin/env python3
"""
explain_expand.py — give every board-class chapter a topic-wise "Vistaar".

A board book must explain *every* syllabus sub-topic of a chapter, not just the
headlines.  The base chapters carry the core idea, a table and questions; this
tool adds the topic-wise explanation that sits behind them:

    Vistaar: topic-wise samajh
      <topic>            - 1-2 line explanation, formula / keyword where needed
      ...
    Board me kaise poochha jata hai   (one-line answer strategy per chapter)

The content lives in scripts/bookgen/content/topics_<class>_<subject>.py as a
dict { chapterNo: [(topic, explanation), ...] }, written chapter by chapter from
the NCERT syllabus.  Chapters without an entry keep their present text.

    python3 scripts/bookgen/explain_expand.py --report
    python3 scripts/bookgen/explain_expand.py --apply [--only class12]
"""
import glob
import importlib
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
CONTENT = os.path.join(HERE, 'content')
sys.path.insert(0, HERE)
sys.path.insert(0, CONTENT)

TAG = 'vistaar'
TITLE = 'Vistaar: topic-wise samajh'
TIP_TITLE = 'Board me kaise poochha jata hai'


def topic_files():
    for f in sorted(glob.glob(os.path.join(CONTENT, 'topics_*.py'))):
        mod = os.path.basename(f)[:-3]
        yield mod, importlib.import_module(mod)


def build_tip(entries):
    """A one-line strategy derived from the chapter's own topics."""
    names = [t for t, _ in entries][:6]
    return ('Is paath se board me aksar: %s - inhi binduon par prashn bante hain. '
            'Sankhyatmak prashn me sutra, value aur SI unit teenon likho; '
            'definition me ek udaharan zaroor jodo.' % ', '.join(names))


def insert(ch, entries):
    blocks = [b for b in ch.get('blocks', []) if b.get('tag') != TAG]
    new = [{'type': 'h2', 'text': TITLE, 'tag': TAG}]
    for topic, text in entries:
        new.append({'type': 'h3', 'text': topic, 'tag': TAG})
        new.append({'type': 'p', 'text': text, 'tag': TAG})
    new.append({'type': 'box', 'kind': 'fact', 'title': TIP_TITLE, 'text': build_tip(entries),
                'tag': TAG})
    # place it after the reading material, before the exercise
    idx = len(blocks)
    for i, b in enumerate(blocks):
        if b.get('type') in ('exercise', 'answers'):
            idx = i
            break
    blocks[idx:idx] = new
    ch['blocks'] = blocks
    return len(entries)


def chapter_no(ch, path):
    if ch.get('chapterNo') not in (None, 99):
        return int(ch['chapterNo'])
    m = re.search(r'ch(\d+)', os.path.basename(path))
    return int(m.group(1)) if m else 0


def main(argv):
    only = argv[argv.index('--only') + 1] if '--only' in argv else None
    apply_ = '--apply' in argv
    tables = {}
    for mod, m in topic_files():
        cn = str(getattr(m, 'CLASS_NO', mod.split('_')[1]))
        subject = getattr(m, 'SUBJECT', mod.split('_')[2])
        for no, entries in (getattr(m, 'TOPICS', {}) or {}).items():
            tables[(cn, subject, int(no))] = entries
    count, topics = 0, 0
    for f in sorted(glob.glob(os.path.join(ROOT, 'books', 'class*', '*', 'ch*.json'))):
        if only and only not in f:
            continue
        cn = re.search(r'class(\d+)', f).group(1)
        subject = f.split('/')[-2]
        ch = json.load(open(f, encoding='utf-8'))
        entries = tables.get((cn, subject, chapter_no(ch, f)))
        if not entries:
            continue
        n = insert(ch, entries)
        count += 1
        topics += n
        if apply_:
            json.dump(ch, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        elif '--report' in argv and count <= 8:
            print('%-58s +%d topics' % (os.path.relpath(f, ROOT), n))
    print('chapters with Vistaar: %d | topics explained: %d' % (count, topics))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

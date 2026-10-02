#!/usr/bin/env python3
"""
deepen.py — the textbook-depth layer.

The chapter generators write the skeleton of a chapter (lead, explanation,
boxes, exercise).  A real book explains much more: the idea behind the formula,
the derivation, solved examples, the places where students lose marks.  Those
pages are authored here, chapter by chapter, as depth packs:

    scripts/bookgen/deepen/class12_physics.py

    PACKS = {
      'ch01-charges-fields': {
         'explain': [ 'para', 'para', ... ],          # extra explanation
         'table':   (('head1', 'head2'), [[..], [..]]),
         'bullets': ('Box title', ['point', ...]),
         'examples': [ {'title': ..., 'q': ..., 'steps': [...], 'answer': ...} ],
         'board_tips': ['...', '...'],                 # exam-hall advice
      },
    }

The blocks are inserted after the chapter's own explanation, before the
end-of-chapter material, so the reading flow stays: intro -> explanation ->
worked examples -> notes -> exercise.

    python3 scripts/bookgen/deepen.py --report
    python3 scripts/bookgen/deepen.py --apply [--only class12]
"""
import glob
import importlib.util
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

TAIL_TYPES = ('box', 'qbox', 'keywords', 'exercise', 'table', 'image', 'diagram',
              'boardfocus', 'intext', 'mistakes', 'formula', 'revision', 'pyq', 'case')


def packs():
    """-> {'class12/physics': {'ch01-...': depth pack}}"""
    out = {}
    for path in sorted(glob.glob(os.path.join(HERE, 'deepen', 'class*.py'))):
        name = os.path.basename(path)[:-3]
        m = re.match(r'(class\d+)_(.+)', name)
        if not m:
            continue
        cls, subject = m.group(1), m.group(2)
        spec = importlib.util.spec_from_file_location('deepen_%s' % name, path)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        out['%s/%s' % (cls, subject)] = getattr(mod, 'PACKS', {})
    return out


def blocks_from(pack, chapter_title=''):
    """Turn a depth pack into chapter blocks (build_book block schema)."""
    blk = []
    for para in pack.get('explain', []):
        blk.append({'type': 'p', 'text': para})
    for ex in pack.get('examples', []):
        lines = [[ex.get('q', ''), '']]                     # the question comes first
        lines += [list(s) if isinstance(s, (list, tuple)) else [s, ''] for s in ex.get('steps', [])]
        if ex.get('answer'):
            lines.append(['Uttar:', ex['answer']])
        blk.append({'type': 'box', 'kind': 'example', 'title': ex.get('title', 'Hal kiya hua prashn'),
                    'lines': lines})
    if pack.get('table'):
        head, rows = pack['table']
        blk.append({'type': 'table', 'head': list(head), 'rows': [list(r) for r in rows]})
    if pack.get('bullets'):
        title, items = pack['bullets']
        blk.append({'type': 'box', 'kind': 'remember', 'title': title, 'items': list(items)})
    if pack.get('activity'):
        blk.append({'type': 'box', 'kind': 'activity', 'title': pack.get('activity_title', 'Karke dekho'),
                    'text': pack['activity']})
    if pack.get('board_tips'):
        blk.append({'type': 'box', 'kind': 'board', 'title': pack.get('tip_title', 'Board tip'),
                    'items': list(pack['board_tips'])})
    return blk


def insert_after_prose(ch, blocks):
    """Put the deep blocks where the chapter's own explanation ends."""
    if not blocks:
        return 0
    body = ch['blocks']
    idx = 0
    for i, b in enumerate(body):
        if b.get('type') in ('lead', 'p'):
            idx = i + 1
    # never step over the end-matter of the chapter
    for i, b in enumerate(body):
        if b.get('type') in ('qbox', 'keywords', 'exercise'):
            idx = min(idx, i)
    body[idx:idx] = blocks
    return len(blocks)


def main(argv):
    only = argv[argv.index('--only') + 1] if '--only' in argv else None
    apply_ = '--apply' in argv
    table = packs()
    done = pages = missing = 0
    for cls in ['class%d' % n for n in range(1, 13)]:
        if only and only != cls:
            continue
        for man in sorted(glob.glob(os.path.join(ROOT, 'books', cls, '*', 'book-manifest.json'))):
            grp = os.path.basename(os.path.dirname(man))
            pk = table.get('%s/%s' % (cls, grp))
            if not pk:
                continue
            data = json.load(open(man, encoding='utf-8'))
            for path in data.get('chapters', []):
                # Repo-relative manifest paths resolve against ROOT, not cwd.
                path = path if os.path.isabs(path) else os.path.join(ROOT, path)
                slug = os.path.basename(path)[:-5]
                ch = json.load(open(path, encoding='utf-8'))
                if ch.get('deepened'):                       # already deepened
                    done += 1
                    continue
                pack = pk.get(slug)
                if not pack:
                    missing += 1
                    continue
                n = insert_after_prose(ch, blocks_from(pack, ch.get('chapterTitle', '')))
                ch['deepened'] = True
                done += 1
                pages += n
                if apply_:
                    json.dump(ch, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
                if '--report' in argv or not apply_:
                    print('%-10s %-16s %-34s +%d blocks' % (cls, grp, slug[:34], n))
    print('deepened chapters: %d | new blocks: %d | chapters still without a depth pack: %d'
          % (done, pages, missing))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

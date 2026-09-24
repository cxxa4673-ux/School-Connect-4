"""Board-exam content packs for classes 9-12 (see board_layer.py).

Each module exposes PACKS = {chapter-slug: {...}} with the keys board.py
understands: focus, intext, pyq, mistakes, formula, revision, questions.
"""
import glob
import os

HERE = os.path.dirname(os.path.abspath(__file__))


def load_all():
    """-> {module_name: {'subject_dir': ..., 'packs': {...}}}"""
    out = {}
    for path in sorted(glob.glob(os.path.join(HERE, '*.py'))):
        name = os.path.basename(path)[:-3]
        if name.startswith('_'):
            continue
        mod = __import__('board.%s' % name, fromlist=['PACKS']).__dict__
        out[name] = mod
    return out

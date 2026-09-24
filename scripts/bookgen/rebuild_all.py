#!/usr/bin/env python3
"""Review tool: har generator ko dobara chalata hai aur har manifest se PDF rebuild karta hai.

Usage: python3 scripts/bookgen/rebuild_all.py [--only class7]
"""
import glob
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
CONTENT = os.path.join(HERE, 'content')


def ensure_deps():
    """The sandbox forgets pip installs between sessions - check and fix once."""
    missing = []
    for mod in ('uharfbuzz', 'fontTools', 'wordfreq'):
        try:
            __import__(mod)
        except Exception:
            missing.append(mod)
    if missing:
        print('installing missing deps:', ', '.join(missing))
        subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', '--break-system-packages',
                        'uharfbuzz', 'fonttools', 'wordfreq', 'pypdf', 'pypdfium2', 'pillow'], cwd=ROOT)


def main(only=None):
    ensure_deps()
    gens = sorted(glob.glob(os.path.join(CONTENT, 'class*_*.py')))
    if only:
        gens = [g for g in gens if only in os.path.basename(g)]
    failed = []
    for g in gens:
        r = subprocess.run([sys.executable, g], cwd=ROOT, capture_output=True, text=True)
        if r.returncode:
            failed.append((os.path.basename(g), r.stderr.strip().splitlines()[-1][:120]))
    print('generators run:', len(gens), '| failed:', len(failed))
    for n, e in failed:
        print('  FAIL', n, '->', e)

    # the generators rewrite the chapter JSON, so post-processing runs after them
    # order matters: hand-authored board blocks, then questions, then the
    # board pattern for 9-12, the end-of-book exam pack, textbook depth,
    # illustrations.  sample_paper.py only fills the books board_pack.py
    # leaves out (GK / computer), so the two never overlap.
    steps = [('board_extra.py', ['--apply']),
             ('intext_insert.py', ['--apply']),
             ('explain_expand.py', ['--apply']),
             ('board_enrich.py', ['--apply']),
             ('mapwork_add.py', ['--apply']),      # naksha (map) prashn for SST
             ('board_pack.py', ['--apply']),
             ('deepen_hand.py', ['--apply']),     # hand-written depth (sections + solved examples)
             ('deepen.py', ['--apply']),
             ('illus_insert.py', ['--apply']),
             ('sample_paper.py', ['--apply'])]
    for script, args in steps:
        r = subprocess.run([sys.executable, os.path.join(HERE, script)] + args,
                           cwd=ROOT, capture_output=True, text=True)
        last = (r.stdout or r.stderr).strip().splitlines()
        print('%s: %s' % (script, last[-1] if last else '?'))

    rebuilt, missing = 0, []
    deva_dirs = ('hindi', 'sanskrit', 'school-extra')      # built by deva_books.py
    for man in sorted(glob.glob(os.path.join(ROOT, 'books', 'class*', '*', 'book-manifest.json'))):
        d = os.path.dirname(man)
        if os.path.basename(d) in deva_dirs:
            continue
        pdfs = [f for f in glob.glob(os.path.join(d, '*.pdf')) if not os.path.basename(f).startswith('stale-')]
        if not pdfs:
            missing.append(os.path.relpath(d, ROOT))
            continue
        r = subprocess.run([sys.executable, os.path.join(HERE, 'build_book.py'), man, pdfs[0]],
                           cwd=ROOT, capture_output=True, text=True)
        if r.returncode:
            print('  BUILD FAIL', os.path.relpath(d, ROOT), r.stderr.strip().splitlines()[-1][:120])
        else:
            rebuilt += 1
    print('pdfs rebuilt:', rebuilt, '| dirs without pdf:', missing)
    r = subprocess.run([sys.executable, os.path.join(HERE, 'deva_books.py')], cwd=ROOT,
                       capture_output=True, text=True)
    print(r.stdout.strip().splitlines()[-1] if r.stdout.strip() else r.stderr.strip()[-200:])
    return failed


if __name__ == '__main__':
    only = None
    if len(sys.argv) > 2 and sys.argv[1] == '--only':
        only = sys.argv[2]
    main(only)

#!/usr/bin/env python3
"""One-shot QA for a content generator: syntax, non-ASCII, run, stale files, manifest, build, page count.

Usage: python3 scripts/bookgen/check.py scripts/bookgen/content/class10_maths.py books/class10/maths/book-manifest.json books/class10/maths/class10-mathematics.pdf
"""
import ast
import glob
import io
import json
import os
import re
import subprocess
import sys

ALLOWED = set('—–°¼×÷’\u00a0')  # characters cp1252 can print
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))


def main(gen, manifest_path, out_pdf, expect_slug_prefix='ch'):
    path = os.path.join(ROOT, gen)
    src = io.open(path, encoding='utf-8').read()
    tree = ast.parse(src)
    bad = sorted({c for c in re.findall(r'[^\x00-\x7f]', src) if c not in ALLOWED})
    slugs = set()
    for n in ast.walk(tree):
        if isinstance(n, ast.Constant) and isinstance(n.value, str):
            if re.match(r'^' + expect_slug_prefix + r'\d', n.value):
                slugs.add(n.value)
    print('syntax OK | chapters in file:', len(slugs), '| non-ascii extra:', bad or 'NONE')
    run = subprocess.run([sys.executable, path], cwd=ROOT, capture_output=True, text=True)
    print(run.stdout.strip().splitlines()[-1] if run.stdout.strip() else run.stderr[-400:])
    if run.returncode:
        print(run.stderr[-800:])
        return 1
    d = os.path.dirname(os.path.join(ROOT, manifest_path))
    stale = [f for f in glob.glob(os.path.join(d, 'ch*.json'))
             if os.path.basename(f)[:-5] not in slugs]
    for f in stale:
        os.rename(f, os.path.join(d, 'stale-' + os.path.basename(f)))
        print('parked stale:', os.path.basename(f))
    # Repo-RELATIVE paths in the manifest: an absolute path breaks (or, with
    # the silent `except: continue` readers, silently empties) the book the
    # moment the repo is cloned anywhere else.
    files = sorted(os.path.join(d, f) for f in os.listdir(d) if f.startswith('ch') and f.endswith('.json'))
    man = json.load(open(os.path.join(ROOT, manifest_path), encoding='utf-8'))
    man['chapters'] = [os.path.relpath(f, ROOT) for f in files]
    json.dump(man, open(os.path.join(ROOT, manifest_path), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print('manifest chapters:', len(files))
    bad2 = {}
    for f in files:
        for c in set(io.open(f, encoding='utf-8').read()):
            if c not in '\n\r\t':
                try:
                    c.encode('cp1252')
                except UnicodeEncodeError:
                    bad2.setdefault(os.path.basename(f), set()).add(c)
    print('non-cp1252 in json:', {k: ''.join(sorted(v)) for k, v in bad2.items()} or 'NONE')
    build = subprocess.run([sys.executable, os.path.join(HERE, 'build_book.py'),
                            os.path.join(ROOT, manifest_path), os.path.join(ROOT, out_pdf)],
                           cwd=ROOT, capture_output=True, text=True)
    lines = [l for l in build.stdout.splitlines() if any(k in l.lower() for k in ('wrote', 'warn', 'overlap', 'out of'))]
    print('\n'.join(lines) or build.stdout.splitlines()[:2])
    pdf = os.path.join(ROOT, out_pdf)
    if os.path.exists(pdf):
        d2 = open(pdf, 'rb').read()
        print('pages:', d2.count(b'/Type /Page') - d2.count(b'/Type /Pages'), '|', out_pdf)
    return 0


if __name__ == '__main__':
    sys.exit(main(*sys.argv[1:]))

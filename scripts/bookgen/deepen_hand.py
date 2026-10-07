#!/usr/bin/env python3
"""
deepen.py — chapter ko poori book jaisa banata hai.

Problem: pehle har senior chapter me sirf 8-10 ek-line ke points the (lagbhag
150-250 shabd). Board ke liye itna kaafi nahi hai - NCERT jaisa "padho aur
samjho" hissa chahiye, jisme har topic ka matlab, sutra, udaharan, numerical
aur board angle ho.

Kaam kaise karta hai:
  1. `deep_<class>_<subject>.py` modules me hand-written content hota hai:
     DEEP[(class, subject, slug)] = [(kind, ...), ...]  (chhota DSL, neeche dekho)
  2. Ye script us content ko asli blocks me badal kar chapter me daal deta hai -
     purane ek-line points "Mukhya bindu (recap)" bullet list me chale jaate hain,
     isliye kuch bhi kho nahi jaata.
  3. `rebuild_all.py` me generators -> deepen -> board_pack -> illus_insert.

DSL (tuple ka pehla shabd = kind):
  ('h2', 'Section ka naam')                 -> bada heading
  ('h3', 'Up-heading')                      -> chhota heading
  ('p',  'paragraph text', ...)             -> ek ya zyada paragraph (har arg = ek para)
  ('ul', ['point', 'point'])                -> bullet list
  ('tbl', ['Head1', 'Head2'], [[a, b], ...])-> table
  ('sol', 'Sawaal', 'Hal')                  -> solved example (step-by-step box)
  ('eg',  'Sawaal', 'Hal')                  -> "Numerical / udaharan"
  ('note','Yaad rakho ka text')             -> remember box
  ('warn','Yahan galti hoti hai')           -> mistake box
  ('try', 'Try karo', 'text')               -> activity box
  ('quiz','Sawaal', 'Uttar')                -> in-text quick question
  ('img', 'assets/illus/x.jpg', 'caption')  -> picture (agar file mile)
"""
import glob
import importlib.util
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
KIT = os.path.join(HERE, 'content')


def _kit():
    spec = importlib.util.spec_from_file_location('kit_deep', os.path.join(KIT, 'kit.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def load_deep():
    """Saare deep_*.py modules ka DEEP dict ek me mila do."""
    kit = _kit()
    out = {}
    for path in sorted(glob.glob(os.path.join(HERE, 'deep_*.py'))):
        name = os.path.basename(path)[:-3]
        spec = importlib.util.spec_from_file_location(name, path)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        data = getattr(mod, 'DEEP', {})
        for k, v in data.items():
            if k in out:
                # ek hi chapter ka content kai files me bant sakta hai (part 1/2/3) -
                # kram se jod do, taaki poora pack ek hi jagah lage.
                out[k] = list(out[k]) + list(v)
            else:
                out[k] = v
    return kit, out


# Engelse (roman) kitaabon me Devanagari nahi chalti (PDF cp1252-safe hai).
# Isliye deep content me agar galti se Devanagari aa jaaye to use roman me badal dete hain.
_DEVA = {
    'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai',
    'ओ': 'o', 'औ': 'au', 'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'च': 'ch', 'छ': 'chh', 'ज': 'j',
    'झ': 'jh', 'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd',
    'ध': 'dh', 'न': 'n', 'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r',
    'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h', 'ळ': 'l', 'क': 'k',
    'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o',
    'ौ': 'au', 'ं': 'n', 'ँ': 'n', 'ः': 'h', '्': '', '़': '',
    '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
    '।': '.', 'ऽ': "'", 'ॐ': 'om', 'ज': 'j', 'फ': 'ph',
}
DEVA_RE = re.compile(r'[\u0900-\u097F]+')


LOOKALIKE = {
    'о': 'o', 'а': 'a', 'е': 'e', 'к': 'k', 'н': 'n', 'с': 'c', 'р': 'p', 'х': 'x', 'у': 'y',
    'і': 'i', 'ѕ': 's', 'Т': 'T', 'А': 'A', 'В': 'B', 'Е': 'E', 'К': 'K', 'М': 'M', 'Н': 'H',
    'О': 'O', 'Р': 'P', 'С': 'C', 'Х': 'X', 'ф': 'ph', 'б': 'b', 'г': 'g', 'д': 'd', 'ж': 'zh',
    'з': 'z', 'и': 'i', 'й': 'i', 'л': 'l', 'м': 'm', 'п': 'p', 'т': 't', 'Ф': 'ph',
    'α': 'alpha', 'β': 'beta', 'γ': 'gamma', 'δ': 'delta', 'θ': 'theta', 'λ': 'lambda',
    'μ': 'mu', 'π': 'pi', 'σ': 'sigma', 'φ': 'phi', 'ω': 'omega', 'Ω': 'ohm',
    '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...', '×': 'x',
    '÷': '/', '≈': '~', '≤': '<=', '≥': '>=', '→': '->', '−': '-', '·': '.', '°': ' degree',
}


def romanize(text):
    """cp1252-safe rakho: Devanagari, Cyrillic lookalikes aur fancy punctuation hata do."""
    if not isinstance(text, str) or text.isascii():
        return text
    text = DEVA_RE.sub(lambda m: ''.join(_DEVA.get(c, '') for c in m.group(0)), text)
    out = []
    for ch in text:
        if ch in LOOKALIKE:
            out.append(LOOKALIKE[ch])
        elif ord(ch) > 127:
            import unicodedata
            dec = unicodedata.normalize('NFKD', ch)
            dec = ''.join(c for c in dec if ord(c) < 128)
            out.append(dec or '')
        else:
            out.append(ch)
    return ''.join(out)


def romanize_block(b):
    out = {}
    for k, v in b.items():
        if isinstance(v, str):
            out[k] = romanize(v)
        elif isinstance(v, list):
            out[k] = [romanize(x) if isinstance(x, str)
                      else [romanize(y) if isinstance(y, str) else y for y in x] if isinstance(x, list)
                      else x for x in v]
        else:
            out[k] = v
    return out


# Jin kitaabon ka PDF Devanagari me chhapta hai (deva_books.py), unke deep
# content me Devanagari likhna theek hai - wahan se use roman banane se matra
# aur akshar bigad jaate hain (jaise ट -> ta). Baaki kitaabon me Devanagari ko
# safety ke liye roman kar dete hain.
DEVA_SUBJECTS = ('hindi', 'sanskrit', 'school-extra', 'extra')


def blocks_for(kit, spec, keep_deva=False):
    """DSL spec -> (chapter blocks, extra exercise sections)."""
    blocks = []
    ex_sections = []
    for item in spec:
        if not item:
            continue
        kind = item[0]
        if kind == 'h2':
            blocks.append({'type': 'h2', 'text': item[1]})
        elif kind == 'h3':
            blocks.append({'type': 'h3', 'text': item[1]})
        elif kind == 'p':
            for t in item[1:]:
                blocks.append({'type': 'p', 'text': t})
        elif kind == 'ul':
            blocks.append({'type': 'bullets', 'items': list(item[1])})
        elif kind == 'tbl':
            b = {'type': 'table', 'head': list(item[1]), 'rows': [list(r) for r in item[2]]}
            if len(item) > 3 and item[3]:
                b['widths'] = list(item[3])
            blocks.append(b)
        elif kind in ('sol', 'eg'):
            title = 'Hal kiya hua prashn' if kind == 'sol' else 'Sankhyatmak prashn'
            lines = [[item[1], '']]
            for step in _split_steps(item[2]):
                lines.append([step, ''])
            blocks.append({'type': 'box', 'kind': 'example', 'title': title, 'lines': lines})
        elif kind == 'note':
            blocks.append({'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'items': [item[1]]})
        elif kind == 'warn':
            blocks.append({'type': 'box', 'kind': 'mistakes', 'title': 'Yahan galti hoti hai',
                           'items': [item[1]]})
        elif kind == 'try':
            blocks.append({'type': 'box', 'kind': 'activity', 'title': item[1], 'text': item[2]})
        elif kind == 'quiz':
            blocks.append({'type': 'box', 'kind': 'intext', 'title': 'Turant jaancho',
                           'items': ['%s   (Uttar: %s)' % (item[1], item[2])]})
        elif kind == 'img':
            if os.path.exists(os.path.join(ROOT, item[1])):
                blocks.append({'type': 'image', 'path': item[1], 'caption': item[2]})
        elif kind == 'ex':
            # ('ex', 'E. Aage ke sawaal', [(q, a), ...]) -> abhyas me naya section
            items = []
            for pair in item[2]:
                q, a = (list(pair) + ['', ''])[:2]
                items.append({'q': q, 'a': a})
            if not keep_deva:
                items = [{'q': romanize(i['q']), 'a': romanize(i['a'])} for i in items]
            ex_sections.append({'name': item[1], 'type': 'extra', 'items': items, 'deep': True})
        else:
            raise ValueError('unknown deep kind: %r' % (kind,))
    if not keep_deva:
        blocks = [romanize_block(b) for b in blocks]
    return blocks, ex_sections


STEP_RE = re.compile(r'\s*\((\d+)\)\s*')


def _split_steps(text):
    """'(1) ... (2) ...' ko alag lines me tod do."""
    parts = [p.strip() for p in STEP_RE.split(text) if p and not p.strip().isdigit()]
    if len(parts) <= 1:
        return [text.strip()]
    return ['(%d) %s' % (i + 1, p) for i, p in enumerate(parts)]


LEAD_KINDS = ('lead', 'board')


def _strip_deep(ch):
    """Pehle jo deep content daala gaya tha use hata do (dobara chalane par duplicate na ho).

    Saath hi ye batata hai ki deep content se pehle kitne block the (`n_before`) -
    isse dobara chalane par deep content bilkul wahi jagah lagta hai.
    """
    blocks = []
    n_before = None
    skip_recap = False
    for b in ch.get('blocks') or []:
        if n_before is None and b.get('deep'):
            n_before = len(blocks)
        if b.get('type') == 'exercise':
            # deep sections ko chhod do, chapter ke apne section rahne do
            keep = [s for s in b.get('sections', []) if not s.get('deep')]
            if keep:
                b = dict(b, sections=keep)
            elif b.get('deep'):
                continue
        if b.get('deep'):
            skip_recap = True
            continue
        if skip_recap and b.get('type') in ('h3', 'heading') and 'Mukhya bindu' in str(b.get('text', '')):
            skip_recap = 'bullets'
            continue
        if skip_recap == 'bullets' and b.get('type') == 'bullets':
            skip_recap = False
            continue
        skip_recap = False
        blocks.append(b)
    ch['blocks'] = blocks
    return ch, n_before


# In blocks ke aage chapter ka apna content shuru hota hai (exercise, table, box).
ANCHOR_TYPES = ('qbox', 'keywords', 'exercise', 'table', 'box', 'bullets', 'image', 'diagram', 'objects',
                'numberline', 'clock', 'boardfocus', 'pyq', 'mistakes', 'formula', 'revision')


def deepen_chapter(kit, ch, spec, keep_deva=False):
    """Chapter ke andar deep content daalo (ek hi baar)."""
    ch, n_before = _strip_deep(ch)
    blocks = ch.get('blocks') or []
    points = [b['text'] for b in blocks if b.get('type') == 'p' and b.get('text')]
    if points:
        ch['deep_points'] = points          # asli chapter ke bindu, dobara chalane par bhi bache rahein
    else:
        points = ch.get('deep_points') or []

    # deep content chapter ke prose ki jagah lagta hai (purane paragraphs recap me jaate hain).
    # Agar chapter me ab apna prose nahi bacha (deep pehle hi lag chuka hai) to deep content
    # lead ke turant baad, end-matter se pehle lagta hai - warna wo exercise ke baad chala jaata tha.
    body_start = None
    for i, b in enumerate(blocks):
        if b.get('type') == 'p':
            body_start = i
            break
    # Kuch kitaabon (jaise Hindi) me pehla paragraph aane se pehle hi ek in-text
    # qbox aata hai. Us haalat me deep content us qbox se bhi pehle lagta hai,
    # warna sawaal theory se pehle chhap jaata hai.
    first_q = next((i for i, b in enumerate(blocks) if b.get('type') == 'qbox'), None)
    if first_q is not None and (body_start is None or first_q < body_start):
        body_start = first_q
    # Jab chapter me deep content pehle hi lag chuka ho (koi apna `p` nahi bacha),
    # to wahi jagah Use dobara lagao jahan wo pehle tha - isse baar-baar chalane
    # par block ka kram bilkul nahi badalta.
    if isinstance(n_before, int) and 0 <= n_before <= len(blocks):
        body_start = n_before
    if body_start is None:
        body_start = len(blocks)
        for i, b in enumerate(blocks):
            if b.get('type') in ANCHOR_TYPES:
                body_start = i
                break
    rest = [b for b in blocks[body_start:] if b.get('type') != 'p']
    deep, ex_sections = blocks_for(kit, spec, keep_deva=keep_deva)
    if not deep:
        return 0
    new = [dict(b, deep=True) for b in deep]
    if points:
        new = new + [{'type': 'h3', 'text': 'Mukhya bindu - ek nazar me', 'deep': True},
                     {'type': 'bullets', 'items': points, 'deep': True}]
    body = blocks[:body_start] + new + rest
    if ex_sections:
        last = None
        for b in body:
            if b.get('type') == 'exercise':
                last = b
        if last is not None:
            last.setdefault('sections', []).extend(ex_sections)
        else:
            body.append({'type': 'exercise', 'title': 'Abhyas', 'sections': ex_sections, 'deep': True})
    ch['blocks'] = body
    ch['deepened'] = True
    ch['deep_prefix'] = body_start        # re-run par kram wahi rahe
    return len(deep)


def run(apply=False, only=None):
    kit, deep = load_deep()
    total = 0
    files = 0
    for f in sorted(glob.glob(os.path.join(ROOT, 'books', 'class*', '*', 'ch*.json'))):
        rel = os.path.relpath(f, ROOT)
        cls = int(re.search(r'class(\d+)', rel).group(1))
        subject = rel.split('/')[2]
        with open(f, encoding='utf-8') as fh:
            probe = json.load(fh)
        slug = probe.get('slug') or os.path.splitext(os.path.basename(f))[0]
        key = (cls, subject, slug)
        spec = deep.get(key)
        if only and only not in rel:
            continue
        if not spec:
            continue
        n = deepen_chapter(kit, probe, spec, keep_deva=subject in DEVA_SUBJECTS)
        if n and apply:
            with open(f, 'w', encoding='utf-8') as fh:
                json.dump(probe, fh, ensure_ascii=False, indent=1)
        total += n
        files += 1
        print('  %-58s +%d blocks' % (rel, n))
    print('# deep content: %d chapters, %d blocks' % (files, total))


if __name__ == '__main__':
    args = sys.argv[1:]
    run(apply='--apply' in args, only=(args[args.index('--only') + 1] if '--only' in args else None))

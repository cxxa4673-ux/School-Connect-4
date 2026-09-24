#!/usr/bin/env python3
"""Replace characters the WinAnsi PDF fonts cannot print with safe ASCII text.

Usage: python3 scripts/bookgen/fixascii.py <file.py> [<file2.py> ...]
"""
import io
import re
import sys

MAP = {
    '√': 'sqrt', '∛': 'cbrt', 'π': 'pi', 'θ': 'theta', 'Σ': 'Sum', '±': '+/-',
    '≠': '!=', '≤': '<=', '≥': '>=', '≈': 'lagbhag', '²': '^2', '³': '^3', '⁻': '-',
    '∞': 'infinity', '∠': 'angle ', '∴': 'isliye ', '∵': 'kyunki ', 'Δ': 'delta ',
    '→': '->', '←': '<-', '⇒': '=>', '×': 'x', '·': '.', '−': '-', '\u00a0': ' ',
    # Cyrillic / Greek homoglyphs commonly typed by mistake
    'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'у': 'y', 'х': 'x', 'і': 'i',
    'ј': 'j', 'ѕ': 's', 'А': 'A', 'В': 'B', 'Е': 'E', 'К': 'K', 'М': 'M', 'Н': 'H',
    'О': 'O', 'Р': 'P', 'С': 'C', 'Т': 'T', 'У': 'Y', 'Х': 'X',
    'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'e', 'ж': 'zh', 'з': 'z', 'и': 'i', 'й': 'i', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'kh', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'shch', 'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya',
    # mathematical set/logic symbols (glyphs WinAnsi cannot print)
    '∪': ' U ', '∩': ' N ', '∈': ' in ', '⊂': ' subset ', '⊆': ' subset ', '⊄': ' not-subset ',
    '∧': ' aur ', '∨': ' ya ', 'φ': 'phi', '∅': 'phi',
    'α': 'alpha ', 'β': 'beta ', 'γ': 'gamma ', 'λ': 'lambda ', 'μ': 'mu ', 'ρ': 'rho ',
    'σ': 'sigma ', 'τ': 'tau ', 'ω': 'omega ', 'Ω': 'Ohm', 'ℓ': 'l', '∀': 'sab ', '∃': 'koi ',
    '∑': 'Sum', '∫': 'integral ', '∂': 'd', '≡': '=', '⊕': '(+)',
}
KEEP = set('—–°¼½¾’\'')
ACCENTS = {'ā': 'a', 'ī': 'i', 'ū': 'u', 'ē': 'e', 'ō': 'o', 'ć': 'c', 'ś': 's',
           'ṇ': 'n', 'ṣ': 'sh', 'ṭ': 't', 'ḍ': 'd', 'ṛ': 'r', 'ṃ': 'm', 'ḥ': 'h'}


def fix(path):
    src = io.open(path, encoding='utf-8').read()
    for k, v in MAP.items():
        src = src.replace(k, v)
    # strip any leftover Devanagari/CJK/Arabic ranges with a report
    for k, v in ACCENTS.items():
        src = src.replace(k, v)
    # strip combining marks
    import unicodedata
    out = []
    for ch in src:
        if ch in KEEP:
            out.append(ch)
        else:
            dec = unicodedata.normalize('NFKD', ch)
            base = ''.join(c for c in dec if not unicodedata.combining(c))
            base = base.encode('ascii', 'ignore').decode('ascii')
            out.append(base if base else ch)
    src = ''.join(out)
    left = sorted({c for c in src if ord(c) > 0x2000 or (0x0900 <= ord(c) <= 0x0DFF)})
    io.open(path, 'w', encoding='utf-8').write(src)
    print(path, '-> leftover fancy chars:', ''.join(left) or 'NONE')


if __name__ == '__main__':
    for p in sys.argv[1:]:
        fix(p)

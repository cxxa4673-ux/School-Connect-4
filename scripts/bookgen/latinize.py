#!/usr/bin/env python3
"""Stray Devanagari/Cyrillic homoglyphs ko Latin me badal deta hai (content generators ke liye).

Usage: python3 scripts/bookgen/latinize.py scripts/bookgen/content/classN_subj.py
"""
import io
import re
import sys

DEV = {'्': '', 'ा': 'a', 'ी': 'i', 'ि': 'i', 'ु': 'u', 'ू': 'u', 'े': 'e', 'ै': 'ai', 'ो': 'o',
       'ौ': 'au', 'ं': 'n', 'ँ': 'n', 'ः': 'h', 'अ': 'A', 'आ': 'Aa', 'इ': 'I', 'ई': 'I', 'उ': 'U',
       'ऊ': 'U', 'ऋ': 'Ri', 'ए': 'E', 'ऐ': 'Ai', 'ओ': 'O', 'औ': 'Au', 'क': 'k', 'ख': 'kh',
       'ग': 'g', 'घ': 'gh', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ट': 't', 'ठ': 'th',
       'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
       'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l',
       'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h', 'ज़': 'z', 'ड़': 'r', 'ऱ': 'r',
       '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9', '०': '0'}
CYR = {'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'х': 'x', 'у': 'y', 'і': 'i', 'ј': 'j',
       'А': 'A', 'В': 'B', 'С': 'C', 'Е': 'E', 'М': 'M', 'К': 'K', 'Р': 'P', 'О': 'O', 'Т': 'T',
       'Н': 'H', 'Х': 'X'}
LAT = {'ā': 'aa', 'ī': 'i', 'ū': 'u', 'ṛ': 'ri', 'ś': 'sh', 'ṣ': 'sh', 'ṇ': 'n', 'ṃ': 'm', 'ḥ': 'h',
       'ē': 'e', 'ō': 'o', 'च': 'ch'}


def fix(text):
    out = []
    for ch in text:
        if ch in DEV:
            out.append(DEV[ch])
        elif ch in CYR:
            out.append(CYR[ch])
        elif ch in LAT:
            out.append(LAT[ch])
        else:
            out.append(ch)
    return ''.join(out)


def main(path):
    s = io.open(path, encoding='utf-8').read()
    fixd = fix(s)
    if fixd != s:
        io.open(path, 'w', encoding='utf-8').write(fixd)
    left = sorted({c for c in fixd if ord(c) > 127})
    import ast
    ast.parse(fixd)
    print('latinize:', path, '| non-ascii left:', left or 'NONE')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1]))

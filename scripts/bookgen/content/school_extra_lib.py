#!/usr/bin/env python3
"""School-subjects (GK / Computer / Art / Health) books ke liye common builder.

Har class ka generator sirf topics ki list deta hai; blocks yahin bante hain.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import (activity, chapter, ex, keywords, lead, manifest, para, qbox, remember, table, write_all)

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
SUBJ = 'School Subjects (GK, Computer, Art, Health)'


def _short(text, limit=62):
    t = str(text).strip().rstrip('.')
    if len(t) <= limit:
        return t
    cut = t[:limit]
    return (cut[:cut.rfind(' ')] if ' ' in cut else cut) + '...'


def unit(no, cls, title, slug, kind, points, think, words, act=None, tbl=None, qs=None, tip=None, level='primary'):
    """Ek unit = chapter. qs optional dict: {'mcq': [(q,[opts],ans)], 'short':[...], 'long':[...], 'extra':[...]}.

    Default questions unit ke apne content se bante hain: MCQ ka sahi option paath
    ka asli kathan hota hai, aur galat options saaf-saaf galat baat kehte hain.
    """
    blocks = [lead('%s (%s) - padho, samjho, karo.' % (title, kind)),
              *para(*points)]
    if tbl:
        blocks.append(table(tbl[0], tbl[1], tbl[2] if len(tbl) > 2 else [180, 293]))
    blocks.append(qbox(think))
    if act:
        blocks.append(activity(*act))
    blocks.append(keywords(words))
    q = qs or {}
    fact1 = _short(points[0]) if points else title
    fact2 = _short(points[1]) if len(points) > 1 else fact1
    word1 = words[0] if words else title
    blocks.append(ex(mcq=q.get('mcq', [('%s ke bare me kaun sa kathan sahi hai?' % title,
                                        [fact1, 'Ye baat paath me nahi aati', 'Iska %s se koi sambandh nahi' % title], 0),
                                       ('%s ke bare me kaun si baat yaad rakhni chahiye?' % title,
                                        [fact2, 'Koi baat yaad rakhne layak nahi', 'Sirf khelne ke liye padhna hai'], 0)]),
                     short=q.get('short', [('%s ke bare me ek line likho.' % title, fact1),
                                           ('Is paath ka ek naya shabd likho aur uska arth batao.',
                                            'Ek zaroori shabd: %s' % word1)]),
                     long=q.get('long', [('%s par 5 line likho - kya, kaise aur kyun.' % title, 'Accept reasoned.'),
                                         ('Is vishay ka apne jeevan me kahan upyog hota hai? 4 line likho.',
                                          'Accept sensible.')]),
                     extra=q.get('extra', [('Ghar me iska abhyas karo aur likho kaisa laga.', 'Accept personal.'),
                                           ('Apne parivar ko is paath ki 2 baat batao.', 'Accept personal.')])))
    blocks.append(remember(tip or 'Abhyas tip: roz 10 minute is vishay par kaam karo - achhi aadat ban jayegi.'))
    return chapter(no, cls, SUBJ, title, blocks, slug, level=level)


def build(cls, out_dir, units, cover, level, blurb, how_to_use):
    chapters = []
    for i, u in enumerate(units, 1):
        u = dict(u)
        chapters.append(unit(i, cls, level=level, **u))
    write_all(os.path.join(ROOT, out_dir), chapters)
    manifest(os.path.join(ROOT, out_dir), cls, SUBJ, blurb,
             cover_art=cover, level=level, how_to_use=how_to_use)
    return len(chapters)

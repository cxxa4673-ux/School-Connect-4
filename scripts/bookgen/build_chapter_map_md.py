#!/usr/bin/env python3
"""Turn data/reference/cbse-chapter-map.json into docs/CBSE_CHAPTER_MAP.md."""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'data/reference/cbse-chapter-map.json')
OUT = os.path.join(ROOT, 'docs/CBSE_CHAPTER_MAP.md')

LABELS = {'board': 'NCERT (board-style)', 'nep': 'NCERT (NEP nayi book)', 'school-extra': 'school extra (NCERT me nahi)'}


def count(s):
    if 'chapters' in s:
        return len(s['chapters'])
    if 'books' in s:
        return sum(len(b.get('chapters', [])) for b in s['books'])
    if 'chapterCount' in s:
        return s['chapterCount']
    return 0


def main():
    data = json.load(open(SRC))
    out = []
    out.append('# CBSE Class 1-12 — chapter map (average CBSE school)')
    out.append('')
    out.append('> **Verify kiya gaya:** NCERT textbook ke contents pages se — Class 10 Science **13 chapters** (reprint 2026-27), Class 6 Science *Curiosity* **12 chapters**, Class 7 Social Science **8 chapters**.')
    out.append('> **Do track chal rahe hain:** (a) **board-style rationalised books** (Class 9-12, aur kai schools me 6-8 bhi) aur (b) **NEP 2020 ki nayi books** (Class 6 se shuru, aage 7-8-9 tak). Jahan farak hai, dono list di gayi hai.')
    out.append('> **Plan:** jo chapter NCERT me hai uska **base NCERT** (naam, topic order, scope same); jo school extra padhata hai (GK, computer, Vedic maths, competitive prep) wo hum **school-book style** me likhenge.')
    out.append('')
    out.append('## 0. Ek nazar me — chapters ki ginti')
    out.append('')
    out.append('| Class | ' + ' | '.join(str(i) for i in range(1, 13)) + ' |')
    out.append('| --- |' + ' --- |' * 12)
    order = [str(i) for i in range(1, 13)]
    out.append('| Chapters (approx) | ' + ' | '.join(str(sum(count(s) for s in data['classes'][c]['subjects'].values())) for c in order) + ' |')
    out.append('')
    for cls in order:
        cdata = data['classes'][cls]
        out.append('## Class %s' % cls)
        if cdata.get('note'):
            out.append('')
            out.append('*%s*' % cdata['note'])
        for subj, s in cdata['subjects'].items():
            out.append('')
            out.append('### %s — %s' % (subj, LABELS.get(s.get('track', 'board'), 'NCERT')))
            if s.get('book'):
                out.append('**Book:** %s' % s['book'])
            if s.get('note'):
                out.append('> %s' % s['note'])
            if 'chapters' in s:
                for i, ch in enumerate(s['chapters'], 1):
                    out.append('%d. %s' % (i, ch))
            if 'chapterCount' in s and 'chapters' not in s:
                out.append('(%d chapters — exact naam book likhte waqt NCERT PDF se verify honge)' % s['chapterCount'])
            for b in s.get('books', []):
                out.append('')
                out.append('**%s**' % b['book'])
                for i, ch in enumerate(b.get('chapters', []), 1):
                    out.append('%d. %s' % (i, ch))
            if s.get('oldBook'):
                ob = s['oldBook']
                body = '; '.join(ob.get('chapters', [])) or ('%d chapters' % ob.get('chapterCount', 0))
                out.append('')
                out.append('*Purani (board-style) book — %s:* %s' % (ob['book'], body))
            for ob in s.get('oldBooks', []):
                out.append('')
                out.append('*Purani book — %s:* %s' % (ob['book'], '; '.join(ob.get('chapters', []))))
            if s.get('nepBook'):
                nb = s['nepBook']
                body = '; '.join(nb.get('chapters', [])) or nb.get('note', '')
                out.append('')
                out.append('*Nayi NEP book — %s:* %s' % (nb['book'], body))
            if s.get('removedButStillTaught'):
                out.append('')
                out.append('*NCERT rationalisation me hata, par coaching/competitive me padhaya jaata hai:* ' + '; '.join(s['removedButStillTaught']))
        out.append('')
    out.append('---')
    out.append('')
    out.append('## School extra (jo NCERT/CBSE me nahi, par average school padhata hai)')
    out.append('')
    out.append('GK / General Awareness · Computer (IT 402, CS, IP) · Drawing & Art · Health & Physical Education · Value Education / Moral Science · Sanskrit (Class 6-8) · Library & reading period · Olympiad aur competitive prep (6-10: NSO/IMO; 11-12: JEE/NEET foundation).')
    out.append('')
    out.append('In sab ka base NCERT nahi hai — inhe hum **school-book style** me likhenge (apna sequence, apne examples, apne questions).')
    out.append('')
    out.append('## Machine-readable file')
    out.append('')
    out.append('`data/reference/cbse-chapter-map.json` — isi map ka JSON (book, track, chapters, old/new book lists). Book studio isi se chapter list uthayega.')
    open(OUT, 'w').write('\n'.join(out) + '\n')
    print('wrote %s (%d lines)' % (OUT, len(out)))


if __name__ == '__main__':
    main()

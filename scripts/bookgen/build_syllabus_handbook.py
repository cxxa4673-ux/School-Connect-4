#!/usr/bin/env python3
"""Build the Class 1-12 syllabus handbook chapter JSON from the chapter map."""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'data/reference/cbse-chapter-map.json')
OUT = os.path.join(ROOT, 'books/handbook/cbse-syllabus-handbook.json')

LABEL = {'board': 'NCERT (board-style)', 'nep': 'NCERT (NEP nayi book)', 'school-extra': 'school extra'}


def main():
    data = json.load(open(SRC))
    blocks = []
    blocks.append({'type': 'lead', 'text': 'Ye handbook batata hai ki ek average CBSE school me Class 1 se 12 tak kaun-kaun se subject hote hain, '
                                             'har subject ki NCERT book ka naam kya hai, aur us book me kaun-kaun se chapter hain. '
                                             'Class 9 se 12 me stream ke hisaab se subject badalte hain — wahan dono track (board-style aur NEP) note kiye gaye hain.'})
    blocks.append({'type': 'h2', 'text': 'Kaise padhein'})
    blocks.append({'type': 'bullets', 'items': [
        'Har class ka apna page hai — subject ka naam, book ka naam, phir chapter list.',
        'NCERT (board-style) = aaj board exam wali book. NCERT (NEP) = nayi NEP 2020 book.',
        'Jo subject NCERT me nahi hai (GK, computer, olympiad) usko hum "school extra" me likhenge.',
    ]})

    for cls in [str(i) for i in range(1, 13)]:
        cdata = data['classes'][cls]
        blocks.append({'type': 'pagebreak'})
        blocks.append({'type': 'h1', 'text': 'Class %s' % cls})
        if cdata.get('note'):
            blocks.append({'type': 'p', 'text': cdata['note']})
        for subj, s in cdata['subjects'].items():
            title = subj if subj != 'school-extra' else 'School extra (NCERT me nahi)'
            book = s.get('book') or ''
            head = '%s — %s' % (title, book) if book else title
            blocks.append({'type': 'h3', 'text': head.strip(' —')})
            if s.get('note'):
                blocks.append({'type': 'p', 'text': s['note']})
            chapters = list(s.get('chapters', []))
            for b in s.get('books', []):
                blocks.append({'type': 'p', 'text': 'Book: %s' % b['book']})
                chapters += ['%s — %s' % (b['book'].split('(')[0].strip(), ch) for ch in b.get('chapters', [])]
            if 'chapterCount' in s and not chapters:
                blocks.append({'type': 'bullets', 'items': ['(%d chapters — exact naam chapter likhte waqt NCERT PDF se verify honge)' % s['chapterCount']]})
            elif chapters:
                blocks.append({'type': 'bullets', 'items': chapters})
            if s.get('removedButStillTaught'):
                blocks.append({'type': 'p', 'text': 'NCERT rationalisation me hata, par coaching/competitive me padhaya jaata hai: ' + '; '.join(s['removedButStillTaught'])})
            if s.get('oldBook'):
                ob = s['oldBook']
                body = '; '.join(ob.get('chapters', [])) or ('%d chapters' % ob.get('chapterCount', 0))
                blocks.append({'type': 'p', 'text': 'Purani book — %s: %s' % (ob['book'], body)})
            for ob in s.get('oldBooks', []):
                blocks.append({'type': 'p', 'text': 'Purani book — %s: %s' % (ob['book'], '; '.join(ob.get('chapters', [])))})
            if s.get('nepBook'):
                nb = s['nepBook']
                blocks.append({'type': 'p', 'text': 'Nayi NEP book — %s: %s' % (nb['book'], '; '.join(nb.get('chapters', [])) or nb.get('note', ''))})

    doc = {
        'book': {
            'series': 'School-Connect Books',
            'classLabel': 'Class 1 - 12',
            'subject': 'Syllabus Handbook',
            'chapterNo': 1,
            'coverKicker': 'Subjects aur Chapters ka poora map',
            'chapterTitle': 'CBSE Syllabus Handbook',
            'tagline': 'Average CBSE school ke subject + NCERT books + chapter list (916 chapters)',
            'author': 'School-Connect Book Studio',
            'edition': 'First edition',
        },
        'chapterNo': 1,
        'chapterTitle': 'CBSE Syllabus Handbook',
        'blocks': blocks,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(doc, open(OUT, 'w'), indent=1, ensure_ascii=False)
    print('wrote %s (%d blocks)' % (OUT, len(blocks)))


if __name__ == '__main__':
    main()

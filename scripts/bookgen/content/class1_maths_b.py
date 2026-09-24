#!/usr/bin/env python3
"""Class 1 Mathematics — chapters 8-13 (emits chapter JSONs with answer keys)."""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
OUT = os.path.join(ROOT, 'books/class1/maths')


def ch(no, title, blocks, slug):
    return {
        'book': {'series': 'School-Connect Books', 'classLabel': 'Class 1', 'subject': 'Mathematics',
                 'chapterNo': no, 'chapterTitle': title, 'level': 'primary'},
        'chapterNo': no, 'chapterTitle': title, 'blocks': blocks, 'slug': slug,
    }


CHAPTERS = [
    ch(8, 'Numbers from Twenty-one to Fifty', [
        {'type': 'lead', 'text': 'Bees, ikees, bais...! Ab hum 50 tak ginenge. Dahai banane se ginti aasan ho jaati hai.'},
        {'type': 'p', 'text': 'Har baar 10 gin kar ek jhund bana lo. Teen jhund aur 4 alag ka matlab hai 34 - teen dahai aur chaar ikai.'},
        {'type': 'objects', 'shape': 'flower', 'count': 10, 'caption': '10 phool = ek dahai. Aise 3 jhund banao to 30 ban jaayenge.'},
        {'type': 'numberline', 'from': 20, 'to': 50, 'step': 5, 'caption': '5-5 ke jhund me ginti: 20, 25, 30, 35, 40, 45, 50.'},
        {'type': 'table', 'head': ['Number', 'Dahai', 'Ikai', 'Aise bhi likh sakte hain'], 'widths': [80, 70, 70, 263], 'rows': [
            ['24', '2', '4', '20 + 4'], ['37', '3', '7', '30 + 7'], ['45', '4', '5', '40 + 5'], ['50', '5', '0', '50 + 0']]},
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            '29 ke baad kaun sa number aata hai?',
            '40 me kitni dahaiyan hain?',
            'Sabse bada number kaun: 27, 43, 35?']},
        {'type': 'box', 'kind': 'activity', 'title': 'Bindi jhund', 'text': 'Kagaz par 30 bindi lagao - 10 ki teen lines me. Phir 7 aur lagao. Bolo: 30 + 7 = 37.'},
        {'type': 'keywords', 'items': ['dahai (tens)', 'ikai (ones)', 'jhund (group)', 'bees se pachaas']},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi option chuno', 'type': 'mcq', 'items': [
                {'q': '30 + 5 = ?', 'options': ['25', '35', '45'], 'answer': 1},
                {'q': '49 ke baad kaun sa number aata hai?', 'options': ['48', '50', '51'], 'answer': 1},
                {'q': 'Sabse bada number kaun hai?', 'options': ['28', '41', '39'], 'answer': 1}]},
            {'name': 'B. Likho', 'items': [
                {'q': '28, 29, ___, ___ (aage ke numbers likho)', 'a': '30, 31'},
                {'q': '45, 44, ___, ___ (peeche ke numbers likho)', 'a': '43, 42'},
                {'q': '35 me dahai aur ikai likho.', 'a': 'Dahai 3, ikai 5.'},
                {'q': '20 + 9 = ___', 'a': '29'}, {'q': '40 + 3 = ___', 'a': '43'}]},
            {'name': 'C. Sochne wala', 'items': [
                {'q': 'Kitne me 4 dahaiyan aur 6 ikaiyan hoti hain?', 'a': '46 me.'},
                {'q': 'Tumhari class me kitne bachche hain? Unko 10-10 ke jhund me baanto.', 'a': 'Jawaab class ke hisaab se; jaise 32 = 3 jhund + 2.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': '10 ka jhund banao to ginti aasan ho jaati hai. 34 ka matlab 3 dahai + 4 ikai.'},
    ], 'ch08-numbers-twenty-one-to-fifty'),

    ch(9, 'Data Handling', [
        {'type': 'lead', 'text': 'Kis fal ko sabse zyada bachche pasand karte hain? Ginti karke pata karte hain!'},
        {'type': 'p', 'text': 'Jab hum jaankari ikattha karte hain aur ginte hain, use data kehte hain. Ginti ke baad sabse zyada aur sabse kam saaf dikh jaata hai.'},
        {'type': 'table', 'head': ['Fal (fruit)', 'Kitne bachche', 'Nishaan'], 'widths': [140, 120, 223], 'rows': [
            ['Aam', '6', '||||| |'], ['Kela', '3', '|||'], ['Seb', '4', '||||'], ['Angoor', '2', '||']]},
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Sabse zyada bachche kaun sa fal pasand karte hain?',
            'Sabse kam kitne bachche pasand karte hain?',
            'Aam aur seb milakar kitne bachche hain?']},
        {'type': 'box', 'kind': 'activity', 'title': 'Class ka survey', 'text': 'Apni class ke 10 dost se poocho: aam, kela ya seb? Har jawaab par ek nishaan lagao. Phir gino - kaun jeeta?'},
        {'type': 'image', 'path': 'books/assets/class1-maths-counting.jpg', 'frac': 0.62,
         'caption': 'Chitra me cheezein gino, phir table banao: kitni gend, kitne phool, kitne phool-patti?'},
        {'type': 'keywords', 'items': ['data', 'ginti karna', 'sabse zyada', 'sabse kam']},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi option chuno', 'type': 'mcq', 'items': [
                {'q': 'Table me sabse zyada kitne bachche aam pasand karte hain?', 'options': ['3', '4', '6'], 'answer': 2},
                {'q': 'Sabse kam kaun sa fal hai?', 'options': ['angoor', 'kela', 'seb'], 'answer': 0},
                {'q': 'Kela aur angoor milakar kitne bachche?', 'options': ['5', '6', '7'], 'answer': 0}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'Ghar me kapdon ke rang gin kar likho.', 'a': 'Jawaab ghar ke hisaab se - kitne rang, kitne kapde.'},
                {'q': 'Sabse zyada kaun sa rang dikha?', 'a': 'Jo rang sabse zyada baar gina gaya.'}]},
            {'name': 'C. Kar ke dekho', 'items': [
                'Apne 8 khilone ke rang gino aur table banao.',
                'Poora hafta dekho: sabse zyada baarish kaun se din hui?']}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Data = jaankari. Ginti karke hum sabse zyada aur sabse kam turant bata sakte hain.'},
    ], 'ch09-data-handling'),

    ch(10, 'Patterns', [
        {'type': 'lead', 'text': 'Lal, neela, lal, neela... agla rang kya hoga? Ye hai pattern!'},
        {'type': 'p', 'text': 'Jab koi cheez ek hi tarah baar-baar dohrayi jaati hai, use pattern kehte hain. Pattern rang me, shape me aur numbers me bhi hota hai.'},
        {'type': 'objects', 'shape': 'apple', 'count': 4, 'caption': 'Ek shirt, ek ball, ek shirt, ek ball - yeh pattern hai. Agla kya aayega? Shirt!'},
        {'type': 'numberline', 'from': 0, 'to': 10, 'step': 2, 'caption': 'Number pattern: 0, 2, 4, 6, 8, 10. Har baar 2 add ho raha hai.'},
        {'type': 'bullets', 'items': [
            'Numbers me pattern: 1, 3, 5, 7 (har baar 2 zyada)',
            'Shape me pattern: circle, square, circle, square',
            'Rang me pattern: lal, peela, lal, peela']},
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            '2, 4, 6, ... agla number kya hoga?',
            'Tumhare sweater me koi pattern hai? Batao.',
            'Circle, square, circle, ... agla shape kya hai?']},
        {'type': 'box', 'kind': 'activity', 'title': 'Pattern banao', 'text': 'Rangin kagaz ke do rang lein. Ek lal, ek peela - ek ke baad ek chipkao. Apna pattern dost ko dikhao aur poocho: agla kya?'},
        {'type': 'keywords', 'items': ['pattern (dohrana)', 'agla (next)', 'number pattern', 'shape pattern']},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi option chuno', 'type': 'mcq', 'items': [
                {'q': '5, 10, 15, ? - agla number:', 'options': ['16', '20', '25'], 'answer': 1},
                {'q': '1, 2, 1, 2, 1, ? - agla:', 'options': ['1', '2', '3'], 'answer': 1},
                {'q': 'Pattern me kya dohraya jaata hai?', 'options': ['sirf rang', 'koi bhi cheez', 'kuch nahi'], 'answer': 1}]},
            {'name': 'B. Poora karo', 'items': [
                {'q': '3, 6, 9, ___', 'a': '12'}, {'q': '10, 20, 30, ___', 'a': '40'},
                {'q': 'A, B, A, B, ___', 'a': 'A'}, {'q': 'circle, square, circle, ___', 'a': 'square'}]},
            {'name': 'C. Sochne wala', 'items': [
                {'q': 'Apne naam ke akshar ka pattern banao (jaise Ra-jan, Ra-jan).', 'a': 'Jawaab apne naam se.'},
                {'q': 'Farsh ki tile me koi pattern dhoondo.', 'a': 'Jo pattern dikhe, usko likho - jaise lal-neela-lal-neela.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Pattern me cheezein ek hi kram me dohrayi jaati hain. Pattern ko dekhkar agla padhna aasan ho jaata hai.'},
    ], 'ch10-patterns'),

    ch(11, 'Numbers', [
        {'type': 'lead', 'text': 'Chalisa, pachaas, saath... ab hum 50 se 100 tak pahunchenge. Bade numbers bhi aasan lagenge!'},
        {'type': 'p', 'text': '50 ke baad bhi ginti isi tarah chalti hai - 10-10 ke jhund banate jao. 5 jhund aur 6 alag ka matlab 56. Saikda 100 hota hai.'},
        {'type': 'objects', 'shape': 'star', 'count': 10, 'caption': 'Ek dahai = 10. Aise 10 jhund = 100 sitare. Sau!'},
        {'type': 'table', 'head': ['Number', 'Dahai', 'Ikai', 'Shabdon me'], 'widths': [80, 70, 70, 263], 'rows': [
            ['56', '5', '6', 'chhappan'], ['70', '7', '0', 'sattar'], ['89', '8', '9', 'navaasi'], ['100', '10', '0', 'sau']]},
        {'type': 'bullets', 'items': [
            '1 se 9 tak ke numbers ek anka wale hote hain.',
            '10 se 99 tak do anka wale.',
            '100 teen anka wala pehla number hai.']},
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            '99 ke baad kaun sa number aata hai?',
            '75 me kitni dahaiyan hain?',
            'Sabse bada do anka wala number kaun hai?']},
        {'type': 'box', 'kind': 'activity', 'title': 'Sau tak ginti', 'text': 'Apne dost ke saath baari-baari 100 tak ginti karo. Ek-ek number bolo. Kahan galti hui, wahan phir se shuru karo.'},
        {'type': 'keywords', 'items': ['pachaas se sau', 'ek anka', 'do anka', 'teen anka', 'sau']},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi option chuno', 'type': 'mcq', 'items': [
                {'q': '99 ke baad kaun sa number aata hai?', 'options': ['98', '100', '101'], 'answer': 1},
                {'q': '100 me kitne anka hote hain?', 'options': ['1', '2', '3'], 'answer': 2},
                {'q': '70 me kaun sa anka ikai ka hai?', 'options': ['7', '0', '10'], 'answer': 1}]},
            {'name': 'B. Likho', 'items': [
                {'q': '78, 79, ___, ___', 'a': '80, 81'},
                {'q': '90, 89, ___, ___', 'a': '88, 87'},
                {'q': '60 + 5 = ___', 'a': '65'}, {'q': '80 + 9 = ___', 'a': '89'}, {'q': '100 - 1 = ___', 'a': '99'}]},
            {'name': 'C. Sochne wala', 'items': [
                {'q': 'Time lo aur 1 se 100 tak saare numbers likho.', 'a': 'Poori ginti - likhne me practice hoti hai.'},
                {'q': 'Sabse bada number banao: 3, 7, 9 anko se (har anka ek baar).', 'a': '973.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': '100 = 10 dahaiyan. 99 sau se ek kam hai. Do anka wale numbers me dahai aur ikai hoti hai.'},
    ], 'ch11-numbers'),

    ch(12, 'Money', [
        {'type': 'lead', 'text': 'Ek rupaye ka sikka, das rupaye ka note. Paise se hum cheezein kharidte hain. Chalo paise ke saath khelte hain!'},
        {'type': 'p', 'text': 'Bharat me paise ko rupaya kehte hain. Chhote paise sikke hote hain (1, 2, 5, 10) aur bade paise note hote hain (10, 20, 50, 100).'},
        {'type': 'table', 'head': ['Sikka / Note', 'Kitne ka', 'Kahan kaam aata hai'], 'widths': [140, 110, 233], 'rows': [
            ['1 ka sikka', 'Rs 1', 'toffee'], ['2 ka sikka', 'Rs 2', 'pencil'], ['5 ka sikka', 'Rs 5', 'rubber + chocolate'],
            ['10 ka note', 'Rs 10', 'copy'], ['20 ka note', 'Rs 20', 'colour box']]},
        {'type': 'bullets', 'items': [
            '5 + 5 = 10 rupaye', '10 + 10 = 20 rupaye', '50 paise + 50 paise = 1 rupaya']},
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Ek copy 10 rupaye ki hai. Tumhare paas 5 + 5 rupaye hain - kaafi hai?',
            'Do sikke milakar 10 rupaye kaise banoge?',
            'Ghar me kaun sabse zyada kharch karta hai? Poochho.']},
        {'type': 'box', 'kind': 'activity', 'title': 'Dukan ka khel', 'text': 'Kagaz ke chhote note banao (1, 2, 5, 10, 20). Ghar ki cheezein bechne ka khel khelo - bhaav lagao aur paise gino.'},
        {'type': 'keywords', 'items': ['rupaya (rupee)', 'sikka (coin)', 'note', 'kharch', 'bachat']},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi option chuno', 'type': 'mcq', 'items': [
                {'q': '5 + 5 kitne rupaye hote hain?', 'options': ['Rs 5', 'Rs 10', 'Rs 20'], 'answer': 1},
                {'q': 'Sabse bada note kaun sa hai?', 'options': ['Rs 10', 'Rs 20', 'Rs 100'], 'answer': 2},
                {'q': 'Ek pencil Rs 2 ki hai, do pencil kitne ki?', 'options': ['Rs 2', 'Rs 4', 'Rs 6'], 'answer': 1}]},
            {'name': 'B. Jod karo', 'items': [
                {'q': 'Rs 5 + Rs 5 = ___', 'a': 'Rs 10'}, {'q': 'Rs 10 + Rs 10 = ___', 'a': 'Rs 20'},
                {'q': 'Rs 20 + Rs 10 = ___', 'a': 'Rs 30'}, {'q': 'Rs 50 + Rs 50 = ___', 'a': 'Rs 100'}]},
            {'name': 'C. Kar ke dekho', 'items': [
                {'q': 'Likho: tumhare paas kul kitne paise hain?', 'a': 'Gullak me jo hai, wo jod kar likho.'},
                {'q': 'Dukan se 3 cheezein maango jo 20 rupaye me aa jaayein.', 'a': 'Jaise: copy Rs 10, pencil Rs 5, rubber Rs 5 = Rs 20.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Paisa gino aur likho. Kharidne se pehle dekho ki paise kaafi hain ya nahi. Bachat karna achhi aadat hai.'},
    ], 'ch12-money'),

    ch(13, 'How Many Times?', [
        {'type': 'lead', 'text': 'Char jode moze me kitne moze? 2 + 2 + 2 + 2 = 8. Isi ko guna kehte hain!'},
        {'type': 'p', 'text': 'Jab ek hi cheez baar-baar jodi jaati hai to hum guna karte hain. 2 ke 4 jod = 8. Hum likhte hain: 4 x 2 = 8. Isko padhte hain "chaar guna do, aath".'},
        {'type': 'objects', 'shape': 'ball', 'count': 6, 'perRow': 3, 'caption': 'Do rows me teen gend. 3 + 3 = 6, matlab 2 x 3 = 6.'},
        {'type': 'numberline', 'from': 0, 'to': 10, 'step': 2, 'caption': '2-2 karke ginti: 2, 4, 6, 8, 10. Ye 2 ka table hai!'},
        {'type': 'table', 'head': ['Jod', 'Guna', 'Jawaab'], 'widths': [180, 150, 153], 'rows': [
            ['2 + 2', '2 x 2', '4'], ['5 + 5 + 5', '3 x 5', '15'], ['10 + 10', '2 x 10', '20'], ['2 + 2 + 2 + 2', '4 x 2', '8']]},
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Ek haath me 5 ungliyan. Do haath me 2 x 5 = ?',
            'Ek chair me 4 paay. Do chair me kitne paay?',
            '5 ke teen jod kitna hoga?']},
        {'type': 'box', 'kind': 'activity', 'title': 'Jodi banao', 'text': 'Apne moze jodi me rakho. Har jodi me 2 moze. 4 jodi me kitne? 2 x 4 = 8. Ab cap ya pencil se bhi khelo.'},
        {'type': 'keywords', 'items': ['guna (multiplication)', 'x ka chinh', 'jod (repeated addition)', 'table']},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi option chuno', 'type': 'mcq', 'items': [
                {'q': '3 x 2 = ?', 'options': ['5', '6', '8'], 'answer': 1},
                {'q': '2 x 5 = ?', 'options': ['7', '10', '12'], 'answer': 1},
                {'q': '4 jodi moze me kitne moze?', 'options': ['6', '8', '10'], 'answer': 1}]},
            {'name': 'B. Poora karo', 'items': [
                {'q': '2 x 3 = ___', 'a': '6'}, {'q': '5 x 3 = ___', 'a': '15'}, {'q': '10 x 2 = ___', 'a': '20'},
                {'q': '2 + 2 + 2 = ___ = 3 x ___', 'a': '6 = 3 x 2'}]},
            {'name': 'C. Kar ke dekho', 'items': [
                {'q': 'Apni kitaab ki 5 lines gino. Har line me 4 shabd - kul kitne?', 'a': '5 x 4 = 20 shabd.'},
                {'q': 'Table ke neeche 4 chair hain. 3 table par kitni chair hongi?', 'a': '3 x 4 = 12 chair.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Guna = baar-baar jodna. 3 x 5 ka matlab teen paanch jodna (5 + 5 + 5 = 15).'},
    ], 'ch13-how-many-times'),
]

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for chapter in CHAPTERS:
        slug = chapter.pop('slug')
        path = os.path.join(OUT, slug + '.json')
        json.dump(chapter, open(path, 'w'), indent=1, ensure_ascii=False)
        print('wrote', path)

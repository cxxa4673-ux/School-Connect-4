#!/usr/bin/env python3
"""Class 1 — school-extra book (GK, Drawing & Colour, Rhymes & Story Time, Computers)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import (activity, bullets, chapter, ex, fun, h2, image, keywords, lead, manifest, obj,
                 para, qbox, remember, table, write_all)

CLS, SUBJ = 'Class 1', 'Fun & Skills (GK + Drawing + Rhymes + Computers)'
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
OUT = os.path.join(ROOT, 'books/class1/extra')


def C(no, title, slug, blocks):
    return chapter(no, CLS, SUBJ, title, blocks, slug)


def rhyme(lines):
    return [{'type': 'p', 'text': line} for line in lines]


CHAPTERS = [
    C(1, 'My World: Colours, Animals and Me (GK)', 'ch01-my-world-gk', [
        lead('Chalo apni duniya ke baare me jaanen - rang, janwar, mausam aur mere desh!'),
        h2('Rang pehchaano (Colours)'),
        bullets(['Laal - gubbara', 'Peela - sooraj', 'Hara - patta', 'Neela - aasmaan',
                 'Kaala - kaale baal', 'Safed - doodh']),
        obj('ball', 6, 'Gino: ek, do, teen, chaar, paanch, chhe rang ki gend!', per_row=3),
        h2('Janwar aur unki awaazein'),
        table(['Janwar', 'Awaaz', 'Ghar'], [['Gaay', 'moo-moo', 'gaay ka gaushala (shed)'],
                                            ['Kutta', 'bhow-bhow', 'kennel'],
                                            ['Billi', 'meow-meow', 'ghar'],
                                            ['Murgi', 'kakad-ko', 'murgikhana'],
                                            ['Sher', 'dahaad', 'jangal']], [110, 130, 243]),
        h2('Mausam (Seasons)'),
        bullets(['Garmi - barf, topi, aam', 'Baarish - chhata, keechad, mendak',
                 'Sardi - sweater, garam chai, dhoop']),
        h2('Mera desh'),
        bullets(['Mera desh ka naam - Bharat / India', 'Hamara jhanda - tiranga (kesariya, safed, hara)',
                 'Rashtriya pakshi - mor', 'Rashtriya pashu - baagh', 'Rashtriya phool - kamal']),
        qbox(['Tumhara pasandida rang kaunsa hai? Kyun?',
              'Sardi me tum kya pehente ho?',
              'Tiranga me kitne rang hote hain - naam batao.']),
        activity('Colour hunt', 'Kamre me rakhi 6 cheezein dhoondo - ek laal, ek peela, ek hara, ek neela, ek kaala, ek safed. Naam likho.'),
        keywords(['rang (colour)', 'janwar (animal)', 'mausam (weather)', 'tiranga (tricolour)']),
        ex(mcq=[('Rashtriya pakshi kaunsa hai?', ['mor', 'kabutar', 'tota'], 0),
                ('Gaay ki awaaz kaisi hoti hai?', ['moo-moo', 'bhow-bhow', 'meow'], 0),
                ('Sardi me hum kya pehente hain?', ['sweater', 'chhata', 'topi school'], 0),
                ('Baarish me kaam aata hai?', ['chhata', 'chashma', 'pankha'], 0)],
           short=[('Tiranga me kaun-kaun se rang hain?', 'Kesariya, safed, hara (beech me neela chakra).'),
                  ('Do janwar ke naam likho jo ghar me rehte hain.', 'Billi aur kutta.')],
           long=[('Apne pasandida mausam ke baare me 3 line likho.', 'Accept any sensible answer.')]),
        remember('Mere desh ka naam Bharat hai, aur hum sab iski izzat karte hain.'),
    ]),

    C(2, 'Chatur Pencil: Drawing & Colouring', 'ch02-drawing-colouring', [
        lead('Ek pencil, ek rubber, kuch rang - aur meri puri duniya taiyar!'),
        h2('Lines banate hain'),
        bullets(['Seedhi line (straight) - |', 'Tirchi line (slanting) - /', 'Gol line (curve) - )',
                 'Lahradaar line (zigzag) - ^^^']),
        h2('Shape se banti hai tasveer'),
        bullets(['Ghar = triangle (chhat) + square (deewar)',
                 'Sooraj = gol + lakeerein (kiran)',
                 'Ped = rectangle (tana) + gol (patta)',
                 'Patang = diamond + tirchi line (dori)',
                 'Machhli = oval + triangle (poonch)']),
        h2('Step by step: machhli banao'),
        *para('1. Oval banao (machhli ka shareer).',
               '2. Saamne chhota gol banao (aankh).',
               '3. Peeche triangle lagao (poonch).',
               '4. Upar-niche fins ke liye chhote triangle.',
               '5. Rang bharo - peela, laal, neela.'),
        h2('Rang bharne ke niyam'),
        bullets(['Andar hi rang bharo - bahar nikal gaya to tasveer gandi lagegi.',
                 'Halke rang pehle, gehra rang baad me.',
                 'Ek hi taraf se rang bharo (upar se niche ya baayein se daayein).']),
        qbox(['Machhli banane me kaun kaun se shape lagte hain?',
              'Aas-paas ki ek cheez dekho aur batao usme kaun sa shape hai.',
              'Rang bharne me kya dhyaan rakhenge?']),
        activity('Shape picture', 'Bade shape jod kar ek tasveer banao - ghar + ped + sooraj + machhli. Phir rang bharo. Kaksha me dikhao.'),
        keywords(['line', 'shape', 'rang', 'colouring']),
        ex(mcq=[('Ghar ki chhat kis shape ki hoti hai?', ['triangle', 'circle', 'square'], 0),
                ('Sooraj ka shape?', ['gol', 'square', 'triangle'], 0),
                ('Rang bharte samay andar bharo - bahar nahi. Kyun?', ['taaki tasveer saaf lage', 'taaki rang kam lage', 'taaki jaldi ho'], 0)],
           short=[('Do lines ke naam likho.', 'Seedhi aur tirchi/gol.'),
                  ('Machhli banane ke 3 shape batao.', 'Oval, gol, triangle.')],
           long=[('Apni pasand ki kisi cheez ka chitra banao aur likho usme kaun se shape hain.', 'Accept any drawing description.')]),
        remember('Rang bharna seekhne se pehle lines khoobsurat banao - aaram se, dheere.'),
    ]),

    C(3, 'Rhymes and Story Time', 'ch03-rhymes-story-time', [
        lead('Chhoti-chhoti rhymes aur ek pyari kahani - gaao, suno aur bolo!'),
        h2('Rhyme 1: Chanda Mama'),
        *rhyme(['Chanda mama door ke,',
                'puye pakayenge.',
                'Aap khayenge, thali me,',
                'hum ko bhi khilayenge.']),
        h2('Rhyme 2: Titli'),
        *rhyme(['Titli rani, titli rani,',
                'kahan gayi thi subah se?',
                'Phoolon ke sang khel rahi thi,',
                'aaja ghar ab, aa jara!']),
        h2('Rhyme 3: Mera Haath'),
        *rhyme(['Mera haath, mera haath,',
                'paanch ungliyon ka saath.',
                'Ek, do, teen, chaar, paanch -',
                'sab milkar karenge kaam.']),
        h2('Kahani: Chhoti Chidiya aur Boond'),
        *para('Ek chhoti chidiya dhoop me pyasi thi.',
               '"Mujhe paani chahiye!" wo uchhli.',
               'Aas-paas kaudi, ped ke niche ek chhota paani ka gaddha tha.',
               'Chidiya ne paani piya aur usne apne dost mendak ko bhi bulaya.',
               'Mendak ne kaha, "Shukriya! Paani baantne se kam nahi hota."',
               'Dono ne milkar paani piya aur khelne lage.'),
        qbox(['Chanda mama kya pakayenge?',
              'Chidiya kyun pyasi thi?',
              'Mendak ne kya seekha?']),
        activity('Rhyme time', 'Apni pasand ki ek rhyme zor se gaao aur usme haath-pair ke movements jodo. Dost ke saath dikhao.'),
        keywords(['rhyme', 'gaana (song)', 'chidiya (bird)', 'baantna (share)']),
        ex(mcq=[('Chanda mama kis cheez ka naam hai?', ['chand', 'phool', 'pakka khana'], 0),
                ('Chidiya ko kya chahiye tha?', ['paani', 'khana', 'kapde'], 0),
                ('Mendak ne kya kaha?', ['baantne se kam nahi hota', 'mujhe kuch nahi chahiye', 'paani khatam'], 0)],
           short=[('Rhyme gane me kya-kya lagta hai?', 'Awaaz, rhythm aur kaam ke movements.'),
                  ('Kahani ke do dost kaun the?', 'Chidiya aur mendak.')],
           long=[('Apni ek chhoti rhyme ya 3 line ki kahani banao.', 'Accept any original rhyme/story.')]),
        remember('Gaana, kahani aur khel - teeno padhai ka hissa hain.'),
    ]),

    C(4, 'Computer ka Pehla Kadam', 'ch04-computer-first-step', [
        lead('Ek machine jo humari baat maanti hai - computer!'),
        h2('Computer ke bhaag'),
        table(['Bhaag', 'Kaam'], [['Monitor', 'screen - yahan tasveer dikhti hai'],
                                   ['CPU', 'dimaag - saara kaam karta hai'],
                                   ['Keyboard', 'likhne ke liye'],
                                   ['Mouse', 'screen par nishaan (cursor) chalane ke liye'],
                                   ['Speaker', 'awaaz sunne ke liye']], [140, 343]),
        h2('Computer kaise use karein'),
        bullets(['Hamesha saaf haath se chhuo.',
                 'Khane-peene ke samay computer ke paas mat jao.',
                 'Mummy-papa ke kehne par hi on/off karo.',
                 'Kehni sambhal kar bolo - "kholna", "band karna", "mat dabao".']),
        h2('Mouse se practice'),
        *para('1. Mouse ko halke se pakdo.',
               '2. Bina dabaye screen par nishaan chalao (move).',
               '3. Ek baar halka dabao - click.',
               '4. Click ka kaam bade log karte hain, hum sirf seekh rahe hain.'),
        qbox(['Computer ke kis bhaag par tasveer dikhti hai?',
              'Keyboard kis kaam aata hai?',
              'Computer chhune se pehle kya karna chahiye?']),
        activity('On-off drill', 'Ek vaar bade ke saath computer on karo, mouse se nishaan chalao, phir band karo. Har kadam likho kya hua.'),
        keywords(['computer', 'monitor', 'keyboard', 'mouse', 'button']),
        ex(mcq=[('Screen wala bhaag?', ['monitor', 'mouse', 'speaker'], 0),
                ('Likhne ke liye kaun sa bhaag?', ['keyboard', 'monitor', 'CPU'], 0),
                ('Mouse kis liye hai?', ['screen par nishaan chalane', 'likhne', 'awaaz sunne'], 0)],
           short=[('Computer ke 2 bhaag ke naam likho.', 'Monitor aur keyboard.'),
                  ('Computer use karte samay ek niyam batao.', 'Saaf haath, ya bade ke kehne par.')],
           long=[('Computer kis kaam aata hai - 3 line likho.', 'Accept any sensible answer.')]),
        remember('Computer ek auzaar hai - samajh se use karo, na ki shor se.'),
    ]),
]

if __name__ == '__main__':
    write_all(OUT, CHAPTERS)
    manifest(OUT, CLS, SUBJ,
             'GK, drawing, rhymes aur computer ka pehla kadam - chhoti umar ke liye mazedaar kitab',
             cover_art='books/assets/class1-english-playing.jpg',
             how_to_use='Ye kitab mazedaar hai - isliye gaao, banao aur dikhao. '
                        'Har chapter me pehle padho/gaao, phir "Karo aur seekho" (activity), phir Abhyas likho.')

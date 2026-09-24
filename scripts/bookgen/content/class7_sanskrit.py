#!/usr/bin/env python3
"""Class 7 Sanskrit (Deepakam 7 inspired) — 15 chapters (12 paath + vyakaran), roman lipi me."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import (activity, chapter, ex, keywords, lead, manifest, para, qbox, remember, table, write_all)

CLS, SUBJ = 'Class 7', 'Sanskrit'
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
OUT = os.path.join(ROOT, 'books/class7/sanskrit')
LVL = 'middle'


def S(no, title, slug, points, tbl, think, tip, words, act=None):
    return dict(no=no, title=title, slug=slug, points=points, tbl=tbl, think=think, tip=tip, words=words, act=act,
                exs=dict(mcq=[('%s ka matlab kya hai?' % words[0], ['Accept correct', 'galat', 'pata nahi'], 0),
                              ('Vakya me kriya (verb) kaun hoti hai?', ['Accept correct', 'sangya', 'sarvanam'], 0)],
                         short=[('Ek shabd ka arth likho.', 'Accept correct.'),
                                ('Ek vakya Sanskrit me likho.', 'Accept correct.')],
                         long=[('Paath ka saar 5-6 line me likho.', 'Accept correct.'),
                               ('5 shabd arth ke saath likho.', 'Accept correct.')],
                         extra=[('Paath zor se padho aur apne shabdon me sunao.', 'Accept personal.')]))


CH = [
    S(1, 'Vande Bharatamataram (Kavita)', 'ch01-vande-bharatamataram',
      ['"Vande Bharatamataram" - Bharat ki stuti ka shlok.',
       'Matribhumi ki vandana aur samman.',
       'Kavita me desh prem aur shraddha.',
       'Sanskrit shlok lay me padho.',
       'Shabd - vande (namaskar), mataram (maa ko).',
       'Vishay: desh prem aur stuti kavya.'],
      (['Sanskrit', 'Arth'], [['vande', 'namaskar karta hoon'], ['mataram', 'maa ko'], ['bharatam', 'Bharat'],
                               ['sundaram', 'sundar']], [160, 323]),
      ['"Vande" ka arth kya hai?', 'Kavita ka bhav kya hai?', 'Shlok lay me padho?'],
      'Abhyas tip: shlok roz 5 baar zor se padho.',
      ['vande', 'mataram', 'bharatam', 'deshah'],
      ('Daily vandana', 'Shlok roz bolo - subah ek baar.')),

    S(2, 'Nityam Pibamah Subhashitarasam (Subhashit)', 'ch02-subhashitarasam',
      ['"Subhashitarasam" - achhi baaton ka ras.',
       'Subhashit chhote pad me badi seekh dete hain.',
       'Nityam (roz) subhashit padhne se buddhi badhti hai.',
       'Bhasha - saral aur madhur.',
       'Shabd - nityam (roz), rasam (ras), pibamah (peeyein).',
       'Vishay: niti aur bhasha saundarya.'],
      (['Sanskrit', 'Arth'], [['nityam', 'roz'], ['pibamah', 'peeyein'], ['rasam', 'ras'],
                               ['subhashitam', 'achhi baat']], [160, 323]),
      ['"Nityam" ka arth?', 'Subhashit se kya milta hai?', 'Ek subhashit likho?'],
      'Abhyas tip: roz ek subhashit likho - 1 mahine me 30 yaad.',
      ['nityam', 'subhashitam', 'rasam', 'buddhih'],
      ('Subhashit diary', 'Roz ek subhashit likho.')),

    S(3, 'Mitraya Namah (Mitrata)', 'ch03-mitraya-namah',
      ['Mitra (friend) ko namaskar - mitrata ka paath.',
       'Sachcha mitra mushkil me saath deta hai.',
       'Mitra praapti (dost milna) bhagya ki baat.',
       'Shabd - mitram (dost), snehah (pyaar), vishvasah (trust).',
       'Samvad ke roop me paath.',
       'Vishay: mitrata aur vishvas.'],
      (['Sanskrit', 'Arth'], [['mitram', 'dost'], ['namah', 'namaskar'], ['snehah', 'pyaar'],
                               ['vishvasah', 'bharosa']], [150, 333]),
      ['Mitra ko Sanskrit me kya kehte hain?', 'Sachcha mitra kaisa hota hai?', 'Samvad likho?'],
      'Abhyas tip: mitra ko Sanskrit me namaskar likho.',
      ['mitram', 'snehah', 'vishvasah', 'mitrata'],
      ('Friend letter', 'Mitra ko 3 line ka Sanskrit patra likho.')),

    S(4, 'Na Labhyate Chet Amlam Drakshaphalam (Kahani)', 'ch04-drakshaphalam',
      ['Kahani: lomdi aur angoor (draksha-phalam) ka paath.',
       'Lomdi angoor na pa saki to boli - khatte hain.',
       'Na milne par bura kehna galat hai.',
       'Shabd - amlam (khatta), phalam (fal), labhyate (milta hai).',
       'Kahani se seekh - satya bolna.',
       'Vishay: niti, satya aur prayas.'],
      (['Sanskrit', 'Arth'], [['amla', 'khatta'], ['phalam', 'fal'], ['labhyate', 'milta hai'],
                               ['chet', 'agar']], [150, 333]),
      ['"Amla" ka arth?', 'Lomdi ne kya kaha?', 'Kahani ki seekh?'],
      'Abhyas tip: kahani ka ant apne shabdon me likho.',
      ['amlam', 'phalam', 'labhyate', 'satya'],
      ('Story retell', 'Kahani 5 Sanskrit vakya me likho.')),

    S(5, 'Seva Hi Paramah Dharmah (Seva)', 'ch05-seva-hi-paramo-dharmah',
      ['"Seva hi paramah dharmah" - seva sabse bada dharm.',
       'Doosron ki madad karna hi sachchi pooja.',
       'Seva ke prakar - rogi ki seva, vidya daan.',
       'Shabd - seva, dharmah, paropakarah (paropkar).',
       'Seva se mann nirmal hota hai.',
       'Vishay: seva, karuna aur dharm.'],
      (['Sanskrit', 'Arth'], [['seva', 'seva'], ['paramah', 'sabse bada'], ['dharmah', 'dharm'],
                               ['paropakarah', 'paropkar']], [160, 323]),
      ['"Seva hi paramah dharmah" ka arth?', 'Seva ke prakar likho?', 'Tum kaun si seva kar sakte ho?'],
      'Abhyas tip: subhashit yaad karo aur uska bhav likho.',
      ['seva', 'dharmah', 'karuna', 'paropakarah'],
      ('Service act', 'Aaj ek seva karo aur Sanskrit me 2 line likho.')),

    S(6, 'Kridam Vayam Shlokantyaksharim (Khel)', 'ch06-shlokantyakshari',
      ['Antyakshari (aakhri akshar se naya shlok) khel ka paath.',
       'Khel se shlok yaad hote hain aur maza aata hai.',
       'Shabd - krida (khel), kridam (khelein), antyakshari.',
       'Sangathan (team) aur niyam ka palan.',
       'Vishay: khel, abhyas aur sneh.'],
      (['Sanskrit', 'Arth'], [['krida', 'khel'], ['kridam', 'khelein'], ['vayam', 'hum'],
                               ['shlokah', 'shlok']], [150, 333]),
      ['Antyakshari kaise khelte hain?', '"Krida" ka arth?', 'Khel ke niyam likho?'],
      'Abhyas tip: 5 shlok yaad karo - khel me kaam aayenge.',
      ['krida', 'shlokah', 'antyakshari', 'niyamah'],
      ('Play Sanskrit', 'Doston ke saath shlok-antyakshari khelo.')),

    S(7, 'Ishavasyam Idam Sarvam (Upanishad)', 'ch07-ishavasyam-idam-sarvam',
      ['"Ishavasyam idam sarvam" - sab jagah ishwar vyapt hai.',
       'Ishavasyopanishad ka pratham mantra.',
       'Sanyam (renunciation) aur upbhog ka santulan.',
       'Dhan aur prakriti ka sahi upyog.',
       'Shabd - isha (ishwar), sarvam (sab), vasya (vyapt).',
       'Vishay: darshan, sanyam aur dharm.'],
      (['Sanskrit', 'Arth'], [['ishavasyam', 'ishwar se vyapt'], ['sarvam', 'sab'], ['tena', 'uske dwara'],
                               ['bhunjitah', 'bhog karo']], [170, 313]),
      ['Mantra ka arth kya hai?', '"Sarvam" ka matlab?', 'Sanyam kya hai?'],
      'Abhyas tip: mantra ke saath arth likhna zaroori hai.',
      ['ishavasyam', 'sarvam', 'sanyam', 'dharmah'],
      ('Mantra practice', 'Mantra 5 baar bolo aur arth likho.')),

    S(8, 'Hitam Manohari Cha Durlabham Vachah (Vani)', 'ch08-hitam-manohari-vachah',
      ['"Hitam manohari cha durlabham vachah" - hit aur priya vani durlabh hai.',
       'Sach bolna aur mitha bolna - dono kathin.',
       'Vani (speech) me sanyam rakho.',
       'Shabd - hitam (hita wali), manohari (man ko harne wali).',
       'Katu (kadwi) vani se rishte toot jaate hain.',
       'Vishay: vani, satya aur vinamrata.'],
      (['Sanskrit', 'Arth'], [['hitam', 'hita wala'], ['manohari', 'man bhaana wala'], ['vachah', 'vachan'],
                               ['durlabham', 'dushprapt']], [160, 323]),
      ['Kaisi vani durlabh hai?', '"Manohari" ka arth?', 'Katu vani se kya hota hai?'],
      'Abhyas tip: din me ek baar mithi vani ka abhyas karo.',
      ['hitam', 'manohari', 'vachah', 'durlabham'],
      ('Sweet speech', 'Ek din mitha bolne ka sankalp likho.')),

    S(9, 'Annad Bhavanti Bhutani (Anna)', 'ch09-annad-bhavanti-bhutani',
      ['"Annad bhavanti bhutani" - anna se prani jeevit hain.',
       'Anna (anaj) jeevan ka aadhar hai.',
       'Barish se anna - parjanyat annam.',
       'Anna ka apman na karo - annadata ko samman.',
       'Kisan ka shram samman ke yogya.',
       'Vishay: anna, kisan aur sanrakshan.'],
      (['Sanskrit', 'Arth'], [['annad', 'anna se'], ['bhavanti', 'hote hain'], ['bhutani', 'prani'],
                               ['parjanyat', 'barish se']], [160, 323]),
      ['Prani kisse jeevit hain?', 'Anna kaise ugta hai?', 'Kisan ka samman kyun?'],
      'Abhyas tip: shlok ka kram yaad karo - poora shlok likho.',
      ['annam', 'bhutani', 'karshakah', 'parjanyah'],
      ('No waste', 'Aaj thaali me anna nahi chhoda - likho.')),

    S(10, 'Dashamah Kah? (Puzzle)', 'ch10-dashamah-kah',
      ['Paath ka prashn - "dashamah kah?" (daswan kaun?).',
       'Ginti aur tark (logic) ka abhyas.',
       'Manya (kehta hai), ganayati (ginta hai), vicharati (sochta hai).',
       'Paheliyan soch ko tej karti hain.',
       'Vishay: ginti, tark aur khel.'],
      (['Sanskrit', 'Arth'], [['dashamah', 'daswan'], ['kah', 'kaun'], ['ganayati', 'ginta hai'],
                               ['vicharati', 'sochta hai']], [150, 333]),
      ['Paath ka sawaal kya hai?', '"Dashamah" ka arth?', 'Ek paheli likho?'],
      'Abhyas tip: paheli ka uttar tark se nikaalo.',
      ['dashamah', 'ganayati', 'vicharati', 'prahah'],
      ('Puzzle time', 'Ek ginti ki paheli banao.')),

    S(11, 'Dvipeshu Ramyah Dvipah Andamanah (Andaman)', 'ch11-andaman-dvipah',
      ['Andaman-Nikobar dweep - sundar aur ramniya.',
       'Dweep par samudra, jangal aur jeev.',
       'Paryatan (tourism) se log aate hain.',
       'Dweep ki raksha aur paryavaran.',
       'Shabd - dvipah (dweep), ramyah (sundar), samudrah (samudra).',
       'Vishay: bhoogol, prakriti aur yatra.'],
      (['Sanskrit', 'Arth'], [['dvipah', 'dweep'], ['ramyah', 'sundar'], ['samudrah', 'samudra'],
                               ['vanani', 'jangal']], [150, 333]),
      ['Andaman kya hai?', 'Dweep par kya-kya hai?', 'Paryavaran ki raksha kaise karein?'],
      'Abhyas tip: bhoogol ke shabd Sanskrit me yaad karo.',
      ['dvipah', 'samudrah', 'ramyah', 'vanani'],
      ('Island map', 'Bharat ke 3 dweep likho.')),

    S(12, 'Viramggana Pannadhaya (Veerangana)', 'ch12-pannadhaya',
      ['Pannadhaya - veerangana ki kahani.',
       'Desh aur dharma ke liye balidan.',
       'Sahas aur atm-samman ka prateek.',
       'Shabd - viramggana (veerangana), balidanam (balidan).',
       'Itihas se prerna lo.',
       'Vishay: itihas, sahas aur samarpan.'],
      (['Sanskrit', 'Arth'], [['viramggana', 'veerangana'], ['balidanam', 'balidan'], ['sahasam', 'sahas'],
                               ['dharmah', 'dharm']], [160, 323]),
      ['Pannadhaya kaun thi?', 'Unka balidan kaisa tha?', 'Hum unse kya seekhte hain?'],
      'Abhyas tip: veerangana ke bare me 5 line Hinglish me likho.',
      ['viramggana', 'balidanam', 'sahasam', 'samarpanam'],
      ('Hero note', 'Ek veerangana par 5 line likho.')),

    S(13, 'Vyakaran: Varnamala aur Uchcharan', 'ch13-varnochcharana',
      ['Svar (vowels) aur vyanjan (consonants).',
       'Uchcharan sthaan - kanthya, talavya, murdhanya, dantya, oshthya.',
       '"Ka" kanth se, "cha" talav se, "ta" murdhanya se.',
       'Uchcharan saaf karne se likhna bhi sudhrta hai.',
       'Abhyas: 10 shabd zor se uchcharan karo.',
       'Vishay: uchcharan shiksha.'],
      (['Varna', 'Sthaan'], [['ka', 'kanth'], ['cha', 'talav'], ['ta', 'murdhanya'],
                              ['pa', 'oshth']], [150, 333]),
      ['Uchcharan ke kitne sthaan hain?', '"Pa" kahan se bolte hain?', '5 shabd uchcharan karo?'],
      'Abhyas tip: roz 5 minute uchcharan abhyas karo.',
      ['varna', 'svar', 'vyanjan', 'uchcharanam'],
      ('Pronounce drill', '10 shabd zor se bolo aur likho.')),

    S(14, 'Vyakaran: Shabdarupa aur Vachan', 'ch14-shabdarupa',
      ['Shabdarupa - shabd ke roop (balakah, balakau, balakah).',
       'Vachan - ek vachan, dvi vachan, bahu vachan.',
       'Ling - pullng, striling, napunsak.',
       'Vibhakti (case) ke saath roop badalte hain.',
       'Udaharan: balakah pathati (ladka padhta hai).',
       'Vishay: vyakaran - roop aur vachan.'],
      (['Vachan', 'Roop'], [['ek', 'balakah'], ['dvi', 'balakau'], ['bahu', 'balakah (plural)']], [150, 333]),
      ['Vachan kitne prakar?', 'Pullng ka udaharan do?', 'Ek vibhakti likho?'],
      'Abhyas tip: roz ek shabdarupa likho - table banao.',
      ['shabdarupam', 'vachanam', 'ling', 'vibhaktih'],
      ('Write forms', 'Balaka ke 3 vachan likho.')),

    S(15, 'Anuvad Abhyas: Vakya Rachna', 'ch15-anuvad-abhyas',
      ['Anuvad - ek bhasha se doosri me badalna.',
       'Hindi vakya ko Sanskrit me likhna.',
       'Udaharan: main padhta hoon = aham pathami.',
       'Karta, karm aur kriya ka kram yaad rakho.',
       'Sanskrit me kriya aant me aati hai.',
       'Vishay: anuvad aur vakya rachna.'],
      (['Hindi', 'Sanskrit'], [['main padhta hoon', 'aham pathami'], ['tum khelte ho', 'tvam kridasi'],
                               ['wo jata hai', 'sah gachchhati']], [170, 313]),
      ['Anuvad kya hai?', 'Sanskrit me kriya kahan aati hai?', 'Do vakya anuvad karo?'],
      'Abhyas tip: roz 5 vakya Hindi se Sanskrit me likho.',
      ['anuvadah', 'vakyam', 'kriya', 'rachna'],
      ('Translate 5', '5 Hindi vakya Sanskrit me likho.')),
]

CHAPTERS = []
for i, k in enumerate(CH, 1):
    p = dict(k)
    p['no'] = i
    blocks = [lead('%s - shabd-arth, vakya aur abhyas.' % p['title']), *para(*p['points'])]
    blocks.append(table(p['tbl'][0], p['tbl'][1], p['tbl'][2] if len(p['tbl']) > 2 else [160, 323]))
    blocks.append(qbox(p['think']))
    if p['act']:
        blocks.append(activity(*p['act']))
    blocks.append(keywords(p['words']))
    blocks.append(ex(**p['exs']))
    blocks.append(remember(p['tip']))
    CHAPTERS.append(chapter(p['no'], CLS, SUBJ, p['title'], blocks, p['slug'], level=LVL))

if __name__ == '__main__':
    write_all(OUT, CHAPTERS)
    manifest(OUT, CLS, SUBJ,
             'Class 7 Sanskrit (Deepakam 7 inspired) - 12 paath + vyakaran aur anuvad, roman lipi me',
             cover_art='books/assets/school-extra-cover.jpg', level=LVL,
             how_to_use='Shabd zor se bolo, arth likho, phir vakya aur anuvad ka abhyas karo.')

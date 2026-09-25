#!/usr/bin/env python3
"""Class 6 Sanskrit (Deepakam 6 inspired) — 15 chapters, roman lipi me (engine Devanagari print nahi karta)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import (activity, chapter, ex, keywords, lead, manifest, para, qbox, remember, table, write_all)

CLS, SUBJ = 'Class 6', 'Sanskrit'
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
OUT = os.path.join(ROOT, 'books/class6/sanskrit')
LVL = 'middle'


def S(no, title, slug, points, tbl, think, tip, words, act=None):
    return dict(no=no, title=title, slug=slug, points=points, tbl=tbl, think=think, tip=tip, words=words, act=act,
                exs=dict(mcq=[('%s ka matlab kya hai?' % words[0], ['Accept correct', 'galat', 'pata nahi'], 0),
                              ('Vakya me karta (subject) kaun hota hai?',
                               ['Accept correct', 'kriya', 'karm'], 0)],
                         short=[('Ek shabd ka arth likho.', 'Accept correct.'),
                                ('Ek vakya Sanskrit me likho.', 'Accept correct.')],
                         long=[('Paath ka saar 5 line me likho.', 'Accept correct.'),
                               ('5 shabd arth ke saath likho.', 'Accept correct.')],
                         extra=[('Paath ko zor se padho aur rikord karo.', 'Accept personal.')]))


CH = [
    S(1, 'Vayam Varnamalam Pathamah (Varnamala)', 'ch01-varnamala',
      ['Sanskrit ki varnamala (alphabet) - svar aur vyanjan.',
       'Svar (vowels) - a, aa, i, ee, u, oo, ri, e, ai, o, au.',
       'Vyanjan (consonants) - ka varga se ha tak.',
       'Varnamala padhne se uchcharan (pronunciation) saaf hota hai.',
       'Sanskrit ki lipi Devanagari hai - yahan roman me likha hai.',
       'Abhyas: svar aur vyanjan zor se bolo.'],
      (['Svar', 'Uchcharan'], [['a', 'jaise "kamal" me'], ['aa', 'jaise "aam" me'], ['i / ee', 'jaise "in" / "teen"'],
                                ['u / oo', 'jaise "un" / "poon"]']], [150, 333]),
      ['Sanskrit me kitne svar hain?', 'Vyanjan ka ek udaharan do?', 'Roman lipi kya hai?'],
      'Abhyas tip: roz 5 minute varnamala zor se bolo - uchcharan saaf hoga.',
      ['varnamala', 'svar', 'vyanjan', 'devanagari'],
      ('Varnamala chant', 'Svar aur vyanjan zor se 5 baar bolo.')),

    S(2, 'Eshah Kah? Esha Ka? Etat Kim? (Pronouns)', 'ch02-eshah-kah',
      ['"Eshah kah?" - ye kaun? (pullng - masculine).',
       '"Esha ka?" - ye kaun? (stri-ling - feminine).',
       '"Etat kim?" - ye kya hai? (napunsak - neuter).',
       'Sanskrit me ling (gender) ke hisaab se shabd badalte hain.',
       'Udaharan: eshah balakah (ye ladka), esha balika (ye ladki).',
       'Vishay: sarvanam (pronoun) aur ling.'],
      (['Sanskrit', 'Arth'], [['eshah', 'ye (pullng)'], ['esha', 'ye (striling)'], ['etat', 'ye (napunsak)'],
                               ['kah / ka / kim', 'kaun / kya']], [150, 333]),
      ['Pullng me "ye kaun" kaise kehte hain?', 'Ling kitne prakar ke hote hain?', 'Ek udaharan likho?'],
      'Abhyas tip: ling ke hisaab se shabd jodo - galti kam hogi.',
      ['eshah', 'esha', 'etat', 'ling'],
      ('Point and say', 'Kaksha ki 5 cheezein Sanskrit me bolo.')),

    S(3, 'Aham Cha Tvam Cha (Verb - As)', 'ch03-aham-cha-tvam-cha',
      ['"Aham" - main, "tvam" - tum, "sah" - wo.',
       'Kriya (verb) "as" (hona) ka prayog - asmi, asi, asti.',
       'Aham balakah asmi - main ladka hoon.',
       'Tvam balika asi - tum ladki ho.',
       'Sah chhatrah asti - wo vidyarthi hai.',
       'Vishay: vakya rachna aur kriya.'],
      (['Sanskrit', 'Arth'], [['aham', 'main'], ['tvam', 'tum'], ['sah', 'wo'], ['asmi / asi / asti', 'hoon / ho / hai']], [170, 313]),
      ['"Aham" ka arth kya hai?', '"Asti" ka arth kya hai?', 'Apne bare me ek vakya banao?'],
      'Abhyas tip: roz 5 vakya bolo "asmi/asi/asti" ke saath.',
      ['aham', 'tvam', 'asmi', 'asti'],
      ('Self intro', 'Apna parichay 3 Sanskrit vakya me likho.')),

    S(4, 'Aham Pratah Uttishthami (Dincharya)', 'ch04-pratah-uttishthami',
      ['Pratah (subah) uthna - "aham pratah uttishthami".',
       'Dantadhavanam (daant saaf) karomi.',
       'Snanam (snan) karomi, bhojanam (bhojan) khanami.',
       'Vidyalam (school) gachchhami.',
       'Ratri (raat) shayanam karomi.',
       'Vishay: dincharya aur kriya (verbs).'],
      (['Sanskrit', 'Arth'], [['pratah', 'subah'], ['uttishthami', 'uthna'], ['gachchhami', 'jaana'],
                               ['karomi', 'karna']], [150, 333]),
      ['Subah uthne ko Sanskrit me kya kehte hain?', 'Dincharya me kya-kya hota hai?', 'Ek vakya likho?'],
      'Abhyas tip: apni dincharya Sanskrit me bolne ka abhyas karo.',
      ['pratah', 'uttishthami', 'gachchhami', 'bhojanam'],
      ('My day', 'Apni dincharya 5 Sanskrit vakya me likho.')),

    S(5, 'Shurah Vayam Dhirah Vayam (Veerta)', 'ch05-shurah-vayam',
      ['"Shurah vayam dhirah vayam" - hum shurveer hain.',
       'Sanskrit ka shlok - atm-vishwas ka sandesh.',
       'Shura (veer), dhira (dhairyavan), vinamra (humble) - gun.',
       'Kavita me veerta aur desh prem ka bhav.',
       'Shloka ko lay me padho - maza aayega.',
       'Vishay: veerta, atm-vishwas aur shlok path.'],
      (['Sanskrit', 'Arth'], [['shurah', 'veer'], ['vayam', 'hum'], ['dhirah', 'dhairyavan'], ['vinamrah', 'vinamra']], [170, 313]),
      ['"Vayam" ka arth?', 'Shura aur dhira ka matlab?', 'Shlok lay me padho?'],
      'Abhyas tip: shlok 5 baar zor se padho - yaad ho jayega.',
      ['shurah', 'vayam', 'dhirah', 'vinamrah'],
      ('Recite shlok', 'Shlok zor se padho aur rikord karo.')),

    S(6, 'Sah Eva Mahan Chitrakarah (Chitrakala)', 'ch06-chitrakarah',
      ['"Sah eva mahan chitrakarah" - wahi bada chitrakar hai.',
       'Chitra (chitr), likhati (likhna), pashyati (dekhna).',
       'Kala (art) ke gun - kalpana (imagination) aur sabra.',
       'Bachche chitr banana seekhte hain.',
       'Kala ka sadhana aur sadhana ke shabd.',
       'Vishay: kala aur kriya.'],
      (['Sanskrit', 'Arth'], [['chitrakarah', 'chitrakar'], ['likhati', 'likhta hai'], ['pashyati', 'dekhta hai'],
                               ['kalpana', 'imagination']], [170, 313]),
      ['Chitrakar ko Sanskrit me kya kehte hain?', 'Dekhna ko Sanskrit me kya kehte hain?', 'Kala ke gun likho?'],
      'Abhyas tip: kriya shabd yaad karo - vakya banana aasan hoga.',
      ['chitrakarah', 'chitram', 'pashyati', 'kalpana'],
      ('Draw and say', 'Ek chitr banao aur uske bare me 3 Sanskrit vakya likho.')),

    S(7, 'Atithidevo Bhava (Atithi Satkar)', 'ch07-atithidevobhava',
      ['"Atithidevo bhava" - atithi bhagwan ke samaan.',
       'Atithi ka samman aur seva hamari sanskriti.',
       'Atithi, satkar, swagat - shabd.',
       'Mehman ke saath vinamrata (humility).',
       'Sanskrit me aadar ke vakya banao.',
       'Vishay: sanskriti aur samman.'],
      (['Sanskrit', 'Arth'], [['atithih', 'mehman'], ['devah', 'bhagwan'], ['bhava', 'bano'],
                               ['satkarah', 'satkar']], [150, 333]),
      ['"Atithidevo bhava" ka arth?', 'Atithi ka samman kaise karein?', 'Ek vakya banao?'],
      'Abhyas tip: ek purana vaakya ya Sanskrit subhashit yaad karo.',
      ['atithih', 'devah', 'satkarah', 'swagatam'],
      ('Welcome line', 'Mehman ko swagat ka Sanskrit vakya bolo.')),

    S(8, 'Buddhih Sarvarthasadhika (Buddhi)', 'ch08-buddhih-sarvartha',
      ['"Buddhih sarvarthasadhika" - buddhi sab kaam sadh deti hai.',
       'Buddhi (wisdom) se badi samasya hal hoti hai.',
       'Bal (shakti) se badhkar buddhi kaam aati hai.',
       'Kahani: chatur vyakti apni buddhi se bachta hai.',
       'Abhyas: subhashit aur kahani ka mel.',
       'Vishay: buddhi aur subhashit.'],
      (['Sanskrit', 'Arth'], [['buddhih', 'buddhi'], ['sarvartha', 'sab kaam'], ['sadhika', 'sadhne wali'],
                               ['chaturah', 'chatur']], [160, 323]),
      ['Subhashit ka arth likho?', 'Buddhi kis kaam aati hai?', 'Ek chatur vyakti ki kahani sunao?'],
      'Abhyas tip: subhashit yaad karo - pariksha me kaam aata hai.',
      ['buddhih', 'sarvartha', 'sadhika', 'subhashit'],
      ('Subhashit wall', 'Ek subhashit likh kar chipkao.')),

    S(9, 'Yo Janati Sah Panditah (Pandit)', 'ch09-yo-janati',
      ['"Yo janati sah panditah" - jo jaanta hai wahi pandit hai.',
       'Gyaan (knowledge) se pandit banta hai, dhan se nahi.',
       'Vidya (learning) ka samman sabse bada.',
       'Janati (jaanta hai), pathati (padhta hai), likhati (likhta hai).',
       'Vishay: gyaan, vidya aur kriya.'],
      (['Sanskrit', 'Arth'], [['yah', 'jo'], ['janati', 'jaanta hai'], ['panditah', 'pandit'],
                               ['vidya', 'learning']], [150, 333]),
      ['Pandit kaun hota hai?', '"Janati" ka arth?', 'Vidya ka mahatva likho?'],
      'Abhyas tip: kriya ke roop roz dohrao.',
      ['panditah', 'janati', 'vidya', 'gyaanam'],
      ('Knowledge quiz', '5 cheezein bolo jo tum jaante ho (Sanskrit).')),

    S(10, 'Tvam Apanam Gachchha (Bazaar)', 'ch10-tvam-apanam-gachchha',
      ['"Tvam apanam gachchha" - tum dukaan par jaao.',
       'Aapana (dukaan) me kya-kya milta hai?',
       'Kray-vikray (kharidna-bechana) ke shabd.',
       'Mulya (price) poochhne ke vakya - "kati mulyam?"',
       'Vinamrata se baat karo.',
       'Vishay: vyavhaar aur samvad.'],
      (['Sanskrit', 'Arth'], [['apanam', 'dukaan'], ['gachchha', 'jaao'], ['mulyam', 'price'],
                               ['kray', 'kharidna']], [150, 333]),
      ['Dukaan ko Sanskrit me kya kehte hain?', 'Price poochhne ka vakya banao?', 'Samvad likho?'],
      'Abhyas tip: samvad jodi me bol kar abhyas karo.',
      ['apanam', 'gachchha', 'mulyam', 'kray'],
      ('Market talk', 'Dukaan ka 4 line samvad Sanskrit me likho.')),

    S(11, 'Prithivyam Trini Ratnani (Ratna)', 'ch11-trini-ratnani',
      ['"Prithivyam trini ratnani" - prithvi par teen ratna.',
       'Ratna - jal, anna aur subhashit (kehte hain).',
       'Jal (paani) aur anna (anaj) jeevan ka aadhar.',
       'Subhashit (achhi baat) mann ko sudhaarti hai.',
       'Inko bachana hamara kartavya.',
       'Vishay: mulya, jal-anna sanrakshan aur niti.'],
      (['Sanskrit', 'Arth'], [['prithivyam', 'prithvi par'], ['trini', 'teen'], ['ratnani', 'ratna'],
                               ['annam', 'anaj']], [150, 333]),
      ['Teen ratna kaun se?', 'Jal aur anna kyun zaroori?', 'Subhashit ka matlab?'],
      'Abhyas tip: shlok ke saath arth likho - dono yaad rahega.',
      ['prithivyam', 'trini', 'ratnani', 'annam'],
      ('Save list', 'Jal aur anna bachane ke 3 upay likho.')),

    S(12, 'Alasyam Hi Manushyanam Ripuh (Alasya)', 'ch12-alasyam-hi',
      ['"Alasyam hi manushyanam sharirastho mahan ripuh" - alasya sabse bada shatru.',
       'Aalas (laziness) se kaam bigadta hai.',
       'Udyam (effort) se safalta milti hai.',
       'Samay ka sadupyog karo.',
       'Subhashit ka bhav apne jeevan me utaro.',
       'Vishay: parishram, samay aur niti.'],
      (['Sanskrit', 'Arth'], [['alasyam', 'alasya'], ['manushyanam', 'manushyon ki'], ['ripuh', 'shatru'],
                               ['udyamah', 'mehnat']], [160, 323]),
      ['Sabse bada shatru kaun?', 'Udyam ka matlab?', 'Samay ka sadupyog kaise karein?'],
      'Abhyas tip: roz ek kaam samay par pura karo.',
      ['alasyam', 'ripuh', 'udyamah', 'samayah'],
      ('No-delay', 'Ek kaam aaj hi pura karo aur likho.')),

    S(13, 'Sankhyaganana Nanu Sarala (Ginti)', 'ch13-sankhyaganana',
      ['Sanskrit me ginti - ekah, dvau, trayah, chatvarah...',
       '1-10 tak: eka, dvi, tri, chatur, pancha, shash, sapta, ashta, nava, dasha.',
       'Ginti se vakyabhyas - "mama dvau hastau" (mere do haath).',
       'Ginti khel-khel me yaad hoti hai.',
       'Sankhyaganana saral hai - shabd ka arth "ginti".',
       'Vishay: sankhya aur abhyas.'],
      (['Sanskrit', 'Arth'], [['ekah', 'ek'], ['dvau', 'do'], ['trayah', 'teen'], ['chatvarah', 'chaar'],
                               ['pancha', 'paanch']], [150, 333]),
      ['Sanskrit me paanch ko kya kehte hain?', 'Ek se paanch tak likho?', 'Ginti kis kaam aati hai?'],
      'Abhyas tip: roz 1 se 10 tak Sanskrit ginti bolo.',
      ['sankhya', 'ekah', 'dvau', 'trayah'],
      ('Count Sanskrit', '1 se 10 tak Sanskrit me ginti bolo.')),

    S(14, 'Maghavasya Priyam Angam (Sangya)', 'ch14-maghavasya-priyam',
      ['Sangya (noun) aur uska roop paath me.',
       'Maghava (Indra) ka priya ang - paath ka vishay.',
       'Sangya ke saath ling aur vachan.',
       'Ek vachan - ek vyakti; bahu vachan - anek.',
       'Sangya aur sarvanam ka farak samjho.',
       'Vishay: vyakaran - sangya aur vachan.'],
      (['Sanskrit', 'Arth'], [['sangya', 'naam'], ['vachan', 'number'], ['priyam', 'priya'],
                               ['angam', 'ang']], [150, 333]),
      ['Sangya kya hai?', 'Vachan kitne prakar?', 'Ek sangya shabd likho?'],
      'Abhyas tip: 10 sangya shabd likho - vachan ke saath.',
      ['sangya', 'vachan', 'ling', 'angam'],
      ('Noun list', '10 sangya shabd Sanskrit me likho.')),

    S(15, 'Vrikshah Satpurushah Iva (Vriksh)', 'ch15-vrikshah-satpurushah',
      ['"Vrikshah satpurushah iva" - ped sadhu purush jaise hote hain.',
       'Vriksh (ped) khud dhoop me rehta hai, chhaya deta hai.',
       'Satpurush (sadhu) bhi doosron ki bhalaai karte hain.',
       'Ped deta hai - phal, phool, chhaya aur oxygen.',
       'Vriksharopan (ped lagana) hamara kartavya.',
       'Vishay: tyag, paryavaran aur niti.'],
      (['Sanskrit', 'Arth'], [['vrikshah', 'ped'], ['satpurushah', 'sadhu purush'], ['iva', 'jaise'],
                               ['vriksharopanam', 'ped lagana']], [160, 323]),
      ['Ped kis jaise hote hain?', 'Ped kya-kya deta hai?', 'Vriksharopan kya hai?'],
      'Abhyas tip: subhashit ka bhav likhna zaroori hai.',
      ['vrikshah', 'satpurushah', 'chhaya', 'vriksharopanam'],
      ('Plant and say', 'Ek paudha lagao aur 3 Sanskrit vakya likho.')),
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
             'Class 6 Sanskrit (Deepakam 6 inspired) - 15 paath roman lipi me: shabd-arth, vakya aur abhyas',
             cover_art='books/assets/school-extra-cover.jpg', level=LVL,
             how_to_use='Shabd zor se bolo, arth likho, phir vakya banane ka abhyas karo. Roz 10 minute uchcharan ka abhyas karo.')

#!/usr/bin/env python3
"""Class 8 Hindi (Malhar 8) — 13 chapters (10 paath + vyakaran, rachna, abhyas), roman lipi me."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import (activity, chapter, ex, keywords, lead, manifest, para, qbox, remember, table, write_all)

CLS, SUBJ = 'Class 8', 'Hindi'
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
OUT = os.path.join(ROOT, 'books/class8/hindi')
LVL = 'middle'


def C(no, title, slug, kind, points, tbl, think, exs, tip, act=None, words=None):
    blocks = [lead(title + ' - ' + kind + ' | bhav-arth, shabd aur abhyas.'),
              *para(*points), table(*tbl), qbox(think)]
    if act:
        blocks.append(activity(*act))
    blocks.append(keywords(words or [title.lower()]))
    blocks.append(ex(**exs))
    blocks.append(remember(tip))
    return chapter(no, CLS, SUBJ, title, blocks, slug, level=LVL)


def K(no, title, slug, kind, points, tbl, think, tip, words, act=None):
    return dict(no=no, title=title, slug=slug, kind=kind, points=points, tbl=tbl, think=think, tip=tip,
                words=words, act=act,
                exs=dict(mcq=[('Is paath ka mool vishay?', ['Accept correct', 'khel', 'vyapar'], 0),
                              ('Kavi/lekhak ka sandesh?', ['Accept correct', 'maza', 'dhan'], 0)],
                         short=[('Ek shabd ka arth likho.', 'Accept correct.'),
                                ('Paath ka ek pramukh bindu likho.', 'Accept correct.')],
                         long=[('Paath ka saar 6-8 line me likho.', 'Accept correct.'),
                               ('Ise aaj ke samaj se jodo (5 line).', 'Accept reasoned.')],
                         extra=[('Is vishay par apna anubhav likho.', 'Accept personal.')]))


CH = [
    K(1, 'Swadesh (Kavita)', 'ch01-swadesh', 'kavita',
      ['Swadesh (apna desh) ke liye kavi ka prem.',
       'Bharat ki mitti, nadi aur logon ka varnan.',
       'Desh ki seva aur balidan ka bhav.',
       'Videsh me rah kar bhi desh ki yaad.',
       'Kavita me ras aur alankar (simile, metaphor) ka prayog.',
       'Vishay: rashtra prem aur kartavya.'],
      (['Shabd', 'Arth'], [['Swadesh', 'apna desh'], ['Balidan', 'tyag'], ['Alankar', 'ornament of speech']], [150, 333]),
      ['Kavi swadesh ko kya kehte hain?', 'Desh ke liye kya kar sakte hain?', 'Alankar ka ek udaharan?'],
      'Abhyas tip: kavita ka ras aur alankar alag likho.',
      ['swadesh', 'desh', 'mitti', 'balidan'],
      ('Patriot diary', 'Desh ke liye 3 kaam likho.')),

    K(2, 'Do Gauraiya (Kahani)', 'ch02-do-gauraiya', 'kahani',
      ['Do gauraiya (sparrows) ki kahani - dosti aur swatantrata.',
       'Pinjre ki suvidha aur khule aakash ki azaadi.',
       'Jaanvaron ke bhi bhaav hote hain.',
       'Bandi (captivity) me dukh.',
       'Manushya ka jaanvaron ke prati vyavhaar.',
       'Vishay: azaadi, daya aur samajh.'],
      (['Shabd', 'Arth'], [['Gauraiya', 'sparrow'], ['Bandi', 'captivity'], ['Azaadi', 'freedom']], [150, 333]),
      ['Do gauraiya kaisi thi?', 'Pinjre me kya hua?', 'Kahani ki seekh?'],
      'Abhyas tip: pakshiyon ke bhav (emotions) likho.',
      ['gauraiya', 'pinjra', 'azaadi', 'dosti'],
      ('Bird home', 'Ek pakshi ke ghoensle ka chitr banao.')),

    K(3, 'Ek Aashirwad (Kavita)', 'ch03-ek-aashirwad', 'kavita',
      ['Aashirwad (blessing) ki shakti ki kavita.',
       'Bado ka aashirwad aur uska prabhav.',
       'Sneh (affection) aur satkarma (good deeds).',
       'Bhagya aur purusharth (effort) ka mel.',
       'Mann ki shuddhta se sab milta hai.',
       'Vishay: bhala karo, bhala pao.'],
      (['Shabd', 'Arth'], [['Aashirwad', 'blessing'], ['Purusharth', 'effort'], ['Shuddhta', 'purity']], [150, 333]),
      ['Aashirwad kisse mila?', 'Uska kya prabhav hua?', 'Kavita ka sandesh?'],
      'Abhyas tip: naitik (moral) wale answers me udaharan do.',
      ['aashirwad', 'sneh', 'purusharth', 'bhagya'],
      ('Good deed', 'Aaj ek bhala kaam karo aur likho.')),

    K(4, 'Haridwar (Patra)', 'ch04-haridwar', 'patra',
      ['Haridwar - Ganga tat par basa teerth sthal.',
       'Har ki Pauri, Ganga aarti aur snan ka mahatva.',
       'Kumbh mela aur teerthyatra.',
       'Patra (letter) ke roop me yatra ka varnan.',
       'Teerth sthal aur swachhata ka sambandh.',
       'Vishay: teerth, sanskriti aur patra lekhan.'],
      (['Shabd', 'Arth'], [['Teerth', 'holy place'], ['Aarti', 'worship ritual'], ['Teerthyatra', 'pilgrimage']], [170, 313]),
      ['Haridwar kahan hai?', 'Ganga aarti kaisi hoti hai?', 'Patra ki bhasha kaisi hai?'],
      'Abhyas tip: patra me sthaan, samay aur anubhav likho.',
      ['haridwar', 'ganga', 'teerth', 'patra'],
      ('Pilgrimage note', 'Apni yatra ka patra-rup likho.')),

    K(5, 'Kabir ke Dohe', 'ch05-kabir-ke-dohe', 'dohe',
      ['Kabir ke dohe - nirgun bhakti aur samajik sandesh.',
       'Sadguru, satsang aur mann ki shuddhi.',
       'Andhvishwas (superstition) ka virodh.',
       'Bhasha - sadhukkadi (mix of Hindi dialects).',
       'Udaharan: "bura jo dekhan main chala, bura na milya koye".',
       'Vishay: niti, bhakti aur samajik drishti.'],
      (['Doha ka bhav', 'Seekh'], [['Bura jo dekhan main chala', 'apne andar dekho'],
                                    ['Kaal kare so aaj kar', 'samay ka sadupyog']], [220, 263]),
      ['Kabir ke dohe ka vishay?', 'Sadhukkadi bhasha kya hai?', 'Ek doha likho.'],
      'Abhyas tip: doha likh kar yaad karo - matra ka dhyan rakho.',
      ['kabir', 'doha', 'satsang', 'andhvishwas'],
      ('Kabir corner', 'Ek doha likh kar chipkao.')),

    K(6, 'Ek Tokri Bhar Mitti (Kahani)', 'ch06-tokri-bhar-mitti', 'kahani',
      ['Ek tokri bhar mitti ki kahani - mehnat aur dhairya.',
       'Bade kaam chhote-chhote prayason se bante hain.',
       'Boond-boond se sagar - chhote kadam bade badlav.',
       'Mehnat ka phal der se par zaroor milta hai.',
       'Niyat (intention) saaf ho to rasta milta hai.',
       'Vishay: dhairya, prayas aur vishwas.'],
      (['Shabd', 'Arth'], [['Tokri', 'basket'], ['Prayas', 'effort'], ['Niyat', 'intention']], [150, 333]),
      ['Mitti bharne se kya hua?', 'Mehnat ka kya phal?', 'Kahani ka sandesh?'],
      'Abhyas tip: seekh ek line me likho - saaf dikhega.',
      ['tokri', 'mitti', 'mehnat', 'dhairya'],
      ('Small steps', 'Ek bada lakshya aur uske 4 chhote kadam likho.')),

    K(7, 'Mat Baandho (Kavita)', 'ch07-mat-baandho', 'kavita',
      ['"Mat baandho" - bandhan (bondage) se azaadi ka sandesh.',
       'Riti-riwaz aur andhvishwas ka virodh.',
       'Mann ko bandhna nahi chahiye.',
       'Swatantrata - soch ki azaadi.',
       'Kavi yuvaon ko aage badhne ki prerna deta hai.',
       'Vishay: swatantrata aur samajik sudhar.'],
      (['Shabd', 'Arth'], [['Bandhan', 'bondage'], ['Riti-riwaz', 'customs'], ['Sudhar', 'reform']], [150, 333]),
      ['"Mat baandho" ka aashay?', 'Kaunse bandhan buri hain?', 'Kavita ka sandesh?'],
      'Abhyas tip: kavita ka mool bhav ek line me likho.',
      ['bandhan', 'azaadi', 'soch', 'sudhar'],
      ('Open mind', 'Ek nayi cheez seekhne ka plan likho.')),

    K(8, 'Naye Mehman (Ekanki)', 'ch08-naye-mehman', 'ekanki',
      ['Ghar me naye mehman (guest) ka aana - ekanki.',
       'Mehman ke saath vyavhaar aur seva.',
       'Bachchon ki khushi aur jigyasa.',
       'Mehman se nayi jaankari aur anubhav.',
       'Ekanki me samvad (dialogue) aur patra.',
       'Vishay: atithi satkar aur samajik jeevan.'],
      (['Shabd', 'Arth'], [['Mehman', 'guest'], ['Satkar', 'hospitality'], ['Ekanki', 'one-act play']], [150, 333]),
      ['Naye mehman kaun the?', 'Ghar walon ne kya kiya?', 'Ekanki ka andaaz kaisa?'],
      'Abhyas tip: samvad wale hisse dhyaan se likho.',
      ['mehman', 'satkar', 'ekanki', 'jigyasa'],
      ('Welcome guest', 'Mehman ke swagat ka samvad likho.')),

    K(9, 'Aadmi ka Anupat (Kavita)', 'ch09-aadmi-ka-anupat', 'kavita',
      ['Manav ke gun aur unka anupat (proportion).',
       'Buddhi aur hriday (heart) ka santulan.',
       'Karm (action) se manushya bada hota hai.',
       'Samaj me manushya ka sthaan aur kartavya.',
       'Aatma-samman aur vinamrata.',
       'Vishay: manav mulya aur jeevan darshan.'],
      (['Shabd', 'Arth'], [['Anupat', 'proportion'], ['Aatma-samman', 'self respect'], ['Vinamrata', 'humility']], [160, 323]),
      ['Aadmi ka anupat kya hai?', 'Buddhi aur hriday ka santulan kaise?', 'Karm ka mahatva?'],
      'Abhyas tip: kavita ke bhav ko saaf shabdon me likho.',
      ['manav', 'anupat', 'karm', 'vinamrata'],
      ('Value list', 'Apne 5 mulya (values) likho.')),

    K(10, 'Tarun ke Swapna (Kahani)', 'ch10-tarun-ke-swapna', 'kahani',
      ['Tarun ke sapne aur unhe paane ki koshish.',
       'Sapne dekhna zaroori, par mehnat bhi.',
       'Rukawatein aur unse ladna.',
       'Parivar aur shikshak ka sahyog.',
       'Asafalta se haar na maanna.',
       'Vishay: sapne, mehnat aur safalta.'],
      (['Shabd', 'Arth'], [['Swapna', 'dream'], ['Rukawat', 'obstacle'], ['Sahyog', 'support']], [150, 333]),
      ['Tarun ka sapna kya tha?', 'Usne kaise koshish ki?', 'Kahani ka sandesh?'],
      'Abhyas tip: sapne wale answers me plan likho.',
      ['tarun', 'swapna', 'mehnat', 'safalta'],
      ('Goal plan', 'Apne sapne ka 5 saal ka plan likho.')),

    K(11, 'Vyakaran: Sandhi, Samas, Kaal aur Vachya', 'ch11-vyakaran', 'vyakaran',
      ['Sandhi - svar sandhi, vyanjan sandhi, visarg sandhi.',
       'Samas - tatpurush, dwandwa, bahuvrihi, dwigu.',
       'Kaal - vartaman, bhootkaal, bhavishy.',
       'Vachya - karta, karm aur bhav vachya.',
       'Karak aur vibhakti ka prayog.',
       'Abhyas: 10 sandhi, 5 samas aur 5 kaal me vaakya likho.'],
      (['Vyakaran', 'Udaharan'], [['Sandhi', 'surya + uday = suryoday'], ['Samas', 'neel-kamal'],
                                   ['Vachya', 'main ja raha hoon']], [170, 313]),
      ['Sandhi ke prakar likho?', 'Samas ka matlab?', 'Vachya kitne prakar?'],
      'Abhyas tip: vyakaran ke udaharan likh kar yaad karo.',
      ['sandhi', 'samas', 'kaal', 'vachya'],
      ('Grammar drill', 'Roz 5 sandhi likho.')),

    K(12, 'Muhavare aur Lokoktiyan', 'ch12-muhavare-lokoktiyan', 'vyakaran',
      ['Muhavare - lakshanik arth wale vakyaansh.',
       'Lokoktiyan - anubhav se bani kahavatein.',
       'Muhavare aur lokokti me farak.',
       'Paryayvachi, vilom aur anekarthi shabd.',
       'Shabd-shakti se bhasha sundar banti hai.',
       'Abhyas: 15 muhavare aur 10 lokoktiyan likho.'],
      (['Muhavara', 'Arth'], [['Aankh ka tara', 'bahut pyaara'], ['Haath-paav phat jaana', 'darr jaana'],
                               ['Nau-do-gyarah', 'bhaag jaana']], [200, 283]),
      ['Muhavara kya hai?', 'Lokokti ka udaharan do.', 'Paryayvachi kya hai?'],
      'Abhyas tip: muhavare vaakya me use karke likho.',
      ['muhavara', 'lokokti', 'paryayvachi', 'vilom'],
      ('Idiom hunt', 'Ek lokokti ka chitr banao.')),

    K(13, 'Rachna Lekhan aur Pathan Abhyas', 'ch13-rachna-pathan-abhyas', 'rachna',
      ['Patra lekhan - aupcharik aur anaupcharik.',
       'Anuchchhed - vishay ke sanket bindu.',
       'Kahani aur nibandh lekhan.',
       'Suchna (notice) aur nivedan ka format.',
       'Sankshep aur samvad lekhan.',
       'Abhyas: 2 patra, 1 nibandh aur 1 kahani likho.'],
      (['Lekhan', 'Hissa'], [['Patra', 'pata, sambodhan, vishay, ant'], ['Nibandh', 'bhumika, vishay, upasanghar'],
                             ['Kahani', 'patra, ghatna, seekh']], [150, 333]),
      ['Patra ke kitne hisse?', 'Nibandh me kya likhna?', 'Kahani ka ant kaisa?'],
      'Abhyas tip: format yaad karo - patra aur nibandh me poore marks.',
      ['patra', 'anuchchhed', 'nibandh', 'vartani'],
      ('Write to principal', 'Chhutti ke liye principal ko patra likho.')),
]

CHAPTERS = [C(**k) for k in CH]

if __name__ == '__main__':
    write_all(OUT, CHAPTERS)
    manifest(OUT, CLS, SUBJ,
             'Class 8 Hindi (Malhar 8) - 10 paath + vyakaran aur rachna, roman lipi me bhav-arth aur abhyas',
             cover_art='books/assets/hindi-middle-cover.jpg', level=LVL,
             how_to_use='Paath padho, shabd-arth likho, phir vyakaran aur rachna ke abhyas karo. Poora uttar apne shabdon me likho.')

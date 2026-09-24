#!/usr/bin/env python3
"""Class 8 Sanskrit (Deepakam 8 inspired) — 15 chapters (13 paath + vyakaran/rupa), roman lipi me."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import (activity, chapter, ex, keywords, lead, manifest, para, qbox, remember, table, write_all)

CLS, SUBJ = 'Class 8', 'Sanskrit'
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
OUT = os.path.join(ROOT, 'books/class8/sanskrit')
LVL = 'middle'


def S(no, title, slug, points, tbl, think, tip, words, act=None):
    return dict(no=no, title=title, slug=slug, points=points, tbl=tbl, think=think, tip=tip, words=words, act=act,
                exs=dict(mcq=[('%s ka matlab kya hai?' % words[0], ['Accept correct', 'galat', 'pata nahi'], 0),
                              ('Sanskrit me kriya aam taur par kahan aati hai?', ['aant me', 'shuru me', 'beech me'], 0)],
                         short=[('Ek shabd ka arth likho.', 'Accept correct.'),
                                ('Ek vakya Sanskrit me likho.', 'Accept correct.')],
                         long=[('Paath ka saar 6 line me likho.', 'Accept correct.'),
                               ('5 shabd arth ke saath likho.', 'Accept correct.')],
                         extra=[('Paath zor se padho aur apne shabdon me sunao.', 'Accept personal.')]))


CH = [
    S(1, 'Sangachchhadhvam Samvadadhvam (Ekta)', 'ch01-sangachchhadhvam',
      ['"Sangachchhadhvam samvadadhvam" - saath chalo, saath bolo.',
       'Ekta (unity) me shakti hai.',
       'Ved ka sandesh - milkar kaam karo.',
       'Shabd - sangachchhadhvam (saath chalo), samvadadhvam (saath bolo).',
       'Sangathan se badi safalta milti hai.',
       'Vishay: ekta, sahyog aur sandesh.'],
      (['Sanskrit', 'Arth'], [['sangachchhadhvam', 'saath chalo'], ['samvadadhvam', 'saath bolo'],
                               ['ekata', 'ekta'], ['sahyogah', 'sahyog']], [170, 313]),
      ['"Sangachchhadhvam" ka arth?', 'Ekta se kya milta hai?', 'Ved ka sandesh kya hai?'],
      'Abhyas tip: mantra lay me bolo - yaad karna aasan hoga.',
      ['sangachchhadhvam', 'samvadadhvam', 'ekata', 'sahyogah'],
      ('Team slogan', 'Team ke liye ek Sanskrit slogan likho.')),

    S(2, 'Alpanamapi Vastunam Sanhatih Karyasadhika (Sanhati)', 'ch02-alpanamapi-sanhatih',
      ['"Alpanamapi vastunam sanhatih karyasadhika" - thode bhi milkar kaam kar dete hain.',
       'Tinke milkar ghoensla banta hai.',
       'Chhoti-chhoti shaktiyan milkar badi shakti.',
       'Shabd - sanhatih (sangathan), karyasadhika (kaam karne wali).',
       'Sahyog se mushkil aasaan hoti hai.',
       'Vishay: sangathan, sahyog aur parishram.'],
      (['Sanskrit', 'Arth'], [['alpanam api', 'thode bhi'], ['vastunam', 'vastuon ki'], ['sanhatih', 'ekta'],
                               ['karyasadhika', 'kaam sadhne wali']], [170, 313]),
      ['Subhashit ka arth kya hai?', 'Tinke se kya banta hai?', 'Sahyog ka udaharan do?'],
      'Abhyas tip: subhashit ka arth apne shabdon me likho.',
      ['sanhatih', 'karyasadhika', 'sahyogah', 'shaktih'],
      ('Group task', 'Doston ke saath ek kaam karo aur likho.')),

    S(3, 'Subhashitarasam Pitva Jivanam Saphalm Kuru (Subhashit)', 'ch03-subhashitarasam',
      ['"Subhashitarasam pitva jivanam saphalm kuru" - subhashit ka ras pi kar jeevan safal karo.',
       'Achhi baatein jeevan ko sudhaarti hain.',
       'Subhashit se niti aur buddhi milti hai.',
       'Shabd - pitva (pi kar), saphalm (safal), kuru (karo).',
       'Roz ek subhashit padho.',
       'Vishay: niti, subhashit aur jeevan.'],
      (['Sanskrit', 'Arth'], [['subhashitam', 'achhi baat'], ['rasam', 'ras'], ['pitva', 'pi kar'],
                               ['saphalam', 'safal']], [160, 323]),
      ['Subhashit ka ras kya hai?', '"Kuru" ka arth?', 'Ek subhashit likho?'],
      'Abhyas tip: roz ek subhashit yaad karo.',
      ['subhashitam', 'rasam', 'paphalam', 'jivanam'],
      ('Subhashit wall', 'Ek subhashit likh kar chipkao.')),

    S(4, 'Pranamya Deshabhakto Gopabandhu (Gopabandhu)', 'ch04-gopabandhu',
      ['Gopabandhu Das - Odisha ke deshbhakt shikshak.',
       'Unhone gaon me vidyalaya khole.',
       'Desh seva me unka jeevan samarpit.',
       'Shabd - deshabhaktah (deshbhakt), pranamya (pranam kar), vidyalayah (vidyalaya).',
       'Shiksha se desh aage badhta hai.',
       'Vishay: desh prem, shiksha aur seva.'],
      (['Sanskrit', 'Arth'], [['deshabhaktah', 'deshbhakt'], ['pranamya', 'pranam kar'], ['vidyalayah', 'vidyalaya'],
                               ['seva', 'seva']], [170, 313]),
      ['Gopabandhu kaun the?', 'Unka kya kaam tha?', 'Shiksha se kya hota hai?'],
      'Abhyas tip: deshbhakton ke naam aur kaam yaad karo.',
      ['deshabhaktah', 'vidyalayah', 'seva', 'shiksha'],
      ('Hero list', '5 deshbhakton ke naam likho.')),

    S(5, 'Gita Sugita Kartavya (Gita)', 'ch05-gita-sugita',
      ['"Gita sugita kartavya" - Gita achhi tarah gaani chahiye.',
       'Gita me karm (action) ka updesh - nishkam karm.',
       'Karm karo, phal ki chinta mat karo.',
       'Shabd - gita, sugita (achhi tarah gai), kartavya (karna chahiye).',
       'Gita se dhairya aur kartavya bodh milta hai.',
       'Vishay: Gita, karm aur darshan.'],
      (['Sanskrit', 'Arth'], [['gita', 'Gita'], ['sugita', 'achhi tarah gai'], ['kartavya', 'karna chahiye'],
                               ['karmah', 'karm']], [170, 313]),
      ['Gita ka updesh kya hai?', '"Sugita" ka arth?', 'Nishkam karm kya hai?'],
      'Abhyas tip: Gita ka ek shlok yaad karo.',
      ['gita', 'karmah', 'kartavyam', 'nishkamah'],
      ('Karma card', 'Aaj ke 3 karm likho.')),

    S(6, 'Dijibharatam - Yugaparivartanam (Digital Bharat)', 'ch06-dijibharatam',
      ['Digital Bharat - yug ka parivartan (change).',
       'Internet, mobile aur computer se badlav.',
       'Shiksha, bank aur sarkari seva online.',
       'Shabd - dijibharatam (digital Bharat), yugaparivartanam (yug parivartan).',
       'Taknik ka sahi upyog karo.',
       'Vishay: taknik, badlav aur sahi upyog.'],
      (['Sanskrit', 'Arth'], [['dijibharatam', 'digital Bharat'], ['yugaparivartanam', 'yug parivartan'],
                               ['sanganakam', 'computer'], ['jalam', 'internet']], [170, 313]),
      ['Digital Bharat kya hai?', 'Taknik se kya badla?', 'Taknik ka sahi upyog kaise karein?'],
      'Abhyas tip: naye shabd (taknik) Sanskrit me likho.',
      ['dijibharatam', 'sanganakam', 'yugaparivartanam', 'takniki'],
      ('Tech word list', '5 taknik shabd Sanskrit/Hinglish me likho.')),

    S(7, 'Manjulam Manjusha Sundara Surabhasha (Manjusha)', 'ch07-manjusha',
      ['"Manjulam manjusha" - sundar manjusha (pitara) aur surbhasha.',
       'Sundar bhasha mann ko bhaati hai.',
       'Shabd - manjusha (pitara), manjulam (sundar), surabhasha (sundar bhasha).',
       'Sanskrit bhasha madhur hai.',
       'Bhasha se sanskriti jeevit rehti hai.',
       'Vishay: bhasha prem aur saundarya.'],
      (['Sanskrit', 'Arth'], [['manjusha', 'pitara'], ['manjulam', 'sundar'], ['surabhasha', 'sundar bhasha'],
                               ['sahityam', 'sahitya']], [170, 313]),
      ['"Manjusha" ka arth?', 'Sanskrit bhasha kaisi hai?', 'Bhasha se kya jeevit rehta hai?'],
      'Abhyas tip: roz 5 naye Sanskrit shabd likho.',
      ['manjusha', 'surabhasha', 'sahityam', 'saundaryam'],
      ('Word pot', 'Ek pitara banao aur 10 shabd likho.')),

    S(8, 'Pashyata Konamaishanyam Bharatam Manoharam (Ishanya Bharat)', 'ch08-ishanya-bharat',
      ['"Pashyata konam aishanyam" - ishanya (north-east) kon dekho.',
       'Ishanya Bharat ki sundarta - pahad, jharne aur jangal.',
       'Wahan ki sanskriti aur tyohaar.',
       'Shabd - konam (kon), aishanyam (ishanya), manoharam (manohar).',
       'Bharat ki vividhata hamari pehchaan.',
       'Vishay: bhoogol, sanskriti aur gaurav.'],
      (['Sanskrit', 'Arth'], [['pashyata', 'dekho'], ['konam', 'kon'], ['aishanyam', 'ishanya'],
                               ['manoharam', 'manohar']], [160, 323]),
      ['Ishanya kon kya hai?', 'Wahan kya-kya hai?', 'Bharat ki vividhata par 3 line likho?'],
      'Abhyas tip: bhoogol ke shabd likho - kon ke naam.',
      ['aishanyam', 'konam', 'manoharam', 'prakritih'],
      ('Region list', 'Bharat ke 4 kon likho.')),

    S(9, 'Ko aruk? (Ayurveda)', 'ch09-ko-aruk',
      ['"Ko aruk?" - kaun bimari se mukta hai? (Ayurveda ka prashn)',
       'Swasthya ke liye santulit aahar aur dincharya.',
       'Ayurveda me pathya (hita wala aahar) ka mahatva.',
       'Shabd - aruk (rog-mukt), aushadham (dawa), pathyam (hita).',
       'Swasthya hi sabse bada dhan.',
       'Vishay: swasthya, dincharya aur Ayurveda.'],
      (['Sanskrit', 'Arth'], [['ko', 'kaun'], ['aruk', 'rog-mukt'], ['aushadham', 'dawa'],
                               ['pathyam', 'hita']], [150, 333]),
      ['"Ko aruk" ka arth?', 'Swasthya ke liye kya zaroori?', 'Ayurveda kya hai?'],
      'Abhyas tip: swasthya ke 5 niyam Sanskrit me likho.',
      ['aruk', 'aushadham', 'pathyam', 'swasthyam'],
      ('Health vow', 'Swasthya ka ek niyam likho aur apnao.')),

    S(10, 'Sannimitte Varam Tyagah (Ka-bhagah) (Tyag - 1)', 'ch10-tyagah-ka',
      ['"Sannimitte varam tyagah" - samay par kiya tyag behtar.',
       'Nirnay (decision) lene me samay ki samajh.',
       'Zyada lalch (greed) nuksaan deta hai.',
       'Shabd - nimitte (avsar par), tyagah (tyag), varam (behtar).',
       'Vivek (wisdom) se faisla karo.',
       'Vishay: tyag, vivek aur niti.'],
      (['Sanskrit', 'Arth'], [['nimitte', 'avsar par'], ['varam', 'behtar'], ['tyagah', 'tyag'],
                               ['lobhah', 'lalch']], [150, 333]),
      ['"Varam" ka arth?', 'Tyag kis samay behtar?', 'Lalch se kya hota hai?'],
      'Abhyas tip: kahani ka saar apne shabdon me likho.',
      ['tyagah', 'nimitte', 'varam', 'vivekah'],
      ('Decision story', 'Ek nirnay ki kahani likho.')),

    S(11, 'Sannimitte Varam Tyagah (Kha-bhagah) (Tyag - 2)', 'ch11-tyagah-kha',
      ['Kahani ka doosra bhaag - tyag ka phal.',
       'Tyag karne wale ko aage labh (benefit) milta hai.',
       'Sabra (patience) aur vivek ka phal mitha.',
       'Patra ka charitra - dhairya aur satya.',
       'Shabd - labhah (labh), phalam (phal), dhairya (sabri).',
       'Vishay: tyag, phal aur charitra.'],
      (['Sanskrit', 'Arth'], [['labhah', 'labh'], ['phalam', 'phal'], ['dhairyam', 'dhairya'],
                               ['satyam', 'satya']], [150, 333]),
      ['Tyag ka phal kya mila?', 'Patra ka charitra kaisa tha?', 'Kahani se seekh?'],
      'Abhyas tip: patra ka charitra 5 line me likho.',
      ['tyagah', 'labhah', 'dhairyam', 'satyam'],
      ('Character note', 'Ek vyakti ka charitra likho.')),

    S(12, 'Samyagvarnaprayogena Brahmaloke Mahiyate (Uchcharan)', 'ch12-samyagvarna',
      ['"Samyagvarnaprayogena" - varnon ke sahi prayog se.',
       'Sahi uchcharan se arth saaf hota hai.',
       'Galat uchcharan se arth badal jaata hai.',
       'Shabd - samyak (sahi), varna (akshar), prayogah (prayog).',
       'Uchcharan abhyas roz karo.',
       'Vishay: uchcharan aur bhasha shuddhi.'],
      (['Sanskrit', 'Arth'], [['samyak', 'sahi tarah'], ['varnah', 'akshar'], ['prayogah', 'prayog'],
                               ['shuddhih', 'shuddhata']], [160, 323]),
      ['"Samyak" ka arth?', 'Sahi uchcharan se kya hota hai?', 'Galat uchcharan ka nuksaan?'],
      'Abhyas tip: roz 10 shabd sahi uchcharan ke saath bolo.',
      ['samyak', 'varnah', 'prayogah', 'shuddhih'],
      ('Pronunciation', '10 shabd zor se bolo aur rikord karo.')),

    S(13, 'Varnochcharana Shiksha (Uchcharan ke Sthaan)', 'ch13-varnochcharana',
      ['Uchcharan sthaan - kanthya, talavya, murdhanya, dantya, oshthya, nasikya.',
       '"Ka" kanth se, "cha" talav se, "ta" murdhanya se.',
       '"Pa" oshth se, "ma" nasik se.',
       'Sahi sthaan se uchcharan - sahi ucharan.',
       'Abhyas: 15 shabd sthaan ke saath likho.',
       'Vishay: shiksha aur uchcharan.'],
      (['Varna', 'Sthaan'], [['ka', 'kanth'], ['cha', 'talav'], ['ta', 'murdhanya'],
                              ['pa', 'oshth'], ['ma', 'nasik']], [150, 333]),
      ['Uchcharan ke kitne sthaan?', '"Ma" kahan se bolte hain?', '5 shabd likho sthaan ke saath?'],
      'Abhyas tip: table banao - varna aur sthaan.',
      ['kanthya', 'talavya', 'murdhanya', 'oshthya'],
      ('Station chart', 'Uchcharan sthaan ka chart banao.')),

    S(14, 'Vyakaranam: Sandhi aur Samas', 'ch14-vyakaranam',
      ['Sandhi - do shabd milkar ek (vidya + alayah = vidyalayah).',
       'Svar sandhi, vyanjan sandhi, visarg sandhi.',
       'Samas - do shabd se naya shabd (rajaputrah).',
       'Samas ke prakar - tatpurush, dwandwa, bahuvrihi.',
       'Abhyas: 10 sandhi aur 5 samas likho.',
       'Vishay: vyakaran - sandhi aur samas.'],
      (['Vyakaran', 'Udaharan'], [['Svar sandhi', 'vidya + alayah = vidyalayah'],
                                   ['Vyanjan sandhi', 'sat + janah = sajjanah'],
                                   ['Samas', 'rajaputrah']], [180, 293]),
      ['Sandhi kya hai?', 'Samas ke prakar likho?', '5 sandhi likho?'],
      'Abhyas tip: roz 5 sandhi likh kar vichchhed karo.',
      ['sandhih', 'samasa', 'vidyalayah', 'rajaputrah'],
      ('Sandhi drill', '10 sandhi likho aur vichchhed karo.')),

    S(15, 'Shabda-Dhatu-Rupa aur Anuvad Abhyas', 'ch15-shabda-dhatu-rupa',
      ['Shabdarupa - balaka, balikah, phalam ke roop.',
       'Dhaturupa - path (padhna), kri (karna), gam (jaana).',
       'Vibhakti - prathama se saptami.',
       'Anuvad - Hindi se Sanskrit aur Sanskrit se Hindi.',
       'Udaharan: aham pathami, tvam kridasi, sah likhati.',
       'Vishay: rupa, dhatu aur anuvad.'],
      (['Dhatu', 'Roop'], [['path', 'pathami - main padhta hoon'], ['kri', 'karomi - main karta hoon'],
                            ['gam', 'gachchhami - main jata hoon']], [150, 333]),
      ['Dhatu kya hai?', 'Vibhakti kitni hoti hain?', '5 vakya anuvad karo?'],
      'Abhyas tip: roz ek dhatu ke 3 roop likho.',
      ['shabdarupam', 'dhaturupam', 'anuvadah', 'vibhaktih'],
      ('Translate 5', '5 vakya Sanskrit me anuvad karo.')),
]

CHAPTERS = []
for i, k in enumerate(CH, 1):
    p = dict(k)
    p['no'] = i
    blocks = [lead('%s - shabd-arth, subhashit aur abhyas.' % p['title']), *para(*p['points'])]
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
             'Class 8 Sanskrit (Deepakam 8 inspired) - 13 paath + sandhi, samas aur rupa abhyas, roman lipi me',
             cover_art='books/assets/school-extra-cover.jpg', level=LVL,
             how_to_use='Paath padho, subhashit yaad karo, phir sandhi, samas aur anuvad ka abhyas karo.')

#!/usr/bin/env python3
"""
deep_6_sst_1.py - Class 6 Social Science, chapter 1-7 ka poora explanation.

Geography se shuru, phir itihaas aur sanskriti - naksha, mahasagar, bhoomi-aakar,
itihaas ke srot, Bharat naam, Sindhu Ghati sabhyata aur sanskritik jadein.
Har chapter me concepts, tables, solved examples, FAQ aur extra abhyas.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Chapter 1: Locating Places on the Earth
# --------------------------------------------------------------------------
DEEP[(6, 'sst', 'ch01-locating-places')] = [
    ('h2', '1. Disha (directions)'),
    ('p', 'Kisi jagah ko dhoondhne ke liye pehle disha pata karni padti hai. Chaar mool disha hoti hain: '
          'uttar (North), dakshin (South), purva (East) aur pashchim (West). Inhe "cardinal directions" '
          'kehte hain.'),
    ('p', 'Beech ki dishaayein bhi hoti hain: uttar-purva (North-East), dakshin-purva (South-East), '
          'dakshin-pashchim (South-West) aur uttar-pashchim (North-West). Inhe "intermediate directions" '
          'kehte hain. Subah sooraj purva me ugta hai, shaam ko pashchim me doobta hai - isi se disha ka '
          'andaza hota hai.'),
    ('p', 'Compass (diksuchak) ek chhota yantra hai jiski suiyaan hamesha uttar ki taraf rukti hain. '
          'Naksha par uttar aam taur par upar ki taraf dikhaya jaata hai.'),
    ('tbl', ['Disha', 'English', 'Yaad rakhne ka tarika'],
     [['Uttar', 'North', 'Compass ki sui yahan rukti hai'],
      ['Dakshin', 'South', 'Uttar ke bilkul ulta'],
      ['Purva', 'East', 'Sooraj yahan ugta hai'],
      ['Pashchim', 'West', 'Sooraj yahan doobta hai']]),
    ('h2', '2. Naksha (map) aur skele ka upyog'),
    ('p', 'Naksha kisi jagah ka upar se dekha gaya chhota chitr hota hai. Naksha ke teen zaroori hisse hote '
          'hain: (1) title - naksha kis jagah ka hai; (2) scale - zameen aur naksha ka anupat; (3) key ya '
          'legend - rang aur chinh ka arth (jaise neeli line nadi, tirchhi line railway).'),
    ('p', 'Scale ka matlab samajhna zaroori hai. 1 cm = 10 km ka scale matlab naksha par 1 cm, zameen ke '
          '10 km ko dikhaata hai. Isi tarah naksha par doori naap kar asli doori nikalti hai.'),
    ('tbl', ['Naksha ka hissa', 'Kaam', 'Udaharan'],
     [['Title', 'batata hai naksha kahan ka hai', '"Bharat ka Rajnitik Naksha"'],
      ['Scale', 'zameen aur naksha ka anupat', '1 cm = 10 km'],
      ['Key/Legend', 'rang aur chinh ka arth', 'neela = jalasthaan'],
      ['Direction', 'uttar ki disha', 'Naksha par upar uttar']]),
    ('sol', 'Sawaal: Ek naksha me 1 cm = 20 km ka scale hai. Do shahron ke beech naksha par doori 5 cm hai. '
            'Asli doori kitni hogi?',
     '(1) Scale likho: 1 cm = 20 km. (2) Naksha ki doori = 5 cm. (3) Asli doori = 5 x 20 = 100 km. '
     '(4) Jaanch: 100 / 20 = 5 cm - sahi. Isi tarah apne ghar se school ki doori bhi naksha se naap sakte '
     'ho.'),
    ('h2', '3. Rekhaayein: akshansh aur deshaantar'),
    ('p', 'Prithvi gol hai, isliye us par jagah batane ke liye kalpit rekhaayein banayi gayi hain. Ekdum '
          'beech me kaalpanik rekha ko bhumi-madhya rekha (Equator) kehte hain. Ekdum oopar se neeche '
          'jaane wali rekhaayein deshaantar rekhaayein (longitudes) kehlati hain.'),
    ('p', 'Deshaantar ke madad se hi samay ka pata chalta hai: har 15 degree ke badlaav par 1 ghanta ka farak '
          'hota hai. Isi liye Bharat ka manak samay (IST) 82 degree 30 minute purva deshaantar par tay kiya '
          'gaya hai.'),
    ('tbl', ['Rekha', 'Kya batata hai', 'Khaas baat'],
     [['Ekvaator (0 degree)', 'Prithvi ko do barabar hisson me baanti', 'Sabse lambi rekha'],
      ['Deshaantar rekhaayein', 'Uttar-dakshin disha me jaati hain', 'Samay batane me madad'],
      ['Akshansh rekhaayein', 'Purva-pashchim disha me', 'Jalwayu aur taapman se juda']]),
    ('warn', 'Yahan galti hoti hai: naksha par doori naapne samay scale bhoolna, aur compass par "purva" aur '
             '"dakshin" ki jagah badal dena. Hamesha pehle naksha ka scale aur naksha ki disha likho.'),
    ('note', 'Yaad rakho: naksha me ek sagar ke upar jaane wali rekha akshansh (latitude) hoti hai aur upar '
             'se neeche jaane wali deshaantar (longitude). Equator 0 degree akshansh hai.'),
    ('quiz', 'Sooraj kis disha me ugta hai?', 'Purva (East).'),
    ('quiz', 'Compass ki sui kis disha me rukti hai?', 'Uttar (North).'),
    ('try', 'Apna naksha banao', 'Apne ghar ka ek simple naksha banao - kamre, darwaza, rasoi, aangan. '
            'Sanket ka upyog karo (rang aur chinh) aur ek chhota "key" neeche likho. Phir likho - naksha me '
            'kaunsa kamra uttar disha me hai?'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Chaar mool disha ke naam likho.', 'Uttar, dakshin, purva, pashchim.'),
        ('Naksha par uttar kis taraf dikhaya jaata hai?', 'Aam taur par upar ki taraf.'),
        ('Scale ka kya kaam hai?', 'Zameen ki asli doori aur naksha par ki doori ka anupat batata hai.'),
        ('Naksha me 1 cm = 5 km hai to 8 cm ki asli doori kitni?', '8 x 5 = 40 km.'),
        ('Legend (key) ka matlab kya hai?', 'Naksha ke rang aur chinh ka arth batane wala hissa.'),
        ('Equator kya hai?', 'Prithvi ko do barabar hisson me baanti kalpit rekha (0 degree akshansh).'),
    ]),
    ('ex', 'Aur abhyas: disha aur naksha', [
        ('Uttar-purva ke beech ki disha ka naam likho.', 'North-East kehlati hai.'),
        ('Compass ke bina disha kaise pata karein? Do tarike likho.', 'Sooraj se (ugta-tehelta) aur raat me '
         'Dhruv tara dekh kar.'),
        ('Naksha aur globe me ek farak likho.', 'Naksha samtal (flat) hota hai, globe gol hota hai.'),
        ('Naksha me nadi kaunse rang se dikhate hain?', 'Neela rang.'),
        ('15 degree deshaantar ka farak kitna samay dilaata hai?', 'Ek ghanta.'),
        ('Bharat ka manak samay kis deshaantar par tay hai?', '82 degree 30 minute purva deshaantar par.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 2: Oceans and Continents
# --------------------------------------------------------------------------
DEEP[(6, 'sst', 'ch02-oceans-and-continents')] = [
    ('h2', '1. Prithvi ki satah'),
    ('p', 'Prithvi ki satah ka lagbhag 71 pratishat hissa paani hai aur 29 pratishat zameen. Isliye prithvi '
          'ko "neela grah" (blue planet) kehte hain. Paani ke bade-bade bhaag mahasagar (oceans) hote hain '
          'aur zameen ke bade bhaag mahadesh (continents).'),
    ('p', 'Saat mahadesh hote hain: Asia (sabse bada), Africa, North America, South America, Antarctica, '
          'Europe aur Australia (sabse chhota). Paanch mahasagar hote hain: Pacific (sabse bada aur gehra), '
          'Atlantic, Indian, Southern (Antarctic) aur Arctic (sabse chhota).'),
    ('tbl', ['Mahadesh', 'Khaas baat', 'Ek udaharan'],
     [['Asia', 'sabse bada; sabse zyada aabadi', 'Himalaya, Ganga'],
      ['Africa', 'duniya ka sabse bada registan (Sahara)', 'Nile nadi'],
      ['North America', 'bada aur aadhunik', 'Mississippi nadi'],
      ['South America', 'duniya ka sabse bada rainforest', 'Amazon'],
      ['Antarctica', 'sabse thanda; barf hi barf', 'South Pole'],
      ['Europe', 'chhota par ghana aabadi', 'Alps pahad'],
      ['Australia', 'sabse chhota mahadesh', 'Kangaroo']]),
    ('tbl', ['Mahasagar', 'Khaas baat'],
     [['Pacific (Prashant)', 'sabse bada aur sabse gehra'],
      ['Atlantic', 'S-shaped; dono taraf mahadesh'],
      ['Indian', 'Bharat ke naam se juda (Hind Mahasagar)'],
      ['Southern', 'Antarctica ke chaaron taraf'],
      ['Arctic', 'sabse chhota; uttar me barf se dhaka']]),
    ('h2', '2. Mahasagar ka mahatva'),
    ('p', 'Mahasagar hamare liye bahut zaroori hain. Ye mausam ko niyantrit karte hain (barish laate hain), '
          'oxygen dete hain, khana (machhli) dete hain aur samudri jahaz ke raaste se vyapaar karate hain. '
          'Samundar me lakho jeev rehte hain - isliye use "jeevan ka palna" bhi kehte hain.'),
    ('p', 'Samudri paani khaara (salty) hota hai kyunki usme namak ghula hota hai. Samundar ke tal par '
          'pahad, khaai (trench) aur maidan hote hain - yani samundar ke andar bhi bhoomi-aakar hote hain.'),
    ('sol', 'Sawaal: Prithvi ke saat mahadesh aur paanch mahasagar ke naam likho aur batao kaunsa sabse bada '
            'hai.',
     '(1) Mahadesh: Asia, Africa, North America, South America, Antarctica, Europe, Australia. (2) '
     'Mahasagar: Pacific, Atlantic, Indian, Southern, Arctic. (3) Sabse bada mahadesh Asia aur sabse bada '
     'mahasagar Pacific hai. (4) Sabse chhota mahadesh Australia aur sabse chhota mahasagar Arctic hai.'),
    ('warn', 'Galti: mahadesh aur mahasagar ko mila dena. Yaad rakho - mahadesh zameen ka bhaag hote hain '
             '(Asia, Africa) aur mahasagar paani ka (Pacific, Atlantic). Arctic sabse chhota mahasagar hai, '
             'mahadesh nahi.'),
    ('note', 'Yaad rakho: Pacific sabse bada aur sabse gehra hai; Indian Ocean ka naam Bharat ke paas hone ke '
             'kaaran pada hai (purane naam "Hind Mahasagar" se).'),
    ('quiz', 'Prithvi ki satah ka kitna hissa paani hai?', 'Lagbhag 71 pratishat (71%).'),
    ('quiz', 'Sabse chhota mahadesh kaun sa hai?', 'Australia.'),
    ('try', 'Blue planet poster', 'Ek chart par prithvi ka gol banao aur usme saare mahadesh aur mahasagar '
            'rangeen karke likho. Neeche 3 line likho - kis mahasagar me sabse zyada machhliyan milti hain '
            'aur kyun.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Prithvi ko neela grah kyun kehte hain?', 'Kyunki uski satah ka bahut bada hissa paani hai.'),
        ('Saat mahadesh ke naam likho.', 'Asia, Africa, North America, South America, Antarctica, Europe, '
         'Australia.'),
        ('Paanch mahasagar ke naam likho.', 'Pacific, Atlantic, Indian, Southern aur Arctic.'),
        ('Sabse bada aur sabse gehra mahasagar kaun sa hai?', 'Pacific (Prashant).'),
        ('Samudri paani khaara kyun hota hai?', 'Kyunki usme ghula hua namak hota hai.'),
        ('Mahasagar mausam ko kaise prabhavit karte hain?', 'Bhaap banakar badal aur barish laate hain; '
         'garmi-thand ko santulit karte hain.'),
    ]),
    ('ex', 'Aur abhyas: prithvi aur samundar', [
        ('Antarctica kis disha me hai aur wahan kya milta hai?', 'Dakshin me; barf, penguin aur research '
         'station milte hain.'),
        ('Sahara registan kis mahadesh me hai?', 'Africa me.'),
        ('Amazon rainforest kis mahadesh me hai?', 'South America me.'),
        ('Samundar se hamein kya-kya milta hai?', 'Machhli (khana), namak, oxygen aur vyapaar ke raaste.'),
        ('Mahasagar aur samundar me kya farak hai?', 'Mahasagar bade-bade khule jal-kshetra hote hain; '
         'samundar bhukhand ke paas ka chhota jal-bhaag hota hai (jaise Arab Samundar).'),
        ('Ek line me likho: samundar bachana kyun zaroori hai?', 'Kyunki samundar duniya ka sabse bada jeev '
         'aur mausam ka santulan hai; pradushan se sab ko nuksaan hota hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 3: Landforms and Life
# --------------------------------------------------------------------------
DEEP[(6, 'sst', 'ch03-landforms-and-life')] = [
    ('h2', '1. Bhoomi-aakar (landforms) kya hote hain?'),
    ('p', 'Dharti ki satah par tarah-tarah ke aakaar hote hain - oonche pahad, samtal maidan, pathri paathar '
          'ke oonche bhaag (plateau) aur registan. Inhe bhoomi-aakar (landforms) kehte hain. Ye kaise bante '
          'hain? Saalon tak nadiyon ka bahav, hawa, baarish, barf aur zameen ke andar ki hiljul inhe banati '
          'hai.'),
    ('p', 'Har bhoomi-aakar par jeevan ka tarika alag hota hai - kaisi kheti hogi, kya kapde pehne jaayenge, '
          'kaunse pashu palenge aur kaise ghar banenge. Isliye kehte hain: bhoomi ka aakaar, logon ka jeevan '
          'banata hai.'),
    ('tbl', ['Bhoomi-aakar', 'Pehchaan', 'Jeevan ka tarika'],
     [['Pahad (mountain)', 'bahut ooncha, thanda, tez dhalan', 'step kheti, bakri-yak palna, phal, tourist'],
      ['Maidan (plain)', 'samtal aur upjaau zameen', 'fasal kheti, bade sheher, sadak-rail'],
      ['Pathar (plateau)', 'ooncha par samtal upari bhaag', 'khanan, ganna-chana, charagah'],
      ['Registan (desert)', 'sookha, ret, kam barish', 'oont palna, date (khajoor), pathar-ghar'],
      ['Kinara (coast)', 'samundar ke paas', 'machhli pakadna, jahaz, bandargah']]),
    ('h2', '2. Pahadi jeevan (mountain life)'),
    ('p', 'Pahadon me zameen tez dhalti hai, isliye kheti seedhi nahi hoti - log kinare-kinare seedhiyan '
          'jaisi (step) kheti karte hain. Ye "tarrace kheti" kehlati hai. Chai, seb, daal aur masale wahan '
          'achhe hote hain.'),
    ('p', 'Bakri, yak, bhed aur kutta pahadon ke zaroori saathi hain - ye garm kapde (jaise pashmina oon) '
          'aur bhojan dete hain. Pahadi ghar pathar aur lakdi se bante hain - tez hawa aur thand se bachne '
          'ke liye.'),
    ('h2', '3. Maidan, pathar aur registan'),
    ('p', 'Maidan sabse upjaau hote hain kyunki nadiyan wahan paani aur nayi mitti laati hain. Isliye duniya '
          'ke bahut se bade sheher aur khet maidan me hain (jaise Ganga ka maidan).'),
    ('p', 'Pathar par saree, kaali mitti aur khaniz (minerals) milte hain. Registan me paani kum hota hai, '
          'isliye log khajoor (date palm) aur oonton par nirbhar rehte hain; ghar pathar ke ya mitti ke '
          'bante hain taaki thand me garam aur garmi me thanda rahen.'),
    ('sol', 'Sawaal: Pahadi aur maidan ke jeevan me teen farak likho.',
     '(1) Kheti: pahad me step kheti, maidan me khuli kheti. (2) Zameen: pahad me tez dhalan, maidan me '
     'samtal. (3) Pashu aur fasal: pahad me yak-bakri aur seb-chai, maidan me gaye-bhains aur gehun-dhan. '
     '(4) Ant me likho: bhoomi-aakar hi jeevan ka tarika banata hai.'),
    ('warn', 'Galti: ye samajhna ki sab pahad ek jaise hote hain ya sab maidanon me paani hota hai. Har '
             'bhoomi-aakar me sthaan ke hisaab se alagata hoti hai - isliye yaad rakhne ke liye udaharan '
             'ke saath likho.'),
    ('note', 'Yaad rakho: "plateau" ko pathar (pathaar) kehte hain - ye ek ucha samtal bhoomi hota hai, '
             'isliye wo pahad se alag hai. Registan me pahad bhi ho sakte hain, par barish bahut kam hoti '
             'hai.'),
    ('quiz', 'Pahadon me kheti kaunsa tarika hota hai?', 'Step kheti (terrace farming).'),
    ('quiz', 'Registan me log/kisan kya ugate hain?', 'Khajoor (dates) aur kuch sookhe anaj (jaise jowar), '
            'jahan paani mile.'),
    ('try', 'Ek pahadi din', 'Socho tum ek pahadi gaon me rehte ho. Apna ek din likho - subah se raat tak '
            'kya karoge, kya khaoge, kaise school jaaoge. Phir likho: maidan wale gaon se kya-kya alag '
            'hoga.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Bhoomi-aakar kya hote hain?', 'Dharti ki satah ke alag-alag aakaar - pahad, maidan, pathar, '
         'registan.'),
        ('Pahadi log ghar kaise banate hain?', 'Pathar aur lakdi se, taaki thand aur tez hawa se bachav ho.'),
        ('Maidan upjaau kyun hote hain?', 'Nadiyan paani aur nayi mitti laati hain, jisse fasal achhi hoti '
         'hai.'),
        ('Plateau par kya paya jaata hai?', 'Khaniz (minerals) jaise koyla, loha; charagah aur kuch fasal.'),
        ('Registan ke log oont kyun paalte hain?', 'Oont kam paani me bhi door tak safar kar sakta hai.'),
        ('Bhoomi-aakar jeevan ko kaise badalta hai?', 'Fasal, kapde, ghar, kaam aur bhojan - sab usi ke '
         'hisaab se hota hai.'),
    ]),
    ('ex', 'Aur abhyas: bhoomi aur hum', [
        ('Pahad, maidan, pathar aur registan ka ek-ek udaharan likho.', 'Himalaya (pahad), Ganga ka maidan, '
         'Deccan pathar, Thar registan.'),
        ('Step kheti ka ek fayda likho.', 'Tez dhalan par bhi mitti bahti nahi aur paani rukta hai.'),
        ('Plateau ko "pahad" kyun nahi keh sakte?', 'Kyunki uska upari bhaag samtal hota hai, teekha nahi.'),
        ('Thar registan kin rajyon me phaila hai?', 'Rajasthan aur Gujarat ke kuch hisson me.'),
        ('Samudra-tat par kaun-kaun se kaam hote hain?', 'Machhli pakadna, jahaz chalana, bandargah aur '
         'vyapaar.'),
        ('Ek line me likho: parvat hamare liye kyun zaroori hain?', 'Nadiyon ka janm-sthaan, mausam ka '
         'niyantrak aur virasat - isliye zaroori hain.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 4: Timeline and Sources of History
# --------------------------------------------------------------------------
DEEP[(6, 'sst', 'ch04-timeline-sources-of-history')] = [
    ('h2', '1. Itihaas kya hai?'),
    ('p', 'Itihaas (history) humein batata hai ki pehle kya hua - sabooton (sources) ke aadhar par. Jo cheez '
          'kisi purane samay se hum tak pahunchi hai, wo saboot ban sakti hai: patthar ki likhi baatein, '
          'purane sikke, imaaratein, murtiyan, kitabein aur logon ke bachche-bachche kahanian.'),
    ('p', 'Itihaas sirf raja-rani ki kahani nahi hai. Isme aam logon ka jeevan bhi shaamil hota hai - kisaan, '
          'karigar, vyapari, aurte aur bachche kaise rehte the, kya khaate the, kya pehente the. Isliye '
          'itihaas ko "samajh kar padhna" padta hai.'),
    ('h2', '2. Itihaas ke srot (sources)'),
    ('tbl', ['Srot', 'Kya hai', 'Kya batata hai'],
     [['Shilalekh (inscription)', 'patthar/dhatu par khudi likhawat', 'raja ke aadesh, samay, bhumi-daan'],
      ['Sikke (coins)', 'purane paise', 'raja ka naam, chetra, samay'],
      ['Imaaratein aur smarak', 'mandir, masjid, qila, stupa', 'kala, dharm, takneek'],
      ['Puraan aur kitabein', 'likhi rachnayein, kavya', 'parampara, ghatnayein, jeevan-shaili'],
      ['Murtiyan aur bartan', 'patthar, mitti, dhatu ki cheezein', 'kala, puja, roj-marra'],
      ['Dhruv-sthala (archaeology)', 'khanan se mili cheezein', 'purani bastiyan, khana-peena']]),
    ('p', 'Srot do prakar ke hote hain: aalekhit (written) - shilalekh, kitabein, sikke; aur aalekhit-rahit '
          '(unwritten) - imaaratein, murtiyan, bartan, auzaar. Dono milkar itihaas banate hain.'),
    ('h2', '3. Timeline (samay-rekha)'),
    ('p', 'Timeline ek seedhi rekha hoti hai jispar ghatnayein purane se naye kram me likhi jaati hain. Isse '
          'pata chalta hai kaunsi ghatna pehle hui aur kaunsi baad me. Samay ko BC (Isa purva) aur AD (Isa '
          'ke baad) me baanta jaata hai.'),
    ('p', 'Isi tarah hum dashak (decade - 10 saal), shatabdi (century - 100 saal) aur sahasrabdi '
          '(millennium - 1000 saal) me samay maapte hain. 2500 BC ka matlab hai 2500 saal Isa se pehle.'),
    ('tbl', ['Samay ka naap', 'Kitne saal', 'Udaharan'],
     [['Dashak (decade)', '10 saal', '2010 se 2020'],
      ['Shatabdi (century)', '100 saal', '20vi shatabdi'],
      ['Sahasrabdi (millennium)', '1000 saal', '3ra sahastrabdi']]),
    ('sol', 'Sawaal: Kisi bhi gaon ka purana itihaas jaanne ke teen srot likho aur batao unse kya pata '
            'chalega.',
     '(1) Purana mandir ya imaaratein - kala aur samay ke baare me. (2) Purane sikke ya bhumi-lekh - '
     'raja/shask aur samay ke baare me. (3) Bade-buron ki yadein aur ghar ke kapde-bartan - jeevan-shaili '
     'aur parampara. (4) Ant me likho: is tarah likhit aur bina-likhit srot milkar itihaas banate hain.'),
    ('warn', 'Galti: BC aur AD ka kram ulat-pulat karna. BC me angka ulta chalta hai - 300 BC, 200 BC se '
             'purana hai. Time-line hamesha purane se naye ki taraf padho.'),
    ('note', 'Yaad rakho: shilalekh (inscription) sabse bharosemand sroton me se ek hai, kyunki wo patthar '
             'par khuda hota hai aur usme samay likha hota hai.'),
    ('quiz', 'Itihaas ke do prakar ke srot ke naam likho.', 'Aalekhit (likhit) aur alikhit (bina likhit).'),
    ('quiz', 'Ek shatabdi me kitne saal hote hain?', '100 saal.'),
    ('try', 'Apna timeline', 'Ek kaagaz par apne jeevan ki 5 ghatnayein timeline me likho - janm, school '
            'jaana, pehla puraskar, koi yatra, aaj. Isi tarah apne ghar ka "purana itihaas" 3 line me likho.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Itihaas kya hai?', 'Beete samay ki jaankari jo sabooton (sources) par aadharit hoti hai.'),
        ('Shilalekh kya hota hai?', 'Patthar ya dhatu par khuda hua likha, jaise raja ke aadesh.'),
        ('Sikke itihaas ke liye zaroori kyun hain?', 'Inse raja ka naam, samay aur vyapaar ke baare me pata '
         'chalta hai.'),
        ('Timeline ka kya kaam hai?', 'Ghatnaon ka sahi kram (pehle-baad) dikhata hai.'),
        ('BC ka matlab kya hai?', 'Isa se pehle - Isa ke janm se pehle ka samay.'),
        ('Ek udaharan do jisme likhit aur bina-likhit srot saath aate hain.', 'Ek purana sikka (likhit) aur '
         'usi samay ke bartan (bina-likhit) milkar vyapaar aur jeevan batate hain.'),
    ]),
    ('ex', 'Aur abhyas: itihaas ke saboot', [
        ('Purane kile se hum kya jaan sakte hain?', 'Raksha-vyavastha, kala, samay aur shasan ke baare me.'),
        ('Ek aalekhit srot aur ek alikhit srot likho.', 'Aalekhit: kitab; Alikhit: murti.'),
        ('Shatabdi aur dashak me kitna farak hai?', 'Shatabdi 100 saal, dashak 10 saal.'),
        ('Shaheed smarak kya batata hai?', 'Desh ke liye balidan aur us samay ki ghatnayein.'),
        ('Aaj hum apna record kaise rakhte hain?', 'Photo, video, mobile, kitab aur diary se.'),
        ('Ek line likho: itihaas padhna kyun zaroori hai?', 'Itihaas se galtiyon se seekh kar behtar bhavishya '
         'banaya ja sakta hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 5: India, That Is Bharat
# --------------------------------------------------------------------------
DEEP[(6, 'sst', 'ch05-india-that-is-bharat')] = [
    ('h2', '1. Bharat ke naam'),
    ('p', 'Hamare desh ke do naam hain - Bharat aur India. "Bharat" naam purane maharaja Bharat se juda hai, '
          'jinka zikr Ramayan aur Mahabharat me aata hai. Ek aur dhaarana hai - "Bharat Vansh" ke logon se, '
          'jo is desh me baste the.'),
    ('p', '"India" naam Sindhu nadi se aaya. Purane yunani log Sindhu ko "Indus" kehte the aur us paar ke '
          'desh ko "India". Isi tarah hamara samvidhaan kehta hai - "India, that is Bharat". Dono naam sahi '
          'hain aur dono desh ki pehchaan hain.'),
    ('h2', '2. Bharat ki bhoomi aur seemaayein'),
    ('p', 'Bharat uttar me Himalaya se lekar dakshin me samundar tak phaila hai. Pashchim me Thar registan, '
          'purva me hari-bhari pahadiyan aur dakshin me samundri tat hain. Himalaya desh ke liye praakritik '
          'deewar jaisa hai - wo thandi hawa rokta hai aur nadiyon ko janm deta hai.'),
    ('p', 'Bharat ki seema Pakistan, Nepal, Bhutan, China, Bangladesh aur Myanmar se milti hai. Samundri '
          'padosi Sri Lanka aur Maldives hain. Bharat ke aas-paas teen mahasagar hain: purva me Bangal ki '
          'Khaai, pashchim me Arab ka Samundar aur dakshin me Hind Mahasagar.'),
    ('tbl', ['Bharat ka hissa', 'Khaas baat'],
     [['Uttar', 'Himalaya - sabse oonche pahad, barf se dhake'],
      ['Pashchim', 'Thar registan, Rann of Kachchh'],
      ['Purva', 'Brahmaputra ka maidan, hari pahadiyan'],
      ['Dakshin', 'Deccan pathar, samudra-tat, Kerala ke backwaters']]),
    ('h2', '3. Vividhta aur ekta ka desh'),
    ('p', 'Bharat me 22 se zyada bhashayein aur hzaaron boliyaan hain. Har rajya ka khana, kapda, tyohaar '
          'aur nritya alag hai - phir bhi sab ek hi tiranga ke neeche rehte hain. Isi ko "vividhta me ekta" '
          'kehte hain.'),
    ('p', 'Bharat ke lok-tantra (democracy) me sab bade-chhote, aurat-mard, saare dharmon ke log ek hi '
          'samaan hain. Samvidhaan har nagrik ko samaan adhikar deta hai. Yahi humare desh ki sabse badi '
          'visheshata hai.'),
    ('sol', 'Sawaal: "India, that is Bharat" ka matlab kya hai?',
     '(1) Samvidhaan ki line likho: Article 1 me likha hai "India, that is Bharat". (2) Arth likho: desh ka '
     'ek hi hai, dono naam use kaam me laaye jaate hain. (3) Ithaas likho: Bharat naam raja Bharat se, '
     'India naam Sindhu (Indus) nadi se. (4) Ant me likho: dono naam desh ki ekta aur virasat ke pratik '
     'hain.'),
    ('warn', 'Galti: "India" naam ko galat ya kam kar ke dikhana. Dono naam samvidhaan me likhe hain aur '
             'dono sahi hain - aisa likho, warna uttar adhoora lagta hai.'),
    ('note', 'Yaad rakho: Article 1 (samvidhaan ka pehla anuchhed) kehta hai - "India, that is Bharat, shall '
             'be a Union of States."'),
    ('quiz', 'Bharat naam kis maharaja se juda hai?', 'Raja Bharat se (Ramayan-Mahabharat ki parampara).'),
    ('quiz', '"India" naam kis nadi se aaya?', 'Sindhu (Indus) nadi se.'),
    ('try', 'Mera Bharat', 'Ek page par likho: tumhara rajya, tumhari bhasha, tumhara pasandida tyohaar, '
            'tumhara pasandida khana, aur ek pahad ya nadi ka naam. Neeche 2 line likho - in sab me "Bharat" '
            'kaunsa ek rang dikhta hai.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Bharat ke do naam kya hain?', 'Bharat aur India.'),
        ('Bharat ki seema kin deshon se milti hai?', 'Pakistan, Nepal, Bhutan, China, Bangladesh aur '
         'Myanmar.'),
        ('Himalaya desh ke liye zaroori kyun hai?', 'Thandi hawa rokta hai, nadiyon ko janm deta hai aur '
         'barish laata hai.'),
        ('Bharat ke teen taraf kaunse jal-raashi hain?', 'Purva me Bangal ki Khaai, pashchim me Arab ka '
         'Samundar, dakshin me Hind Mahasagar.'),
        ('Vividhta me ekta ka matlab kya hai?', 'Alag bhasha, dharm, khana aur tyohaar hone par bhi sab ek '
         'desh ke log hain.'),
        ('Samvidhaan kaunsi bhaasha me desh ki ekta dikhata hai?', 'Article 1 me "India, that is Bharat" '
         'likh kar.'),
    ]),
    ('ex', 'Aur abhyas: humara desh', [
        ('Bharat ka sabse ooncha pahad kaun sa hai?', 'Mount Everest (Himalaya me, Nepal ki seema par).'),
        ('Bharat ka rashtrapati bhavan kaun sa hai?', 'Rashtrapati Bhavan, New Delhi.'),
        ('Rashtriya pakshi aur rashtriya pashu likho.', 'Mor (peacock) aur Bagh (tiger).'),
        ('Ek pahad, ek nadi aur ek samundar ka naam likho.', 'Himalaya, Ganga, Hind Mahasagar.'),
        ('Bharat me kitni bhashayein samvidhaan me darj hain?', '22 bhashayein.'),
        ('Ek line likho: humein apne desh par garv kyun hai?', 'Kyunki yahan ki vividhta, virasat aur '
         'ekta duniya me apna saani nahi rakhti.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 6: The Beginnings of Indian Civilisation
# --------------------------------------------------------------------------
DEEP[(6, 'sst', 'ch06-beginnings-of-indian-civilisation')] = [
    ('h2', '1. Sabhyata kya hoti hai?'),
    ('p', 'Jab log ek jagah milkar rehne lage, gaon aur sheher bane, to us jeevan-shaili ko sabhyata '
          '(civilisation) kehte hain. Sabhyata ke kuch nishaan hote hain: pukka makaan, sadak, naali, '
          'likhawat, vyapaar aur shasan.'),
    ('p', 'Bharat ki sabse purani nagar-sabhyata Sindhu Ghati sabhyata thi - yani Sindhu nadi aur uski '
          'sahayak nadiyon ke kinare. Ise Harappa sabhyata bhi kehte hain, kyunki sabse pehle Harappa naam '
          'ki jagah mili thi. Iska samay lagbhag 2500 BC se 1900 BC maana jaata hai.'),
    ('h2', '2. Sindhu Ghati ke bade sheher'),
    ('tbl', ['Sheher', 'Aaj kahan', 'Khaas baat'],
     [['Harappa', 'Punjab (Pakistan)', 'sabse pehle khoj; anaj ke bade go-down'],
      ['Mohenjodaro', 'Sindh (Pakistan)', 'bada snanagar (Great Bath), sadaf ka kaam'],
      ['Kalibangan', 'Rajasthan', 'kheti ke nishaan, halke qile'],
      ['Dholavira', 'Gujarat', 'paani bachane ki vyavastha, bade jalasthaan'],
      ['Lothal', 'Gujarat', 'bandargah (dockyard) - samudri vyapaar']]),
    ('p', 'In sabhi shehron me ek hi tarah ki yojana dikhti hai - sheher do bhaagon me (qila aur neeche ka '
          'sheher), seedhi sadkein, pakki naaliyaan, pukke makaan aur bade jalasthaan. Ye dikhata hai ki '
          'wahan ek mazboot shasan aur saajha niyam the.'),
    ('h2', '3. Logon ka jeevan'),
    ('p', 'Wahan ke log kisaan the - gehun, jau, chana, kapas aur til ugate the. Dhoein palte the, machhli '
          'pakadte the aur dhatu (tamba, sona) ka kaam karte the. Murtiyan, gehne, khelne ke khilone aur '
          'seals (mohar) bhi mili hain.'),
    ('p', 'Sabse aashcharyajanak cheez hai unki naali-vyavastha - us samay (aaj se 4500 saal pehle) duniya '
          'me kahin bhi aisi vyavastha nahi thi. Har ghar me snanagar, kuan aur andar ki naali hoti thi.'),
    ('p', 'Kuch samay baad ye sheher viran ho gaye. Iske kaaran abhi tak poori tarah saaf nahi hain - kuch '
          'vidwan nadi ka raasta badalna, sookha, baadh ya bimaari kehte hain. Inka gyaan aage chal kar Ganga '
          'ke maidan ki nayi sabhyata me mil gaya.'),
    ('sol', 'Sawaal: Sindhu Ghati sabhyata ke kuch khaas gun likho.',
     '(1) Nagar-yojana: qila aur neeche ka sheher, seedhi sadkein, pakki naali. (2) Bade snanagar aur paani '
     'ki vyavastha (Mohenjodaro, Dholavira). (3) Srot: mitti-dhatu ki cheezein, mohare, khilone. (4) Kaam: '
     'kheti, dhoein, machhli pakadna, dhatu ka kaam aur vyapaar. (5) Ant me likho: yahe sabse purani nagar-'
     'sabhyata thi.'),
    ('warn', 'Galti: Sindhu Ghati sabhyata ko "aaj ki Pakistan ki sabhyata" kehna - ye poore Bharat-Pakistan '
             'kshetra ki sajha virasat hai. Aur ye samay Egypt/Mesopotamia jitna hi purana hai, isliye ise '
             '"purani" likho, "sabse purani duniya me" nahi.'),
    ('note', 'Yaad rakho: "civilisation" shabd "civil" se bana hai, jiska matlab hai "nagrik" - sheher me '
             'rehne wala. Isliye sheher, likhawat aur vyapaar sabhyata ke nishaan hote hain.'),
    ('quiz', 'Sindhu Ghati sabhyata ko Harappa sabhyata kyun kehte hain?', 'Kyunki sabse pehle Harappa naam '
            'ki jagah mili thi.'),
    ('quiz', 'Dholavira kis rajya me hai aur wahan kya khaas tha?', 'Gujarat; paani bachane ki vyavastha '
            'aur bade jalasthaan.'),
    ('try', 'Seal banake bhejo', 'Mitti ya aate ki clay se ek chhota seal banao - usme koi jaanwar ya '
            'chinh khodo. Isse tumne wo kala samjhi jo Sindhu Ghati ke log ghayal karne ke liye istemal '
            'karte the. Neeche 3 line likho - unki mohar se hum kya jaan paate hain.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Sindhu Ghati sabhyata kitni purani hai?', 'Lagbhag 2500 BC se 1900 BC tak.'),
        ('Sindhu Ghati ke chaar bade shehron ke naam likho.', 'Harappa, Mohenjodaro, Dholavira aur Lothal '
         '(ya Kalibangan).'),
        ('Lothal kya ke liye mashhoor tha?', 'Bandargah (dockyard) - samudri vyapaar ke liye.'),
        ('Unki naali-vyavastha se kya pata chalta hai?', 'Log swachhta aur niyamon ka dhyan rakhte the; '
         'shasan mazboot tha.'),
        ('Wahan ke log kya ugaate the?', 'Gehun, jau, chana, kapas aur til.'),
        ('Sindhu Ghati ke sheher viran kyun ho gaye?', 'Iske kaaran saaf nahi - nadi ka raasta badalna, '
         'sookha ya baadh/bimaari maane jaate hain.'),
    ]),
    ('ex', 'Aur abhyas: sabhyata aur jeevan', [
        ('Seal (mohar) kya thi aur kahan kaam aati thi?', 'Chhota patthar/mitti ka tukda jispar chinh khuda '
         'hota tha; vyapaar me saamaan par lagane ke liye.'),
        ('Mohenjodaro me "Great Bath" kya hota tha?', 'Bada snanagar - dharmik ya samudayik snan ke liye.'),
        ('Harappa ke go-down kya batate hain?', 'Anaj ikattha karke rakhne ki vyavastha - vyapaar aur '
         'suraksha ke liye.'),
        ('Sindhu Ghati ki kala ke do udaharan likho.', 'Murtiyan aur gehne (ya khilone, seals).'),
        ('Unki sabhyata aaj ki sabhyata se kaise milti hai?', 'Nagar-yojana, naali aur sadkein - aaj bhi sheher '
         'isi tarah bante hain.'),
        ('Ek line likho: sabhyata ke teen nishaan.', 'Sheher, likhawat aur vyapaar.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 7: India's Cultural Roots
# --------------------------------------------------------------------------
DEEP[(6, 'sst', 'ch07-indias-cultural-roots')] = [
    ('h2', '1. Sanskritik jadein kya hain?'),
    ('p', 'Bharat ki sanskritik jadein bahut gehri hain. Generations se log yahan sikhate, gaate, poojte aur '
          'ek doosre ke saath rehte aaye hain - inhi vichaaron se humari sanskriti bani, jise "parampara" '
          'ya "virasat" kehte hain.'),
    ('p', 'Sabse purani jaankari Vedon me hai - Rigveda, Samaveda, Yajurveda aur Atharvaveda. Ye duniya ki '
          'sabse purani chand-baddh rachnayein maani jaati hain. Ved bhaajan, prarthana aur jeevan ke niyam '
          'sikhate hain.'),
    ('h2', '2. Sanskriti ke stambh'),
    ('tbl', ['Stambh', 'Kya hai', 'Kya sikhata hai'],
     [['Ved', 'chaar purani rachnayein (Rig, Sama, Yajur, Atharva)', 'gyaan, prarthana, jeevan ke niyam'],
      ['Upanishad', 'Vedon ka gehra arth', 'aatma, satya aur dhyan'],
      ['Purana', 'purani kathayein', 'dharm, kartavya aur bhakti'],
      ['Ramayan', 'Valmiki ki rachna', 'maryada, satya aur kartavya'],
      ['Mahabharat', 'Ved Vyas ki rachna, Geeta samet', 'karm, dharm aur nyay'],
      ['Geeta', 'Krishna ka updesh Arjun ko', 'karm karo, phal ki chinta mat karo']]),
    ('p', 'Bharat me alag-alag dharmon ka janm hua ya wo yahan aaye - Hindu, Bauddh, Jain, Sikh, Islam aur '
          'Isai. Sabhi ne yahan ke jeevan me apna yogdan diya: karuna, seva, satya, aadar aur ekta ke '
          'vichaar.'),
    ('h2', '3. Kala, tyohaar aur jeevan'),
    ('p', 'Humari sanskriti kala me dikhti hai - nritya, sangeet, chitrakala, shilp aur veshbhoosha me. '
          'Bharat me tyohaar har mausam me aate hain - Bihu, Pongal, Baisakhi, Diwali, Eid, Christmas - aur '
          'har tyohaar ke saath ek sandesh juda hota hai.'),
    ('p', 'Parakritik samman bhi humari parampara ka hissa hai: ped, nadi, pashu aur dhruv ko devta maana '
          'gaya hai. Isliye humari sanskriti zameen, paani aur jeev-jantu ke saath mel se rehna sikhaati '
          'hai.'),
    ('sol', 'Sawaal: Bharat ki sanskritik jadein kaun-kaun se stambhon par khadi hain?',
     '(1) Ved - gyaan aur prarthana. (2) Upanishad - gehra vichaar aur dhyan. (3) Puran aur mahakavya - '
     'kathayein aur kartavya. (4) Bhakti aur dharm-vichar - karuna, seva aur samanvay. (5) Kala aur tyohaar '
     '- nritya, sangeet, melon ka lok-jeevan. (6) Ant me likho: in sab ne milkar humari ekta aur pehchaan '
     'banayi.'),
    ('warn', 'Galti: ye likhna ki "sirf ek dharm ne humari sanskriti banayi". Bharat ki sanskriti anek '
             'dhaaraon ka sangam hai - sab aaye aur sabne mil kar ise rich kiya.'),
    ('note', 'Yaad rakho: Ved ko "Veda" ka matlab hai "gyaan" - ye shabd Sanskrit ke "vid" (janna) se aaya '
             'hai. Isliye Ved gyaan ke granth hain, kisi ek vyakti ki rachna nahi.'),
    ('quiz', 'Chaar Vedon ke naam likho.', 'Rigveda, Samaveda, Yajurveda, Atharvaveda.'),
    ('quiz', 'Mahabharat ke rachayita kaun mane jaate hain?', 'Ved Vyas.'),
    ('try', 'Meri parampara', 'Ghar ke kisi bade se poochho: aapke ghar me kaunsi parampara sabse purani '
            'hai? (jaise pooja, tyohaar, khana, kisi kaam ka tarika). Uske 5 line likho aur likho ki ye '
            'parampara kitni peedhi se chalti aa rahi hai.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Sabse purani jaankari kis granth me hai?', 'Vedon me - Rigveda sabse purana hai.'),
        ('Upanishad kya sikhate hain?', 'Aatma, satya aur dhyan ke baare me gehra vichaar.'),
        ('Ramayan aur Mahabharat ke rachayita kaun hain?', 'Ramayan - Valmiki; Mahabharat - Ved Vyas.'),
        ('Geeta ka updesh kya hai?', 'Karm karo, phal ki chinta mat karo; dharm ke raah par chalo.'),
        ('Bharat ki sanskriti me tyohaaron ka kya sthaan hai?', 'Har mausam me aate hain aur ek sandesh '
         '- khushi, prem, ekta - le kar aate hain.'),
        ('Parakritik samman humari parampara me kaise dikhta hai?', 'Ped, nadi, pashu aur dhruv ko pujna '
         'aur unki raksha karna.'),
    ]),
    ('ex', 'Aur abhyas: virasat aur hum', [
        ('Ek mahakavya ka naam aur uska sandesh likho.', 'Mahabharat - dharm aur nyay ka sandesh.'),
        ('Ek tyohaar jo kheti se juda hai likho.', 'Baisakhi / Pongal / Bihu / Onam.'),
        ('Nritya ke do prakar likho.', 'Shastriya (jaise Bharatanatyam) aur lok (jaise Bhangra, Garba).'),
        ('Ved aur Upanishad me ek farak likho.', 'Ved me prarthana aur niyam hain; Upanishad me unka gehra '
         'vichaar.'),
        ('Ek sangeet ka prakar likho.', 'Shastriya sangeet ya lok sangeet (jaise dhrupad, kajri).'),
        ('Ek line likho: sanskriti bachane ke liye hum kya kar sakte hain?', 'Bhasha, kala, tyohaar aur '
         'purani kitabon ko jaan kar unhe aage badhana.'),
    ]),
]

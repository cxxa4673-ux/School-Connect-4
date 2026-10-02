#!/usr/bin/env python3
"""
deep_9_science_2.py - Class 9 Science, chapters 6-9.

Forces and laws of motion, work-energy-power, atomic structure, and atoms
and molecules (mole concept). Full textbook depth, Hinglish style.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 6: Forces and Laws of Motion
# --------------------------------------------------------------------------
DEEP[(9, 'science', 'ch06-forces-motion')] = [
    ('h2', '1. Bal (force) aur uske prakar'),
    ('p', 'Bal (force) dhakka ya khinchav hai - iska SI unit newton (N) hai, aur yahi gati ki '
          'disha ya chaal badal sakta hai. Bal se cheez ruk sakti hai, chal sakti hai, tez-dheemi '
          'ho sakti hai ya mud sakti hai. Bal ka ek aur asar bhi hota hai - cheez ka aakar badal '
          'jaana (gol dabbe ko dabao to dab jaata hai). Jab ek cheez par kai bal lagte hain to '
          'unka parinaami (net) bal dekha jaata hai. Santulit (balanced) bal me parinaami zero '
          'hota hai - cheez apni gati nahi badalti; aurasantulit (unbalanced) bal gati badal '
          'deta hai. Bal bahut chhota (contact) ho sakta hai - jaise push karna, ya door se '
          '(dhoomt bal, chumbakiya bal, sthir vidyut bal).'),
    ('tbl', ['Bal ka prakar', 'Kaise lagta hai', 'Udaharan'],
     [['Push ya Pull (contact)', 'Seedha chhoo kar', 'Almari dhakna, rassi khinchna'],
      ['Dhoomt (friction)', 'Satehon ke beech', 'Gadi ka rukna, chalte samay gripp'],
      ['Chumbakiya', 'Door se, chumbak se', 'Lohe ki kil chumbak se chipakna'],
      ['Sthir vidyut', 'Door se, chutka se', 'Baalon ka balon ke saath udna'],
      ['Guruutv (gravity)', 'Door se, darti ki taraf', 'Fal ka ped se girna']]),
    ('h2', '2. Newton ke chalne ke teen niyam'),
    ('p', 'Newton ke teen niyam poori gati ke vigyan ki neev hain. Pehla niyam (jadata ka niyam): '
          'koi cheez apni chalta ya rukne ki avastha nahi badalti jab tak uspar parinaami bal na '
          'lage - bas me baithe yatri achanak rukne par aage jhukte hain kyunki unka sharir '
          'chalta rehna chahta hai. Doosra niyam: parinaami bal = dar x tvaran (F = ma); yani '
          'ek hi bal halki cheez me zyada tvaran paida karta hai. Teesra niyam: har kriya ka '
          'barabar aur viprit pratikriya hota hai - rakhi se ball phainkne par ball apni ungli '
          'par bhi bal lagati hai, aur rokat phainkne par badan peeche hota hai.'),
    ('tbl', ['Niyam', 'Kya kehta hai', 'Roz ka udaharan'],
     [['Pehla (jadata)', 'Bal na lage to gati nahi badalti', 'Bus rukne par yatri aage jhukta hai'],
      ['Dusra (F = ma)', 'Parinaami bal = dar x tvaran', 'Khaali thela aasani se, bhara thela mushkil se'],
      ['Teesra (kriya-pratikriya)', 'Har kriya ka barabar-viprit pratikriya', 'Chalna, nadi me naav chalana, rocket udna']]),
    ('h2', '3. Sanveg (momentum) aur uski suraksha'),
    ('p', 'Sanveg (momentum) = dar x veg (p = mv); iska SI unit kilogram metre per second '
          '(kg m/s) hai aur yahi cheez ki "chal ki matra" batata hai. Sanveg bhi vector hai. '
          'Sanveg sanrakshan ka niyam kehta hai: agar doosri cheezon se koi bahari bal na lage '
          'to kai cheezon ka kul sanveg badalta nahi - jaise gadi ki takkar me dono gadiyan '
          'milkar wahi kul sanveg rakhti hain, chahe alag-alag andaz me. Yahi niyam chalu '
          'vehicle ki suraksha ke liye kaam aata hai: safar ke samay seat belt aur helmet '
          'samay badhate hain, isliye sanveg badalne me zyada samay lagta hai aur sharir par '
          'kam bal lagta hai.'),
    ('tbl', ['Rashi', 'Formula', 'SI unit', 'Vector?'],
     [['Bal', 'F = ma', 'newton (N)', 'Haan'],
      ['Sanveg', 'p = mv', 'kg m/s', 'Haan'],
      ['Tvaran', '(v - u) / t', 'm/s2', 'Haan'],
      ['Dar', 'm', 'kilogram', 'Nahi']]),
    ('sol', 'Sawaal: Ek 1200 kg ki car 5 s me 0 se 20 m/s ki chaal pakadti hai. (a) Tvaran '
            '(b) parinaami bal (c) car ka badla sanveg nikaalo.',
     '(1) Diya hua: m = 1200 kg, u = 0, v = 20 m/s, t = 5 s. (2) Tvaran a = (v - u)/t = '
     '(20 - 0)/5 = 4 m/s2. (3) Parinaami bal F = ma = 1200 x 4 = 4800 N (engine ki taraf). '
     '(4) Sanveg me badlav = m(v - u) = 1200 x 20 = 24000 kg m/s. (5) Jaanch karo: F = '
     'sanveg me badlav / samay = 24000 / 5 = 4800 N - dono tarike se ek hi jawab.'),
    ('warn', 'Galti: bal aur sanveg ko ek hi samajhna. Bal se gati badalti hai (F = ma), par '
             'sanveg gati ki matra hai (p = mv). Aur dhyan do: Newton ka teesra niyam kehta hai '
             'ki kriya-pratikriya barabar hain, par woh ek hi cheez par nahi lagte - isliye '
             'kabhi bhi ek doosre ko "cancel" nahi karte.'),
    ('note', 'Yaad rakho: 1 N woh bal hai jo 1 kg ki cheez me 1 m/s2 ka tvaran paida kare. '
             'Jadata (inertia) kisi cheez ke chalne-rukne ki zid hai; bhare thele ko zyada bal '
             'chahiye kyunki uski jadata zyada hai. Safety belt aur helmet dono sanveg badalne '
             'ka samay badha kar sharir par bal kam karte hain.'),
    ('quiz', 'F = ma kis niyam se aata hai?', 'Newton ke doosre niyam se.'),
    ('quiz', 'Ek hi bal halki aur bhari cheez par - kis me zyada tvaran?', 'Halki cheez me - kyunki F = ma.'),
    ('try', 'Jadata ka test', 'Ek glass me paani bhara rakho aur uspar ek mazboot card rakho. '
            'Card par ek sikka rakho aur card ko ungli se tez jhatka do. Kya hua? Sikka kyun '
            'glass me gira aur bahar nahi gaya? Ek line me kaaran likho.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Bal ka SI unit aur uski paribhasha likho.', 'Newton (N) - 1 kg dar ko 1 m/s2 ka tvaran dene wala bal.'),
        ('Newton ke teen niyam likho.', 'Jadata; F = ma; kriya-pratikriya barabar aur viprit.'),
        ('Sanveg ka formula aur unit?', 'p = mv; unit kg m/s.'),
        ('Sanveg sanrakshan ka niyam kya kehta hai?', 'Bahari bal na hone par kul sanveg nahi badalta.'),
        ('Santulit bal ka gati par kya asar?', 'Parinaami zero, isliye gati nahi badalti - cheez wahi chaal ya rukawat rakh ti hai.'),
        ('Rokt (rocket) kis niyam se udta hai?', 'Teesre niyam se - gais niche, rokat oopar.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('10 kg ki cheez par 20 N bal - tvaran?', 'a = F/m = 20/10 = 2 m/s2.'),
        ('Jadata kya hai?', 'Gati ki avastha na badalne ki "zid" - jitni dar zyada, utni jadata zyada.'),
        ('Gadi rukne par yatri aage kyun jhukta hai?', 'Jadata ke karan - sharir aage ki gati rakhta hai.'),
        ('Seat belt sanveg se kaise bachata hai?', 'Sanveg badalne ka samay badha deta hai, isliye sharir par bal kam lagta hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 7: Work, Energy and Power
# --------------------------------------------------------------------------
DEEP[(9, 'science', 'ch07-work-energy')] = [
    ('h2', '1. Kaam, oorja aur shakti - teen pahechaan'),
    ('p', 'Kaam (work) tab hota hai jab bal se cheez bal ki disha me hile - W = F x s. Agar chaab '
          '(cheez) hilte hi nahi, to kitna bhi paseena bahao, vigyan ke hisaab se kaam zero hai; '
          'almari dhak kar bhi na hile to kaam = 0. Oorja (energy) kaam karne ki kshamta hai - '
          'yeh na banti hai na nasht hoti hai, sirf ek roop se doosre roop me badalti hai. '
          'Oorja ka SI unit joule (J) hai (1 J = 1 N x 1 m). Shakti (power) = kaam / samay - yani '
          'kaam kitni tezi se hua. Iska unit watt (W) hai: 1 W = 1 J/s. 1 kilowatt (kW) = 1000 W '
          'aur bijli ka 1 unit (kWh) = 3.6 x 10^6 J hota hai.'),
    ('tbl', ['Rashi', 'Formula', 'SI unit', 'Khaas baat'],
     [['Kaam', 'W = F x s', 'joule (J)', 'Bal ki disha me halna zaroori'],
      ['Oorja', 'kaam karne ki kshamta', 'joule (J)', 'Roop badalti hai, nasht nahi hoti'],
      ['Shakti', 'P = W / t', 'watt (W)', 'Kaam ki raftaar'],
      ['Rinaatm kaam', 'W negative', 'joule (J)', 'Bal aur chal viprit disha me']]),
    ('h2', '2. Gati aur sthiti ki oorja'),
    ('p', 'Gati ki oorja (kinetic energy) chalte cheez me hoti hai: KE = (1/2)mv^2. Isliye '
          'chaal doguni karne par gati-oorja chaar guna badh jaati hai - isi karan tez chalne '
          'wale wahan par bada dhamaka karte hain. Sthiti ki oorja (potential energy) oopsar '
          'hone par milti hai: PE = mgh (dar x guruutv x unchai). Jab ped se fal girta hai to '
          'PE ghatti hai aur KE badhti hai - kul oorja lagbhag ek hi rehti hai (gharshan ke '
          'karan thoda kam ho sakta hai). Isi ko oorja sanrakshan ka niyam kehte hain: oorja '
          'na banti hai na nasht hoti hai, sirf roop badalati hai.'),
    ('tbl', ['Oorja ka roop', 'Formula', 'Udaharan'],
     [['Gati oorja (KE)', '(1/2)mv^2', 'Chalti ball, hawa, bhagta khiladi'],
      ['Sthiti oorja (PE)', 'mgh', 'Unchi jagah rakhi cheez, bandh jhula'],
      ['Rasayanik oorja', 'bhandar', 'Khana, battery, petrol'],
      ['Prakaash oorja', '-', 'Sooraj, bulb'],
      ['Dhwani oorja', '-', 'Bolna, sangeet, horn']]),
    ('h2', '3. Shakti aur vyavasayik unit'),
    ('p', 'Shakti se pata chalta hai kaam kitni tezi se hua. Ek hi kaam tez karne wala zyada '
          'shaktiwale kehlate hain - jaise 100 J ka kaam 1 second me karne wale ki shakti 100 W '
          'hai, aur wahi kaam 10 second me karne wale ki 10 W. Gharelu vidyut upkaran par '
          'shakti watt me likhi hoti hai - bulb 60 W, pankha 75 W. Bijli ka bill kilowatt-hour '
          '(kWh) se banta hai: 1 kWh = 1 unit. Bijli ke upkaran ki khamata uski shakti (watt) x '
          'samay (ghante) = watthour hoti hai - 1000 watthour = 1 unit.'),
    ('tbl', ['Rashi', 'Naap', 'Formula', 'Udaharan'],
     [['Kaam', 'joule (J)', 'W = F s', '100 N x 5 m = 500 J'],
      ['Shakti', 'watt (W)', 'P = W / t', '60 W ka bulb'],
      ['Vidyut oorja', 'kWh (unit)', 'P (kW) x samay (h)', '1 kW x 1 h = 1 unit'],
      ['Ek unit', '3.6 x 10^6 J', '-', 'Bijli ka bill ka aadhaar']]),
    ('sol', 'Sawaal: 50 kg ka ladka 10 second me 20 seedhiyan (har seedhi 0.2 m) chadhta hai. '
            '(a) Kaam (b) Shakti nikaalo. (g = 10 m/s2)',
     '(1) Kul unchai h = 20 x 0.2 = 4 m. (2) Kaam W = mgh = 50 x 10 x 4 = 2000 J. (3) Shakti '
     'P = W / t = 2000 / 10 = 200 W. (4) Ispar swaal: agar wahi ladka 5 second me chadhe to '
     'kaam wahi 2000 J rahega, par shakti 400 W ho jaayegi - kaam se zyada shakti, kyunki '
     'kaam tezi se hua. (5) Parinaam: shakti kaam ki "speed" batati hai, kaam ki matra nahi.'),
    ('warn', 'Galti: kaam ke formula me bal aur halne ki disha ka rishta bhool jaana. Agar '
             'disha ulat ho (jaise gharshan chal ke viprit), to kaam rinaatm hota hai. Aur '
             'formula me lambai ko hamesha metre me aur dar ko kilogram me badlo - warna joule '
             'ki jagah galat unit me jawab aayega.'),
    ('note', 'Yaad rakho: KE me chaal ka varga aata hai, isliye chaal 2 guna karne par oorja 4 '
             'guna; isi liye gadiyan tez chalne par rokna mushkil aur khatarnak hota hai. Fal '
             'girne me PE ghatti hai aur KE badhti hai - kul oorja ka hisaab hamesha ek hi '
             'rehta hai.'),
    ('quiz', 'Kaam ka SI unit?', 'joule (J) - 1 N x 1 m.'),
    ('quiz', 'Chaal doguni karne par KE kitni?', 'Chaar guna - kyunki KE me v^2 aata hai.'),
    ('try', 'Sikke ka kaam, ghar ka bill', 'Ghar me ek bulb ki shakti (watt) likho. Maan lo '
            'woh din me 6 ghante chalta hai - 7 din ka kWh nikaalo. Ab bijli ke rate (per '
            'unit) se hafta ka kharcha nikaalo. Teen ghar ke bulb compare karo aur likho - '
            'kaunse ghar me oorja bach rahi hai.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Kaam ki paribhasha aur formula likho.', 'Bal se bal ki disha me halne par hota hai: W = F x s.'),
        ('KE aur PE ke formula likho.', 'KE = (1/2)mv^2; PE = mgh.'),
        ('Oorja sanrakshan ka niyam kya hai?', 'Oorja na banti na nasht hoti; sirf roop badalti hai.'),
        ('Shakti ka SI unit aur ek unit?', 'watt (W); bijli ka 1 unit = 1 kWh.'),
        ('1 kWh kitne joule?', '3.6 x 10^6 J.'),
        ('Rinaatm kaam ka udaharan?', 'Gharshan - bal chal ke viprit lagta hai, isliye kaam negative hota hai.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('10 kg ki cheez 5 m ucchi utar do - kaam?', 'W = mgh = 10 x 10 x 5 = 500 J (g = 10 le kar).'),
        ('500 J ka kaam 10 s me - shakti?', 'P = 500/10 = 50 W.'),
        ('60 W bulb 5 ghante - kitne unit?', '60 W x 5 h = 300 Wh = 0.3 kWh = 0.3 unit.'),
        ('Kaam karne wale ke paseena ka aur vigyan ke kaam me antar?', 'Vigyan me kaam = bal x chal ki disha; rukte-bhaari kaam ka natija zero.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 8: Atomic Structure
# --------------------------------------------------------------------------
DEEP[(9, 'science', 'ch08-atomic-structure')] = [
    ('h2', '1. Atom ke kan aur unke khojak'),
    ('p', 'Atom padarth ki sabse chhoti ikai hai jo rasayanik abhikriya me bhaag leti hai. Atom '
          'ke andar teen mool kan hote hain: electron (rinaatm chutka, bahut halka), proton '
          '(dhanatm chutka, electron se 1837 guna bhaari) aur neutron (udasin - koi chutka nahi, '
          'bhaari). Electron ki khoj J. J. Thomson ne, proton ki E. Goldstein ne aur neutron ki '
          'James Chadwick ne ki. Nucleus me proton aur neutron hote hain (unhe nukliyon kehte '
          'hain), aur electron bahar harek chaar (shell) me ghoomte hain - atom ka zyadatar '
          'khaali sthan hai.'),
    ('tbl', ['Kan', 'Chutka', 'Dar (proton ke mukaable)', 'Khojak'],
     [['Electron (e-)', '-1', '1/1837', 'J. J. Thomson'],
      ['Proton (p+)', '+1', '1', 'E. Goldstein'],
      ['Neutron (n0)', '0 (udasin)', 'lagbhag 1', 'James Chadwick'],
      ['Nukliyon', '-', 'proton + neutron', 'Nucleus ke andar']]),
    ('h2', '2. Atom model - Thomson se Bohr tak'),
    ('p', 'Atom ka pehla prastaav Thomson ne diya - "kishmish ki pudding" model, jisme dhanatm '
          'gola me electron dhase the. Rutherford ne sona ki patli parat par alpha-kan girane ka '
          'prayog kiya: kuchh kan seedha nikal gaye, kuchh bade konno par mudne - isse pata '
          'chala ki atom ke kendra me bahut chhota aur bhara nucleus hai, aur bahar zyadatar '
          'khaali jagah. Rutherford ka model yeh nahi bata paaya ki electron nucleus me gir '
          'jaate hain kyunki ghoomte electron ki oorja ghatni chahiye. Isliye Neils Bohr ne '
          'kaha - electron sirf kuchh nishchit chaaron (shells) me hi ghoomte hain aur unke '
          'chakkar lagane me oorja nahi ghati; ek chaar se doosri me jaane par oorja leni ya '
          'deni padti hai.'),
    ('tbl', ['Model', 'Vaigyanik', 'Khaas baat', 'Kamzori'],
     [['Pudding model', 'J. J. Thomson', 'Dhanatm gola + electron dhase', 'Kendra ka pata nahi'],
      ['Nuclear model', 'Ernest Rutherford', 'Chhota bhara nucleus, bahar khaali jagah', 'Electron ke girne ka jawab nahi'],
      ['Shell model', 'Neils Bohr', 'Electron nishchit chaaron me, oorja chhoot me', 'Bade atom me chhote-kamzor']]),
    ('h2', '3. Paramanu sankhya, dar sankhya aur samsthani'),
    ('p', 'Kisi element ki pehchaan uske proton ki sankhya se hoti hai - ise paramanu sankhya '
          '(atomic number, Z) kehte hain. Nucleus me proton + neutron ka jod dar sankhya '
          '(mass number, A) kehlata hai; electron aur proton barabar hone se atom udasin hota '
          'hai. Ek hi element ke atom jinme neutron ki sankhya alag ho, unhe samsthani (isotopes) '
          'kehte hain - jaise hydrogen ke teen: protium (0 neutron), deuterium (1) aur tritium '
          '(2); aur carbon-12, carbon-14. Alag-alag element ke atom jinme dar sankhya ek ho, '
          'unhe samdar (isobars) kehte hain - jaise argon aur calcium (dono 40). Vidyut '
          'sanyojakta (valency) = sabse bahar wale chaar (valence) me kitne electron hain; '
          'atom paas ke noble gas jaisa banna chahta hai.'),
    ('tbl', ['Pad', 'Matlab', 'Udaharan'],
     [['Paramanu sankhya (Z)', 'Proton = electron', 'Sodium Z = 11 (2, 8, 1)'],
      ['Dar sankhya (A)', 'Proton + neutron', 'Sodium A = 23 (11 + 12)'],
      ['Samsthani', 'Same Z, alag neutron', 'Carbon-12 aur carbon-14; chlorine-35, 37'],
      ['Samdar', 'Same A, alag element', 'Argon-40 aur Calcium-40'],
      ['Sanyojakta', 'Bahar wale electron', 'Sodium 1, Oxygen 2, Carbon 4']]),
    ('sol', 'Sawaal: Ek atom me proton 17, neutron 18 aur electron 17 hain. (a) Paramanu sankhya '
            '(b) Dar sankhya (c) Electron ka vitaran (d) Sanyojakta likho.',
     '(1) Z = proton = 17, isliye element chlorine (Cl) hai. (2) A = proton + neutron = 17 + '
     '18 = 35. (3) Electron bhi 17, isliye udasin atom hai. (4) Vitaran: pehla chaar 2, doosra '
     '8, teesra 7 - yani 2, 8, 7 (chlorine). (5) Bahar wale chaar me 7 electron hain, isliye '
     'sanyojakta = 1 (8 me se ek kam).'),
    ('warn', 'Galti: paramanu sankhya aur dar sankhya ko ulat dena. Z = proton (aur udasin atom '
             'me electron bhi), A = proton + neutron. Aur yeh maan lena ki atom me sirf nucleus '
             'ka bhaar hai par electron ka koi kaam nahi - rasayanik abhikriya me sirf bahar '
             'wale electron (valence) hi bhaag lete hain, isliye unhi se sanyojakta tay hoti hai.'),
    ('note', 'Yaad rakho: samsthani ke rasayanik gun ek jaise hote hain (electron barabar) par '
             'bhaar alag - carbon-14 ka upyog purani cheezon ki umra jaanne me hota hai. '
             'Chlorine ke do samsthani (35 aur 37) mil kar ausat 35.5 banate hain, isliye '
             'periodic table me uska bhaar 35.5 likha milta hai.'),
    ('quiz', 'Nucleus me kaunse kan hote hain?', 'Proton aur neutron (nukliyon).'),
    ('quiz', 'Samsthani kise kehte hain?', 'Ek hi element ke atom jinme neutron alag - dar sankhya alag.'),
    ('try', 'Atom ka chart', 'Hydrogen, helium, carbon aur sodium ke atom ka chart banao - '
            'proton, neutron, electron likho aur electron ka vitaran (jaise 2, 8, 1) dikhao. '
            'Har atom ki sanyojakta bhi likho. Char atom ke naam aur sanket bhi likho.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Electron, proton aur neutron ke chutka aur dar likho.', 'e- = -1, 1/1837; p+ = +1, 1; n0 = 0, lagbhag 1 (proton ke).'),
        ('Rutherford ke prayog se kya pata chala?', 'Nucleus chhota aur bhara hai; atom me bahut khaali jagah.'),
        ('Bohr ka model Rutherford se kaise aage tha?', 'Electron nishchit chaaron me ghoomte hain - oorja chhoot me; girne ka sawaal hal hua.'),
        ('Paramanu sankhya 11 wala element kaunsa?', 'Sodium (Na) - vitaran 2, 8, 1.'),
        ('Samdar (isobar) ka udaharan?', 'Argon-40 aur Calcium-40 (ek hi dar sankhya, alag element).'),
        ('Valence electron kya hote hain?', 'Sabse bahar wale chaar ke electron - rasayanik gun tay karte hain.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Atom udasin kab hota hai?', 'Jab electron aur proton ki sankhya barabar ho.'),
        ('Nucleus ka kul chutka kaise nikaaloge?', 'Proton ka chutka + neutron ka chutka = (Z x +1) + (n x 0) = Z.'),
        ('Carbon-12 aur carbon-14 me kitne neutron?', '6 aur 8 (proton 6 dono me).'),
        ('Neutron udasin kyun kehlata hai?', 'Uska koi vidyut chutka nahi hota.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 9: Atoms and Molecules
# --------------------------------------------------------------------------
DEEP[(9, 'science', 'ch09-atomic-matter')] = [
    ('h2', '1. Rasayanik sanyojan ke niyam'),
    ('p', 'Rasayanik abhikriya me padarth kahan se aate hain aur kahan jaate hain - iske do '
          'bade niyam hain. (1) Dar sanrakshan ka niyam (Lavoisier): abhikriya me na dar banti '
          'hai na nasht hoti hai; kriya-kand ka kul dar = utpad ka kul dar. (2) Nischit anupat '
          'ka niyam (Proust): ek hi compound me ghatak hamesha ek hi dar-anupat me milte hain - '
          'paani me hydrogen aur oxygen 1:8 ke dar se. Isliye rasayanik samikaran ko santulit '
          'karna padta hai - dono taraf har element ke atom barabar hone chahiye. Jaise 2H2 + O2 '
          '-> 2H2O me char hydrogen aur do oxygen dono taraf hain.'),
    ('tbl', ['Niyam', 'Kya kehta hai', 'Udaharan'],
     [['Dar sanrakshan', 'Kul dar abhikriya se pehle = baad', '12 g carbon + 32 g oxygen = 44 g CO2 (lagbhag)'],
      ['Nischit anupat', 'Ek compound me ghatak ka anupat fixed', 'Paani me H:O = 1:8 (dar se)'],
      ['Gunatmak anupat', 'Do element kai compound banate hain to anupat chhote purnank hote hain', 'CO me 3:4, CO2 me 3:8 (carbon:oxygen)']]),
    ('h2', '2. Atom, molecule, ion aur raasayanik sutra'),
    ('p', 'Molecule do ya zyada atom ka samooh hai jo rasayanik bandhan se juda hota hai - uske '
          'ghatak atom ki paramanu sankhya uske rasayanik sutra me chhoti-sankhya (subscript) se '
          'likhi jaati hai, jaise H2O. Atom ki tarah molecule bhi mil kar padarth banata hai; '
          'ek-atmiya (monoatomic) molecule: helium (He), neon (Ne); dviatmiya: H2, O2, N2, Cl2; '
          'bahuatmiya: O3 (ozone), P4, S8. Ion woh kan hai jisme electron ki sankhya badal kar '
          'vidyut chutka aa jaata hai - dhanatm (cation, jaise Na+) aur rinaatm (anion, jaise '
          'Cl-). Inhi se aaynik yoga (ionic compound) jaise NaCl (khada namak) banta hai, '
          'jinme dhanatm-rinaatm ion ka aakarshan hota hai.'),
    ('tbl', ['Shabd', 'Matlab', 'Udaharan'],
     [['Atom', 'Element ki sabse chhoti ikai', 'Na, C, He'],
      ['Molecular atom', 'Ek hi tarah ke 2+ atom', 'O2, N2, O3, P4'],
      ['Yaugik molecule', 'Alag element ke atom', 'H2O, CO2, NaCl'],
      ['Ion (cation)', 'Electron kho kar dhanatm', 'Na+, Ca2+'],
      ['Ion (anion)', 'Electron paa kar rinaatm', 'Cl-, O2-']]),
    ('h2', '3. Mole sankalp aur molar dar'),
    ('p', 'Atom itne chhote hain ki ginti me kaam nahi chalta, isliye rasayan me mole ka '
          'sankalp aata hai. Ek mole = 6.022 x 10^23 kan (Avogadro sanakhya, NA) - jitne 12 g '
          'carbon-12 me atom hote hain. Kisi padarth ke ek mole ka dar uske gram-anu-dar '
          '(molar mass) ke barabar hota hai; jaise paani ka molar dar 18 g/mol (H 1+1+O 16). '
          'Sankhya se mole nikalne ka formula: mole = diya hua dar / molar dar. Molar dar se '
          'sankhya: 1 mole O2 = 6.022 x 10^23 molecule = 32 g. Bade udaharan bhi aasan ho jaate '
          'hain: 36 g paani = 2 mole paani = 2 x 6.022 x 10^23 molecule.'),
    ('tbl', ['Padarth', 'Sutra', 'Molar dar (g/mol)', '1 mole me'],
     [['Paani', 'H2O', '18', '6.022 x 10^23 molecule'],
      ['Carbon dioxide', 'CO2', '44', '6.022 x 10^23 molecule'],
      ['Oxygen gas', 'O2', '32', '6.022 x 10^23 molecule'],
      ['Namak (khada)', 'NaCl', '58.5', '6.022 x 10^23 sutra ikai'],
      ['Hydrogen gas', 'H2', '2', '6.022 x 10^23 molecule']]),
    ('sol', 'Sawaal: 11 g carbon dioxide (CO2) me kitne mole aur kitne molecule hote hain? '
            '(C = 12, O = 16)',
     '(1) CO2 ka molar dar = 12 + (2 x 16) = 44 g/mol. (2) Mole = diya dar / molar dar = 11/44 '
     '= 0.25 mole. (3) Molecule = mole x Avogadro sanakhya = 0.25 x 6.022 x 10^23 = 1.5055 x '
     '10^23 molecule. (4) Isi tarah is 11 g me carbon ke atom = 0.25 x 6.022 x 10^23 = 1.5055 x '
     '10^23 aur oxygen ke atom dugne = 3.011 x 10^23 honge. (5) Jaanch karo: 0.25 mole x 44 g = '
     '11 g - dar ka hisaab milta hai.'),
    ('warn', 'Galti: rasayanik sutra ki chhoti-sankhya (subscript) ko guna karna bhool jaana. '
             'H2O me oxygen sirf 1 hai, H2 me 2 hydrogen; CO2 me 2 oxygen. Mole ke sawaalon me '
             'molar dar hamesha g/mol me likho aur dar ko gram me - warna 1000 guna ka galat '
             'jawab aayega. Ion ke sutra me chutka (charge) likhna bhoolna bhi aam galti hai.'),
    ('note', 'Yaad rakho: 1 mole = 6.022 x 10^23 (Avogadro sanakhya). 22.4 litre kisi bhi gas '
             'ka volume S.T.P. par 1 mole hota hai. Dar sanrakshan ka niyam hi samikaran '
             'santulan (balancing) ka aadhaar hai - isi liye samikaran ke dono taraf har atom '
             'ki ginti barabar ki jaati hai.'),
    ('quiz', 'Avogadro sanakhya ki value?', '6.022 x 10^23 kan/mole.'),
    ('quiz', '1 mole paani ka dar kitna?', '18 g (H 1+1 + O 16).'),
    ('try', 'Mole ka bazaar', 'Ghar ke paanch padarth chuno (namak, cheeni, aata, urad dal, '
            'chawal). Har ek ke 100 g alag thaili me lo aur label par molar dar aur uske 100 g '
            'me mole likho (jaise namak NaCl = 58.5 g/mol, 100 g = 1.71 mole). Class me label '
            'ke saath thaili dikhao.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Dar sanrakshan ka niyam kaunse vaigyanik ne diya?', 'Lavoisier - abhikriya me kul dar nahi badalta.'),
        ('Nischit anupat ka niyam ek line me likho.', 'Ek compound me ghatak hamesha ek hi dar-anupat me milte hain.'),
        ('22.4 litre gas S.T.P. par kitne mole?', '1 mole.'),
        ('NaCl me kaunse ion hote hain?', 'Na+ (cation) aur Cl- (anion).'),
        ('Molar dar ka matlab?', 'Padarth ke 1 mole ka dar gram me = formula mass in grams.'),
        ('Samikaran santulan kyun karte hain?', 'Har element ke atom dono taraf barabar karne ke liye.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('1 mole O2 ka dar?', '32 g (16 x 2).'),
        ('18 g paani me kitne mole?', '18/18 = 1 mole.'),
        ('Ozone ka sutra aur uske atom?', 'O3 - 3 oxygen atom ka molecule.'),
        ('Ion aur atom me ek farak?', 'Ion me electron ki sankhya badal jaati hai, isliye chutka hota hai.'),
    ]),
]

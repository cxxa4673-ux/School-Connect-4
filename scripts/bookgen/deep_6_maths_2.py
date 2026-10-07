#!/usr/bin/env python3
"""
deep_6_maths_2.py - Class 6 Maths (Ganita Prakash), chapter 6-10.

Perimeter-area, bhinn (fractions), construction, symmetry aur integers ka
poora explanation - har chapter me sutra, solved example, galti-box, FAQ aur
extra abhyas (jawab ke saath).
"""

DEEP = {}

# --------------------------------------------------------------------------
# Chapter 6: Perimeter and Area
# --------------------------------------------------------------------------
DEEP[(6, 'maths', 'ch06-perimeter-and-area')] = [
    ('h2', '1. Parimap (perimeter): chaaron taraf ka ghera'),
    ('p', 'Kisi bhi aakaar ke chaaron taraf ki seema (boundary) ki kul lambai ko parimap kehte hain. Jaise agar '
          'tum apne kamre ki deewar ke saath ek chakkar lagao, to tumne parimap jitni doori tay ki. Parimap '
          'ka maapak wahi hota hai jo lambai ka hota hai - cm, m ya km.'),
    ('p', 'Aayt (rectangle) me do lambai aur do chaudai hoti hain, isliye parimap = 2 x (lambai + chaudai). '
          'Varg (square) ki chaaron bhujaayein barabar hoti hain, isliye parimap = 4 x bhuja. Tribhuj '
          '(triangle) ka parimap = teenon bhujaon ka jod. Kisi bhi sam-bhuj (regular) aakaar ka parimap = ek '
          'bhuja ki lambai x bhujaon ki ginti.'),
    ('tbl', ['Aakaar', 'Parimap ka sutra', 'Udaharan (lambai, chaudai)'],
     [['Varg (square)', '4 x bhuja', 'Bhuja 5 cm -> 20 cm'],
      ['Aayt (rectangle)', '2 x (l + b)', 'l = 8, b = 3 -> 22 cm'],
      ['Tribhuj (triangle)', 'a + b + c', '3 + 4 + 5 -> 12 cm'],
      ['Sam-bhuj bhuj', 'bhuja x bhujaon ki ginti', 'Chhata (6 bhuja), 4 cm -> 24 cm']]),
    ('h2', '2. Kshetrafal (area): dhhaki hui jagah'),
    ('p', 'Kshetrafal batata hai ki koi aakaar kitni jagah ghera hua hai (dhhak leta hai). Iska maapak varg '
          'ikayi me hota hai - varg centimetre (cm^2), varg metre (m^2). 1 cm^2 ka matlab ek 1 cm x 1 cm ka '
          'chhota square.'),
    ('p', 'Aayt ka kshetrafal = lambai x chaudai. Varg ka kshetrafal = bhuja x bhuja. Isliye 8 cm x 3 cm ka '
          'aayt 24 cm^2 jagah gherta hai, aur 5 cm wale varg ka kshetrafal 25 cm^2 hai. Chhote-tedhe (gair-'
          'niyamit) aakaar ka kshetrafal varg kaagaz (graph paper) par ginti se nikalte hain - poore varg '
          'gino, aadhe varg gino aur jod do.'),
    ('h2', '3. Parimap aur kshetrafal ka rishta'),
    ('p', 'Ye do alag cheezein hain, par rishta bada mazedaar hai: same parimap wale aakaaron ka kshetrafal '
          'alag-alag ho sakta hai. Jaise 12 cm lamba taar le kar 3 x 3 ka varg banao (parimap 12 cm, '
          'kshetrafal 9 cm^2) ya 5 x 1 ka aayt banao (parimap 12 cm, kshetrafal 5 cm^2). Varg me kshetrafal '
          'sabse zyada milta hai!'),
    ('p', 'Isi tarah same kshetrafal wale aakaaron ka parimap alag ho sakta hai. Isliye kisaan ko khet '
          'majbooti se gherna hai to parimap chahiye (taar), aur khet me beej bona hai to kshetrafal chahiye '
          '(kitni mitti dhakegi). Sawaal dhyan se padho: "gherna/fence" likha ho to parimap, "dhakna/bichana" '
          'likha ho to kshetrafal.'),
    ('sol', 'Ek aaytakar bagiche ki lambai 15 m aur chaudai 10 m hai. Iske chaaron taraf 2 baar taar lagana '
            'hai. Kitna taar chahiye? Aur bagiche ka kshetrafal kitna hai?',
     '(1) Parimap = 2 x (15 + 10) = 2 x 25 = 50 m. (2) 2 baar taar = 2 x 50 = 100 m taar chahiye. '
     '(3) Kshetrafal = 15 x 10 = 150 m^2. (4) Dhyan do: taar ka jawaab "m" me hai aur jagah ka jawaab "m^2" '
     'me - dono maapak alag hain.'),
    ('eg', 'Ek vargakar kamre ki bhuja 6 m hai. Uske farsh par 50 cm x 50 cm ki kitni tile lagegi?',
     '(1) Farsh ka kshetrafal = 6 x 6 = 36 m^2. (2) Ek tile ka kshetrafal = 0.5 x 0.5 = 0.25 m^2 '
     '(50 cm = 0.5 m). (3) Tile = 36 / 0.25 = 144. (4) Jaanch: 144 tile x 2 = 288 aadhe-square tile, jo '
     '36 m^2 me 288 x 0.125 = 36 - sahi hai.'),
    ('warn', 'Sabse aam galti: parimap aur kshetrafal me confuse ho jaana, ya maapak bhool jaana. Parimap '
             'ka jawaab cm/m me hota hai aur kshetrafal ka jawaab cm^2/m^2 me. Aur ek hi sawaal me cm aur m '
             'milana mat - pehle dono ko same maapak me lao.'),
    ('note', 'Ek hi parimap ke saare aakaaron me varg ka kshetrafal sabse zyada hota hai. Isliye dhaaga '
             '(ya taar) se badi se badi jagah gherni ho to varg banao.'),
    ('quiz', '5 cm bhuja wale varg ka parimap aur kshetrafal batao.', 'Parimap 20 cm, kshetrafal 25 cm^2.'),
    ('quiz', 'Aayt ka kshetrafal nikalo: lambai 9 cm, chaudai 4 cm.', '9 x 4 = 36 cm^2.'),
    ('try', 'Taar se aakaar banao', 'Ek 24 cm ka dhaaga (ya moti taar) lo aur usse alag-alag aakaar banao - '
            'varg, lamba aayt, tribhuj jaisa. Har baar parimap same (24 cm) rahega, par kshetrafal badlega. '
            'Varg ka kshetrafal sabse zyada kyun hai - socho aur likho.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Aayt ka parimap ka sutra likho.', 'Parimap = 2 x (lambai + chaudai).'),
        ('12 cm lambai aur 5 cm chaudai wale aayt ka kshetrafal nikalo.', '12 x 5 = 60 cm^2.'),
        ('Ek varg ka parimap 36 cm hai - uski bhuja kitni hai?', '36 / 4 = 9 cm.'),
        ('Khet me beej bona hai - parimap ya kshetrafal chahiye?', 'Kshetrafal, kyunki poori jagah naapni '
         'hai.'),
        ('1 m^2 me kitne cm^2 hote hain?', '10,000 cm^2 (1 m = 100 cm, isliye 100 x 100).'),
        ('20 m ka taar 4 m x 6 m ke aayt ke liye poora hai?', 'Parimap = 2 x (4+6) = 20 m - theek exactly '
         'poora hai.'),
    ]),
    ('ex', 'Aur abhyas: naap aur gher', [
        ('Ek vargakar bagiche ki bhuja 9 m hai - taar 3 baar lagana hai, kitna taar chahiye?',
         'Parimap = 4 x 9 = 36 m; 3 baar = 108 m.'),
        ('Aayt ka kshetrafal 48 cm^2 hai aur lambai 8 cm - chaudai kitni hai?', '48 / 8 = 6 cm.'),
        ('Kya same kshetrafal wale aakaaron ka parimap same hota hai?', 'Nahi - 4 x 6 aayt aur 24 x 1 aayt '
         'ka kshetrafal same (24) par parimap alag (20 cm aur 50 cm).'),
        ('Ek kamre ke farsh ki lambai 5 m aur chaudai 4 m - chaaron taraf jhaalar (skirting) ki lambai?',
         'Parimap = 2 x (5+4) = 18 m.'),
        ('Varg ka kshetrafal 49 cm^2 hai - bhuja aur parimap nikalo.', 'Bhuja = 7 cm (7 x 7 = 49); parimap = '
         '4 x 7 = 28 cm.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 7: Fractions
# --------------------------------------------------------------------------
DEEP[(6, 'maths', 'ch07-fractions')] = [
    ('h2', '1. Bhinn (fraction) kya hai?'),
    ('p', 'Bhinn poori cheez ka ek ya zyada barabar hissa dikhaata hai. Ek roti ko 4 barabar hisson me kaato '
          'aur ek hissa lo - tumne 1/4 hissa liya. Bhinn me upar wali sankhya ansh (numerator) hoti hai aur '
          'neeche wali har (denominator); ansh batata hai kitne hisse liye aur har batata hai poora kitne '
          'hisson me bataa.'),
    ('p', 'Bhinn ka matlab bhaag (division) bhi hota hai: 3/4 = 3 / 4. Isliye 3 pizza ko 4 bachchon me barabar '
          'baantna ho to har ek ko 3/4 pizza milega.'),
    ('h2', '2. Bhinn ke prakar'),
    ('tbl', ['Prakar', 'Pehchaan', 'Udaharan'],
     [['Uchit (proper)', 'ansh har se chhota', '3/5, 7/9'],
      ['Auchit (improper)', 'ansh har ke barabar ya bada', '7/5, 9/4'],
      ['Mishrit (mixed)', 'poora number + uchit bhinn', '1 2/5, 3 1/4'],
      ['Tulya (equivalent)', 'alag likhe, barabar matlab', '1/2 = 2/4 = 4/8'],
      ['Sam-anupat', 'alag-alag par ek hi hissa', '2/3 aur 4/6']]),
    ('p', 'Tulya bhinn banane ke liye ansh aur har dono ko ek hi sankhya se guna (ya bhaag) karte hain: '
          '1/2 = (1x3)/(2x3) = 3/6. Isi tarah kisi bhinn ko sabse saral roop me laane ke liye dono ko unke '
          'M.S.G. (HCF) se bhaag dete hain: 12/18 = 12/6 / 18/6 = 2/3.'),
    ('h2', '3. Bhinn ki tulna'),
    ('p', 'Same har (denominator) wali bhinno me jiska ansh bada, wo badi: 3/7 < 5/7. Same ansh wali bhinno me '
          'chhota har badi bhinn deta hai: 1/3 > 1/5 (kyunki 3 hisson ki ek jagah 5 hisson ka ek hissa chhota '
          'hota hai).'),
    ('p', 'Alag har wali bhinno ki tulna ke liye dono ko same har me lao (LCM se): 2/3 aur 3/4 - LCM 12, '
          '2/3 = 8/12 aur 3/4 = 9/12; isliye 3/4 badi hai. Ek aur tarika: tirchha guna (cross multiply) - '
          '2 x 4 = 8 aur 3 x 3 = 9; jis taraf bada guna-phal aaye, wo bhinn badi.'),
    ('h2', '4. Bhinn ka jod aur ghatav'),
    ('p', 'Same har ho to sirf ansh jodte/ghatate hain aur har wahi rehta hai: 2/7 + 3/7 = 5/7. Alag har ho to '
          'pehle LCM se same har banao, phir jod: 1/2 + 1/3 -> LCM 6 -> 3/6 + 2/6 = 5/6. Mishrit bhinn ko '
          'pehle auchit bhinn me badal lo: 1 1/2 + 1/2 = 3/2 + 1/2 = 4/2 = 2.'),
    ('h2', '5. Bhinn ka hissa nikalna'),
    ('p', 'Kisi sankhya ka bhinn nikalne ke liye pehle usse har se bhaag do, phir ansh se guna karo: 60 ka 2/3 '
          '= (60 / 3) x 2 = 20 x 2 = 40. Ya seedha 60 x 2 / 3 = 40. Ye tarika dukaan ke discount, samay aur '
          'recipes - sab jagah kaam aata hai.'),
    ('sol', '2/3 + 1/4 nikalo aur sabse saral roop me likho.',
     '(1) Har 3 aur 4 ka LCM = 12. (2) 2/3 = (2x4)/(3x4) = 8/12. (3) 1/4 = (1x3)/(4x3) = 3/12. '
     '(4) Jod: 8/12 + 3/12 = 11/12. (5) 11 abhajya hai aur 12 ka guna-khand nahi, isliye yahi saral roop '
     'hai.'),
    ('eg', 'Ek class me 45 bachche hain. 2/5 bachche cricket khelte hain. Kitne bachche cricket khelte hain '
           'aur kitne nahi?',
     '(1) Cricket = 45 x 2/5 = (45/5) x 2 = 9 x 2 = 18 bachche. (2) Baaki = 45 - 18 = 27 bachche. '
     '(3) Check bhi kar lo: 27/45 = 3/5 aur 1 - 2/5 = 3/5 - sahi hai. (4) Isliye 27 bachche cricket nahi '
     'khelte.'),
    ('warn', 'Chaar sabse aam galtiyaan: (1) ansh aur har seedha jod dena - 1/2 + 1/3 ko 2/5 likhna galat hai; '
             '(2) denominator bhool kar sirf ansh jod dena; (3) bhinn ki tulna me sirf ansh dekhna (3/5 aur '
             '3/4 barabar nahi); (4) mishrit bhinn ko change kiye bina jodna.'),
    ('note', 'Bhinn <-> mishrit bhinn: 7/4 = 1 3/4 (7 me 4 ek baar chala, shesh 3, isliye 1 poora aur 3/4). '
             'Ulta: 2 1/3 = (2x3 + 1)/3 = 7/3.'),
    ('quiz', '1/2 aur 2/5 me kaun badi hai?', '1/2 = 5/10 aur 2/5 = 4/10, isliye 1/2 badi hai.'),
    ('quiz', '80 ka 3/4 kitna hoga?', '(80/4) x 3 = 20 x 3 = 60.'),
    ('try', 'Roti ka hisaab', 'Ek roti ya ek chocolate lo. Use 4 barabar hisson me kaato aur 1 hissa kha lo. '
            'Ab likho: kitna hissa bacha? Usi ko 8 hisson me kaat kar dekho ki 2 hisse (2/8) wahi 1/4 hai. '
            'Apne parivar ke saath 3 rotiyan 4 logon me barabar baanto - har ek ko kitna milega?'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('3/4 ka matlab ek vaakya me likho.', 'Poori cheez ke 4 barabar hisson me se 3 hisse.'),
        ('12/18 ka saral roop kya hai?', '2/3 (dono ko 6 se bhaag diya).'),
        ('Same har wali bhinno me badi kaun hoti hai?', 'Jiska ansh bada ho - jaise 5/9 > 2/9.'),
        ('1/3 + 1/6 nikalo.', '1/3 = 2/6, isliye 2/6 + 1/6 = 3/6 = 1/2.'),
        ('150 ka 2/5 kitna hoga?', '150 x 2/5 = 60.'),
        ('7/3 ko mishrit bhinn me badlo.', '2 1/3 (7 me 3 do baar chala, shesh 1).'),
    ]),
    ('ex', 'Aur abhyas: bhinn ka riyaaz', [
        ('5/6 - 1/3 nikalo.', '1/3 = 2/6; 5/6 - 2/6 = 3/6 = 1/2.'),
        ('Kya 4/6 aur 2/3 barabar hain?', 'Haan - 4/6 ko 2 se bhaag do to 2/3 milta hai.'),
        ('3/5 aur 5/8 me kaun badi hai?', '3/5 = 24/40 aur 5/8 = 25/40; isliye 5/8 badi hai.'),
        ('1 2/5 ko auchit bhinn me badlo.', '(1 x 5 + 2)/5 = 7/5.'),
        ('Ek ghante ka 1/4 kitne minute hota hai?', '60/4 = 15 minute.'),
        ('Aadhi raat ka 1/3 hissa gaya - kitna bacha?', '1 - 1/3 = 2/3 hissa bacha.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 8: Playing with Constructions
# --------------------------------------------------------------------------
DEEP[(6, 'maths', 'ch08-playing-with-constructions')] = [
    ('h2', '1. Rachna ke auzaar (construction tools)'),
    ('p', 'Rachna (construction) ka matlab hai auzaar se saaf aakaar banana - naap kar, dravya se. Auzaar: '
          '(1) paimana (ruler/scale) - rekha aur lambai ke liye; (2) parikar (compass) - circle aur barabar '
          'doori ke liye; (3) vakradarshak (protractor) - kon naapne ke liye; (4) samkon kona (set squares) - '
          '90 aur 45/60 degree ke liye; (5) pencil - hamesha tez aur patli nok wali.'),
    ('p', 'Rachna ke teen sunehre niyam: (1) shuruaat me patli (halki) rekhaayein banao - aakhir me gehri '
          'karo; (2) nishaan saaf-saaf rakho (cross ke nishaan zyada acche); (3) har kadam ka jawaab likho - '
          'jaise "chakra 1: kendra A, trijya 4 cm".'),
    ('h2', '2. Rekha-khand aur circle banana'),
    ('p', 'Rekha-khand (line segment) 6 cm ka banana: scale par 0 par pencil ka nishaan aur 6 par doosra '
          'nishaan lagao, dono ko jodo, aur likho AB = 6 cm. Lambai likhna kabhi mat bhoolo.'),
    ('p', 'Circle banana: parikar ki suiyaan (needle) ko kendra (centre) rakho aur doosri taraf pencil ki '
          'nok se doori trijya (radius) jitni set karo. Aage-peeche safai se ghumao - circle ban jaata hai. '
          'Circle ke hisse: kendra, trijya (radius - kendra se kinare tak), vyaas (diameter - kinare se kinare '
          'kendra ke aar-paar), jya (chord - do kinaron ko jodne wali rekha), chhota-tedha dhanush (arc).'),
    ('tbl', ['Cheez', 'Matlab', 'Formula ya pehchaan'],
     [['Trijya (radius)', 'Kendra se kinare tak', 'trijya'],
      ['Vyaas (diameter)', 'Kendra ke aar-paar', 'vyaas = 2 x trijya'],
      ['Jya (chord)', 'Circle ke do binduon ko jodne wali rekha', 'Sabse badi jya = vyaas'],
      ['Dhanush (arc)', 'Circle ka chhota hissa', 'Do binduon ke beech ki mudi']]),
    ('h2', '3. Kon banana: 60 aur 90 degree'),
    ('p', '60 degree ke kon banane ke kadam: (1) kiran (ray) AB banao; (2) parikar ka kendra A par rakh kar '
          'koi bhi chhota chakra lagao, jo kiran ko C par kaate; (3) parikar ki wahi doori rakh kar kendra C '
          'se chakra lagao, jo pehle chakra ko D par kaate; (4) A se D tak kiran kheencho - kon DAB = 60 '
          'degree. Isi tarah 60 ke chakra ko kaat kar 120, 60 ke badle 30 (adhha) bhi bana sakte hain.'),
    ('p', '90 degree ke liye samkon kona (set square) seedha kaam aata hai. Parikar se bhi 90 banta hai: '
          '60 degree ke kon ke baad 120 banao, phir 120 ko aadha karne wali (bisect) kiran kheencho - wahi '
          '90 degree ki kiran hogi.'),
    ('eg', 'Rekha-khand AB = 5 cm banao aur uske ek sira par 60 degree ka kon banao. Kadam likho.',
     '(1) Scale se 5 cm ka AB banao. (2) Parikar ka kendra A rakh kar chakra lagao - wo kiran AB ko C par '
     'kaatega. (3) Wahi doori rakh kar kendra C se chakra lagao, jo pehla chakra D par kaatega. '
     '(4) A se D tak kiran kheencho - kon DAB = 60 degree. (5) Ant me likho: AB = 5 cm aur kon DAB = 60 '
     'degree - check kar liya.'),
    ('warn', 'Rachna me chaar galtiyaan: (1) parikar ki doori banate samay kaante (khulne) lagna - isse '
             'circle bigad jaata hai; (2) patli rekha na banana, jisse crossing points gum ho jaate hain; '
             '(3) chakra lagate samay parikar ko tirchha rakhna; (4) ant me maap (lambai aur kon) na likhna.'),
    ('note', 'Trijya aur vyaas ka rishta: vyaas = 2 x trijya. Agar trijya 3.5 cm hai to vyaas 7 cm - '
             'circle ka sabse lamba jod 7 cm se bada nahi ho sakta.'),
    ('quiz', 'Circle ki sabse badi jya kaunsa hota hai?', 'Vyaas (diameter) - jo kendra se hokar jaata hai.'),
    ('try', 'Apna mandala banao', 'Parikar se ek circle banao. Trijya badal-badal kar usi kendra par aur '
            'circles banao. Ab circle ke kinaron par chhote-chhote dono ki rekhaayein (radii) kheencho aur '
            'unke beech 60 degree ke kon banao. Phir rangeen karo - tumne apna mandala (rangoli) bana liya.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Rachna ke do zaroori auzaar ke naam likho.', 'Paimana (scale) aur parikar (compass).'),
        ('3 cm trijya wale circle ka vyaas kitna hoga?', '6 cm (2 x 3).'),
        ('60 degree ke kon banane me parikar kahan-kahan lagate hain?', 'Kendra A par (pehla chakra) aur phir '
         'kendra C par (doosra chakra) - dono chakraon ka mel D deta hai.'),
        ('90 degree ka kon banane ka ek aasan tarika batao.', 'Set square (samkon kona) se, ya 60 aur 120 '
         'banakar 120 ko aadha karke.'),
        ('Jya aur vyaas me kya farak hai?', 'Jya circle ke koi do bindu jodti hai; vyaas wahi jya hai jo '
         'kendra se hokar jaati hai (sabse lambi).'),
        ('Rachna ke ant me kya likhna chahiye?', 'Banaye aakaar ke naap - jaise AB = 5 cm, kon = 60 degree.'),
    ]),
    ('ex', 'Aur abhyas: rachna', [
        ('7 cm ka rekha-khand kheencho aur uske dono siro ke naam likho.', 'AB = 7 cm (naam A aur B).'),
        ('Ek circle banao jiski trijya 4.5 cm ho. Vyaas kitna hoga?', 'Vyaas = 9 cm.'),
        ('Kya parikar se circle ke bina kendra banaya ja sakta hai?', 'Nahi - kendra ke bina circle ki '
         'trijya set nahi hoti, isliye kendra pehle maan kar nishaan lagate hain.'),
        ('1/4 ghoom wala kon kitne degree ka hota hai?', '90 degree.'),
        ('Do circle banao jo ek doosre ko do binduon par kaatein - kaise pata karein?', 'Dono ke kendra ki '
         'doori unki trijyaon ke jod se kam rakho, tab ve do binduon par kaatenge.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 9: Symmetry
# --------------------------------------------------------------------------
DEEP[(6, 'maths', 'ch09-symmetry')] = [
    ('h2', '1. Sam-miti (symmetry) kya hai?'),
    ('p', 'Sam-miti ka matlab hai "barabar naap wale do hisse". Agar kisi aakaar ko ek rekha par mod karne se '
          'dono hisse bilkul ek jaise aa jaayein, to us rekha ko sam-miti rekha (line of symmetry) kehte '
          'hain. Titanli ke pankh, insaan ka chehra - inme sam-miti rekha ek hi hoti hai.'),
    ('tbl', ['Aakaar', 'Sam-miti rekhaayein', 'Kyun'],
     [['Varg (square)', '4', 'Do tirchhi, ek khadi, ek aadi'],
      ['Aayt (rectangle)', '2', 'Sirf khadi aur aadi (tirchhi nahi)'],
      ['Sam-bahu tribhuj', '3', 'Har shirsh se ek'],
      ['Samdvibahu tribhuj', '1', 'Sirf beech wali rekha'],
      ['Circle', 'Anant (infinite)', 'Har vyaas ke aar-paar'],
      ['Samaantar chaturbhuj', '2', 'Khadi aur aadi']]),
    ('h2', '2. Mod kar dekho (fold test)'),
    ('p', 'Kisi aakaar me sam-miti rekha dhoondhne ka sabse aasan tarika hai kaagaz par aakaar kaato aur '
          'mod kar dekho: agar dono hisse ek jaise aa jaayein to wahi sam-miti rekha hai. Isi tarah akshar '
          'bhi jaancho: A, H, I, M, O, T, U, V, W, X, Y me khadi sam-miti rekha hai; B, C, D, E, H, I, K, O, '
          'X me aadi sam-miti hai.'),
    ('p', 'Dhyan do: har sam-miti rekha "tirchhi" wali bhi ho sakti hai. Varg ki do tirchhi rekhaayein bhi '
          'sam-miti deti hain, par aayt (rectangle) ki tirchhi rekha sam-miti nahi deti - mod kar dekho, dono '
          'hisse ek jaise nahi aate.'),
    ('h2', '3. Darpan-pratibimb (mirror reflection)'),
    ('p', 'Darpan (mirror) ke saamne cheez rakhne par uski tasveer ulti (left-right badalkar) dikhti hai. '
          'Darpan rekha se har bindu ki doori barabar hoti hai - agar tum darpan se 30 cm door ho, to '
          'pratibimb bhi 30 cm door dikhta hai. Isi liye darpan me likha "AMBULANCE" ulta likha hota hai, '
          'taaki saamne wali gaadi ke darpan me sahi padha jaaye.'),
    ('p', 'Sam-miti aur darpan me ek hi baat chhupi hai: sam-miti rekha ek darpan ki tarah kaam karti hai. '
          'Isliye aadha chitr de kar doosra aadha banane ko kaha jaata hai - darpan ki doori barabar rakh kar '
          'har bindu ka pratibimb lagao.'),
    ('sol', 'Ek sam-bahu tribhuj ke kitne sam-miti rekha hote hain? Naam se likho.',
     '(1) Teenon shirsh (vertex) se saamne wali bhuja ke beech tak ek-ek rekha - kul 3. (2) Har rekha tribhuj '
     'ko do barabar hisson me baantti hai. (3) Isliye jawaab: 3 sam-miti rekhaayein. (4) Tulna karo: '
     'samdvibahu tribhuj me sirf 1, aur visham-bahu tribhuj me 0 hoti hain.'),
    ('warn', 'Sabse aam galti: sam-miti rekha ki ginti me "tirchhi" rekhaayein bhool jaana (varg me 4 hoti '
             'hain, 2 nahi), aur ye maan lena ki har aakaar ki koi na koi sam-miti rekha hoti hai - visham-bahu '
             'tribhuj aur ek-tarfa tirchhe aakaar ki koi sam-miti rekha nahi hoti.'),
    ('note', 'Sam-miti ke udaharan roz dikhte hain: titanli, madhumakkhi, mandir ka kalash, Taj Mahal ka '
             'gumbad, rangoli, patang, aur humare dono haath - sab me sam-miti hai.'),
    ('quiz', 'Aayt me kitni sam-miti rekhaayein hoti hain?', '2 - ek khadi aur ek aadi (tirchhi nahi).'),
    ('quiz', 'Kaunsa akshar khadi sam-miti nahi dikhata: T, H, X, P?', 'P - uski khadi rekha se dono hisse '
            'ek jaise nahi aate.'),
    ('try', 'Dabav kar titanli banao', 'Ek kaagaz ko mod kar poora kholo. Uske ek aadhe hisse par rang '
            'lagao aur kaagaz ko wapas mod kar dabav do. Kholne par dono taraf ek jaisa chitr banega - yahi '
            'sam-miti hai. Ab ek nayi sheet par aadha mandala banao aur mod kar poora karo.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Sam-miti rekha kya hoti hai?', 'Wo rekha jispar modne se aakaar ke dono hisse bilkul ek jaise ho '
         'jaayein.'),
        ('Varg aur aayt me sam-miti rekhaon ka farak likho.', 'Varg me 4 (2 tirchhi + 2 seedhi), aayt me '
         'sirf 2 (tirchhi nahi chalti).'),
        ('Ek visham-bahu tribhuj me kitni sam-miti rekha hoti hai?', '0 - koi rekha dono hisse barabar nahi '
         'kar sakti.'),
        ('Darpan me doori ka kya niyam hai?', 'Cheez ki darpan se doori = pratibimb ki darpan se doori.'),
        ('Circle me kitni sam-miti rekhaayein hoti hain?', 'Anant (infinite) - har vyaas ek sam-miti rekha '
         'hai.'),
        ('Kya "M" ki aadi (horizontal) sam-miti rekha hai?', 'Nahi - aadi rekha se modne par M nahi milta; '
         'usme khadi sam-miti hai.'),
    ]),
    ('ex', 'Aur abhyas: sam-miti', [
        ('Apne naam ke aksharon me se do likho jinme khadi sam-miti ho.', 'A, H, I, M, O, T, U, V, W, X, Y me '
         'se koi bhi do.'),
        ('Ek aisa aakaar banao jisme sam-miti rekha na ho.', 'Ek tirchha visham chaturbhuj (kite jaisa nahi) '
         '- ya koi bhi ek-tarfa aakaar.'),
        ('Kya har sam-miti rekha mod kar check kar sakte hain?', 'Haan - kaagaz par aakaar kaat kar fold test '
         'sabse pakka tarika hai.'),
        ('Sam-miti ka ek udaharan bharat ke ek smarak se do.', 'Taj Mahal (aadi sam-miti), India Gate, Qutub '
         'Minar ka aadha hissa.'),
        ('Kitne akshar hain jo aadi (horizontal) sam-miti dikhate hain? Do likho.', 'B, C, D, E, H, I, K, O, '
         'X me se koi do.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 10: The Other Side of Zero
# --------------------------------------------------------------------------
DEEP[(6, 'maths', 'ch10-the-other-side-of-zero')] = [
    ('h2', '1. Zero ke do taraf: dhan aur rini sankhyaayein'),
    ('p', 'Sardi me taapman -5 degree C ho sakta hai - matlab 0 se 5 degree neeche. Bank me udhaar 300 rupaye '
          'ho to tumhare paas -300 rupaye hain. Lift zameen se 2 floor neeche jaaye to -2. Aisi zarooraton se '
          'sankhyaon ka naya parivar bana: dhan (positive) sankhyaayein (0 se badi, jaise +3) aur rini '
          '(negative) sankhyaayein (0 se chhoti, jaise -3). Dono milkar poornaank (integers) banate hain: '
          '..., -3, -2, -1, 0, 1, 2, 3, ...'),
    ('p', 'Sankhya-rekha (number line) par 0 ke daayein dhan sankhyaayein aur baayein rini sankhyaayein hoti '
          'hain. Baayein jaate hi sankhya chhoti hoti jaati hai: -5 < -2 < 0 < 3. Yaad rakho: -10, -2 se '
          'chhota hai, kyunki wo 0 se zyada door hai (jaise -10 degree zyada thanda hai).'),
    ('h2', '2. Rini sankhyaon ka jod aur ghatav'),
    ('p', 'Jod ke do aasan niyam: (1) dono same taraf (dono dhan ya dono rini) ho to maan (value) jod do aur '
          'chinh wahi rahe: (+5) + (+3) = +8, aur (-5) + (-3) = -8. (2) alag-alag chinh ho to bade maan me se '
          'chhota ghato aur bade wale ka chinh lagao: (+7) + (-4) = +3 aur (-7) + (+4) = -3.'),
    ('p', 'Ghatav ka ek hi aasan niyam hai: ghatana ka matlab hai "ulta jod" - minus ke baad wale number ka '
          'chinh badal do aur jod do. Jaise 6 - (+2) = 6 - 2 = 4; aur 6 - (-2) = 6 + 2 = 8. Isliye do rini '
          'sankhyaon ka ghatav bada dhan de sakta hai: 3 - (-4) = 7.'),
    ('tbl', ['Sawaal', 'Kaisa jod/ghatav', 'Jawaab'],
     [['(+5) + (+3)', 'Sama chinh - jod, chinh +', '+8'],
      ['(-5) + (-3)', 'Sama chinh - jod, chinh -', '-8'],
      ['(+7) + (-4)', 'Alag chinh - ghatav, bade ka chinh', '+3'],
      ['6 - (-2)', 'Ghatav ka ulta jod', '+8'],
      ['(-4) - (-6)', 'Dono rini ka ghatav', '+2']]),
    ('sol', 'Sardi ki raat taapman -4 degree C tha. Subah 9 degree C badh gaya. Subah ka taapman kitna tha? '
            'Phir agle din -3 degree C badla to kitna?',
     '(1) Subah: -4 + 9 = +5 degree C (alag chinh, bade ka chinh +). (2) Agli subah: 5 + (-3) = 2 degree C. '
     '(3) Check: -4 se 5 tak jaana 9 degree ka badlav hai - sahi. (4) Yaad rakho: "badhna" ka matlab jod aur '
     '"ghatna" ka matlab ghatav.'),
    ('eg', 'Ek bank khaate me 200 rupaye hain. Customer 350 rupaye nikaalta hai. Khaate me kitna bacha?',
     '(1) 200 - 350 = -150. (2) Matlab khaata rini (overdraft) me chala gaya - 150 rupaye ka udhaar. '
     '(3) Agli baar 400 rupaye jama karne par: -150 + 400 = +250 rupaye. (4) Isliye rini sankhyaayein hisaab '
     'kitab me bahut kaam aati hain.'),
    ('warn', 'Teen sabse aam galtiyaan: (1) (-7) + 3 = -10 likh dena - sahi jawaab -4 hai (alag chinh me '
             'ghatav hota hai); (2) 5 - (-3) = 2 maan lena - sahi jawaab 8 hai (ghatav ulta jod banta hai); '
             '(3) sankhya-rekha par -8 ko -3 se chhota nahi maanna - 0 se zyada door ka rini sankhya chhota '
             'hota hai.'),
    ('note', 'Rini sankhyaon ke asli udaharan: thandi (taapman), samundar ke neeche gehrai, lift ke floor '
             'number, bank ka udhaar, khel me target se peeche (goal difference), aur purane samay (BC) ki '
             'tareekhein.'),
    ('quiz', '-6 aur -2 me kaun bada hai?', '-2 bada hai, kyunki wo 0 ke zyada nazdeek hai.'),
    ('quiz', '(-3) + (+8) kitna?', '5 - bade maan 8 me se 3 ghataya, chinh + laga.'),
    ('try', 'Lift ka safar', 'Apne ghar ke ghar ka lift ya seedhi socho: zameen floor = 0. Aap -2 par ho aur '
            '+4 par jaana hai - kitne floor chadhoge? (-2 se 0 tak 2, 0 se 4 tak 4, kul 6 floor). Isi ko '
            'number line par likho aur ginti se jaancho.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('(-8) + (+3) kitna hoga?', '-5 (alag chinh; 8 - 3 = 5, chinh -).'),
        ('7 - (-5) kitna?', '12 (ghatav ulta jod: 7 + 5).'),
        ('Sankhya-rekha par kya -4 aur -1 ke beech me aata hai?', '-3 aur -2.'),
        ('Ek purani bimaari me taapman -12 degree tha. Dawa se 7 degree badha - ab kitna?', '-12 + 7 = -5 '
         'degree C.'),
        ('Kya 0 dhan hai ya rini?', 'Dono nahi - 0 apne aap me ek sankhya hai, na dhan na rini.'),
        ('Samundar ki satah se 40 m neeche aur 25 m upar - kul badlav kitna?', '(-40) + (+25) = -15 m '
         '(15 m neeche).'),
    ]),
    ('ex', 'Aur abhyas: zero ke aage', [
        ('15 - 22 kitna hoga?', '-7.'),
        ('(-9) + (-4) kitna?', '-13 (sama chinh - jod, chinh -).'),
        ('Ek goal-keeper ne 3 goal khaye aur 5 kiye - score ka farak?', '+5 aur -3 ka jod = +2.'),
        ('Sankhya-rekha par -5 se 3 tak kitne kadam?', '8 kadam (-5 se 0 tak 5, phir 0 se 3 tak 3).'),
        ('Kya -100, -20 se bada hai?', 'Nahi - -100 chhota hai kyunki wo 0 se bahut door hai.'),
        ('+6 - (+9) + (+2) kitna?', '6 - 9 = -3; -3 + 2 = -1.'),
    ]),
]

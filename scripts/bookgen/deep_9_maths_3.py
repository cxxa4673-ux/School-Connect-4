#!/usr/bin/env python3
"""
deep_9_maths_3.py - Class 9 Mathematics, chapters 9-12.

Quadrilaterals, circles, Heron-surface-volume, and statistics. Solved
examples ke saath full textbook depth, Hinglish style.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 9: Quadrilaterals
# --------------------------------------------------------------------------
DEEP[(9, 'maths', 'ch09-quadrilaterals')] = [
    ('h2', '1. Chaturbhuj aur uske prakar'),
    ('p', 'Chaturbhuj (quadrilateral) ek band aakar hai jisme chaar bhujaayein, chaar shirsh '
          '(vertices) aur chaar kon (angles) hote hain. Iske chaaron kono ka jod hamesha 360 '
          'degree hota hai - isliye agar teen kon pata hon to chautha aasani se nikal aata hai. '
          'Chaturbhuj ke khaas prakar: trapejaaium (trapezium) me sirf ek jodi samantar bhujaayein '
          'hoti hai; samantar chaturbhuj (parallelogram) me dono jodiyan samantar hoti hain; '
          'aayat (rectangle) samkon kono wala samantar chaturbhuj hai; varg (square) sab bhujaayein '
          'barabar aur kon samkon; samchat (rhombus) sab bhujaayein barabar; aur kite (patang) me '
          'do jodi najdiki bhujaayein barabar hoti hain.'),
    ('tbl', ['Chaturbhuj', 'Bhujaayein', 'Kon', 'Samantar bhujaayein'],
     [['Trapejaaium', 'Kam se kam ek jodi barabar', 'Aam', 'Sirf ek jodi'],
      ['Samantar chaturbhuj', 'Samne wali barabar', 'Samne wale barabar', 'Dono jodiyan'],
      ['Aayat', 'Samne wali barabar', 'Char samkon', 'Dono jodiyan'],
      ['Varg', 'Chaaron barabar', 'Char samkon', 'Dono jodiyan'],
      ['Samchat (rhombus)', 'Chaaron barabar', 'Samne wale barabar', 'Dono jodiyan'],
      ['Kite', 'Do jodi najdiki barabar', 'Ek jodi samne wale barabar', 'Koi nahi']]),
    ('h2', '2. Samantar chaturbhuj ke gun'),
    ('p', 'Samantar chaturbhuj (parallelogram) ke paanch bade gun hain: (1) samne wali bhujaayein '
          'barabar aur samantar; (2) samne wale kon barabar; (3) aas-paas wale (kramagat) kon '
          'sampurak (supplementary) - unka jod 180 degree; (4) vikarn (diagonal) samantar '
          'chaturbhuj ko do sankat tribhujon me baant deta hai; (5) dono vikarn ek doosre ko '
          'samvi-bhaajit (bisect) karte hain. Aayat ke vikarn barabar hote hain; samchat ke '
          'vikarn lamb (perpendicular) hote hain; varg me dono gun hote hain. Inhi gunon se '
          'siddh (prove) karna aur sawaal hal karna aasan ho jaata hai - isliye pehle aakar '
          'pehchaano, phir gun lagao.'),
    ('tbl', ['Gun', 'Samantar chaturbhuj', 'Aayat', 'Samchat', 'Varg'],
     [['Samne bhujaayein barabar', 'Haan', 'Haan', 'Haan', 'Haan'],
      ['Char kon samkon', 'Nahi', 'Haan', 'Nahi', 'Haan'],
      ['Vikarn barabar', 'Nahi (aam taur par)', 'Haan', 'Nahi', 'Haan'],
      ['Vikarn lamb', 'Nahi', 'Nahi', 'Haan', 'Haan'],
      ['Vikarn bisect karte hain', 'Haan', 'Haan', 'Haan', 'Haan']]),
    ('h2', '3. Madhya-bindu pramey (mid-point theorem)'),
    ('p', 'Madhya-bindu pramey: kisi tribhuj ki do bhujaon ke madhya-binduon ko jodne wali rekha '
          'teesri bhuja ke samantar hoti hai aur uski aadhi hoti hai. Iska ulta (converse) bhi '
          'sahi hai - agar ek bhuja ke madhya-bindu se teesri bhuja ke samantar rekha khincho, '
          'to woh doosri bhuja ko bhi samvi-bhaajit karti hai. Is pramey se samantar chaturbhuj '
          'ke gun siddh hote hain aur sawaalon me aadhi lambaiyan aasani se milti hain - jaise '
          'base 10 cm ho to madhya-rekha 5 cm.'),
    ('eg', 'Sawaal: Samantar chaturbhuj ABCD me kon A = 70 degree hai. Baaki teen kon nikaalo.',
     '(1) Samne wale kon barabar: kon C = kon A = 70 degree. (2) Kramagat kon sampurak hote '
     'hain: kon A + kon B = 180 degree, isliye kon B = 180 - 70 = 110 degree. (3) kon D = kon B '
     '= 110 degree. (4) Jaanch: 70 + 110 + 70 + 110 = 360 degree - chaturbhuj ke kono ka jod '
     'sahi hai. (5) Isi tarah agar kramagat kono ka anupat 1:2 ho to kon 60 aur 120 degree '
     'honge.'),
    ('sol', 'Sawaal: Ek tribhuj ki bhujaayein 12 cm, 10 cm aur 8 cm hain. Iski do bhujaon ke '
            'madhya-binduon ko jodne wali rekha ki lambai nikaalo (dono taraf ke liye).',
     '(1) Madhya-bindu pramey kehta hai - madhya-rekha teesri bhuja ki aadhi hoti hai. (2) Agar '
     'rekha 12 cm wali bhuja ke madhya-binduon se jodi gayi hai to woh 8 cm wali bhuja ke '
     'samantar hogi: lambai = 8/2 = 4 cm. (3) Isi tarah 10 cm wali bhuja ke liye rekha 6 cm '
     '(12 ka aadha) aur 8 cm wali ke liye rekha 5 cm (10 ka aadha) hogi. (4) Nishkarsh: teen '
     'madhya-rekhaayein 5 cm, 6 cm aur 4 cm hain - yeh milkar chhota tribhuj banati hain '
     'jiska parimap bade tribhuj ke parimap ka aadha (15 cm) hota hai.'),
    ('warn', 'Galti: varg aur samchat ko mila dena. Samchat ke vikarn lamb hote hain par '
             'barabar nahi; varg me vikarn barabar bhi hain aur lamb bhi. Trapejaaium me sirf '
             'ek jodi samantar hoti hai - agar dono jodiyan samantar hon to woh samantar '
             'chaturbhuj ban jaata hai. Aur madhya-bindu pramey me "samantar" aur "aadhi" dono '
             'likhna zaroori hai.'),
    ('note', 'Yaad rakho: kisi bhi bahubhuj (polygon) ke kono ka jod = (n - 2) x 180 degree - '
          'chaturbhuj ke liye (4 - 2) x 180 = 360, panchbhuj ke liye 540. Samantar chaturbhuj '
          'ke aas-paas wale kono ka jod hamesha 180 degree hota hai.'),
    ('quiz', 'Chaturbhuj ke chaaron kono ka jod?', '360 degree.'),
    ('quiz', 'Samchat ke vikarn kaisi hote hain?', 'Ek doosre ko lamb (90 degree par) kaatti hain.'),
    ('try', 'Chaturbhuj ka chart', 'Chart paper par trapejaaium, samantar chaturbhuj, aayat, '
            'varg, samchat aur kite banao. Har aakar me uske kono ke naap likho aur jod karke '
            'dikhao ki 360 degree aata hai. Neeche likho - kis aakar me vikarn barabar hain aur '
            'kis me lamb.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Samantar chaturbhuj ke teen gun likho.', 'Samne bhujaayein barabar-samantar; samne kon barabar; vikarn bisect karte hain.'),
        ('Ek chaturbhuj ke teen kon 80, 95 aur 100 degree - chautha?', '360 - 275 = 85 degree.'),
        ('Aayat aur varg me do farak likho.', 'Varg ki chaaron bhujaayein barabar; aayat me sirf samne wali barabar.'),
        ('Madhya-bindu pramey likho.', 'Do bhujaon ke madhya-binduon ko jodne wali rekha teesri bhuja ke samantar aur aadhi hoti hai.'),
        ('Samantar chaturbhuj me ek kon 65 degree - baaki teen?', '115, 65, 115 degree.'),
        ('Kite me kitni jodi bhujaayein barabar hoti hain?', 'Do jodi najdiki bhujaayein barabar hoti hain.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Panchbhuj ke kono ka jod?', '540 degree - (5 - 2) x 180.'),
        ('Samantar chaturbhuj me kramagat kono ka jod?', '180 degree - sampurak hote hain.'),
        ('Tribhuj ki bhujaayein 6, 8, 10 - madhya-rekhaayein?', '5, 4 aur 3 cm (har teesri bhuja ka aadha).'),
        ('Kya har aayat ek samantar chaturbhuj hai?', 'Haan - dono jodiyan samantar aur samne wale kon barabar hote hain.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 10: Circles
# --------------------------------------------------------------------------
DEEP[(9, 'maths', 'ch10-circles')] = [
    ('h2', '1. Vritt ke tatva aur jya ke gun'),
    ('p', 'Vritt ke khaas tatva: kendra (centre), trijya (radius), vyas (diameter), jya (chord), '
          'chhap (arc), ardh-vritt (semicircle), vritt-khand (segment) aur vritt-kshetr '
          '(sector). Jya ke do bade gun yaad rakho: (1) kendra se jya par daali gayi lamb '
          '(perpendicular) us jya ko samvi-bhaajit karti hai; (2) barabar jyaayein kendra se '
          'barabar doori par hoti hain - aur ulta bhi, barabar doori wali jyaayein barabar hoti '
          'hain. Vyas sabse badi jya hai aur woh kendra se hokar jaati hai.'),
    ('tbl', ['Tatva', 'Paribhasha'],
     [['Kendra', 'Vritt ka madhya bindu - sabhi binduon se saman doori'],
      ['Trijya (r)', 'Kendra se vritt tak ki doori'],
      ['Vyas (d)', 'Kendra se hokar jaane wali jya - d = 2r'],
      ['Jya (chord)', 'Vritt ke do binduon ko jodne wali rekha'],
      ['Chhap (arc)', 'Vritt ki kinari ka ek hissa - chhoti ya badi'],
      ['Vritt-kshetr (sector)', 'Do trijyaon aur ek chhap se ghera bhaag'],
      ['Vritt-khand (segment)', 'Ek jya aur ek chhap se ghera bhaag']]),
    ('h2', '2. Kendra ka kona aur chakriy chaturbhuj'),
    ('p', 'Ek chhap (arc) kendra par jo kona banati hai, woh vritt ke baaki bhaag par bane kone '
          'ka dugna hota hai: kendra ka kona = 2 x paridhi ka kona. Isi se milta hai ki ek hi '
          'vritt-khand (segment) ke kone barabar hote hain, aur ardh-vritt (semicircle) ka '
          'kona hamesha 90 degree hota hai (vyas us par samkon banata hai). Chakriy '
          'chaturbhuj (cyclic quadrilateral) woh chaturbhuj hai jiske chaaron shirsh ek hi '
          'vritt par hon - aise chaturbhuj ke samne wale kono ka jod 180 degree hota hai.'),
    ('tbl', ['Gun', 'Kya kehta hai', 'Udaharan'],
     [['Kendra-paridhi sambandh', 'Kendra ka kona = 2 x baaki bhaag ka kona', 'Kendra 120 degree to paridhi 60 degree'],
      ['Ek hi khand', 'Ek hi segment ke kone barabar', 'Do kone 40 degree'],
      ['Ardh-vritt', 'Vyas par bana kona 90 degree', 'Samkon tribhuj ka hypotenuse vyas'],
      ['Chakriy chaturbhuj', 'Samne wale kono ka jod 180 degree', '70 + 110 = 180']]),
    ('h2', '3. Chhap ki lambai, vritt-kshetr aur sparsh rekha'),
    ('p', 'Vritt-kshetr (sector) ke liye kona ka istemal hota hai: chhap ki lambai = (kona/360) '
          'x 2 pi r aur vritt-kshetr ka kshetrafal = (kona/360) x pi r^2. Sparsh rekha '
          '(tangent) vritt ko ek hi bindu par chhooti hai aur sparsh bindu par trijya uspar lamb '
          'hoti hai; kisi bahari bindu se vritt par khinchi gayi dono sparsh rekhaayein barabar '
          'lambai ki hoti hain. In gunon se pull, pahiya aur ghumav wale machine parts ke design '
          'bante hain - taaki ghumav me koi jhatka na aaye.'),
    ('eg', 'Sawaal: 7 cm trijya wale vritt me 90 degree ke kendra-kone wala vritt-kshetr '
           'nikaalo - chhap ki lambai aur kshetrafal.',
     '(1) Kona 90 degree hai, isliye hissa = 90/360 = 1/4. (2) Chhap = (1/4) x 2 pi r = (1/4) x '
     '2 x 22/7 x 7 = (1/4) x 44 = 11 cm. (3) Puura vritt ka kshetrafal = 22/7 x 7 x 7 = 154 cm2. '
     '(4) Vritt-kshetr ka kshetrafal = (1/4) x 154 = 38.5 cm2. (5) Jaanch: chaar aise '
     'vritt-kshetr mil kar 4 x 38.5 = 154 cm2 - poora vritt ban jaata hai.'),
    ('sol', 'Sawaal: Chakriy chaturbhuj me samne wale kono ke naap x aur 2x hain. Chaaron kono '
            'nikaalo.',
     '(1) Chakriy chaturbhuj me samne wale kono ka jod 180 degree hota hai: x + 2x = 180. (2) 3x '
     '= 180 se x = 60 degree. (3) Doosra kona = 2x = 120 degree. (4) Chaaron kono ka jod 360 '
     'degree chahiye: 60 + 120 + 60 + 120 = 360 - sahi hai. (5) Isliye kono ke naap 60, 120, '
     '60 aur 120 degree hain.'),
    ('warn', 'Galti: kendra ka kona aur paridhi ka kona barabar maan lena - kendra ka kona '
             'hamesha dugna hota hai. Chakriy chaturbhuj ka niyam sirf un chaturbhujon par lagta '
             'hai jinke chaaron shirsh ek hi vritt par hon; yeh shart check karna zaroori hai. '
             'Sparsh rekha vritt ko do binduon par nahi, sirf ek bindu par chhooti hai.'),
    ('note', 'Yaad rakho: ardh-vritt ka kona 90 degree hota hai - isliye vyas ko hypotenuse '
          'maan kar Thales ka samkon tribhuj banta hai. Sector ka formula aur chhap ka formula '
          'dono me (kona/360) ka hissa aata hai; pi ki jagah 22/7 ya 3.14 dono chalte hain, par '
          'ek hi baar chuno.'),
    ('quiz', 'Kendra ka kona 90 degree ho to paridhi ka kona?', '45 degree - kendra ka kona aadha karke.'),
    ('quiz', 'Chakriy chaturbhuj ke samne kono ka jod?', '180 degree.'),
    ('try', 'Mera vritt-kshetr chart', 'Chart paper par 6 cm trijya ka vritt banao. Usme 60, '
            '120 aur 90 degree ke vritt-kshetr alag rang se bharo. Har ek ki chhap ki lambai '
            'aur kshetrafal nikaalo aur table banao. Ant me likho - teenon kshetrafal ka jod '
            'poora vritt banata hai ya nahi.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Kendra se jya par daali gayi lamb kya karti hai?', 'Jya ko samvi-bhaajit karti hai (do barabar hisson me baantti hai).'),
        ('Ardh-vritt ka kona kitna hota hai?', '90 degree - vyas par bana kona.'),
        ('Chakriy chaturbhuj ka niyam likho.', 'Samne wale kono ka jod 180 degree hota hai.'),
        ('Kendra ka kona 140 degree ho to baaki bhaag ka kona?', '70 degree.'),
        ('14 cm trijya wala vritt - paridhi aur kshetrafal (pi = 22/7)?', 'C = 88 cm; A = 616 cm2.'),
        ('Kisi bahari bindu se khinchi dono sparsh rekhaayein kaisi hoti hain?', 'Barabar lambai ki.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Barabar jyaayein kendra se kaisi doori par?', 'Barabar doori par.'),
        ('Vritt-kshetr ka kshetrafal ka formula?', '(kona/360) x pi r^2.'),
        ('Vyas 10 cm - trijya aur sabse badi jya?', 'Trijya 5 cm; sabse badi jya 10 cm (vyas).'),
        ('Ek hi segment ke do kone 35 aur x hain to x?', '35 degree - barabar hote hain.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 11: Heron, Surface Area and Volume
# --------------------------------------------------------------------------
DEEP[(9, 'maths', 'ch11-heron-surface-volume')] = [
    ('h2', '1. Heron ka sutra'),
    ('p', 'Heron ka sutra wahan kaam aata hai jahan tribhuj ki teen bhujaayein pata hon par '
          'unchai nahi. Pehle ardh-parimap nikaalo: s = (a + b + c)/2, phir area = sqrt(s(s-a) '
          '(s-b)(s-c)). Jaise 3, 4, 5 wale tribhuj me s = 6 aur area = sqrt(6 x 3 x 2 x 1) = 6 '
          'cm2. Yeh sutra kisan ke khet, naksha banaane wale (surveyor) aur zameen ki naap ke '
          'kaam me sabse zyada lagta hai - kyunki zameen ki bhujaayein naapna aasan hota hai, '
          'unchai nikalna mushkil.'),
    ('tbl', ['Sutra', 'Kab lagta hai', 'Udaharan'],
     [['Area = (1/2) x aadhar x unchai', 'Jab unchai pata ho', 'Aadhar 10, unchai 6 - area 30'],
      ['Heron: sqrt(s(s-a)(s-b)(s-c))', 'Teen bhujaayein pata hon', '13, 14, 15 - area 84'],
      ['s = (a + b + c)/2', 'Heron se pehle', '6, 8, 10 se s = 12'],
      ['Samkon tribhuj', 'a^2 + b^2 = c^2', '3, 4, 5 - area 6']]),
    ('h2', '2. Ghan, ghanabh aur belan (cube, cuboid, cylinder)'),
    ('p', 'Thos (solid) ke do naap hote hain - prishthiya kshetrafal (surface area, bahari '
          'chamdi) aur aayatan (volume, andar ki jagah). Ghan (cube) ki bhuja a ho to aayatan = '
          'a^3 aur kul prishth = 6a^2. Ghanabh (cuboid) ki lambai l, chaudai b aur unchai h ho '
          'to aayatan = l x b x h aur prishth = 2(lb + bh + hl). Belan (cylinder) ki trijya r '
          'aur unchai h ho to aayatan = pi r^2 h; vakr (curved) prishth = 2 pi r h aur kul '
          'prishth = 2 pi r (r + h). Aayatan ka unit cm3/m3 hota hai aur prishth ka cm2/m2 - '
          'dono me farak samajhna zaroori hai.'),
    ('tbl', ['Thos', 'Aayatan (volume)', 'Vakr prishth', 'Kul prishth'],
     [['Ghan (cube)', 'a^3', '4a^2', '6a^2'],
      ['Ghanabh (cuboid)', 'l x b x h', '2(l + b)h', '2(lb + bh + hl)'],
      ['Belan (cylinder)', 'pi r^2 h', '2 pi r h', '2 pi r (r + h)'],
      ['Shanku (cone)', '(1/3) pi r^2 h', 'pi r l', 'pi r (r + l)'],
      ['Gola (sphere)', '(4/3) pi r^3', '4 pi r^2', '4 pi r^2']]),
    ('h2', '3. Shanku, gola aur mishrit thos'),
    ('p', 'Shanku (cone) me unchai h, trijya r aur tirchhi unchai (slant height) l hoti hai; '
          'Pythagoras se l^2 = r^2 + h^2. Gola (sphere) ka aayatan = (4/3) pi r^3 aur prishth = '
          '4 pi r^2. Mishrit thos (combined solid) - jaise capsule (belan + do ardh-gola), '
          'shanku-chhad wala belan ya hockey ball - ka hisaab karne ke liye uske tukdon ka '
          'alag-alag aayatan nikaal kar jod dete hain. Ek litre = 1000 cm3 aur 1 m3 = 1000 '
          'litre hota hai - isliye tanki ka paani litre me likhna ho to cm3 se 1000 se bhaag '
          'do.'),
    ('eg', 'Sawaal: 10 cm x 5 cm x 4 cm wale ghanabh (cuboid) ka aayatan aur kul prishth '
           'nikaalo.',
     '(1) Aayatan = l x b x h = 10 x 5 x 4 = 200 cm3. (2) lb = 50, bh = 20, hl = 40. (3) Kul '
     'prishth = 2(lb + bh + hl) = 2(50 + 20 + 40) = 2 x 110 = 220 cm2. (4) Jaanch: 200 cm3 = '
     '0.2 litre - yani is dibbe me 200 mL paani aayega. (5) Agar ise paani se bhar kar tanki me '
     'daalein to 200 cm3 paani uchlega.'),
    ('sol', 'Sawaal: 7 cm trijya aur 10 cm unchai wale belan (cylinder) ka aayatan, vakr '
            'prishth aur paani litre me nikaalo (pi = 22/7).',
     '(1) Aayatan = pi r^2 h = 22/7 x 7 x 7 x 10 = 22 x 70 = 1540 cm3. (2) Vakr prishth = 2 pi '
     'r h = 2 x 22/7 x 7 x 10 = 440 cm2. (3) Kul prishth = 2 pi r (r + h) = 440 + 2 x 22/7 x 7 '
     'x 7 = 440 + 308 = 748 cm2. (4) Paani me badlo: 1540 cm3 = 1540/1000 = 1.54 litre. (5) '
     'Jaanch: 1 litre = 1000 cm3, isliye 1.54 litre sahi hai - itna paani ek badi bottle me '
     'aata hai.'),
    ('warn', 'Galti: trijya aur vyas me ulajh jaana - sawaal me "vyas 14 cm" ho to trijya 7 cm '
             'leni hai. Aayatan aur prishth ke unit mila dena bhi aam galti hai (cm3 vs cm2). '
             'Shanku me tirchhi unchai (l) aur lamb unchai (h) alag hote hain - l ke bina vakr '
             'prishth ka formula nahi lagta; pehle l^2 = r^2 + h^2 se l nikaalo.'),
    ('note', 'Yaad rakho: 1 m3 = 1000 litre, 1 litre = 1000 cm3 aur 1 cm3 = 1 mL. Ghan ka '
             'aayatan a^3 hota hai - isliye bhuja doguni karne par aayatan 8 guna badh jaata hai; '
             'khaana banane ke bartan aur tanki ka design isi hisaab se hota hai.'),
    ('quiz', 'Heron ke sutra me s kya hai?', 'Ardh-parimap = (a + b + c)/2.'),
    ('quiz', '1 litre me kitne cm3?', '1000 cm3.'),
    ('try', 'Ghar ki naap', 'Ghar ke ek dibbe (dabba) ki lambai-chaudai-unchai naapo aur uska '
            'aayatan cm3 aur litre me likho. Iske baad ek balti ki trijya naap kar belan ka '
            'aayatan nikaalo aur batao - dibba balti me kitni baar aayega (dono volume ko '
            'bhaag do)?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Heron ka sutra likho.', 'Area = sqrt(s(s-a)(s-b)(s-c)), jahan s = (a + b + c)/2.'),
        ('Ghan ka aayatan aur kul prishth likho.', 'Aayatan = a^3; kul prishth = 6a^2.'),
        ('Ghanabh ka aayatan ka formula?', 'l x b x h.'),
        ('Shanku ka aayatan?', '(1/3) pi r^2 h.'),
        ('10 cm trijya wale gola ka prishth (pi = 3.14)?', '4 pi r^2 = 4 x 3.14 x 100 = 1256 cm2.'),
        ('1 m3 kitne litre?', '1000 litre.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Tribhuj ki bhujaayein 6, 8, 10 - Heron se area?', 's = 12, area = sqrt(12x6x4x2) = 24 cm2.'),
        ('Ghan ki bhuja 3 cm - aayatan aur prishth?', 'Aayatan 27 cm3; prishth 54 cm2.'),
        ('Belan ka vakr prishth ka formula?', '2 pi r h.'),
        ('Gola ka aayatan ka formula?', '(4/3) pi r^3.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 12: Statistics
# --------------------------------------------------------------------------
DEEP[(9, 'maths', 'ch12-statistics')] = [
    ('h2', '1. Aankde aur unka vargikaran'),
    ('p', 'Statistics me pehla kaam aankde (data) ikattha karna hai; jaise class ke 40 '
          'bachchon ke marks. Bina lagaye aankde ko kachcha (raw) data kehte hain; unhe chhote '
          'samuhon (class intervals) me lagane par baar-baar (frequency) table banti hai. '
          'Vistar (range) = adhiktam - nyuntam value - yeh batata hai ki data kitna faila hua '
          'hai. Bar graph alag-alag shreniyon ki tulna ke liye hota hai aur histogram lage '
          'class intervals ka chitr - isme khambhe (bars) bina khaali jagah ke chipke rehte '
          'hain. Data ko sambhalne se pehle hamesha table banao - isi se mean, median aur mode '
          'nikalna aasan hota hai.'),
    ('tbl', ['Pad', 'Matlab', 'Udaharan'],
     [['Kachcha data', 'Bina lagaye aankde', '45, 60, 38, 72, ...'],
      ['Range', 'Adhiktam - nyuntam', '72 - 38 = 34'],
      ['Class interval', 'Samuh ka bhaag', '40 - 50, 50 - 60'],
      ['Frequency', 'Har samuh me kitni baar', '40-50 me 8 bachche'],
      ['Bar graph', 'Alag-alag shreniyon ki tulna', 'Har subject ke average marks'],
      ['Histogram', 'Lagatar intervals ka chitr', 'Marks ka vitaran']]),
    ('h2', '2. Madhya (mean) nikaalna'),
    ('p', 'Madhya (mean) sabse zyada use hone wala ausat hai: mean = sab observation ka jod / '
          'total ginti. Jab data table me ho to mean = (har value x uski frequency) ka jod / '
          'kul frequency, yani (fixi ka jod)/(fi ka jod). Bade intervals ke liye "kalpit madhya" (assumed mean) '
          'tarika aata hai: mean = a + (fidi ka jod / fi ka jod), jahan di = xi - a; aur jab intervals ke '
          'beech ka antar samaan ho to step-deviation tarika. Madhya poore data ka santulan '
          'bindu hota hai, isliye isme har value ka yogdaan hota hai.'),
    ('h2', '3. Madhyak (median), bahulak (mode) aur unka upyog'),
    ('p', 'Madhyak (median) data ko chhote se bade kram me lagane ke baad beech ki value hoti '
          'hai - agar ginti visham (odd) ho to beech wali value, aur sam (even) ho to beech ki '
          'do values ka ausat. Bahulak (mode) woh value hai jo sabse zyada baar aati hai - jaise '
          'shoe shop me sabse zyada bikne wala size. Teenon ka apna kaam hai: madhya har value '
          'se prabhavit hota hai (ek bahut badi value use kheench leti hai), madhyak nahi - '
          'isliye ghar ki aay (income) jaise data me madhyak zyada sahi tasveer deta hai; aur '
          'bahulak se pata chalta hai ki sabse "popular" value kaunsi hai. Ek andaza: 3 x '
          'madhyak = bahulak + 2 x madhya (lagbhag).'),
    ('eg', 'Sawaal: 5 bachchon ke marks 8, 10, 12, 15, 15 hain. Madhya, madhyak aur bahulak '
           'nikaalo.',
     '(1) Madhya = (8 + 10 + 12 + 15 + 15)/5 = 60/5 = 12. (2) Kram me lagane par beech ki teesri '
     'value = 12, isliye madhyak = 12. (3) 15 do baar aaya hai, isliye bahulak = 15. (4) '
     'Range = 15 - 8 = 7. (5) Jaanch (lagbhag sambandh): 3 x madhyak = 36 aur bahulak + 2 x '
     'madhya = 15 + 24 = 39 - nazdiki hai, kyunki yeh sambandh sirf andaza hai.'),
    ('sol', 'Sawaal: Ek class me 20 bachchon ke marks ka table hai: 10 marks - 3 bachche, 20 - '
            '5, 30 - 7, 40 - 5. Madhya nikaalo.',
     '(1) Table banao: fixi = 10x3 = 30, 20x5 = 100, 30x7 = 210, 40x5 = 200. (2) fi ka jod = 3 + 5 + 7 '
     '+ 5 = 20. (3) fixi ka jod = 30 + 100 + 210 + 200 = 540. (4) Mean = 540/20 = 27. (5) Jaanch: 27 '
     'marks 20 aur 30 ke beech hai - kyunki 30 marks wale bachche sabse zyada (7) hain, isliye '
     'ausat 30 ke thoda paas hai. Bahulak = 30 (sabse zyada frequency).'),
    ('warn', 'Galti: madhyak nikaalne se pehle data ko kram me lagana bhool jaana - bina kram '
             'kiye beech ki value galat aayegi. Frequency table me ginti (fi) ke bajaye sirf '
             'values ko jod kar bhaag dena bhi aam galti hai; hamesha fixi ka jod karke kul '
             'frequency se bhaag do. Aur ek bahut badi value wale data me madhya ko hi ekmatra '
             'sahi naap maan lena - aise data ke liye madhyak zyada bharosemand hota hai.'),
    ('note', 'Yaad rakho: mean har value ka khyal rakhta hai, median madhya ki value batata hai '
          'aur mode sabse zyada baar aane wali value. Histogram me khambhe chipke hote hain '
          'aur bar graph me alag - kyunki histogram lagatar intervals ke liye hota hai.'),
    ('quiz', 'Range nikaalne ka formula?', 'Adhiktam - nyuntam value.'),
    ('quiz', 'Data 2, 3, 3, 5, 7 ka bahulak?', '3 - kyunki do baar aaya hai.'),
    ('try', 'Meri class ka survey', 'Apni class ke 20 doston ka favourite fruit poochho aur '
            'frequency table banao. Bahulak (sabse pasandeeda fruit) nikaalo, phir sabse zyada '
            'aur kam ginti ka antar (range) likho. Bar graph banao aur class me lagaao.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Madhya ka formula likho.', 'Mean = sab observation ka jod / total ginti (ya fixi ka jod / fi ka jod).'),
        ('Madhyak nikaalne se pehle kya karna zaroori?', 'Data ko chhote se bade kram me lagana.'),
        ('Data 4, 6, 6, 8, 10 ka mean aur mode?', 'Mean = 34/5 = 6.8; mode = 6.'),
        ('Range 45-15 kitna?', '30.'),
        ('Histogram aur bar graph me ek farak?', 'Histogram me khambhe chipke (lagatar intervals); bar graph me alag.'),
        ('Madhya kisi aur value se kab prabhavit hota hai?', 'Jab koi value bahut badi ya bahut chhoti ho - aise data me madhyak behtar hai.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Data 1, 2, 3, 4 ka madhyak?', '(2 + 3)/2 = 2.5 - even ginti me beech ki do ka ausat.'),
        ('Frequency table me kul frequency kaise nikaaloge?', 'Sab fi ko jod do (fi ka jod).'),
        ('Ek dukaan ke sandal ke size 6, 7, 7, 8 - kaunsa size zyada banwana chahiye?', 'Size 7 - bahulak.'),
        ('Kya madhya data me hamesha mojood hota hai?', 'Nahi - jab koi value na ho tab mean mojood hota hai, par mode kabhi nahi mil sakta.'),
    ]),
]

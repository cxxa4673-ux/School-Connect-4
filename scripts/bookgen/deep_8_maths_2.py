#!/usr/bin/env python3
"""
deep_8_maths_2.py - Class 8 Maths, chapters 6-10.

Distribute and multiply, proportional reasoning 1, fractions in disguise,
Baudhayana-Pythagoras theorem, proportional reasoning 2.
Full textbook depth with worked examples, Hinglish style.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 6: We Distribute, Yet Things Multiply
# --------------------------------------------------------------------------
DEEP[(8, 'maths', 'ch06-distribute-multiply')] = [
    ('h2', '1. Baantne ka niyam - distributive law'),
    ('p', 'Jab ek sankhya do sankhyaon ke jod par guna hoti hai, to woh har ek par alag-alag guna '
          'ho jaati hai - isi ko "distributive law" kehte hain: a x (b + c) = a x b + a x c. Jaise '
          '7 x 23 = 7 x (20 + 3) = 140 + 21 = 161. Yeh niyam ghatane par bhi chalta hai: a x (b - c) '
          '= a x b - a x c. Isi niyam se bade guna aasani se, dimaag me, kiye ja sakte hain.'),
    ('tbl', ['Roop', 'Matlab', 'Udaharan'],
     [['a(b + c)', 'Dono par guna', '5 x 34 = 5 x 30 + 5 x 4 = 170'],
      ['a(b - c)', 'Ghatane par bhi', '9 x 98 = 9 x 100 - 9 x 2 = 882'],
      ['(a + b)(c + d)', 'Chaar gunayab', '(x+2)(x+3) = x^2 + 5x + 6'],
      ['(a + b)^2', 'Identity', 'a^2 + 2ab + b^2'],
      ['(a + b)(a - b)', 'Identity', 'a^2 - b^2']]),
    ('h2', '2. Algebra me guna - bracket kholna'),
    ('p', 'Algebra me "2x(x + 3)" ka matlab hai 2x har pad se guna hoga: 2x x x + 2x x 3 = 2x^2 + '
          '6x. Do bracket: (x + 2)(x + 3) me pehle bracket ke har pad ko doosre ke har pad se guna '
          'karo - x x x + x x 3 + 2 x x + 2 x 3 = x^2 + 3x + 2x + 6 = x^2 + 5x + 6. Isi tarah '
          '(a + b)(a - b) = a^2 - b^2 - yahi "difference of squares" hai.'),
    ('eg', 'Sawaal: (x + 4)(x + 5) ko expand karo.',
     '(1) Pehla pad: x x x = x^2. (2) Bahari guna: x x 5 = 5x. (3) Andar guna: 4 x x = 4x. (4) '
     'Aakhri: 4 x 5 = 20. (5) Jod: x^2 + 5x + 4x + 20 = x^2 + 9x + 20. Jaanch: x = 1 rakho - '
     '(1+4)(1+5) = 5 x 6 = 30; doosri taraf 1 + 9 + 20 = 30 - sahi.'),
    ('h2', '3. Identity aur unke upyog'),
    ('p', 'Teen sarvalikaran (identities) sabse zyada kaam aate hain: (a + b)^2 = a^2 + 2ab + b^2; '
          '(a - b)^2 = a^2 - 2ab + b^2; (a + b)(a - b) = a^2 - b^2. Inse bade hisaab turant hote '
          'hain: 102^2 = (100 + 2)^2 = 10000 + 400 + 4 = 10404. 99 x 101 = (100 - 1)(100 + 1) = '
          '10000 - 1 = 9999. Pariksha me "guna karo bina seedha" wale sawaal inhi par aate hain.'),
    ('tbl', ['Guna', 'Tod kar likho', 'Jawab'],
     [['102^2', '(100 + 2)^2', '10404'],
      ['98^2', '(100 - 2)^2', '9604'],
      ['99 x 101', '(100 - 1)(100 + 1)', '9999'],
      ['103 x 97', '(100 + 3)(100 - 3)', '9991'],
      ['(x + 7)^2', 'x^2 + 14x + 49', 'identity']]),
    ('sol', 'Sawaal: 103 x 107 ko identity se nikaalo.',
     '(1) 103 = 100 + 3 aur 107 = 100 + 7 likho. (2) (100 + 3)(100 + 7) me x = 100 maano to form '
     '(x + a)(x + b) = x^2 + (a + b)x + ab hai. (3) Yahan x^2 = 10000, (a + b)x = 10 x 100 = 1000, '
     'ab = 3 x 7 = 21. (4) Jod: 10000 + 1000 + 21 = 11021. (5) Jaanch: seedha guna karke dekho - '
     '103 x 107 = 11021 - sahi.'),
    ('warn', 'Galti: (x + 3)^2 ko x^2 + 9 likh dena - beech ka pad 2ab bhoolna. (x + 3)^2 = x^2 + '
             '6x + 9. Isliye har identity me beech ka 2ab likhna kabhi na bhoolo.'),
    ('note', 'Yaad rakho: distributive law sirf ganit me nahi - rozana bhi chalta hai: "2 tofe, har '
          'tofe me 3 kitab aur 2 pen" = 2 x (3 + 2) = 10 cheezein. Aur computer me bhi yeh niyam '
          'kaam aata hai - jaise 1024 ko 1000 + 24 tod kar hisaab karna.'),
    ('quiz', 'a(b + c) ka formula likho.', 'a x b + a x c.'),
    ('quiz', '(a + b)(a - b) ka parinam?', 'a^2 - b^2.'),
    ('try', 'Dimaag se guna', 'Inhe identity se karo: 101^2, 99^2, 51 x 49. Neeche likho: kaunse '
            'sabse aasan lage.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('(x + 6)(x + 2) expand karo.', 'x^2 + 8x + 12.'),
        ('(x - 5)^2 likho.', 'x^2 - 10x + 25.'),
        ('99^2 identity se nikaalo.', '(100 - 1)^2 = 10000 - 200 + 1 = 9801.'),
        ('3x(2x + 5) ko expand karo.', '6x^2 + 15x.'),
        ('(a + b)^2 me beech ka pad kya hai?', '2ab.'),
        ('7 x 106 ko distributive law se karo.', '7 x 100 + 7 x 6 = 700 + 42 = 742.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('(x + 1)(x - 1) ka jawab?', 'x^2 - 1.'),
        ('105 x 95 ko identity se karo.', '(100 + 5)(100 - 5) = 10000 - 25 = 9975.'),
        ('2(x + 3) + 5(x + 1) simplify karo.', '2x + 6 + 5x + 5 = 7x + 11.'),
        ('Kya (x + 2)^2 = x^2 + 4?', 'Nahi - x^2 + 4x + 4 hota hai.'),
        ('Identity ka ek rozana udaharan likho.', '2 thaile x (3 + 2) cheezein = 10 cheezein.'),
        ('Ek line: identity ka faayda?', 'Bada guna chhote-kadam me - galti kam, speed zyada.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 7: Proportional Reasoning 1
# --------------------------------------------------------------------------
DEEP[(8, 'maths', 'ch07-proportional-reasoning-1')] = [
    ('h2', '1. Anupat (ratio)'),
    ('p', 'Anupat do sankhyaon ka tulna hai - batata hai ki pehli sankhya doosri se kitni guna hai. '
          '3:4 ka matlab hai pehli 3 hisse, doosri 4 hisse. Anupat me koi ikai (unit) nahi likhi '
          'jaati - dono sankhyaon ki ikai same honi chahiye. Anupat ko chhote roop me likhna achha '
          'hota hai: 12:18 = 2:3 (dono ko 6 se bhaag diya). Aur 2:3 ko 19/20 %.'),
    ('tbl', ['Anupat', 'Arth'],
     [['2:3', 'Pehli 2 hisse, doosri 3 hisse'],
      ['1:4', 'Pehli 1 guna, doosri 4 guna'],
      ['5:5', 'Barabar (matlab 1:1)'],
      ['12:18', 'Chhota roop 2:3']]),
    ('h2', '2. Samanupat (proportion) aurunitary method'),
    ('p', 'Jab do anupat barabar hon to use samanupat kehte hain: 2:3 = 4:6 (dono me cross guna '
          'barabar - 2 x 6 = 3 x 4 = 12). Isi se "a:b :: c:d" likhte hain aur a x d = b x c. '
          'Unitary method: pehle 1 cheez ka maan nikaalo, phir jo chahiye uska. Jaise 5 kitab ka '
          'daam 200 rupaye to 1 kitab 40 rupaye, aur 8 kitab 8 x 40 = 320 rupaye.'),
    ('eg', 'Sawaal: 4 pen ka daam 60 rupaye hai - 9 pen ka daam kya hoga?',
     '(1) Unitary method: 4 pen = 60 rupaye. (2) 1 pen = 60 ÷ 4 = 15 rupaye. (3) 9 pen = 9 x 15 = '
     '135 rupaye. (4) Jaanch anupat se: 4:9 = 60:x, isliye 4x = 540, x = 135 - sahi. Isliye 9 pen '
     'ka daam 135 rupaye.'),
    ('h2', '3. Seedha aur vyutkram samanupat'),
    ('p', 'Seedha samanupat (direct proportion): dono cheezein saath badhti-ghti hain - jaise pen '
          'zyada to daam zyada; samay zyada to kaam zyada. Vyutkram samanupat (inverse proportion): '
          'ek badhe to doosra ghate - jaise kaam karne wale mazdoor zyada hon to samay kam; raftaar '
          'zyada ho to samay kam. Pehchaan: dono ka guna (product) constant rahe to vyutkram; dono '
          'ka bhaag (ya # relation) constant rahe to seedha.'),
    ('tbl', ['Sthiti', 'Prakar', 'Gun'],
     [['Pen zyada - daam zyada', 'Seedha', 'daam ÷ pen = sthir'],
      ['Mazdoor zyada - samay kam', 'Vyutkram', 'mazdoor x samay = sthir'],
      ['Raftaar zyada - samay kam', 'Vyutkram', 'raftaar x samay = doori'],
      ['Doori zyada - tel zyada', 'Seedha', 'tel ÷ doori = sthir']]),
    ('sol', 'Sawaal: 6 mazdoor ek deewar 12 din me banate hain - 9 mazdoor kitne din me banayenge?',
     '(1) Yeh vyutkram samanupat hai - mazdoor zyada to samay kam. (2) Product sthir: mazdoor x '
     'samay = 6 x 12 = 72. (3) Ab 9 mazdoor ke liye: 9 x samay = 72. (4) samay = 72 ÷ 9 = 8 din. '
     '(5) Samajh: 9 ÷ 6 guna zyada log, isliye din 12 x 6/9 = 8. Isliye 8 din.'),
    ('warn', 'Galti: har sawaal ko seedha samanupat maan lena. Pehle poochho - "zyada ka matlab '
             'zyada ya kam?" Mazdoor zyada = din kam (vyutkram); pen zyada = daam zyada (seedha). '
             'Galat prakar chunne se jawab ulta aata hai.'),
    ('note', 'Yaad rakho: samanupat ka cross-guna niyam a x d = b x c bahut kaam aata hai - jaise '
          'map, recipe aur speed ke sawaalon me. Aur "rate" (per unit maan) hamesha pehle nikaalo - '
          'unitary method ka dil wahi hai.'),
    ('quiz', '2:3 aur 4:6 samanupat hain?', 'Haan - 2 x 6 = 3 x 4 = 12 (cross guna barabar).'),
    ('quiz', 'Unitary method me pehla kadam kya?', 'Ek cheez ka maan nikaalna.'),
    ('try', 'Recipe ka ganit', 'Ek recipe lo (jaise 4 log ke liye 2 cup chawal). 6 log ke liye kitna '
            'chahiye? Anupat se hisaab karo aur likho.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('15:25 ko chhote roop me likho.', '3:5.'),
        ('5 kg seb ka daam 250 rupaye - 8 kg ka?', '1 kg = 50, 8 kg = 400 rupaye.'),
        ('2:7 :: 8:x me x kya hoga?', '2x = 56, x = 28.'),
        ('4 mazdoor 10 din - 8 mazdoor kitne din?', 'Vyutkram: 4 x 10 = 40; 40 ÷ 8 = 5 din.'),
        ('100 km me 8 litre - 250 km me kitna?', 'Seedha: 8 ÷ 100 x 250 = 20 litre.'),
        ('Seedha aur vyutkram me ek-ek udaharan likho.', 'Seedha - pen-daam; vyutkram - mazdoor-samay.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Anupat 3:4 ko pratishat me likho.', '3/4 = 75%.'),
        ('12:18 ka chhota roop?', '2:3.'),
        ('Kya 3, 4, 9, 12 samanupat me hain?', '3 x 12 = 36 aur 4 x 9 = 36 - haan.'),
        ('6 kitab 480 rupaye - 1 kitab?', '80 rupaye (unitary).'),
        ('Speed 60 km/h, samay 3 ghante - doori?', '180 km (seedha - doori = speed x samay).'),
        ('Ek line: anupat ka faayda?', 'Do cheezon ka rishta saaf dikhata hai - tulna aasan.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 8: Fractions in Disguise
# --------------------------------------------------------------------------
DEEP[(8, 'maths', 'ch08-fractions-in-disguise')] = [
    ('h2', '1. Ek hi cheez - chaar roop'),
    ('p', 'Ek hi maan ko alag-alag tarike se likha ja sakta hai: 1/2 = 0.5 = 50% = 1:2. Bhinn '
          '(fraction), dashamlav (decimal), pratishat (percent) aur anupat (ratio) - chaaron ek hi '
          'baat ke "bhes" (disguise) hain. Isliye sawaal me jo roop diya ho use samajh kar doosre '
          'roop me badalna aana chahiye - isse hisaab aasan ho jaata hai.'),
    ('tbl', ['Bhinn', 'Dashamlav', 'Pratishat'],
     [['1/2', '0.5', '50%'],
      ['1/4', '0.25', '25%'],
      ['3/4', '0.75', '75%'],
      ['1/5', '0.2', '20%'],
      ['3/8', '0.375', '37.5%']]),
    ('h2', '2. Badalne ke niyam'),
    ('p', 'Bhinn se dashamlav: ansh (numerator) ko har (denominator) se bhaag do - 3/4 = 0.75. '
          'Dashamlav se bhinn: dashamlav ke ankon ko 10, 100, 1000 par likho aur chhota karo - 0.6 = '
          '6/10 = 3/5. Bhinn se pratishat: 100 se guna karo - 2/5 x 100 = 40%. Pratishat se bhinn: '
          '100 se bhaag do - 45% = 45/100 = 9/20. Anupat se bhinn: dono pado ko jod kar har banao - '
          '2:3 = 2/5 aur 3/5.'),
    ('eg', 'Sawaal: 3/8 ko dashamlav aur pratishat me likho.',
     '(1) Dashamlav: 3 ÷ 8 = 0.375. (2) Pratishat: 0.375 x 100 = 37.5%. (3) Doosra tarika: 3/8 = '
     '3/8 x 100% = 300/8% = 37.5%. (4) Jaanch: 37.5% ka matlab 37.5/100 = 0.375 - sahi. Isliye '
     '3/8 = 0.375 = 37.5%.'),
    ('h2', '3. Bhinn ka jod-ghatav-guna-bhaag'),
    ('p', 'Jod-ghatav ke liye har (denominator) samaan karo - 1/2 + 1/3 = 3/6 + 2/6 = 5/6. Guna me '
          'seedha: ansh x ansh, har x har - 2/3 x 3/4 = 6/12 = 1/2. Bhaag me doosri bhinn ko palat '
          'kar guna karo - 2/3 ÷ 4/5 = 2/3 x 5/4 = 10/12 = 5/6. Dashamlav ka guna-bhaag aasan hai '
          '- par dhyan do: 0.2 x 0.3 = 0.06 (do dashamlav sthaan).'),
    ('tbl', ['Kriya', 'Tarika', 'Udaharan'],
     [['Jod', 'Har samaan karo', '1/2 + 1/4 = 3/4'],
      ['Ghatav', 'Har samaan karo', '5/6 - 1/3 = 1/2'],
      ['Guna', 'Ansh-ansh, har-har', '2/5 x 5/8 = 1/4'],
      ['Bhaag', 'Doosri palat kar guna', '3/4 ÷ 1/2 = 3/2'],
      ['Dashamlav', 'Sthaan gino', '0.5 x 0.2 = 0.10']]),
    ('sol', 'Sawaal: 2/3 aur 3/4 me kaunsa bada hai? Do tarike se batao.',
     '(1) Tarika 1 - har samaan karo: 2/3 = 8/12 aur 3/4 = 9/12. 9 > 8, isliye 3/4 bada. (2) Tarika '
     '2 - dashamlav: 2/3 = 0.666..., 3/4 = 0.75. 0.75 bada, isliye 3/4 bada. (3) Tarika 3 - cross '
     'guna: 2 x 4 = 8 aur 3 x 3 = 9; jis taraf bada guna, wahi bhinn bada. (4) Aakhir me likho: '
     'teenon tarike ek hi jawab dete hain - 3/4 bada.'),
    ('warn', 'Galti: jod me har ko bhi jod dena - 1/2 + 1/2 = 2/4 likh dena (galat). Har wahi '
             'rehta hai: 1/2 + 1/2 = 1. Guna me alag tarika hai (har-har guna hota hai) - isliye '
             'jod aur guna ke niyam milao nahi.'),
    ('note', 'Yaad rakho: pratishat ka matlab hi "sau me se" hai - 25% = 25/100. Isliye pratishat '
          'wale sawaal me pehle bhinn banao, phir hisaab. Aur "of" ka matlab guna hota hai: 25% of '
          '200 = 25/100 x 200 = 50.'),
    ('quiz', '1/4 ko pratishat me likho.', '25%.'),
    ('quiz', '0.75 ka bhinn roop kya?', '75/100 = 3/4.'),
    ('try', 'Mera bhes-badal chart', 'Apni pasand ke 5 bhinn lo aur unhe dashamlav-pratishat me badlo. '
            'Neeche likho: kaunsa bhinn baar-baar aata hai?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('5/8 ko dashamlav me likho.', '0.625.'),
        ('3/5 ko pratishat me likho.', '60%.'),
        ('60% ko bhinn me likho (chhota roop).', '3/5.'),
        ('2/3 + 1/6 = ?', '4/6 + 1/6 = 5/6.'),
        ('3/4 ÷ 3/8 = ?', '3/4 x 8/3 = 2.'),
        ('Anupat 3:5 ko bhinn me likho.', '3/8 aur 5/8.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('0.2 x 0.4 = ?', '0.08.'),
        ('7/10 aur 2/3 me kaunsa bada?', 'Cross guna: 21 > 20, isliye 7/10 bada.'),
        ('1/2 + 1/3 - 1/6 = ?', '3/6 + 2/6 - 1/6 = 4/6 = 2/3.'),
        ('12.5% ko bhinn me likho.', '1/8.'),
        ('Kya 0.5 aur 50% barabar?', 'Haan - dono 1/2 ke roop hain.'),
        ('Ek line: bhinn ke mukhya teen roop?', 'Bhinn, dashamlav, pratishat - ek hi maan ke bhes.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 9: The Baudhayana-Pythagoras Theorem
# --------------------------------------------------------------------------
DEEP[(8, 'maths', 'ch09-baudhayana-pythagoras')] = [
    ('h2', '1. Samkon (right-angled) triangle'),
    ('p', 'Samkon triangle me ek kona 90 hota hai. Iski teen bhujaayein: samkon banane wali do '
          'bhujaayein "aadhaar (base)" aur "lamb (perpendicular)" kehlati hain, aur 90 ke saamne '
          'wali sabse badi bhuja "karn (hypotenuse)" hoti hai. Karn hamesha samkon ke saamne hoti '
          'hai - isliye woh sabse lambi hoti hai. Isi triangle par Baudhayana-Pythagoras ka niyam '
          'lagta hai.'),
    ('tbl', ['Naam', 'Kahan', 'Khaas baat'],
     [['Aadhaar (base)', 'Samkon ke paas ek traf', 'Chhoti/badi ho sakti hai'],
      ['Lamb (height)', 'Samkon ke paas doosri traf', '90 par'],
      ['Karn (hypotenuse)', '90 ke saamne', 'Sabse lambi bhuja']]),
    ('h2', '2. Theorem - niyam'),
    ('p', 'Samkon triangle me karn ka varg (square) baaki do bhujaon ke vargon ke jod ke barabar '
          'hotaa hai: (karn)^2 = (aadhaar)^2 + (lamb)^2. Matlab agar aadhaar 3 aur lamb 4 ho to '
          'karn ka varg = 9 + 16 = 25, isliye karn = 5. Iska ulta (converse) bhi sach hai - agar '
          'kisi triangle me ek bhuja ka varg baaki do ke vargon ke jod ke barabar ho, to woh '
          'samkon triangle hai.'),
    ('eg', 'Sawaal: Ek samkon triangle me aadhaar 9 cm aur lamb 12 cm hai - karn nikaalo.',
     '(1) Formula: karn^2 = aadhaar^2 + lamb^2. (2) Rakho: karn^2 = 9^2 + 12^2 = 81 + 144 = 225. '
     '(3) Karn = varg-mool 225 = 15 cm. (4) Jaanch: 15^2 = 225 = 81 + 144 - sahi. Isliye karn 15 '
     'cm hai.'),
    ('h2', '3. Triplets aur itihaas'),
    ('p', 'Pythagorean triplet aise teen poore numbers hote hain jo niyam ko sahi karte hain - jaise '
          '(3, 4, 5), (5, 12, 13), (8, 15, 17), (7, 24, 25), (20, 21, 29). Inhe banana: (2m, m^2 - '
          '1, m^2 + 1) - m ke liye koi bhi number lo, m > 1. Itihaas ki baat: yeh niyam Bharat ke '
          '"Baudhayana Shulbasutra" me Pythagoras se lagbhag 300 saal pehle kisi tarah likha hua '
          'tha - isliye hum ise "Baudhayana-Pythagoras theorem" kehte hain.'),
    ('tbl', ['m', '2m', 'm^2 - 1', 'm^2 + 1', 'Triplet'],
     [['2', '4', '3', '5', '(3, 4, 5)'],
      ['3', '6', '8', '10', '(6, 8, 10)'],
      ['4', '8', '15', '17', '(8, 15, 17)'],
      ['5', '10', '24', '26', '(10, 24, 26)'],
      ['6', '12', '35', '37', '(12, 35, 37)']]),
    ('sol', 'Sawaal: Kya (6, 8, 10) ek samkon triangle ka triplet hai? Jaanch karo.',
     '(1) Sabse badi bhuja 10 - wahi karn hogi. (2) Karn ka varg: 10^2 = 100. (3) Baaki do ka jod: '
     '6^2 + 8^2 = 36 + 64 = 100. (4) Dono barabar - 100 = 100. (5) Isliye haan, (6, 8, 10) valid '
     'triplet hai. Aakhir me likho: isi tarah 3-4-5 ka gunak bhi hamesha triplet hota hai.'),
    ('warn', 'Galti: sabse lambi bhuja ko pehchaanna bhoolna. Sawaal me 3, 4, 5 diya ho to 5 karn '
             'hai; par agar 6, 8, 10 ho to karn 10 hai. Galti se agar 6^2 + 10^2 = 8^2 likh do to '
             'hisaab galat - pehle karn chuno.'),
    ('note', 'Yaad rakho: is theorem ka ulta (converse) building aur carpentry me kaam aata hai - '
          'mason "3-4-5" rassi se 90 ka kona banate hain. Aur Bhaskaracharya ne is theorem ka '
          '"proof" bhi likha (Behold! wala chitra-tarika - bina shabd, chitra se saaboot).'),
    ('quiz', 'Theorem ka formula likho.', '(karn)^2 = (aadhaar)^2 + (lamb)^2.'),
    ('quiz', 'Karn kahan hoti hai?', 'Samkon (90) ke saamne - sabse lambi bhuja.'),
    ('try', 'Triplet banayo', 'Formula (2m, m^2 - 1, m^2 + 1) se m = 7 aur m = 8 ke triplet banao aur '
            'jaanch karo.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Aadhaar 5, lamb 12 - karn?', '13 (25 + 144 = 169).'),
        ('Karn 26, lamb 24 - aadhaar?', '10 (676 - 576 = 100).'),
        ('Kya (9, 12, 15) triplet hai?', 'Haan - 81 + 144 = 225 = 15^2.'),
        ('Theorem kis kitab me Pythagoras se pehle likha tha?', 'Baudhayana Shulbasutra me.'),
        ('5 m ki rassi se 90 ka kona kaise?', '3-4-5 ka gunak - teen taraf naap kar rassi se.'),
        ('Converse theorem kya hai?', 'Agar bhujaon ke varg ka jod karn ke varg ke barabar ho to '
         'triangle samkon hai.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('(7, 24, 25) me karn kaun?', '25 - 49 + 576 = 625.'),
        ('m = 9 se triplet banao.', '(18, 80, 82) - 18^2 + 80^2 = 324 + 6400 = 6724 = 82^2.'),
        ('10 m ladder, deewar 8 m - niche kitni door?', '6 m (100 - 64 = 36).'),
        ('Kya (2, 3, 4) triplet hai?', 'Nahi - 4 + 9 = 13, 16 nahi.'),
        ('Ek shabd: 90 ke saamne wali bhuja?', 'Karn (hypotenuse).'),
        ('Ek line: theorem ka faayda?', 'Do bhujaayein pata hon to teesri turant - naapne ki zaroorat '
         'nahi.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 10: Proportional Reasoning 2
# --------------------------------------------------------------------------
DEEP[(8, 'maths', 'ch10-proportional-reasoning-2')] = [
    ('h2', '1. Anupat me baantna'),
    ('p', 'Kisi cheez ya rakam ko anupat me baantne ke liye pehle kul hisse gino. 2:3 me kul 5 hisse '
          '(2 + 3). Iske baad ek hisse ka maan nikaalo, phir har hisse ko guna karo. Jaise 500 '
          'rupaye 2:3 me baantne hain - 1 hissa = 500 ÷ 5 = 100; isliye pehla hissa 2 x 100 = 200 '
          'aur doosra 3 x 100 = 300. Jaanch: 200 + 300 = 500 - sahi.'),
    ('tbl', ['Anupat', 'Kul hisse', '500 ka baantwara'],
     [['2:3', '5', '200 + 300'],
      ['1:4', '5', '100 + 400'],
      ['3:7', '10', '150 + 350'],
      ['1:2:3', '6', '83.33 + 166.67 + 250 (approx)']]),
    ('h2', '2. Teen ya zyada pad wala baantwara'),
    ('p', 'Do se zyada pad: 1:2:3 matlab kul 6 hisse. Agar 600 rupaye hain - 1 hissa = 100, isliye '
          '100, 200, 300. Isi tarah "labh-baantwara" (profit sharing) me nivesh ke anupat me '
          'baantte hain: A ne 2000 aur B ne 3000 lagaya to anupat 2:3 hai - kul labh 500 me A ko '
          '200 aur B ko 300. Isi anupat se mixture ke sawaal (doodh-paani) bhi hote hain.'),
    ('eg', 'Sawaal: 900 rupaye A, B, C me 2:3:4 ke anupat me baanto.',
     '(1) Kul hisse: 2 + 3 + 4 = 9. (2) 1 hissa = 900 ÷ 9 = 100. (3) A = 2 x 100 = 200. (4) B = '
     '3 x 100 = 300. (5) C = 4 x 100 = 400. Jaanch: 200 + 300 + 400 = 900 - sahi.'),
    ('h2', '3. Pie chart aur scale drawing'),
    ('p', 'Pie chart me poora gol 360 hota hai - isliye hisse ko degree me badalte hain: 25% = 90, '
          '50% = 180, 10% = 36. Formula: kona = (hissa ÷ kul) x 360. Scale drawing (map, naksha) me '
          'asli naap ka chhota roop use hota hai - jaise 1 cm = 5 km ka matlab scale 1:500000. '
          'Scale se doori nikaalna: naksha ki doori x scale. Isi tarah aakar bhi bade-chhote banate '
          'hain.'),
    ('tbl', ['Pratishat', 'Degree (pie chart)'],
     [['10%', '36'],
      ['25%', '90'],
      ['33.3% (1/3)', '120'],
      ['50%', '180'],
      ['75%', '270']]),
    ('sol', 'Sawaal: Ek class me 40 vidyarthi hain - 25% cricket, 35% football, 40% kabbadi khelte '
          'hain. Pie chart ke kone nikaalo.',
     '(1) Cricket: 25% → 25/100 x 360 = 90. (2) Football: 35% → 35/100 x 360 = 126. (3) Kabbadi: '
     '40% → 40/100 x 360 = 144. (4) Jaanch: 90 + 126 + 144 = 360 - poora gol. (5) Sankhya me: '
     'cricket 10, football 14, kabbadi 16 (kul 40) - sahi. Aakhir me likho: pie chart hisse-dar-'
     'hisse ka sabse saaf chitra hai.'),
    ('warn', 'Galti: pie chart me pratishat ko seedha degree likh dena - 25% ko 25 likh dena. Poora '
             'gol 360 hota hai, isliye 25% = 90. Har hisse ka jod 360 hona chahiye - yahi jaanch.'),
    ('note', 'Yaad rakho: map ka scale "1:n" ka matlab hai - naksha ki 1 unit, asli n unit. Agar '
          'naksha me 3 cm aur scale 1:100000 ho to asli doori 3 x 100000 = 300000 cm = 3 km. '
          'Anupat hi scale ka pitaji hai.'),
    ('quiz', '2:3:5 me kul kitne hisse?', '10 (2 + 3 + 5).'),
    ('quiz', '40% ka pie chart kona kya?', '144 (40/100 x 360).'),
    ('try', 'Mere din ka pie chart', 'Apne 24 ghante ko baanto - neend 8 gh, school 7 gh, padhai 3 '
            'gh, khel 2 gh, baaki 4 gh. Har hisse ka kona nikaalo aur chart banao.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('450 rupaye 2:7 me baanto.', 'Kul 9: 100 aur 350.'),
        ('1:2:3 me 1200 baanto.', 'Kul 6: 200, 400, 600.'),
        ('25% ka kona?', '90.'),
        ('Scale 1:200000, naksha 4 cm - asli doori?', '4 x 200000 = 800000 cm = 8 km.'),
        ('A ne 3000, B ne 6000 lagaya; labh 900 - A ka hissa?', 'Anupat 1:2, kul 3: A = 300.'),
        ('Pie chart ke kono ka jod kitna hota hai?', '360.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('30% ka kona nikaalo.', '108 (30/100 x 360).'),
        ('Doodh-paani 3:2, kul 40 litre - doodh kitna?', 'Kul 5: 1 hissa 8, doodh 24 litre.'),
        ('1:1:1:1 ka matlab?', 'Chaaron barabar - har ek 25%.'),
        ('5 km = 500000 cm - scale?', '1:100000 (agar naksha 5 cm ho).'),
        ('Ek shabd: pie chart ka poora gol?', '360 degree.'),
        ('Ek line: baantwara ka pehla kadam?', 'Kul hisse gino - phir ek hissa nikaalo.'),
    ]),
]

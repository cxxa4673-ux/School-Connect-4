#!/usr/bin/env python3
"""
deep_8_maths_1.py - Class 8 Maths, chapters 1-5.

Square and cube, power play, story of numbers, quadrilaterals, number play.
Full textbook depth with worked examples, Hinglish style.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 1: A Square and A Cube
# --------------------------------------------------------------------------
DEEP[(8, 'maths', 'ch01-square-and-cube')] = [
    ('h2', '1. Varg (square) - paribhasha aur gun'),
    ('p', 'Kisi sankhya ka varg usko khud se guna karne par milta hai: 7 x 7 = 49, isliye 7 ka varg '
          '49 hai. Varg ki ikai (unit) varg-metre ya varg-cm me naapte hain. Perfect square wo '
          'sankhya hai jiska varg-mool poora number ho - jaise 1, 4, 9, 16, 25, 36, ... Iski '
          'pehchaan ke gun: (1) perfect square ke ant me 0, 1, 4, 5, 6 ya 9 hota hai - 2, 3, 7, 8 '
          'kabhi nahi. (2) Jis sankhya ke ant me 1 ya 9 ho, uske varg ke ant me 1 aata hai. (3) '
          'Perfect square me ant ke zero ki sankhya hamesha jodi (even) me hoti hai - 100, 400, '
          '90000.'),
    ('tbl', ['Sankhya', 'Varg', 'Ant ka ank'],
     [['11', '121', '1'],
      ['12', '144', '4'],
      ['15', '225', '5'],
      ['19', '361', '1'],
      ['25', '625', '5'],
      ['30', '900', '0 (do zero)']]),
    ('h2', '2. Varg-mool (square root) nikalne ke tarike'),
    ('p', 'Varg-mool nikalne ke teen aasan tarike hain: (1) Prime factorisation - sankhya ko abhajya '
          'gunankhand me todo, jodi (pair) banao, har jodi se ek-ek gunaank lo. (2) Repeated '
          'subtraction - sankhya se 1, 3, 5, 7... baar-baar ghatao; kitni baar ghata, wahi varg-mool. '
          '(3) Long division - badi sankhya ke liye sabse pakka tarika. Anuman (estimation) ke liye '
          'jaano: 40^2 = 1600 aur 50^2 = 2500, isliye 1764 ka varg-mool 40 se 50 ke beech hoga.'),
    ('eg', 'Sawaal: 1764 ka varg-mool nikaalo.',
     '(1) Prime factorisation: 1764 = 2 x 882 = 2 x 2 x 441 = 2^2 x 3^2 x 7^2. (2) Har jodi se ek '
     'gunaank lo: 2, 3, 7. (3) Guna karo: 2 x 3 x 7 = 42. (4) Jaanch: 42 x 42 = 1764 - sahi. '
     'Isliye varg-mool 42.'),
    ('h2', '3. Ghan (cube) aur ghan-mool'),
    ('p', 'Ghan usko do baar khud se guna karne par milta hai: 3 x 3 x 3 = 27, isliye 3 ka ghan 27. '
          'Ghan ke ant ka ank us sankhya ke ant ke ank se hi tay hota hai - 1^3 = 1, 2^3 = 8, 3^3 = '
          '27, 4^3 = 64, 5^3 = 125, 6^3 = 216, 7^3 = 343, 8^3 = 512, 9^3 = 729, 0^3 = 0. Isliye '
          'ghan-mool ka ant ka ank turant pata chal jaata hai (jaise 13824 ka ant ka ank 4 hai to '
          'ghan-mool ke ant ka ank 4 hoga). Ghan-mool ke liye prime factorisation me teen-teen ka '
          'samuh banao.'),
    ('eg', 'Sawaal: 13824 ka ghan-mool nikaalo.',
     '(1) 13824 = 2 x 6912 = 2^9 x 27 = 2^9 x 3^3. (2) Teen-teen ka samuh: (2 x 2 x 2) x (2 x 2 x 2) '
     'x (2 x 2 x 2) x (3 x 3 x 3). (3) Har samuh se ek gunaank: 2, 2, 2, 3. (4) Guna: 2 x 2 x 2 x 3 '
     '= 24. (5) Jaanch: 24 x 24 x 24 = 13824 - sahi.'),
    ('sol', 'Sawaal: Kya 500 ek perfect square hai? Karan batao.',
     '(1) 500 ka ant me do zero hain - perfect square me zero ki ginti jodi honi chahiye, do to jodi '
     'hai. (2) Isliye 500 ko todte hain: 500 = 2^2 x 5^3. (3) Yahan 5 ki ghat (3) vishm (odd) hai - '
     'jodi nahi bana sakte. (4) Isliye 500 perfect square nahi hai. (5) Ant me likho: perfect '
     'square ke gunankhand me har abhajya ki ghat jodi me hoti hai.'),
    ('warn', 'Galti: varg-mool nikaalte waqt gunaank ko jod dena - 2 + 3 + 7 = 12 likh dena. '
             'Varg-mool me jodi (pair) se ek-ek gunaank nikalta hai aur phir guna (multiply) hota '
             'hai - 2 x 3 x 7 = 42.'),
    ('note', 'Yaad rakho: "Pythagorean triplet" ka formula: (2m, m^2 - 1, m^2 + 1) - jaise m = 2 se '
             '(4, 3, 5); m = 3 se (6, 8, 10); m = 4 se (8, 15, 17). Aur 1 se 9 tak ke varg aur ghan '
             'zubani yaad rakho - isse sab calculator-free nikal jaata hai.'),
    ('quiz', 'Perfect square ke ant me kaunse ank aa sakte hain?', '0, 1, 4, 5, 6, 9 - inke alawa '
            'nahi.'),
    ('quiz', '169 ka varg-mool kya hoga?', '13 (13 x 13 = 169).'),
    ('try', 'Varg aur ghan ki table', '1 se 20 tak ke varg aur 1 se 10 tak ke ghan ka chart banao. '
            'Neeche likho: kaunse varg 100 aur 400 ke beech hain?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('196 ka varg-mool nikaalo (prime factorisation se).', '2^2 x 7^2 se 2 x 7 = 14.'),
        ('2197 ka ghan-mool kya hai?', '13 - kyunki 13^3 = 2197.'),
        ('Kya 216 ek perfect cube hai?', 'Haan - 6^3 = 216.'),
        ('900 me kitne zero hain aur kya woh perfect square hai?', 'Do zero (jodi) aur 30^2 = 900 - '
         'haan.'),
        ('Ek sankhya ka varg 1 se badha - 1, 3, 5, 7... kyun?', 'Repeated subtraction ke tarike se - '
         'varg-mool nikalne ka ek tarika.'),
        ('1000 ka ghan-mool kya hai?', '10 - kyunki 10^3 = 1000.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Kya 2, 3, 7, 8 se koi perfect square khatam ho sakta hai?', 'Nahi - sirf 0, 1, 4, 5, 6, 9.'),
        ('1024 ka varg-mool likho.', '32 (2^10 ka aadha - 2^5 = 32).'),
        ('Ek perfect square likho jiske ant me 6 ho.', '16, 36, 196 - jaise 196.'),
        ('3 m ke varg-kshetra ka area kya hoga?', '9 varg-metre (agar bhuja 3 m ho).'),
        ('Kya 2^3 + 3^3 ek perfect cube hai?', '8 + 27 = 35 - nahi, 35 perfect cube nahi.'),
        ('Ek line: varg aur ghan me antar?', 'Varg = do baar guna (n x n); ghan = teen baar '
         '(n x n x n).'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 2: Power Play
# --------------------------------------------------------------------------
DEEP[(8, 'maths', 'ch02-power-play')] = [
    ('h2', '1. Ghaat (exponent) ka matlab'),
    ('p', 'Bade-bade guna ko chhota likhne ka tarika hai "ghaat": 2 x 2 x 2 x 2 x 2 = 2^5. Yahan 2 '
          '"adhaar (base)" hai aur 5 "ghaatank (exponent)" - ise "2 ki ghat 5" padhte hain. Dhyaan '
          'do: 2^5 = 32, par 2 x 5 = 10 - ghaat guna nahi hai, baar-baar guna hai. Ghaat ki madad se '
          'bahut badi-bahut chhoti sankhyaein aasani se likhi jaati hain.'),
    ('tbl', ['Roop', 'Matlab', 'Udaharan'],
     [['2^5', '2 paanch baar guna', '32'],
      ['10^3', '10 teen baar guna', '1000'],
      ['a^0', 'a ki ghat shunya', '1 (a ≠ 0)'],
      ['a^(-n)', 'Ulta roop', '1/a^n'],
      ['(2/3)^2', 'Bhinn ki ghat', '4/9']]),
    ('h2', '2. Ghaat ke niyam'),
    ('p', 'Ghaat ke main niyam yaad rakho: (1) a^m x a^n = a^(m+n) - same adhaar par ghat jodte '
          'hain. (2) a^m ÷ a^n = a^(m-n). (3) (a^m)^n = a^(m x n). (4) (a x b)^m = a^m x b^m. (5) '
          'a^0 = 1 (jab a shunya na ho) - jaise 7^0 = 1. (6) a^(-n) = 1/a^n - negative ghat ulta '
          'roop deta hai; 2^(-3) = 1/8.'),
    ('eg', 'Sawaal: Simplify karo - (2^5 x 2^3) ÷ 2^6.',
     '(1) Aage ghat jodte hain: 2^5 x 2^3 = 2^(5+3) = 2^8. (2) Ab bhaag me ghat ghatao: 2^8 ÷ 2^6 '
     '= 2^(8-6) = 2^2. (3) 2^2 = 4. Isliye jawab 4.'),
    ('h2', '3. Scientific notation'),
    ('p', 'Bahut badi ya chhoti sankhya ko "k x 10^n" roop me likhte hain, jahan 1 ≤ k < 10 ho. Isse '
          'computer-vigyan aur khagol me hisaab aasan hota hai. Jaise: 4,50,000 = 4.5 x 10^5; '
          '0.00072 = 7.2 x 10^(-4). 1 GB = 2^30 byte, 1 TB = 2^40 byte - computer bhi ghaat par '
          'chalta hai. Prithvi se suraj ki doori lagbhag 1.5 x 10^8 km likhi jaati hai.'),
    ('tbl', ['Sankhya', 'Scientific notation'],
     [['5,00,000', '5 x 10^5'],
      ['32,00,000', '3.2 x 10^6'],
      ['0.004', '4 x 10^(-3)'],
      ['0.0000305', '3.05 x 10^(-5)'],
      ['2,00,00,000', '2 x 10^7']]),
    ('sol', 'Sawaal: (3^2)^3 x 3^(-4) ko simplify karo.',
     '(1) Pehle power of power: (3^2)^3 = 3^(2x3) = 3^6. (2) Ab 3^6 x 3^(-4) = 3^(6 + (-4)) = 3^2. '
     '(3) 3^2 = 9. (4) Jaanch doosre tarike se: 3^6 = 729, 3^(-4) = 1/81, guna = 9 - sahi. Isliye '
     'jawab 9.'),
    ('warn', 'Galti: 3^2 x 3^3 ko 9^5 ya 3^6 likh dena. Same adhaar par ghat jodi jaati hai - 3^2 x '
             '3^3 = 3^(2+3) = 3^5 = 243. Jab adhaar alag ho (2^3 x 3^3), tab alag-alag hisaab karo.'),
    ('note', 'Yaad rakho: 2 ki ghaten roz kaam aati hain - 2^10 = 1024 (ek "K" isi se aaya: 1 KB = '
             '1024 byte), 2^20 = 1048576 (1 MB), 2^30 = 1073741824 (1 GB). Aur "shunya ki ghat" '
             '(a^0 = 1) ko yaad rakho - yeh pariksha me kayi baar aata hai.'),
    ('quiz', 'a^m ÷ a^n ka niyam likho.', 'a^(m-n).'),
    ('quiz', '2^(-3) ka maan kya hai?', '1/8.'),
    ('try', 'Ghaat table', '2 ki ghat 1 se 10 tak ki table banao. Neeche likho: kaunsi ghat 1000 ke '
            'sabse paas hai?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('5^3 x 5^4 ko ek ghat me likho.', '5^7.'),
        ('(10^2)^3 kya hoga?', '10^6 = 10,00,000.'),
        ('7^0 + 3^0 ka maan?', '1 + 1 = 2.'),
        ('0.0009 ko scientific notation me likho.', '9 x 10^(-4).'),
        ('4,80,000 ko scientific notation me likho.', '4.8 x 10^5.'),
        ('Kaunsa bada hai - 2^8 ya 8^2?', '2^8 = 256, 8^2 = 64 - isliye 2^8 bada.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('a^5 ÷ a^5 = ?', 'a^0 = 1.'),
        ('(2/5)^3 ka maan likho.', '8/125.'),
        ('Ek GB me kitne byte?', '2^30 = 1073741824 byte (lagbhag 10^9).'),
        ('Simplify: 10^5 x 10^(-3).', '10^2 = 100.'),
        ('Sankhya 3 x 10^4 ka normal roop?', '30,000.'),
        ('Ek line: ghaat kya aasan karta hai?', 'Bade-bahut chhote numbers ko chhota-saaf likhna '
         'aur guna-bhaag.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 3: A Story of Numbers
# --------------------------------------------------------------------------
DEEP[(8, 'maths', 'ch03-story-of-numbers')] = [
    ('h2', '1. Ginti ka safar'),
    ('p', 'Pehle log ginti ke liye ungliyan, lakdi ke tukde, pathhar aur "gatte (tally)" use karte '
          'the - har paanch par ek tirchhi lakeer. Misr (Egypt) aur Babil me alag-alag chinh bane; '
          'Rome me Roman numerals (I, V, X, L, C, D, M) chale. Bharat me dashamlav paddhati (0-9 ke '
          'das ank) aur - sabse badi khoj - "shunya" (zero) paida hua. Yahi paddhati duniya bhar me '
          'pahunchi aur aaj bhi chalti hai.'),
    ('tbl', ['System', 'Ank/Udaharan'],
     [['Gatte (tally)', 'IIII par tirchhi lakeer - paanch-paanch'],
      ['Roman', 'I=1, V=5, X=10, L=50, C=100, D=500, M=1000'],
      ['Bharatiya dashamlav', '0, 1, 2, 3, 4, 5, 6, 7, 8, 9 - sthaan ke hisaab se maan'],
      ['Binary (computer)', 'Sirf 0 aur 1']]),
    ('h2', '2. Shunya ki khoj aur bharatiya ganitgya'),
    ('p', 'Shunya (zero) sirf "kuchh nahi" nahi - woh ek sankhya hai jiske apne niyam hain. '
          'Brahmagupta ne 628 AD me "Brahmasphutasiddhanta" me shunya aur rin (negative) sankhyaon '
          'ke niyam likhe - jaise a + 0 = a aur a x 0 = 0. Aryabhatta ne sthaan-man (place value) '
          'aur varg-mool-ghan-mool likhe; Bhaskaracharya ki "Lilavati" me kai paheliyan-thiyoram '
          'hain; Mahavira ne bhi ganit par likha. Arab vyapariyon ke zariye yeh paddhati Europe '
          'pahunchi - wahan se "Arabic numerals" naam pada, par asli khoj Bharatiya hai.'),
    ('tbl', ['Ganitgya', 'Yogdan'],
     [['Aryabhatta', 'Sthaan-man, varg-mool/ghan-mool, dashamlav paddhati'],
      ['Brahmagupta', 'Shunya aur rin sankhyaon ke niyam (628 AD)'],
      ['Bhaskaracharya', 'Lilavati - ganit ki prasiddh kitab'],
      ['Mahavira', 'Ganit-sar-sangrah - bhinn aur anupat'],
      ['Ramanujan', 'Sankhya-siddhant ke adbhut parinam (20th sadi)']]),
    ('h2', '3. Roman numerals aur sthaan-man'),
    ('p', 'Roman numerals me chhota ank bade ke aage likha jaaye to ghatao aur peeche likha jaaye to '
          'jodo - IV = 4, VI = 6, IX = 9, XI = 11, XL = 40, XC = 90, CD = 400, CM = 900. Ek hi '
          'chinh teen se zyada baar nahi likha jaata. Bharatiya sthaan-man me har sthaan 10 guna '
          'hai - ekon, dahai, saikda, hazaar, das-hazaar, laakh, das-laakh, crore. Isliye 1 laakh = '
          '100 thousand aur 1 crore = 100 laakh = 10 million.'),
    ('eg', 'Sawaal: 1987 ko Roman numerals me likho.',
     '(1) 1000 = M. (2) 900 = CM. (3) 80 = LXXX. (4) 7 = VII. (5) Sab jodo: M + CM + LXXX + VII = '
     'MCMLXXXVII. Jaanch: M(1000) + CM(900) + L(50) + XXX(30) + VII(7) = 1987 - sahi.'),
    ('sol', 'Sawaal: Shunya ki khoj ne ganit me kya badlav laaya?',
     '(1) Bina shunya ke sthaan-man (place value) adhoora tha - 10, 100, 1000 me farak nahi dikhta. '
     '(2) Shunya se "khali jagah" ka chinh mila - 205 aur 25 alag likhe ja sakte hain. (3) Shunya '
     'ke niyam (a + 0 = a, a x 0 = 0) se ganit ke niyam pakke hue. (4) Dashamlav bhinn (0.5) aur '
     'badi sankhyaon ki likhawat aasan hui. (5) Ant me likho: isliye shunya ko "Bharat ka sabse '
     'bada tohfa" kaha jaata hai.'),
    ('warn', 'Galti: Roman numeral me ek chinh ko chaar ya zyada baar likh dena - IIII (galat) ki '
             'jagah IV likhna chahiye. Aur "0" Roman me nahi hota - shunya ka koi Roman chinh nahi '
             'hai.'),
    ('note', 'Yaad rakho: dashamlav paddhati ko Europe "Arabic" kehta hai kyunki Arab vyapari use '
             'le gaye - par asli janm Bharat me hua. "Fibonacci" (Italy) ne Arab se yeh paddhati seekh '
             'kar Europe me failai; uski kitab "Liber Abaci" (1202) mashhoor hai.'),
    ('quiz', 'Shunya ke niyam kisne likhe?', 'Brahmagupta ne - 628 AD me Brahmasphutasiddhanta me.'),
    ('quiz', 'XL ka maan kya hai?', '40 - X (10) se pehle L (50) ka matlab 50 - 10 = 40.'),
    ('try', 'Apna janmdin Roman me', 'Apna janmdin (din-mahina-saal) Roman numerals me likho. Neeche '
            'likho: kis hisse me sabse zyada chinh lage?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('IX + XI ka maan likho.', '9 + 11 = 20 (XX).'),
        ('1998 ko Roman me likho.', 'MCMXCVIII.'),
        ('1 crore me kitne laakh?', '100 laakh (10 million).'),
        ('Binary system me kaun-kaun se ank hote hain?', 'Sirf 0 aur 1 - computer isi par chalta hai.'),
        ('"Lilavati" kiski rachna hai?', 'Bhaskaracharya ki.'),
        ('Kya Roman me shunya likha ja sakta hai?', 'Nahi - Roman system me shunya ka chinh nahi tha.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('CM + XL ka maan?', '900 + 40 = 940.'),
        ('Ek laakh ko sankhya me likho.', '1,00,000 = 100,000.'),
        ('Kaunsa chhota hai: 1 million ya 1 crore?', '1 million (10 laakh) - crore se chhota.'),
        ('Do bharatiya ganitgyaon ke naam likho.', 'Aryabhatta aur Brahmagupta.'),
        ('Ank "0" ke bina 205 kaise likhte?', '205 aur 25 me farak nahi dikhta - isliye shunya '
         'zaroori.'),
        ('Ek line: ganit ka sabse purana "app"?', 'Ginti aur sthaan-man - hazaaron saal purana.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 4: Quadrilaterals
# --------------------------------------------------------------------------
DEEP[(8, 'maths', 'ch04-quadrilaterals')] = [
    ('h2', '1. Chaturbhuj (quadrilateral) aur uske kone'),
    ('p', 'Quadrilateral ek band aakar hai jiski 4 bhujaayein, 4 kone aur 4 shirsh (vertices) hote '
          'hain. Uske andar ke kono ka jod hamesha 360 hota hai (degree). Isliye ek kona 360 se '
          'ghata kar baaki teenon ka jod nikal sakte hain. Quadrilateral ke do vikarn (diagonals) '
          'hote hain - aamne-saamne ke shirshon ko jodti hain. Quadrilateral ke prakar: trapezium, '
          'samantar chaturbhuj (parallelogram), aayat (rectangle), varg (square), sam chaturbhuj '
          '(rhombus) aur patang (kite).'),
    ('tbl', ['Aakar', 'Khaas gun'],
     [['Samantar chaturbhuj', 'Aamne-saamne bhujaayein barabar-samantar; vikarn aadhe kat-te hain'],
      ['Aayat (rectangle)', 'Chaaron kone 90; vikarn barabar'],
      ['Varg (square)', 'Chaaron bhujaayein barabar + chaaron kone 90'],
      ['Sam chaturbhuj (rhombus)', 'Chaaron bhujaayein barabar; vikarn 90 par kat-te hain'],
      ['Trapezium', 'Ek jodi aamne-saamne bhujaayein samantar'],
      ['Patang (kite)', 'Do-do jodi barabar bhujaayein; ek vikarn sabse lamba']]),
    ('h2', '2. Samantar chaturbhuj ke gun'),
    ('p', 'Parallelogram ke gun: (1) aamne-saamne bhujaayein barabar aur samantar. (2) aamne-saamne '
          'kone barabar. (3) Kramik (adjacent) kono ka jod 180 hota hai - kyunki woh sah-sambandhi '
          '(co-interior) hote hain. (4) Vikarn ek doosre ko aadha-aadha kat-te hain - AC aur BD ka '
          'katne wala bindu dono ka madhya-bindu hota hai. Rectangle, square aur rhombus - teenon '
          'parallelogram hi hain, kuchh extra gun ke saath.'),
    ('eg', 'Sawaal: Ek parallelogram me ek kona 70 hai - baaki teenon kone nikaalo.',
     '(1) Aamne-saamne kona barabar: saamne wala kona bhi 70. (2) Kramik kono ka jod 180: 180 - 70 '
     '= 110. (3) Chautha kona bhi 110 (saamne wala). (4) Jaanch: 70 + 110 + 70 + 110 = 360 - sahi. '
     'Isliye kone: 70, 110, 70, 110.'),
    ('h2', '3. Kono ke hisaab se naam aur vishesh'),
    ('p', 'Kono ke hisaab se: jis chaturbhuj ke chaaron kone 90 hon woh aayat hai; agar chaaron '
          'bhujaayein bhi barabar hon to varg. "Sam chaturbhuj" ki bhujaayein barabar hoti hain par '
          'kone 90 nahi. Trapezium me ek jodi samantar; samdwi (isosceles) trapezium me '
          'samantar-itar bhujaayein barabar hoti hain. Patang (kite) ke do-do jodi barabar bhujaayein '
          '- iska ek vikarn doosre ko 90 par kaat-ta hai. Isi jaanch se pariksha me aakar ki '
          'pehchaan hoti hai.'),
    ('sol', 'Sawaal: Kaise jaanoge ki ek chaturbhuj varg hai? Do tarike likho.',
     '(1) Tarika 1: chaaron bhujaayein barabar + chaaron kone 90 + vikarn barabar aur 90 par kat-te '
     'hain. (2) Tarika 2: pehle check karo ki woh samantar chaturbhuj hai (dono jodi samantar), '
     'phir ek kona 90 aur do kramik bhujaayein barabar - aise hi varg hota hai. (3) Dhyaan do: '
     'sirf chaaron bhujaayein barabar hone se varg nahi, "sam chaturbhuj" ho sakta hai - kone 90 '
     'bhi check karo. (4) Aakhir me likho: isliye aakar pehchaanne ke liye bhuja-kona-vikarn - '
     'teenon par nazar rakho.'),
    ('warn', 'Galti: "sam chaturbhuj" ko varg maan lena. Rhombus me chaaron bhujaayein barabar hoti '
             'hain par kone 90 nahi hote - par uska area vikarnon se aata hai: 1/2 x d1 x d2.'),
    ('note', 'Yaad rakho: kisi bhi quadrilateral ke bahari kono (exterior angles) ka jod bhi 360 hota '
          'hai. Aur vikarn jis chaturbhuj me ek doosre ko kat-te hain, woh parallelogram hota hai '
          '- yeh converse test pariksha me kaam aata hai.'),
    ('quiz', 'Quadrilateral ke andar ke kono ka jod kitna?', '360.'),
    ('quiz', 'Sam chaturbhuj ke vikarn ka kya gun hai?', 'Ek doosre ko 90 par kaat-te hain.'),
    ('try', 'Aakar banao', 'Kaagaz par 5 quadrilateral banao - trapezium, parallelogram, rectangle, '
            'rhombus, kite. Har ek ki bhujaayein naapo aur kone naapo (protractor se) - likho kya '
            'paya.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Ek quadrilateral ke teen kone 80, 95, 100 hain - chautha kona?', '360 - 275 = 85.'),
        ('Parallelogram me kramik kono ka jod kya?', '180.'),
        ('Kaunse chaturbhuj me chaaron kone 90 hote hain?', 'Aayat aur varg.'),
        ('Kite me kitni jodi bhujaayein barabar?', 'Do jodi.'),
        ('Trapezium kya hota hai?', 'Ek jodi aamne-saamne bhujaayein samantar wala chaturbhuj.'),
        ('Ek chaturbhuj ke do kone 90, 90 hain aur baaki do barabar - kaunsa aakar?', 'Aayat ya '
         'parallelogram ke kone - baaki do 90, 90 (rectangle).'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Varg ke vikarn ka kya gun?', 'Barabar aur 90 par kat-te hain.'),
        ('Parallelogram ka area formula likho.', 'Area = aadhaar x unchai (base x height).'),
        ('Rhombus ka area vikarnon se?', '1/2 x (vikarn 1) x (vikarn 2).'),
        ('Kya aayat ek parallelogram hai?', 'Haan - chaaron kone 90 wala parallelogram.'),
        ('Bahari kono ka jod?', '360 (har chaturbhuj me).'),
        ('Ek line: aakar pehchaanne ka aasan tarika?', 'Bhujaayan + kone + vikarn - teenon ka gun '
         'dekho.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 5: Number Play
# --------------------------------------------------------------------------
DEEP[(8, 'maths', 'ch05-number-play')] = [
    ('h2', '1. Cryptarithm - ank chhupao khel'),
    ('p', 'Cryptarithm (ank-ganit) aisi paheli hai jisme ankon ki jagah akshar hote hain - jaise '
          'AB + AB = BA. Hal karne ke niyam: (1) ek akshar = ek hi ank (0-9). (2) alag akshar = '
          'alag ank. (3) kisi sankhya ke shuru me shunya nahi (04 nahi, 4). (4) Pehle ikai ke '
          'sthaan se shuru karo, phir dahai, saikda - jaise jod ke sawaal me karo. Isi tarah logic '
          'aur jaanch se paheli khulti hai.'),
    ('eg', 'Sawaal: Cryptarithm hal karo - AA + AA = BB.',
     '(1) AA ka matlab 10A + A = 11A. (2) BB ka matlab 11B. (3) Sawal: 11A + 11A = 11B, matlab 22A '
     '= 11B, yaani B = 2A. (4) A = 1 se 4 tak hi ho sakta hai (kyunki B ek ank ho). (5) A = 4 to B '
     '= 8: 44 + 44 = 88 - sahi. Isliye A = 4, B = 8.'),
    ('h2', '2. Fibonacci anukram aur number patterns'),
    ('p', 'Fibonacci anukram: 1, 1, 2, 3, 5, 8, 13, 21, ... - har pad (term) pehle do ka jod hota '
          'hai. Yeh anukram prakriti me bahut dikhta hai - soorajmukhi ke beej, pine cone ke '
          'patter, shankh ki golai. Iske paas wale pado ka anupat "golden ratio" (lagbhag 1.618) '
          'ke paas pahunchta hai - isi liye kala aur design me bhi ise sundarta ka anupat kehte '
          'hain.'),
    ('tbl', ['Anukram', 'Niyam', 'Udaharan'],
     [['Fibonacci', 'Pehle do ka jod', '1, 1, 2, 3, 5, 8, 13'],
      ['Varg-sankhya', '1, 4, 9, 16, 25', 'n^2'],
      ['Triangular', '1, 3, 6, 10, 15', '1+2, 1+2+3'],
      ['Ghan-sankhya', '1, 8, 27, 64', 'n^3']]),
    ('h2', '3. Vibhajyata ke niyam (divisibility rules)'),
    ('p', 'Divisibility ke aasan niyam: 2 - ant ka ank joda (even); 3 - ankon ka jod 3 se bhaajya; '
          '4 - antim do ank 4 se bhaajya; 5 - ant me 0 ya 5; 6 - 2 aur 3 dono se bhaajya; 8 - antim '
          'teen ank 8 se bhaajya; 9 - ankon ka jod 9 se bhaajya; 10 - ant me 0; 11 - ek-antarit '
          'ankon ke jod ka antar 0 ya 11 ka gunak ho. Inse bina bhaag kiye turant pata chal jaata '
          'hai.'),
    ('eg', 'Sawaal: Check karo 4576, 11 se bhaajya hai ya nahi.',
     '(1) Ek-antarit ankon ke do jod banao - dayein se: 6 + 5 = 11 aur 7 + 4 = 11. (2) Antar: 11 - '
     '11 = 0. (3) 0, 11 ka gunak hai - isliye 4576, 11 se bhaajya hai. (4) Jaanch: 4576 ÷ 11 = 416 '
     '- sahi.'),
    ('sol', 'Sawaal: 2486 ke bhaajak 2, 3, 4, 6, 9, 11 - kaun-kaun se hain?',
     '(1) 2: ant ka ank 6 (joda) - haan. (2) 3: 2+4+8+6 = 20, 20, 3 se bhaajya nahi - nahi. (3) 4: '
     'antim do ank 86, jo 4 se bhaajya nahi (84 hota to haan) - nahi. (4) 6: 2 se haan par 3 se '
     'nahi - nahi. (5) 9: 20, 9 se nahi - nahi. (6) 11: (6+4) - (8+2) = 10 - 10 = 0 - haan. Isliye '
     '2486 sirf 2 aur 11 se bhaajya hai.'),
    ('warn', 'Galti: divisibility ke niyam tab bhi lagana jab sankhya badi ho - par yaad rakho, '
             'niyam "kaam" karta hai, "saaboot" nahi deta: 3 ke niyam me ankon ka jod 3 se to '
             'bhaajya ho, phir bhi sawaal me poora bhaag dikhana zaroori hai.'),
    ('note', 'Yaad rakho: 9 ka niyam aur 3 ka niyam ek jaise dikhte hain - dono me ankon ka jod '
          'dekhte hain, par 9 ke liye jod 9 se bhaajya hona chahiye (jaise 729: 7+2+9 = 18, 18, 9 '
          'se bhaajya - haan). Aur "1089 ka magic": koi bhi 3-an wali sankhya lo, ulta karo, ghatao, '
          'phir ulta karke jodo - jawab hamesha 1089!'),
    ('quiz', '5 se bhaajyata ka niyam kya hai?', 'Ant me 0 ya 5.'),
    ('quiz', 'Fibonacci ka agla pad: 5, 8, 13, ... ?', '21 (13 + 8).'),
    ('try', '1089 ka magic', 'Koi bhi 3-an wali sankhya lo (jaise 732), ulta karo (237), ghatao '
            '(732 - 237 = 495), phir ulta karke jodo (495 + 594). Kya aaya? Do-teen baar karo aur '
            'likho.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('3 se bhaajyata ka niyam likho.', 'Ankon ka jod 3 se bhaajya ho.'),
        ('Kya 123456, 6 se bhaajya hai?', 'Haan - joda bhi hai aur ankon ka jod 21 (3 se bhaajya).'),
        ('11 se bhaajyata kaise check karte hain?', 'Ek-antarit ankon ke jod ka antar 0 ya 11 ka '
         'gunak ho.'),
        ('Cryptarithm me "AA" ka matlab kya?', '11A - matlab do baar wahi ank.'),
        ('Fibonacci ke pehle paanch pad likho.', '1, 1, 2, 3, 5.'),
        ('Kya 4 se bhaajyata ke liye poora bhaag karna padta?', 'Nahi - antim do ank dekh lo (jaise '
         '736 me 36, 4 se bhaajya).'),
    ]),
    ('ex', 'Aur abhyas', [
        ('9 se bhaajyata ka test 918 par karo.', '9+1+8 = 18, 9 se bhaajya - haan.'),
        ('8 se bhaajyata ka niyam?', 'Antim teen ank 8 se bhaajya.'),
        ('Fibonacci ka 8va pad?', '21 (1,1,2,3,5,8,13,21).'),
        ('Cryptarithm me niyam kyun zaroori hain?', 'Taaki ek hi hal (unique) mile - guess nahi.'),
        ('Ek sankhya likho jo 2, 3, 5, 9 se bhaajya ho.', '90 (ya 180, 270 - 90 ka gunak).'),
        ('Ek line: number play me sabse zaroori?', 'Tark (logic) aur jaanch (check) - andaaza nahi.'),
    ]),
]

#!/usr/bin/env python3
"""
deep_9_maths_1.py - Class 9 Mathematics, chapters 1-4.

Coordinates, linear polynomials, the world of numbers, and algebraic
identities. Solved examples ke saath full textbook depth, Hinglish style.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 1: Coordinates
# --------------------------------------------------------------------------
DEEP[(9, 'maths', 'ch01-coordinates')] = [
    ('h2', '1. Disha-suchi (coordinate) system'),
    ('p', 'Ek plane par kisi bindu ki jagah batane ke liye do lambavat rekhaayen lete hain - '
          'horizontal ko x-aksh aur vertical ko y-aksh kehte hain. Dono ke milne wale bindu ko '
          'mool bindu (origin) kehte hain aur uske nirdesh (0, 0) hote hain. Kisi bindu ka pata '
          'kramit yugm (x, y) se likha jaata hai - pehli sankhya x-nirdesh (abscissa, y-aksh se '
          'doori) aur doosri y-nirdesh (ordinate, x-aksh se doori) hoti hai. Dono aksh plane ko '
          'chaar chatushth (quadrants) me baantte hain - I me dono dhan, II me x rinaatm y dhan, '
          'III me dono rinaatm aur IV me x dhan y rinaatm.'),
    ('tbl', ['Chatushth', 'x ka chinh', 'y ka chinh', 'Udaharan'],
     [['I', 'dhanatm (+)', 'dhanatm (+)', '(3, 4)'],
      ['II', 'rinaatm (-)', 'dhanatm (+)', '(-2, 5)'],
      ['III', 'rinaatm (-)', 'rinaatm (-)', '(-4, -1)'],
      ['IV', 'dhanatm (+)', 'rinaatm (-)', '(6, -3)'],
      ['x-aksh par', 'x koi bhi, y = 0', 'bindu (x, 0)', '(5, 0)'],
      ['y-aksh par', 'y koi bhi, x = 0', 'bindu (0, y)', '(0, -7)']]),
    ('h2', '2. Bindu lagana aur doori nikaalna'),
    ('p', 'Graph paper par pehle x-nirdesh ke saath chalkar khadi rekha aur phir y-nirdesh ke '
          'saath chalkar samantar rekha khincho - dono ke milne wale bindu par nishaan lagao. '
          'Kisi bindu (x, y) ki khaas baatein yaad rakho: x-aksh se uski doori |y| hoti hai aur '
          'y-aksh se doori |x| (|x| ka matlab x ki rin-rekhit value). Agar x-aksh par bindu ho '
          'to y = 0, aur y-aksh par ho to x = 0. Ek hi seedhi line par pade binduon ko sanrekh '
          '(collinear) kehte hain. Jab aakar ki bhujaayen akshon ke samantar hon to doori seedhe '
          'nirdeshon ke antar se milti hai - jaise x same ho to doori y ke antar ke barabar.'),
    ('eg', 'Sawaal: Bindu (3, 4) ke baare me teen baatein likho - chatushth, x-aksh se doori, '
           'y-aksh se doori.',
     '(1) Dono nirdesh dhan hain, isliye bindu chatushth I me hai. (2) x-aksh se doori = |y| = '
     '|4| = 4 unit. (3) y-aksh se doori = |x| = |3| = 3 unit. (4) Dhyaan do: doori hamesha '
     'dhan (ya shunya) hoti hai, isliye (-3, 4) ki bhi x-aksh se doori 4 aur y-aksh se 3 hi '
     'hoti hai.'),
    ('h2', '3. Coordinate geometry ke upyog'),
    ('p', 'Coordinate system sirf ganit ki kitaab tak nahi - Google Maps ka har location '
          '(latitude, longitude), GPS, cricket ka field chart, aur computer ki screen par har '
          'point isi ke aadhaar par bataya jaata hai. Ganit me iska upyog aakar banana, unka '
          'kshetrafal-parimap nikaalna aur samikaranon ke graaf khinchne me hota hai. Jab kisi '
          'aayat ki bhujaayen akshon ke samantar hon, to uski lambai-chaudai nirdeshon ke antar '
          'se nikal jaati hai.'),
    ('eg', 'Sawaal: Binduon A(-2, 1), B(2, 1), C(2, -3) aur D(-2, -3) se bane chaturbhuj ka '
           'kshetrafal nikaalo.',
     '(1) A se B tak y same hai (1), isliye lambai = 2 - (-2) = 4 unit. (2) B se C tak x same '
     'hai (2), isliye chaudai = 1 - (-3) = 4 unit. (3) Char bhujaayen barabar aur kone samkon '
     'hain - yeh varg (square) hai. (4) Kshetrafal = bhuja x bhuja = 4 x 4 = 16 square unit. '
     '(5) Jaanch: parimap = 4 x 4 = 16 unit - dono alag cheez hai, isliye unit likhna mat '
     'bhoolna.'),
    ('sol', 'Sawaal: Bindu A(2, 3) aur B(2, 7) ke beech doori nikaalo aur batao - rekha AB '
            'kis aksh ke samantar hai?',
     '(1) Dono binduon ka x-nirdesh same hai (2), isliye rekha AB y-aksh ke samantar hai. (2) '
     'Isliye doori sirf y ke antar se milegi: 7 - 3 = 4 unit. (3) Agar bindu A(2, 3) aur '
     'B(6, 3) hote to y same hone se rekha x-aksh ke samantar hoti aur doori = 6 - 2 = 4 unit. '
     '(4) Nishkarsh: samantar rekha ki doori hamesha badle hue nirdesh ka antar hoti hai.'),
    ('warn', 'Galti: (x, y) ka kram ulat dena. (3, 4) aur (4, 3) do alag bindu hain - pehla '
             'chatushth I me aur doosra bhi I me, par jagah alag hai. Isi tarah chatushth ke '
             'chinh bhoolna: (-2, -5) chatushth III me hai, II me nahi. Aur doori ke jawab me '
             '"unit" likhna mat bhoolo.'),
    ('note', 'Yaad rakho: is paddhati ka naam Rene Descartes ke naam par Cartesian system hai; '
             'origin (0, 0) kisi bhi chatushth me nahi hota - woh dono akshon ka sangam bindu '
             'hai. x-aksh par har bindu ka roop (x, 0) aur y-aksh par (0, y) hota hai.'),
    ('quiz', 'Bindu (-5, 2) kaunsa chatushth?', 'Chatushth II - x rinaatm, y dhanatm.'),
    ('quiz', 'Bindu (0, -3) kahan hai?', 'y-aksh par - kyunki x = 0.'),
    ('try', 'Meri class ka naksha', 'Graph paper lo aur apni class ki seating plot karo - row '
            'ko x-aksh aur column ko y-aksh maano. Apne teen dost ke bindu likho aur batao '
            'kaunsa dost origin ke sabse paas hai. Ant me likho: agar teacher ka table (0, 0) '
            'par ho to tumhara bindu kya hai?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Origin ke nirdesh likho aur woh kis chatushth me hai?', '(0, 0) - kisi chatushth me nahi, akshon ka sangam bindu.'),
        ('Bindu (-3, -6) ke liye chatushth aur dono doori likho.', 'Chatushth III; x-aksh se 6, y-aksh se 3.'),
        ('x-aksh aur y-aksh par bindu ka roop kya?', 'x-aksh par (x, 0); y-aksh par (0, y).'),
        ('Sanrekh bindu kise kehte hain?', 'Ek hi seedhi line par pade bindu - jaise (1,1), (2,2), (3,3).'),
        ('A(4, 2) aur B(4, 9) ke beech doori?', '7 unit - x same hai, isliye 9 - 2 = 7.'),
        ('A(-1, 3), B(5, 3), C(5, -1), D(-1, -1) ka kshetrafal?', '6 x 4 = 24 square unit (aayat).'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Bindu (7, 0) kahan hai aur uska y kya hai?', 'x-aksh par; y = 0.'),
        ('(-2, 4) aur (2, 4) ko jodne wali rekha kis aksh ke samantar?', 'x-aksh ke samantar (y same).'),
        ('Bindu (a, b) ki origin se seedhi doori ka formula?', 'sqrt(a^2 + b^2) - Pythagoras se.'),
        ('Chatushth II me ek bindu likho aur uski dono dooriyan batao.', 'Jaise (-6, 2); dooriyan 6 aur 2.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 2: Linear Polynomials
# --------------------------------------------------------------------------
DEEP[(9, 'maths', 'ch02-linear-polynomials')] = [
    ('h2', '1. Bahupad aur uski ghaat'),
    ('p', 'Ek char (variable) ke aise vyajak (expression) jisme char ki sirf purnank ghaatein '
          'hon aur gunaank (coefficients) nishchit hon, use bahupad (polynomial) kehte hain - '
          'jaise 3x + 5, x^2 - 4x + 7. Sabse badi ghaat bahupad ki ghaat (degree) kehlati hai. '
          'Ghaat 1 wale bahupad ko raikhiya bahupad (linear polynomial) kehte hain: ax + b, '
          'jahan a ≠ 0. Jo maan bahupad ko shunya bana de use shunyak (zero of the polynomial) '
          'kehte hain; raikhiya bahupad ka thik ek shunyak hota hai - x = -b/a.'),
    ('tbl', ['Ghaat', 'Naam', 'Udaharan', 'Shunyak ki ginti'],
     [['0', 'Sthir (constant)', '7', 'koi nahi (ya sab)'],
      ['1', 'Raikhiya (linear)', '2x + 3', '1'],
      ['2', 'Dvighat (quadratic)', 'x^2 - 5x + 6', '2 tak'],
      ['3', 'Trighat (cubic)', 'x^3 - 2x + 1', '3 tak']]),
    ('h2', '2. Raikhiya samikaran aur graaf'),
    ('p', 'Raikhiya samikaran (linear equation) ax + b = 0 ko hal karne ke liye char ko ek '
          'taraf aur sankhyaon ko doosri taraf le jaate hain. Agar do char (do variables) hon - '
          'jaise 2x + y = 7 - to samikaran ke anant (infinitely many) hal hote hain, aur unka '
          'graaf ek seedhi rekha (straight line) hota hai. Graaf banane ke liye char ke do-teen '
          'maan lo, har maan ke liye doosre char ki value nikaalo aur points plot karke line '
          'jodo. Rekha ka dhalan (slope) batata hai ki x ek badhne par y kitna badalta hai; '
          'aayatan-antar (intercept) woh bindu hai jahan rekha aksh ko kaatti hai.'),
    ('eg', 'Sawaal: Samikaran 4x + 8 = 0 hal karo aur batao - yeh kis prakar ka bahupad hai?',
     '(1) 4x + 8 = 0 se 4x = -8. (2) Dono taraf 4 se bhaag do: x = -2. (3) Bahupad 4x + 8 me '
     'char x ki sabse badi ghaat 1 hai, isliye yeh raikhiya bahupad hai. (4) Jaanch: x = -2 '
     'rakho - 4(-2) + 8 = -8 + 8 = 0. Sahi hai. (5) Graaf ek seedhi rekha hoga jo x-aksh ko '
     '(-2, 0) par kaatta hai.'),
    ('h2', '3. Roz ke sawaal - umra, kharcha aur chaal'),
    ('p', 'Raikhiya samikaran se umra, paisa, chaal aur kaam ke sawaal aasani se hal hote hain. '
          'Tarika ek hi hai: jo nahi pata uske liye char maano (jaise x), di gayi jaankari ko '
          'samikaran me likho, hal karo aur jaanch lagao. Do chaaron wale samikaran se ek hi '
          'sawaal ka jawab nahi milta, par graaf se pata chalta hai ki kaunse jode (x, y) sahi '
          'hain - isi liye graaf ko "saare halon ka chitr" kehte hain.'),
    ('eg', 'Sawaal: Ek taxi ka kiraya 30 rupee fixed hai aur har kilometre ka 12 rupee. 5 km '
           'ke safar ka kiraya nikaalo aur graaf ke liye do bindu likho.',
     '(1) Kiraya = 30 + 12x, jahan x = kilometre. (2) x = 5 rakho: 30 + 12 x 5 = 30 + 60 = 90 '
     'rupee. (3) Graaf ke liye do bindu: x = 0 par y = 30 (bindu (0, 30)) aur x = 5 par y = 90 '
     '(bindu (5, 90)). (4) Dono binduon ko jodo - seedhi rekha banti hai jiska jhukav 12 hai '
     '(har km par 12 rupee). (5) x = 10 par kiraya 30 + 120 = 150 rupee - line aage badhti '
     'jaati hai.'),
    ('sol', 'Sawaal: Do sankhyaon ka jod 25 hai aur ek sankhya doosri se 5 zyada hai. Sankhya '
            'nikaalo.',
     '(1) Chhoti sankhya x maano, to badi sankhya x + 5. (2) Jod ka samikaran: x + (x + 5) = 25. '
     '(3) 2x + 5 = 25, isliye 2x = 20 aur x = 10. (4) Doosri sankhya = 10 + 5 = 15. (5) Jaanch: '
     '10 + 15 = 25 aur 15 - 10 = 5 - dono shart poori hain.'),
    ('warn', 'Galti: samikaran hal karte samay chinh (sign) badalna bhoolna - 3x - 7 = 8 me '
             '-7 doosri taraf jaate hi +7 ho jaata hai. Aur yeh maan lena ki do chaaron wale '
             'samikaran ka ek hi hal hota hai: 2x + y = 7 ke anant hal hain - (0, 7), (1, 5), '
             '(3, 1) sab sahi hain.'),
    ('note', 'Yaad rakho: ghaat 1 wale bahupad ka thik ek shunyak hota hai; shunyak aur mool '
             '(root) ek hi cheez hai. Samikaran me "=" ke dono taraf barabari banaye rakho - '
             'jo karo, dono taraf karo.'),
    ('quiz', '5x - 15 = 0 ka hal?', 'x = 3 - dono taraf 15 jod kar 5 se bhaag do.'),
    ('quiz', '2x + y = 7 ke kitne hal hain?', 'Anant hal - do char hain, isliye ek fixed jawab nahi.'),
    ('try', 'Mera kharcha graaf', 'Apne ghar ka ek din ka auto-rickshaw kharcha ekattha karo. '
            'Maan lo pehla kiraya 25 rupee aur har km 10 rupee - samikaran banao (y = 25 + 10x) '
            'aur 0, 2, 5, 10 km ke liye table banao. Graph paper par yeh rekha khincho aur likho '
            '- line kis aksh ko kaati?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Raikhiya bahupad ka roop aur ghaat likho.', 'ax + b (a ≠ 0); ghaat 1.'),
        ('3x + 9 = 0 ka shunyak nikaalo.', '3x = -9 se x = -3.'),
        ('Bahupad ka shunyak kya hota hai?', 'Woh maan jispar bahupad ki value 0 ho jaati hai.'),
        ('Ghaat 2 wale bahupad ka naam?', 'Dvighat (quadratic) bahupad.'),
        ('x + y = 10 ke do hal likho.', '(0, 10) aur (10, 0) - koi bhi do jode jo jod 10 de.'),
        ('Graaf banane ke liye kam se kam kitne bindu chahiye aur kyun?', 'Do bindu - kyunki do binduon se ek hi seedhi rekha khinchti hai.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Agar kiraya y = 40 + 8x ho to 6 km ka kiraya?', '40 + 48 = 88 rupee.'),
        ('7 - 2x = 1 ka hal?', 'x = 3 (7 - 1 = 6, 6/2 = 3).'),
        ('x = 4 par 2x + 5 ki value?', '13.'),
        ('Raikhiya bahupad ka graaf kaisa hota hai?', 'Seedhi rekha - isliye "linear" naam.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 3: The World of Numbers
# --------------------------------------------------------------------------
DEEP[(9, 'maths', 'ch03-world-of-numbers')] = [
    ('h2', '1. Sankhya paddhati - chhote se bade samuh tak'),
    ('p', 'Sankhyaon ke samuh ek doosre ke andar samaye (nested) hain. Prakritik sankhyayein '
          '(N): 1, 2, 3, ...; inme 0 jodne par poorn sankhyayein (W) banti hain; rin sankhyaon '
          'ke saath poornank (Z) bante hain; p/q roop (q ≠ 0) wali sankhyayein parimey (Q) '
          'kehlati hain; aur jinke decimal na santa ho na aavritti, woh aparimey hote hain '
          '(jaise sqrt(2), sqrt(3), pi) - sab milkar vaastavik sankhyayein (R) banate hain. '
          'Decimal se pehchaan: santa (terminating) ya asanta-aavritti (non-terminating '
          'recurring) decimal hamesha parimey hote hain; asanta-anaavritti aparimey.'),
    ('tbl', ['Samuh', 'Chinh', 'Udaharan', 'Decimal pehchaan'],
     [['Prakritik', 'N', '1, 5, 100', 'poorn'],
      ['Poorn', 'W', '0, 1, 2, ...', 'poorn'],
      ['Poornank', 'Z', '-3, 0, 7', 'poorn'],
      ['Parimey', 'Q', '3/4, -7/2, 0.25', 'santa ya aavritti'],
      ['Aparimey', 'R - Q', 'sqrt(2), pi', 'asanta-anaavritti'],
      ['Vaastavik', 'R', 'sabhi sankhyayein', 'number line poora']]),
    ('h2', '2. Parimey sankhya ka p/q roop aur number line'),
    ('p', 'Har parimey sankhya ko p/q (p aur q purnank, q ≠ 0, H.C.F 1) roop me likha ja sakta '
          'hai. Aavritti wale decimal ko p/q me badalne ki ek hi trick hai - x maano, 10 (ya '
          '100, 1000) se guna karo taaki aavritti ka hissa pichhe chala jaaye, dono samikaran '
          'ghatao aur hal karo. Number line par bhi har sankhya ki jagah hai - kisi bhi do '
          'sankhyaon ke beech ki sankhya unka ausat (mean) hota hai, isliye do sankhyaon ke '
          'beech anant sankhyayein hoti hain. Aparimey sankhya bhi number line par lagti hai - '
          'sqrt(2) ko 1 unit bhuja wale varg ke karyak (diagonal) se dikhate hain.'),
    ('eg', 'Sawaal: 0.6666... (0.6 bar) ko p/q roop me likho.',
     '(1) Maano x = 0.666... (2) Dono taraf 10 se guna karo: 10x = 6.666... (3) Dono samikaran '
     'ghatao: 10x - x = 6.666... - 0.666..., isliye 9x = 6. (4) x = 6/9 = 2/3. (5) Jaanch: '
     '2 ÷ 3 = 0.666... - sahi hai. Yahi tarika har aavritti wale decimal par lagta hai.'),
    ('h2', '3. Ghaat ke niyam aur karna (surds)'),
    ('p', 'Ghaat (exponents) ke niyam: a^m x a^n = a^(m+n), a^m ÷ a^n = a^(m-n), (a^m)^n = '
          'a^(m x n), a^0 = 1 (a ≠ 0) aur a^(-n) = 1/a^n. Isi tarah a^(1/2) = sqrt(a) aur '
          'a^(1/n) = n-th root of a - isse ghaat ke niyam sankhyaon ke roots tak bhi chalti '
          'hain. Aparimey karna (sqrt ke roop) ko jodne-ghatane se pehle "mitra" (like) me '
          'badlo: sqrt(50) = 5 sqrt(2), sqrt(18) = 3 sqrt(2). Har (surd) ke har (denominator) '
          'me root ho to har ko uske sanyugmi (conjugate) se guna karke karna-mukt karte hain; '
          '(sqrt(a) + sqrt(b))(sqrt(a) - sqrt(b)) = a - b.'),
    ('tbl', ['Niyam', 'Roop', 'Udaharan'],
     [['Ghat ka jod', 'a^m x a^n = a^(m+n)', '2^3 x 2^2 = 2^5 = 32'],
      ['Ghat ka antar', 'a^m ÷ a^n = a^(m-n)', '5^6 ÷ 5^3 = 5^3 = 125'],
      ['Ghat ka ghat', '(a^m)^n = a^(m x n)', '(3^2)^3 = 3^6 = 729'],
      ['Shunya ghat', 'a^0 = 1 (a ≠ 0)', '7^0 = 1'],
      ['Rinaatm ghat', 'a^(-n) = 1/a^n', '2^(-3) = 1/8'],
      ['Har se karna-mukti', '(sqrt(a)+sqrt(b))(sqrt(a)-sqrt(b)) = a - b', '1/(sqrt(5)-2) = sqrt(5)+2']]),
    ('eg', 'Sawaal: Simplify karo - sqrt(50) + sqrt(18) - sqrt(8).',
     '(1) Har karna ko uske sabse bade varg gunaank se todo: sqrt(50) = sqrt(25 x 2) = 5 sqrt(2). '
     '(2) sqrt(18) = sqrt(9 x 2) = 3 sqrt(2). (3) sqrt(8) = sqrt(4 x 2) = 2 sqrt(2). (4) Ab '
     'mitra jodo: 5 sqrt(2) + 3 sqrt(2) - 2 sqrt(2) = (5 + 3 - 2) sqrt(2) = 6 sqrt(2). (5) '
     'Yahi jawab hai - kyunki sqrt(2) sab me saman hai, isliye gunaank hi jod-ghata kar sakte '
     'hain.'),
    ('sol', 'Sawaal: Dikhao ki 1.272727... = 14/11.',
     '(1) Maano x = 1.272727... (2) Do akshar (27) repeat ho rahe hain, isliye 100 se guna '
     'karo: 100x = 127.272727... (3) Dono ghatao: 100x - x = 127.272727... - 1.272727... = 126. '
     '(4) 99x = 126, isliye x = 126/99 = 14/11 (9 se bhaag do). (5) Jaanch: 14 ÷ 11 = '
     '1.272727... - sahi hai.'),
    ('warn', 'Galti: sqrt(a + b) ko sqrt(a) + sqrt(b) samajhna. sqrt(9 + 16) = sqrt(25) = 5, '
             'par sqrt(9) + sqrt(16) = 3 + 4 = 7 - dono barabar nahi. Isi tarah 0.1010010001... '
             'ko parimey samajhna - isme aavritti nahi hai, isliye yeh aparimey hai. Aur pi ko '
             '22/7 ke barabar maan lena - 22/7 sirf ek nazdiki (approx) value hai.'),
    ('note', 'Yaad rakho: aparimey sankhyaon ka decimal na khatam hota hai na dohrata (jaise '
             'pi = 3.14159...). Do parimey sankhyaon ke beech ki ek aasan sankhya unka ausat '
             'hota hai: (a + b)/2; isi tarah aur ausat banate jaao to anant sankhyayein milti '
             'hain.'),
    ('quiz', '0.25 kis prakar ki sankhya hai?', 'Parimey - santa decimal, 1/4 ke barabar.'),
    ('quiz', 'sqrt(2) parimey hai ya aparimey?', 'Aparimey - iska decimal asanta-anaavritti hai.'),
    ('try', 'Number line par karna', 'Ek 10 cm ki line par 0 aur 1 ke nishaan lagao. 1 unit '
            'bhuja ka varg banao aur uske karyak (diagonal) ko compass me lekar line par '
            'utaaro - yeh sqrt(2) hai. Isi tarah sqrt(3) aur sqrt(5) bhi banao aur apne '
            'nishanon ke saath chitr chipkao.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Parimey aur aparimey me ek-ek udaharan likho.', 'Parimey: 3/7; aparimey: sqrt(5).'),
        ('0.375 ko p/q roop me likho.', '375/1000 = 3/8.'),
        ('Ghaat ke niyam likho (chaar).', 'a^m x a^n = a^(m+n); a^m ÷ a^n = a^(m-n); (a^m)^n = a^(mn); a^0 = 1.'),
        ('1/(sqrt(3) - 1) ka har karna-mukt roop?', '(sqrt(3) + 1)/2 - sangyugmi se guna karke.'),
        ('7^5 ÷ 7^2 ka maan?', '7^3 = 343.'),
        ('Do parimey sankhya 1/3 aur 1/2 ke beech ek sankhya likho.', '(1/3 + 1/2)/2 = 5/12.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('0.999... = ?', '1 - kyunki 9x = 9 se x = 1.'),
        ('sqrt(32) ko saadhe (simplify) karo.', '4 sqrt(2) - kyunki 32 = 16 x 2.'),
        ('2^(-4) ka maan?', '1/16.'),
        ('Kya 0 ek parimey sankhya hai?', 'Haan - 0 = 0/1 roop me likha ja sakta hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 4: Algebraic Identities
# --------------------------------------------------------------------------
DEEP[(9, 'maths', 'ch04-algebraic-identities')] = [
    ('h2', '1. Sarvalikaran (identities) kya hain'),
    ('p', 'Sarvalikaran woh samikaran hai jo char ke sab maanon ke liye sahi hota hai - isliye '
          'yeh ek "hamesha sach" ka niyam hai. Panch sarvalikaran sabse zyada kaam aate hain: '
          '(a + b)^2 = a^2 + 2ab + b^2, (a - b)^2 = a^2 - 2ab + b^2, a^2 - b^2 = (a + b)(a - b), '
          '(x + a)(x + b) = x^2 + (a + b)x + ab aur (a + b + c)^2 = a^2 + b^2 + c^2 + 2ab + 2bc '
          '+ 2ca. Inhe yaad rakhne se bade guna, varg aur gunankhand (factorisation) sab aasan '
          'ho jaate hain.'),
    ('tbl', ['Sarvalikaran', 'Phaila hua roop', 'Kahan kaam aata hai'],
     [['(a + b)^2', 'a^2 + 2ab + b^2', 'Jod ka varg - (101)^2'],
      ['(a - b)^2', 'a^2 - 2ab + b^2', 'Antar ka varg - (99)^2'],
      ['a^2 - b^2', '(a + b)(a - b)', 'Sankhyaon ka guna - 103 x 97'],
      ['(x + a)(x + b)', 'x^2 + (a + b)x + ab', 'Gunankhand - x^2 + 5x + 6'],
      ['(a + b + c)^2', 'a^2 + b^2 + c^2 + 2ab + 2bc + 2ca', 'Teen pada wala varg']]),
    ('h2', '2. Bade hisaab ko aasan banana'),
    ('p', 'Sarvalikaran se 98 x 102, 101^2, 99^2 jaise bade hisaab mundh me ho jaate hain. '
          'Tarika: sankhya ko apne nazdiki "gol" number (100, 50, 10) ke aas-paas likho, phir '
          'sarvalikaran lagao. Jaise 98 x 102 = (100 - 2)(100 + 2) = 100^2 - 2^2 = 10000 - 4 = '
          '9996. Aur 99^2 = (100 - 1)^2 = 10000 - 200 + 1 = 9801. Jitne bade number, utna hi '
          'yeh tarika calculator se tez chalega.'),
    ('eg', 'Sawaal: Sarvalikaran se 103 x 97 nikaalo.',
     '(1) 103 = 100 + 3 aur 97 = 100 - 3 likho. (2) Ab (a + b)(a - b) = a^2 - b^2 lagao, jahan '
     'a = 100 aur b = 3. (3) 100^2 - 3^2 = 10000 - 9. (4) Jawab = 9991. (5) Jaanch: 103 x 97 '
     '= 103 x (100 - 3) = 10300 - 309 = 9991 - sahi hai.'),
    ('h2', '3. Gunankhand aur char ke chhote kathan'),
    ('p', 'Gunankhand (factorisation) me hum vyajak ko gunaank ke roop me todte hain - jaise '
          'x^2 + 10x + 21 = (x + 7)(x + 3) kyunki 7 + 3 = 10 aur 7 x 3 = 21. Sarvalikaran se '
          'chhote kathan bhi hal hote hain: agar x + 1/x = 5 ho to (x + 1/x)^2 = x^2 + 2 + '
          '1/x^2, isliye x^2 + 1/x^2 = 25 - 2 = 23. Isi tarah (a + b)^2 + (a - b)^2 = '
          '2(a^2 + b^2) aur (a + b)^2 - (a - b)^2 = 4ab.'),
    ('eg', 'Sawaal: Agar x + 1/x = 5 ho to x^2 + 1/x^2 nikaalo.',
     '(1) Sarvalikaran lagao: (x + 1/x)^2 = x^2 + 2(x)(1/x) + 1/x^2. (2) Beech ka pad 2(x)(1/x) '
     '= 2. (3) Isliye 25 = x^2 + 1/x^2 + 2. (4) x^2 + 1/x^2 = 25 - 2 = 23. (5) Ek kadam aur: '
     '(x - 1/x)^2 = x^2 + 1/x^2 - 2 = 23 - 2 = 21, isliye x - 1/x = sqrt(21).'),
    ('sol', 'Sawaal: Do sankhyaon ka jod 7 aur guna 12 hai. Unka varg jod (a^2 + b^2) nikaalo.',
     '(1) Diya hua: a + b = 7, ab = 12. (2) Sarvalikaran: (a + b)^2 = a^2 + b^2 + 2ab. (3) 7^2 = '
     'a^2 + b^2 + 2 x 12, isliye 49 = a^2 + b^2 + 24. (4) a^2 + b^2 = 49 - 24 = 25. (5) Jaanch: '
     'sankhyayein 3 aur 4 hain; 3^2 + 4^2 = 9 + 16 = 25 aur 3 + 4 = 7, 3 x 4 = 12 - sahi hai.'),
    ('warn', 'Galti: (a + b)^2 ko a^2 + b^2 likh dena - beech ka 2ab chhoot jaata hai. (a - b)^2 '
             'me -2ab likhna aur a^2 - b^2 me guna ke do jode likhna bhoolna bhi aam galti hai. '
             'Gunankhand ke baad hamesha wapas guna karke jaanch karo - (x + 7)(x + 3) = '
             'x^2 + 10x + 21.'),
    ('note', 'Yaad rakho: sarvalikaran har maan ke liye sahi hota hai, samikaran sirf kuchh '
             'khaas maanon ke liye; isliye identity ki jaanch kisi bhi maan (jaise a = 1, b = 2) '
             'rakh kar ki ja sakti hai. 100 ke aas-paas ke number ka varg-guna yaad rakho - '
             '101^2 = 10201, 99^2 = 9801, 98 x 102 = 9996.'),
    ('quiz', '(a - b)^2 ka phaila roop likho.', 'a^2 - 2ab + b^2.'),
    ('quiz', '98 x 102 ka jawab sarvalikaran se?', '9996 = 100^2 - 2^2.'),
    ('try', 'Sarvalikaran se hisaab', 'Sarvalikaran se paanch hisaab karo: 51 x 49, 105 x 95, '
            '99^2, 101^2 aur 98^2. Har ek me likho - kis sarvalikaran ne kaam aasaana kiya. '
            'Ant me saadhaaran (normal) tarike se ek hisaab mila kar jaanch karo.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Paanch sarvalikaran likho.', '(a+b)^2, (a-b)^2, a^2-b^2, (x+a)(x+b), (a+b+c)^2 - inke roop.'),
        ('Gunankhand karo: x^2 + 12x + 35.', '(x + 7)(x + 5) - kyunki 7+5 = 12, 7x5 = 35.'),
        ('Gunankhand karo: 4a^2 - 9b^2.', '(2a + 3b)(2a - 3b) - a^2 - b^2 ka roop.'),
        ('x + 1/x = 4 to x^2 + 1/x^2?', '16 - 2 = 14.'),
        ('a + b = 10, ab = 21 to a^2 + b^2?', '100 - 42 = 58.'),
        ('Sarvalikaran se 104 x 96 nikaalo.', '100^2 - 4^2 = 9984.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('(a + b)^2 + (a - b)^2 ka saadhaaran roop?', '2(a^2 + b^2).'),
        ('(a + b)^2 - (a - b)^2 ka roop?', '4ab.'),
        ('x^2 - 6x + 9 ka gunankhand?', '(x - 3)^2 - kyunki 9 = 3^2 aur 6 = 2 x 3.'),
        ('Kya 15 x 15 sarvalikaran se nikaal sakte hain?', 'Haan - (10 + 5)^2 = 100 + 100 + 25 = 225.'),
    ]),
]

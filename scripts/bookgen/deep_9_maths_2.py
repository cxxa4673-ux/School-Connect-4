#!/usr/bin/env python3
"""
deep_9_maths_2.py - Class 9 Mathematics, chapters 5-8.

Transformations and circles, perimeter and area, probability, and
sequences. Solved examples ke saath full textbook depth, Hinglish style.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 5: Up, Down and Round
# --------------------------------------------------------------------------
DEEP[(9, 'maths', 'ch05-up-down-round')] = [
    ('h2', '1. Gati (transformation) ke teen prakar'),
    ('p', 'Gati (transformation) se aakar ki jagah ya disha badalti hai, par aakar (shape) aur '
          'aakar ka naap (size) wahi rehta hai. Teen bade prakar hain: sarakna (translation) - '
          'cheez ko bina ghumaye ek hi disha me ek hi doori tak khiska dena; palatna '
          '(reflection) - darpan rekha (mirror line) ke aar-paar cheez ka ulta prativaas; aur '
          'mudna (rotation) - kisi kendra bindu ke chaaron or ek nishchit kone tak ghumana. '
          'In teenon me aakar sankat (congruent) rehta hai - yani naya aakar purane ke barabar '
          'hota hai. Translation me har bindu ek hi doori aur disha me khisakta hai.'),
    ('tbl', ['Gati', 'Kya hota hai', 'Udaharan'],
     [['Sarakna (translation)', 'Ek hi disha me ek hi doori', 'Kitab ko mez par khisakna'],
      ['Palatna (reflection)', 'Darpan rekha ke aar-paar ulta', 'Darpan me chehra'],
      ['Mudna (rotation)', 'Kendra ke chaaron or ghumna', 'Pankha, ghadi ki sui'],
      ['Sankat (congruence)', 'Aakar aur naap same', 'Do same size ke sikkay']]),
    ('h2', '2. Samiti (symmetry) aur farsh ki tepai (tessellation)'),
    ('p', 'Jab koi aakar kisi rekha ke aar-paar palatne par bilkul waisa hi dikhe, to us rekha '
          'ko samiti rekha (line of symmetry) kehte hain - jaise titli ke pankh, ashok chakra, '
          'aur varg ki chaar samiti rekhaayein. Kuchh aakar ghumane par bhi waisa hi dikhte hain '
          '- ise ghumav samiti (rotational symmetry) kehte hain; pankha 90 degree ghumane par '
          'bhi waisa hi lagta hai. Farsh ki tepai (tessellation) me ek hi aakar ke tukde bina '
          'khaali jagah chhode poore tal ko bhar dete hain - chhat ke tiles, madhumakhi ke '
          'chhatte (hexagon) aur farsh ke patthar isi ke udaharan hain; varg, samchatbhuj aur '
          'shadbahu (hexagon) se tepai aasani se banti hai.'),
    ('tbl', ['Aakar', 'Samiti rekhaayein', 'Ghumav samiti'],
     [['Samchatbhuj (equilateral triangle)', '3', '3 (120 degree)'],
      ['Varg (square)', '4', '4 (90 degree)'],
      ['Aayat (rectangle)', '2', '2 (180 degree)'],
      ['Vritt (circle)', 'Anant (har vyas)', 'Anant'],
      ['Samshadbahu (regular hexagon)', '6', '6 (60 degree)']]),
    ('h2', '3. Vritt (circle) ke mool tatva'),
    ('p', 'Vritt ek aise binduon ka path hai jo ek sthir bindu (kendra) se saman doori par '
          'hote hain; is sthir doori ko trijya (radius, r) kehte hain aur kendra se hokar '
          'jaane wali do trijya ko jodne wali doori ko vyas (diameter = 2r) kehte hain. '
          'Vritt ke do binduon ko jodne wali rekha jya (chord) hoti hai; vyas sabse badi jya '
          'hai. Vritt ki paridhi (circumference) = 2 pi r aur kshetrafal (area) = pi r^2. '
          'Sparsh rekha (tangent) woh rekha hai jo vritt ko sirf ek bindu (sparsh bindu) par '
          'chhooti hai, aur sparsh bindu par trijya uspar lamb (perpendicular) hoti hai. '
          'Barabar jyaayein kendra se barabar doori par hoti hain - isi gun se bridge aur '
          'pahiyon ke design bante hain.'),
    ('tbl', ['Pad', 'Paribhasha', 'Formula'],
     [['Trijya (r)', 'Kendra se doori', '-'],
      ['Vyas (d)', 'Kendra se hokar doori', 'd = 2r'],
      ['Jya (chord)', 'Do binduon ko jodne wali rekha', 'sabse badi jya = vyas'],
      ['Paridhi', 'Vritt ki kinari ki lambai', 'C = 2 pi r'],
      ['Kshetrafal', 'Vritt ke andar ki jagah', 'A = pi r^2'],
      ['Sparsh rekha', 'Ek hi bindu par chhooti rekha', 'sparsh bindu par trijya lamb']]),
    ('eg', 'Sawaal: Ek pahiya ki trijya 35 cm hai. Uski paridhi aur kshetrafal nikaalo '
           '(pi = 22/7).',
     '(1) Paridhi C = 2 pi r = 2 x 22/7 x 35 = 2 x 22 x 5 = 220 cm. (2) Kshetrafal A = pi r^2 '
     '= 22/7 x 35 x 35 = 22 x 5 x 35 = 3850 cm2. (3) Dhyaan do: 35 aur 7 ka katna aasan '
     'banata hai. (4) Ek chakkar me pahiya 220 cm chalta hai, isliye 1 km (100000 cm) jaane me '
     'lagbhag 455 chakkar lagenge. (5) Yahi hisaab cycle ke odometer me kaam aata hai.'),
    ('sol', 'Sawaal: Ek vritt ki jya 16 cm hai aur kendra se uski doori 6 cm hai. Trijya '
            'nikaalo.',
     '(1) Sparsh bindu par trijya jya ki lamb-vibhajak hoti hai, isliye jya ka aadha = 8 cm. '
     '(2) Kendra, jya ka madhya bindu aur jya ka sira milkar ek samkon tribhuj banate hain. '
     '(3) Pythagoras se r^2 = 6^2 + 8^2 = 36 + 64 = 100. (4) Isliye trijya r = 10 cm. (5) '
     'Jaanch: vyas = 20 cm aur jya 16 cm - jya vyas se chhoti hai, sahi hai.'),
    ('warn', 'Galti: samiti rekha aur ghumav kendra ko mila dena. Varg ki chaar samiti '
             'rekhaayein hoti hain par uske chaar ghumav samiti 90 degree par hoti hain. Aur '
             'reflection me aakar ulta (mirror image) hota hai par naap same rehta hai - isliye '
             'use "badal gaya" nahi kehna chahiye.'),
    ('note', 'Yaad rakho: pi ek aparimey sankhya hai (lagbhag 3.14 ya 22/7 sirf nazdiki value). '
             'Sparsh rekha vritt ko ek hi bindu par chhooti hai, isliye vritt ki paridhi ke saath '
             'uska sirf ek hi aam bindu hota hai.'),
    ('quiz', 'Translation me aakar ka naap badalta hai?', 'Nahi - sirf jagah badalti hai, naap aur aakar same rehte hain.'),
    ('quiz', 'Vritt ki kshetrafal ka formula?', 'A = pi r^2.'),
    ('try', 'Mere naam ki samiti', 'Kagaz par bade akshar me apna naam likho. Uske samiti '
            'rekhaayein dhoondho (naam ke aksharon me kaun se akshar samiti rakhte hain?). Ek '
            'aakar banao jiski 4 samiti rekhaayein hon aur ek jiski sirf 1 - dono chitr class '
            'me dikhao.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Translation aur rotation me do farak likho.', 'Translation me aakar khisakta hai bina ghumne; rotation me kendra ke chaaron or ghumta hai.'),
        ('Varg ki samiti rekhaayein kitni?', '4.'),
        ('Trijya 7 cm ho to paridhi aur kshetrafal (pi = 22/7).', 'C = 44 cm; A = 154 cm2.'),
        ('Sparsh rekha aur sparsh bindu kya hai?', 'Woh rekha jo vritt ko ek hi bindu par chhue; chhootne ka bindu sparsh bindu.'),
        ('Vritt ki sabse badi jya kaunsi?', 'Vyas (diameter).'),
        ('Tessellation ke do udaharan?', 'Farsh ke tiles aur madhumakhi ka chhatta (hexagon).'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Sarakna, palatna, mudna - teenon me kya same rehta hai?', 'Aakar aur naap (congruent rehte hain).'),
        ('Pankha kis gati ka udaharan hai?', 'Ghumav (rotation) - 90 degree par bhi waisa hi dikhta hai.'),
        ('Vyas 20 cm ho to trijya?', '10 cm.'),
        ('Barabar jyaayein kendra se kaisi doori par?', 'Barabar doori par - varna woh barabar nahi hoti.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 6: Perimeter and Area
# --------------------------------------------------------------------------
DEEP[(9, 'maths', 'ch06-perimeter-area')] = [
    ('h2', '1. Parimap aur kshetrafal - mool baatein'),
    ('p', 'Parimap (perimeter) kisi aakar ke kinare ki kul lambai hoti hai - yani aakar ke '
          'chaaron or ek chakkar lagane me kitni doori chali. Kshetrafal (area) aakar ke andar '
          'ki jagah hoti hai, isliye uska unit varg (square) hota hai - cm2, m2. Dono ka unit '
          'alag hai, isliye inhe milana nahi chahiye. Aayat (rectangle) ka parimap = 2(l + b) '
          'aur kshetrafal = l x b; varg (square) ka parimap = 4a aur kshetrafal = a^2. Tribhuj '
          'ka kshetrafal = (1/2) x aadhar x unchai hota hai, aur jab unchai na di ho to Heron '
          'ka sutra lagta hai: s = (a + b + c)/2 aur area = sqrt(s(s-a)(s-b)(s-c)).'),
    ('tbl', ['Aakar', 'Parimap', 'Kshetrafal'],
     [['Aayat', '2(l + b)', 'l x b'],
      ['Varg', '4a', 'a^2'],
      ['Samantar chaturbhuj', '2(a + b)', 'aadhar x unchai'],
      ['Trapejaaium', 'chaaron bhujaon ka jod', '(1/2)(a + b) x h'],
      ['Tribhuj', 'a + b + c', '(1/2) x aadhar x unchai ya Heron'],
      ['Vritt', '2 pi r', 'pi r^2']]),
    ('h2', '2. Heron ka sutra aur mishrit aakar'),
    ('p', 'Heron ka sutra wahan kaam aata hai jahan teen bhujaayein pata hon par unchai nahi - '
          'jaise khet ya plot ka naap. Pehle ardh-parimap s nikaalo, phir formula me rakho. '
          'Mishrit (composite) aakar ko aasan tukdon me tod kar jodna-ghatana karo - jaise '
          'L-aakar ko do aayat me, ya ring (annulus) ka kshetrafal = pi(R^2 - r^2). Roz ke kaam '
          'me aayat-tribhuj ka mel bahut aata hai: ghar ka farsh, deewar par paint, khet me '
          'beej aur plot ka daam - sab isi hisaab se tay hote hain.'),
    ('eg', 'Sawaal: Ek tribhuj ki bhujaayein 13 cm, 14 cm aur 15 cm hain. Heron ke sutra se '
           'kshetrafal nikaalo.',
     '(1) s = (13 + 14 + 15)/2 = 42/2 = 21 cm. (2) area = sqrt(21 x (21 - 13) x (21 - 14) x '
     '(21 - 15)) = sqrt(21 x 8 x 7 x 6). (3) Andar ka guna: 21 x 8 x 7 x 6 = 7056. (4) '
     'sqrt(7056) = 84, isliye kshetrafal = 84 cm2. (5) Jaanch: 84 = (1/2) x 14 x 12 bhi hota '
     'hai - is tribhuj ki unchai 12 cm hai; dono tarike se jawab ek hi.'),
    ('h2', '3. Vritt, ring aur kharcha'),
    ('p', 'Vritt ka kshetrafal = pi r^2 aur paridhi = 2 pi r; ring (annulus) ka kshetrafal do '
          'vritton ke kshetrafal ka antar hota hai: pi(R^2 - r^2). Paisa lagne wale kaam me '
          'do hisaab hamesha alag likho - lambai (parimap) se fencing ya border ka kharcha aur '
          'kshetrafal se paint, tiles, beej ya carpet ka kharcha. Isi tarah pipe, tanke ya '
          'baalti ka naap tay karte samay paridhi aur kshetrafal dono ka istemal hota hai.'),
    ('eg', 'Sawaal: Ek vargakar bagiche ki bhuja 25 m hai. Uske chaaron or 2 m chaudi rasta '
           'hai. Raste ka kshetrafal nikaalo.',
     '(1) Bagiche ka kshetrafal = 25 x 25 = 625 m2. (2) Rasta milane par bahari varg ki bhuja '
     '= 25 + 2 + 2 = 29 m. (3) Bahari varg ka kshetrafal = 29 x 29 = 841 m2. (4) Raste ka '
     'kshetrafal = 841 - 625 = 216 m2. (5) Jaanch: rasta chaaron or 2 m chaudi hai, isliye '
     '216 m2 sahi lagta hai; isi tarah har 1 m2 par laga ki keemat se kul kharcha nikal sakte '
     'hain.'),
    ('sol', 'Sawaal: Ek tribhuj ki teen bhujaayein 9 cm, 12 cm aur 15 cm hain. Kya yeh samkon '
            'tribhuj hai? Kshetrafal nikaalo.',
     '(1) Sabse badi bhuja 15 cm hai - dekho 9^2 + 12^2 = 81 + 144 = 225 = 15^2. (2) Pythagoras '
     'ka ulta niyam lagta hai, isliye yeh samkon tribhuj hai (samkon 9 aur 12 ke beech hai). '
     '(3) Isliye kshetrafal = (1/2) x 9 x 12 = 54 cm2. (4) Heron se jaanch: s = 18, area = '
     'sqrt(18 x 9 x 6 x 3) = sqrt(2916) = 54 cm2. (5) Sambhavit: samkon tribhuj me Heron se '
     'pehle Pythagoras se pehchaan lo - kaam aasan ho jaata hai.'),
    ('warn', 'Galti: parimap se kshetrafal nikaalna ya unit mila dena - parimap ka unit cm '
             '(lambai) hota hai aur kshetrafal ka cm2 (varg). Aur Heron ke sutra me s ki value '
             'galat lena - s hamesha aadha parimap hota hai, poora nahi. Samkon tribhuj me '
             'aadhar-unchai ko samkon banane wali bhujaayein samajhna zaroori hai.'),
    ('note', 'Yaad rakho: ek hi parimap wale aakar ka kshetrafal alag ho sakta hai - isliye '
             'fencing aur tiles ka kharcha alag-alag nikalta hai. Heron ka sutra kisan ke '
             'khet aur naksha banaane wale (surveyor) - dono ka hathiyaar hai.'),
    ('quiz', 'Samantar chaturbhuj ka kshetrafal ka formula?', 'Aadhar x unchai (base x height).'),
    ('quiz', '7 cm trijya wale vritt ka kshetrafal (pi = 22/7)?', '154 cm2 - 22/7 x 7 x 7.'),
    ('try', 'Mera kamra napaao', 'Apne kamre ki lambai-chaudai naapo (tape se) aur farsh ka '
            'kshetrafal nikaalo. Deewar ki unchai naap kar 1 deewar ka kshetrafal nikaalo. Ab '
            'farsh par tiles (har tile 1 m2) ki ginti aur deewar par paint ka kharcha (har m2 '
            'ke rate se) likho.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Aayat ka parimap aur kshetrafal ka formula likho.', 'Parimap = 2(l + b); kshetrafal = l x b.'),
        ('Heron ke sutra me s kya hota hai?', 'Ardh-parimap = (a + b + c)/2.'),
        ('5, 12, 13 samkon tribhuj hai? Kshetrafal?', 'Haan - 25 + 144 = 169; area = 30 cm2.'),
        ('Ring ka kshetrafal ka formula?', 'pi(R^2 - r^2) - bahari aur andar ke vritton ka antar.'),
        ('16 m x 10 m ke aayat ka parimap?', '2(16 + 10) = 52 m.'),
        ('Tribhuj ki bhujaayein 6, 8, 10 - area?', 'Samkon tribhuj; area = 24 cm2.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Ek varg ka kshetrafal 81 cm2 - bhuja aur parimap?', 'Bhuja 9 cm; parimap 36 cm.'),
        ('Ek trapezium ka area (a = 8, b = 6, h = 5)?', '(1/2)(8 + 6) x 5 = 35 cm2.'),
        ('Parimap aur kshetrafal ka unit kya hota hai?', 'Parimap ka cm/m (lambai); kshetrafal ka cm2/m2 (varg).'),
        ('Ek samkon tribhuj ki samkon bhujaayein 7 aur 24 - hypotenuse?', '25 - kyunki 625 = 49 + 576.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 7: Introduction to Probability
# --------------------------------------------------------------------------
DEEP[(9, 'maths', 'ch07-intro-probability')] = [
    ('h2', '1. Sambhavna (probability) kya hai'),
    ('p', 'Probability (sambhavna) kisi ghatna ke hone ki sambhavna (chance) ko number me '
          'batati hai. Jis prayog ka parinaam pehle se pata na ho, use yadrichchha prayog '
          '(random experiment) kehte hain - jaise sikka uchhalna, paasa phenkna, tash ka patta '
          'khinchana. Har sambhavit parinaam ko parinaam (outcome) kehte hain; ek ghatna ke '
          'anukool parinaam (favourable outcomes) aur kul parinaam (total outcomes) ka anupat '
          'hi sambhavna hai: P(E) = anukool parinaam / kul parinaam. Yaad rakho - P(E) hamesha '
          '0 aur 1 ke beech hoti hai; 0 matlab asambhav (namumkin) aur 1 matlab nishchit '
          '(pukka) ghatna.'),
    ('tbl', ['Pad', 'Matlab', 'Udaharan'],
     [['Yadrichchha prayog', 'Parinaam pehle se pata nahi', 'Sikka uchhalna'],
      ['Parinaam (outcome)', 'Ek sambhavit natija', 'Head ya tail'],
      ['Ghatna (event)', 'Ek ya zyada parinaam ka samooh', '"Head aana"'],
      ['Anukool parinaam', 'Ghatna wale parinaam', 'Head - 1 parinaam'],
      ['P(E)', 'Chance ka naap', 'P(head) = 1/2'],
      ['P(not E)', 'Ulta hone ki sambhavna', 'P(tail) = 1/2']]),
    ('h2', '2. Sikka, paasa aur tash ke patte'),
    ('p', 'Ek sikka (coin) uchhalne par do parinaam hote hain - head aur tail, isliye P(head) '
          '= P(tail) = 1/2. Ek paasa (dice) phenkne par 6 parinaam hote hain (1 se 6), isliye '
          'kisi bhi number ki sambhavna 1/6 hoti hai; P(even number) = 3/6 = 1/2 aur P(7 aana) = '
          '0 (asambhav). Tash ke 52 patton me 4 suit hote hain (patte, chidiya, panja, hurf) - '
          'har suit me 13 patte; P(ek patta ikka) = 4/52 = 1/13. Do sikke uchhalne par 4 '
          'parinaam bante hain (HH, HT, TH, TT), isliye P(dono head) = 1/4. Sambhavna ke do '
          'prakar hote hain: siddhantik (theoretical) jo formula se nikalta hai, aur prayogik '
          '(experimental) jo asli prayog ki ginti se nikalta hai - P(E) = kitni baar ghati / '
          'kitni baar prayog kiya.'),
    ('tbl', ['Prayog', 'Kul parinaam', 'Ek sambhavna'],
     [['Ek sikka', '2 (H, T)', 'P(H) = 1/2'],
      ['Ek paasa', '6 (1-6)', 'P(3) = 1/6'],
      ['Do sikke', '4 (HH, HT, TH, TT)', 'P(dono H) = 1/4'],
      ['Tash ke patte', '52', 'P(ikka) = 4/52 = 1/13'],
      ['Ek se 10 tak ginti', '10', 'P(sam) = 5/10 = 1/2']]),
    ('h2', '3. Poorak ghatna aur sambhavna ka upyog'),
    ('p', 'Kisi ghatna ke na hone ki ghatna ko poorak ghatna (complementary event) kehte hain '
          'aur in dono ki sambhavna ka jod hamesha 1 hota hai: P(E) + P(not E) = 1. Isliye '
          'P(not E) = 1 - P(E) - kai sawaal isi se aasan ho jaate hain; jaise P(kam se kam ek '
          'head) = 1 - P(dono tail) = 1 - 1/4 = 3/4. Sambhavna ka upyog mausam ki bhavishyavani, '
          'bima (insurance) ke premium, dawa ke test aur cricket me run-rate ke andaaze me hota '
          'hai. Rozana ki bhasha me "100% pakka" ka matlab P = 1 aur "mushkil hai" ka matlab '
          'P chhoti hoti hai.'),
    ('eg', 'Sawaal: Ek paasa phenka gaya. (a) 4 aane ki sambhavna (b) sam sankhya aane ki '
           'sambhavna (c) 7 aane ki sambhavna nikaalo.',
     '(1) Kul parinaam = 6 (1, 2, 3, 4, 5, 6). (2) 4 sirf ek baar aata hai, isliye P(4) = 1/6. '
     '(3) Sam sankhyaayein 2, 4, 6 - teen parinaam, isliye P(sam) = 3/6 = 1/2. (4) Paase par 7 '
     'kabhi nahi aata, isliye P(7) = 0/6 = 0 (asambhav ghatna). (5) Jaanch: 1/6 + 1/2 + 1/3 '
     '(3 ya 5 aane ki) = 1 - saare sambhavit parinaam mil kar 1 bante hain.'),
    ('sol', 'Sawaal: Ek thaili me 3 laal, 5 neeli aur 2 hari goliyaan hain. Ek goli bina dekhe '
            'nikali gayi. (a) neeli (b) laal nahi hone ki sambhavna nikaalo.',
     '(1) Kul goliyaan = 3 + 5 + 2 = 10. (2) Neeli goliyaan 5 hain, isliye P(neeli) = 5/10 = 1/2. '
     '(3) Laal goliyaan 3 hain, isliye P(laal) = 3/10. (4) Poorak ghatna se P(laal nahi) = '
     '1 - 3/10 = 7/10. (5) Jaanch: laal ke alawa 7 goliyaan (5 neeli + 2 hari) hain, isliye '
     '7/10 sahi hai - dono tarike ek hi jawab dete hain.'),
    ('warn', 'Galti: kul parinaam ginta bhoolna. Do sikke uchhalne par log aksar 3 parinaam '
             '(do head, do tail, ek head ek tail) likh dete hain, par sahi 4 hain - HT aur TH '
             'alag parinaam hain. Aur probability ko 1 se zyada ya 0 se kam likhna - aisa '
             'jawab galat hai, kyunki P hamesha 0 aur 1 ke beech hota hai.'),
    ('note', 'Yaad rakho: P(E) + P(not E) = 1 hamesha. Experimental probability bahut baar '
          'prayog karne par theoretical ke paas pahunchti jaati hai - isi liye 1000 baar sikka '
          'uchhalne par head ka anupat 1/2 ke karib aa jaata hai.'),
    ('quiz', 'P(E) ki range kya hai?', '0 se 1 ke beech (0 <= P(E) <= 1).'),
    ('quiz', 'Ek paasa phenka - P(3 ya 5)?', '2/6 = 1/3.'),
    ('try', 'Mera sikka prayog', 'Ek sikka 50 baar uchhalo aur head ki ginti likho. Prayogik '
            'sambhavna = head / 50 nikaalo. Ab use siddhantik 1/2 se compare karo - dono me '
            'kitna antar hai? 100 baar karne par antar ghat-ta hai ya badhta hai, likho.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Sambhavna ka formula likho.', 'P(E) = anukool parinaam / kul parinaam.'),
        ('Asambhav aur nishchit ghatna ki P kya hoti hai?', 'Asambhav P = 0; nishchit P = 1.'),
        ('Ek paasa phenka - P(sam) aur P(visham)?', 'Dono 1/2.'),
        ('Tash ke patton me se P(panja)?', '13/52 = 1/4 - panja ka suit.'),
        ('P(E) = 0.35 to P(not E)?', '1 - 0.35 = 0.65.'),
        ('Do sikke uchhale - P(kam se kam ek head)?', '1 - P(TT) = 1 - 1/4 = 3/4.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Ek paasa phenka - P(2 se bada)?', '4/6 = 2/3 (3, 4, 5, 6).'),
        ('Thaili me 4 laal, 6 hari - P(hari)?', '6/10 = 3/5.'),
        ('Kya P(E) = 1.2 ho sakta hai?', 'Nahi - sambhavna 1 se zyada nahi hoti.'),
        ('Siddhantik aur prayogik sambhavna me farak?', 'Siddhantik formula se; prayogik asli prayog ki ginti se.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 8: Sequences
# --------------------------------------------------------------------------
DEEP[(9, 'maths', 'ch08-sequences')] = [
    ('h2', '1. Anukram aur pattern'),
    ('p', 'Anukram (sequence) sankhyaon ki aisi suchi hai jisme kram (order) ka matlab hota hai '
          '- 2, 4, 6, 8, ... me har agla pad pichhle se 2 zyada hai. Anukram me koi bhi pad '
          '(term) nikalna ho to pehle niyam (pattern) dhoondho; niyam ek hi tarah ka ho to '
          'anukram ka agla pad bina ginti nikala ja sakta hai. Samaantar shreni (arithmetic '
          'progression, AP) woh anukram hai jisme koi bhi pad aur uske agle pad ka antar '
          '(difference) hamesha ek jaisa hota hai - is sthir antar ko saarv antar (common '
          'difference, d) kehte hain. Jaise 3, 7, 11, 15 me d = 4 hai; samaan anukram 5, 10, '
          '15 me d = 5.'),
    ('tbl', ['Anukram', 'Pattern', 'Saarv antar (d)'],
     [['2, 4, 6, 8, ...', 'Har pad me 2 jodna', '2'],
      ['3, 7, 11, 15, ...', 'Har pad me 4 jodna', '4'],
      ['20, 15, 10, 5, ...', 'Har pad me 5 ghatana', '-5'],
      ['1, 1, 2, 3, 5, ...', 'Pichhle do ka jod', 'AP nahi hai'],
      ['1, 4, 9, 16, ...', 'Varg - antar badalta hai', 'AP nahi hai']]),
    ('h2', '2. AP ka n-th pad aur padon ka jod'),
    ('p', 'Agar AP ka pehla pad a aur saarv antar d ho, to n-th pad (an) ka formula hai: an = a '
          '+ (n - 1)d. Jaise AP 3, 7, 11 me a = 3, d = 4, isliye 10th pad = 3 + 9 x 4 = 39. '
          'Pehle n padon ka jod (Sn) nikaalne ke do formula hain: Sn = n/2 [2a + (n - 1)d], aur '
          'jab aantim pad (l) pata ho to Sn = n/2 (a + l). Guna-antar shreni (geometric '
          'progression, GP) me har pad pichhle pad ko ek hi sankhya se guna karke milta hai - '
          'jaise 2, 6, 18, 54 (guna anupat r = 3). AP ko jodna-ghatana se pehchaan sakte hain, '
          'GP ko guna-bhaag se.'),
    ('tbl', ['Rashi', 'Formula', 'Udaharan (3, 7, 11, ...)'],
     [['Pehla pad (a)', 'suchi ka pehla pad', 'a = 3'],
      ['Saarv antar (d)', 'doosra - pehla', 'd = 7 - 3 = 4'],
      ['n-th pad (an)', 'a + (n - 1)d', 'a10 = 3 + 9 x 4 = 39'],
      ['n padon ka jod (Sn)', 'n/2 [2a + (n - 1)d]', 'S10 = 10/2 (6 + 36) = 210'],
      ['Aantim pad se jod', 'n/2 (a + l)', 'S10 = 5(3 + 39) = 210'],
      ['GP ka guna anupat', 'har pad / pichhla pad', '2, 6, 18 me r = 3']]),
    ('h2', '3. AP ke upyog aur varg-sankhyaon ka pattern'),
    ('p', 'AP roz ke kai hisaab me chhupi hoti hai - taxi ka kiraya (fixed + har km), bachat '
          'yojana me har mahine barabar jama, seedhi ke podon ki ginti aur population ki '
          'sadharan vruddhi. Varg sankhyaon ka anukram 1, 4, 9, 16, ... AP nahi hai, kyunki '
          'unka antar 1, 3, 5, 7 badalta rehta hai; par yeh antar khud AP banati hai - isliye '
          'iske aage ke pad bina mushkil nikal aate hain. Anukram ki asli taakat yahi hai - '
          'antar ka pattern pakadte hi agla pad, padon ka jod aur poora niyam saamne aa jaata '
          'hai.'),
    ('eg', 'Sawaal: AP 7, 11, 15, ... ka 15th pad aur pehle 15 padon ka jod nikaalo.',
     '(1) a = 7, d = 11 - 7 = 4, n = 15. (2) a15 = a + (n - 1)d = 7 + 14 x 4 = 7 + 56 = 63. '
     '(3) S15 = n/2 [2a + (n - 1)d] = 15/2 [14 + 14 x 4] = 15/2 x 70 = 15 x 35 = 525. (4) '
     'Jaanch (aantim pad wala formula): S15 = 15/2 (a + l) = 15/2 (7 + 63) = 15/2 x 70 = 525. '
     '(5) Dono tarike se ek hi jawab - 63 aur 525.'),
    ('sol', 'Sawaal: Ek bachat yojana me Ramesh pehle mahine 500 rupee jama karta hai aur '
            'har mahine 100 rupee badha deta hai. 12 mahine me uski kul bachat kitni hogi?',
     '(1) Yeh AP hai: a = 500, d = 100, n = 12. (2) S12 = n/2 [2a + (n - 1)d] = 12/2 [1000 + '
     '11 x 100]. (3) Andar: 1000 + 1100 = 2100. (4) S12 = 6 x 2100 = 12600 rupee. (5) Jaanch: '
     '12th mahine ki jama = 500 + 11 x 100 = 1600; ausat jama = (500 + 1600)/2 = 1050 aur 12 x '
     '1050 = 12600 - sahi hai.'),
    ('warn', 'Galti: AP me n-th pad ka formula me (n - 1) ki jagah n lagana. a10 ke liye 9 baar '
             'd jodna hota hai, 10 baar nahi - kyunki pehla pad khud a hai. GP ke sawaal me '
             'antar (d) lagana bhi aam galti hai: GP me guna hota hai. Aur yeh maan lena ki har '
             'anukram AP hai - 1, 4, 9, 16 AP nahi, kyunki antar badalta hai.'),
    ('note', 'Yaad rakho: AP me antar sthir aur GP me anupat sthir hota hai. Sn ka formula n/2 '
             'me "n/2" hi aata hai - kyunki pehla aur aantim pad ka ausat lekar n se guna kiya '
             'jaata hai.'),
    ('quiz', 'AP 5, 9, 13 me d kya hai?', 'd = 4 - doosre aur pehle pad ka antar.'),
    ('quiz', 'AP ka n-th pad ka formula likho.', 'an = a + (n - 1)d.'),
    ('try', 'Mere padon ka AP', 'Apni class ki seat number ya ghar ke darwaze ke number se ek '
            'AP banao - jaise 2, 5, 8, 11, ... Iska saarv antar likho, 20th pad nikaalo aur '
            'pehle 20 padon ka jod nikaalo. Ant me likho - kya yeh jod tumhare school ke '
            'kisi number se milta hai?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('AP 2, 7, 12, ... ka 10th pad?', 'a = 2, d = 5; a10 = 2 + 9 x 5 = 47.'),
        ('AP 8, 5, 2, ... ka saarv antar?', 'd = -3 (ghat raha hai).'),
        ('AP ke n padon ka jod ka formula likho.', 'Sn = n/2 [2a + (n - 1)d] ya n/2 (a + l).'),
        ('GP 3, 9, 27 ka guna anupat?', 'r = 3.'),
        ('AP 1, 3, 5, ... ke pehle 10 padon ka jod?', 'n/2 (a + l) = 5(1 + 19) = 100.'),
        ('Kya 1, 4, 9, 16 AP hai? Karan batao.', 'Nahi - antar 3, 5, 7 badalta rehta hai, isliye AP nahi.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('AP ka 5th pad 20 aur a = 4 ho to d?', '20 = 4 + 4d se d = 4.'),
        ('AP 10, 20, 30, ... ka 50th pad?', '10 + 49 x 10 = 500.'),
        ('AP ke pehle n padon ka jod ka ausat kaise nikaaloge?', 'Sn/n - jod ko padon ki ginti se bhaag do.'),
        ('GP 2, 8, 32 ka agla pad?', '128 - har pad pichhle ka 4 guna.'),
    ]),
]

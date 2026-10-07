#!/usr/bin/env python3
"""
deep_8_maths_3.py - Class 8 Maths, chapters 11-14.

Geometric themes, tales by dots and lines (data), algebra play, area.
Full textbook depth with worked examples, Hinglish style.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 11: Exploring Some Geometric Themes
# --------------------------------------------------------------------------
DEEP[(8, 'maths', 'ch11-geometric-themes')] = [
    ('h2', '1. Fractal - dohrata hua aakar'),
    ('p', 'Fractal wo aakar hai jo har baar chhote paimane par wahi roop dohraata hai - ise '
          '"self-similar" kehte hain. Sierpinski triangle (triangle me chhote-chhote triangle), '
          'Koch snowflake (rekha se phool-jaisa aakar) aur prakriti me broccoli, fern ke patte, '
          'bijli ki chamak aur nadi ki dhaara - sab fractal jaisa hain. Fractal ki khaas baat: unka '
          '"kshetrafal" seemit hota hai par "seema (perimeter)" kitni bhi lambi ho sakti hai.'),
    ('tbl', ['Fractal', 'Kaise banta hai'],
     [['Sierpinski triangle', 'Bada triangle lo - beech ka chhota katao, phir har bache me dohrao'],
      ['Koch snowflake', 'Har rekha ke beech me chhota triangle jodo - baar-baar'],
      ['Fern/paudhe', 'Prakriti me khud - har patta poore paudhe jaisa'],
      ['Nadi/lightning', 'Shakha (branch) baar-baar bantti hai']]),
    ('h2', '2. 3D thos aakar aur net (jaal)'),
    ('p', '3D (teen aayam) aakar: ghan (cube), dhanakaar (cuboid), belan (cylinder), shanku (cone), '
          'goom (sphere) aur peeramid (pyramid). Kisi bhi 3D aakar ke "chehre (faces)", "kinaare '
          '(edges)" aur "shirsh (vertices)" hote hain. Net (jaal) matlab 2D kaagaz par us aakar ka '
          'khula roop - jaise cube ka net 6 vargon ka "cross" hota hai; usse kaat-mod kar dabba '
          'banta hai. Isse samajh aata hai ki chehre kaise jude hain.'),
    ('tbl', ['Aakar', 'Chehre', 'Kinaare', 'Shirsh'],
     [['Ghan (cube)', '6', '12', '8'],
      ['Dhanakaar', '6', '12', '8'],
      ['Peeramid (square)', '5', '8', '5'],
      ['Belan', '3 (2 chakra + 1 moda)', '2', '0'],
      ['Shanku', '2 (1 chakra + 1 moda)', '1', '1']]),
    ('h2', '3. Euler ka formula aur 3 drishya'),
    ('p', 'Har polyhedron ke liye Euler ka formula: F + V - E = 2 (chehre + shirsh - kinaare = 2). '
          'Jaise cube: 6 + 8 - 12 = 2 - sahi. Aur 3D aakar ko kaagaz par dikhane ke teen drishya '
          '(views) hote hain: sammukh (front), paksh (side) aur upari (top). Isi tarah "isometric" '
          'rawing me aakar tirachha dikhate hain. Engineering drawing me yeh teen views ka niyam '
          'chalta hai - naqsha banane se pehle aakar sochna aasan.'),
    ('eg', 'Sawaal: Ek aakar me 8 chehre aur 12 kinaare hain - kitne shirsh honge?',
     '(1) Euler formula: F + V - E = 2. (2) Rakho: 8 + V - 12 = 2. (3) Simplify: V - 4 = 2. (4) '
     'V = 6. Jaanch: 8 + 6 - 12 = 2 - sahi. Isliye 6 shirsh honge.'),
    ('sol', 'Sawaal: Cube ka net banane ke liye 6 varg kaise jode jaate hain?',
     '(1) Cube ke 6 chehre hote hain - sab barabar varg. (2) Net banao: ek varg ke charon taraf '
     'ek-ek varg, aur chauthi taraf wale varg ke aage ek aur varg (cross-jaisa). (3) Ya do varg ki '
     'line lo, upar-neeche do-do varg. (4) Kaagaz par katao, kinaron par glue lagao aur mod kar '
     'chipkao - cube ban gaya. (5) Aakhir me likho: net se pata chalta hai ki kaunsa chehra kahan '
     'jodta hai - isliye dabbe ka naqsha net se banta hai.'),
    ('warn', 'Galti: cube ke net me 6 varg kisi bhi tarah jod dena - sabhi 11 tarike valid nahi '
             'hote. Kuchh jodne se varg overlap ho jaate hain ya chehra khaali reh jaata hai. '
             'Isliye jodne se pehle socho ki modne par cube banega ya nahi.'),
    ('note', 'Yaad rakho: "Platonic solids" paanch hain - tetrahedron (4), cube (6), octahedron (8), '
          'dodecahedron (12) aur icosahedron (20) - sab par Euler ka F + V - E = 2 chalta hai. Yeh '
          'ganit ki sabse sundar khoj me maani jaati hai.'),
    ('quiz', 'Cube me kitne shirsh aur kinaare?', '8 shirsh, 12 kinaare.'),
    ('quiz', 'Euler formula likho.', 'F + V - E = 2.'),
    ('try', 'Net banao', 'Kaagaz par ek cube ka net banao (6 varg), katao aur chipka kar dabba banao. '
            'Neeche likho: kaunse chehre ek doosre ke saamne aaye?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Fractal ka ek udaharan do.', 'Sierpinski triangle ya Koch snowflake.'),
        ('Cube ke kitne chehre?', '6 (sab varg).'),
        ('Belan me kitne chakra (circular) chehre?', '2 - upar aur neeche.'),
        ('Shanku me kitne shirsh?', '1 (upar ki nok).'),
        ('3 views ke naam likho.', 'Sammukh (front), paksh (side), upari (top).'),
        ('8 chehre, 6 shirsh - kitne kinaare?', 'F + V - E = 2 se 8 + 6 - E = 2, E = 12.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Square pyramid me kitne chehre?', '5 (1 varg aadhaar + 4 triangle).'),
        ('Dhanakaar me kitne kinaare?', '12.'),
        ('Prakriti me fractal ka ek udaharan?', 'Fern ka patta / broccoli / bijli / nadi ki dhaara.'),
        ('Shanku ka net kaisa?', 'Ek chakra + ek tirchha (sector) hissa.'),
        ('Kya Euler formula har aakar par chalta?', 'Har "polyhedron" par - gole/belan par nahi '
         '(curved).'),
        ('Ek line: net kya sikhata hai?', '3D aakar ko 2D kaagaz se - jod-ghar ki samajh.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 12: Tales by Dots and Lines (Data Handling)
# --------------------------------------------------------------------------
DEEP[(8, 'maths', 'ch12-tales-by-dots-and-lines')] = [
    ('h2', '1. Aankde (data) ko samajhna'),
    ('p', 'Data matlab jaankari ke aankde - jaise 10 vidyarthiyon ke number: 45, 60, 38, 72, 55, '
          '62, 48, 70, 51, 66. Inhe seedha dekhne se kuchh samajh nahi aata; isliye hum unhe '
          '"vyavasthit" karte hain - chadhhte ya ghatte kram me, aur phir ausat (mean), madhya '
          '(median) aur bahulak (mode) nikaalte hain. Inhe "central tendency" kehte hain - saare '
          'data ki ek "jhalak" dene wale ank.'),
    ('tbl', ['Kendra-maap', 'Kaise nikaale', 'Kab behtar'],
     [['Mean (ausat)', 'Saare aankdon ka jod ÷ ginti', 'Jab sab aankde samaan mahatva ke hon'],
      ['Median (madhya)', 'Kram me lagao - beech wala aankda', 'Jab koi aankda hadd se bada-chhota ho'],
      ['Mode (bahulak)', 'Sabse zyada baar aane wala', 'Dukaan-school ke sawaal me - "sabse common"'],
      ['Range', 'Sabse bada - sabse chhota', 'Data ka failav (spread) batata hai']]),
    ('eg', 'Sawaal: 45, 60, 38, 72, 55, 62, 48, 70, 51, 66 - mean, median, mode nikaalo.',
     '(1) Jod: 45+60+38+72+55+62+48+70+51+66 = 567. (2) Mean = 567 ÷ 10 = 56.7. (3) Kram me lagao: '
     '38, 45, 48, 51, 55, 60, 62, 66, 70, 72. (4) 10 aankde hain - beech ke do (5va aur 6va): 55 '
     'aur 60; median = (55 + 60) ÷ 2 = 57.5. (5) Mode: koi aankda do baar nahi aaya - isliye mode '
     'nahi hai. Range = 72 - 38 = 34.'),
    ('h2', '2. Graaf aur unka chunav'),
    ('p', 'Data dikhane ke tarike: dot plot (har aankda ek bindu - turant ginti dikhe), bar graph '
          '(shreni ka tulna - alag-alag rang ke dabbe), line graph (samay ke saath badlav - bukhar '
          'ka chart), pie chart (hisse - poorab dekha), aur infographic (chitra ke saath kahani). '
          'Graaf me hamesha title, aksh (axes) ke naam aur ikai (units) likho - bina inke graaf '
          'adha-adhoora rehta hai.'),
    ('tbl', ['Graaf', 'Kis liye', 'Udaharan'],
     [['Dot plot', 'Chhote data me ginti', '10 vidyarthi ke number'],
      ['Bar graph', 'Shreni ke beech tulna', 'Saal-wise barish'],
      ['Line graph', 'Samay ke saath badlav', 'Mausam ka taapman'],
      ['Pie chart', 'Hissa-poora', 'Kharch ka baantwara'],
      ['Histogram', 'Aavritti (frequency)', 'Number ka range-wise batwara']]),
    ('h2', '3. Mean ka "jhooth" aur sahi soch'),
    ('p', 'Mean hamesha sach nahi bolta - agar ek aadmi ki aay 10 lakh aur baaki 4 ki 20-20 hazaar '
          'ho, to mean 2.16 lakh aayega jo kisi ki bhi nahi hai! Isi liye median dekhna zaroori hai '
          '- yahan median 20,000 sach ke zyada kareeb hai. Isi tarah "outlier" (hadd se bada-chhota '
          'aankda) mean ko ghaseet leta hai. Data padhte waqt poochho: kaun-kaun shaamil hain, '
          'kaise (kaise naapa, kitne log) - warna graph jhootha bhi lag sakta hai.'),
    ('sol', 'Sawaal: Ek cricket team ke 5 batsmen ke runs: 20, 25, 30, 35, 90. Mean kyam midian '
          'kyon behtar hai?',
     '(1) Jod = 200, mean = 200 ÷ 5 = 40. (2) Kram me: 20, 25, 30, 35, 90 - median (beech wala) = '
     '30. (3) 90 ek "outlier" hai - usne mean ko 40 tak khinch diya. (4) Team ke "aam" score ko '
     'dikhane ke liye median (30) zyada sahi hai - kyunki 40 kisi ne nahi banaya. (5) Aakhir me '
     'likho: data ke saath mean-median-mode teenon dekho, tabhi sahi kahani banti hai.'),
    ('warn', 'Galti: median nikaalte waqt data ko kram me lagana bhoolna. Kram ke bina "beech wala" '
             'anayaksach nahi hota - isliye pehla kadam hamesha: chadhta ya ghatta kram.'),
    ('note', 'Yaad rakho: log (n) aankdon ke liye median = beech ka aankda (agar n vishm ho) ya '
          'beech ke do ka mean (yadi n sam ho). Aur "mode" ek se zyada bhi ho sakte hain - sabse '
          'zyada aane wale sabhi aankde.'),
    ('quiz', 'Mean nikaalne ka formula kya?', 'Saare aankdon ka jod ÷ aankdon ki ginti.'),
    ('quiz', 'Median ke liye pehla kadam?', 'Data ko chadhte ya ghatte kram me lagana.'),
    ('try', 'Mera data project', 'Apne 10 doston ki umar (saal) likho aur mean-median-mode nikaalo. '
            'Ek dot plot banao. Neeche likho: teenon me se kya alag-alag bata rahe hain?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('2, 4, 4, 6, 9 ka mean?', '25 ÷ 5 = 5.'),
        ('2, 4, 4, 6, 9 ka median?', 'Kram me beech wala - 4.'),
        ('Mode kya hoga usi data me?', '4 - do baar aaya.'),
        ('Range 15 se 48 tak - range kitna?', '48 - 15 = 33.'),
        ('Line graph kis liye behtar?', 'Samay ke saath badlav dikhane ke liye - jaise bukhar chart.'),
        ('Outlier mean par kya karta hai?', 'Mean ko apni taraf khinch leta hai - mean jhootha lagne '
         'lagta hai.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('5 aankde ka sum 100, mean?', '20.'),
        ('Median 4 hai - kya mean bhi 4 hoga?', 'Zaroori nahi - aankde alag ho sakte hain.'),
        ('Dot plot me kya fayda?', 'Har aankda ek bindu - ginti aur baar-baar aana turant dikhta hai.'),
        ('Bar graph me axes ke naam kyun?', 'Taaki pata chale kis cheez ka kya - warna graaf adhoora.'),
        ('Ek aisa sawaal jahan mode behtar?', 'Dukaan me kaunsi size ki chappal zyada bikti hai - '
         'mode.'),
        ('Ek line: data ka sahi istemal?', 'Pehle poochho "kaise aur kaun" - phir mean-median-mode '
         'dekho.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 13: Algebra Play
# --------------------------------------------------------------------------
DEEP[(8, 'maths', 'ch13-algebra-play')] = [
    ('h2', '1. Vyanyak (expression) aur pad (terms)'),
    ('p', 'Algebra me akshar (x, y, a, b) aise number ke liye hote hain jo badal sakte hain - unhe '
          '"char" (variable) kehte hain aur fixed number ko "sthirank" (constant). Expression me pad '
          '(terms) hote hain - 5x + 3y - 7 me teen pad: 5x, 3y, -7. Har pad ka "gunaank ('
          'coefficient)" hota hai (5 aur 3) aur har pad me char ki ghat (power) hoti hai. Samaan pad '
          '(same char, same ghat) ko jod-ghata sakte hain: 4x + 7x = 11x.'),
    ('tbl', ['Shabd', 'Matlab', 'Udaharan'],
     [['Char (variable)', 'Badalne wala akshar', 'x, y, a, b'],
      ['Sthirank', 'Fixed number', '5, -3, 7'],
      ['Pad (term)', 'Gunaank + char ka jod', '5x, 3y, -7'],
      ['Samaan pad', 'Same char aur ghat', '4x aur 7x'],
      ['Vishm pad', 'Alag char ya ghat', '4x aur 7y']]),
    ('h2', '2. Padon ka jod-ghatav-guna'),
    ('p', 'Jod-ghatav sirf samaan pado me hota hai - 4x + 7x = 11x, par 4x + 7y waise hi rehta hai. '
          'Guna me char-char guna hote hain: 2x x 3y = 6xy; x x x = x^2. Bracket: 3(x + 2) = 3x + 6 '
          'aur (x + 2)(x + 3) = x^2 + 5x + 6. Ghat ka dhyaan rakho - x^2 aur x alag hain, unhe joda '
          'nahi ja sakta (jaise 2 seb aur 3 seb jod sakte ho, par 2 seb aur 3 aam nahi).'),
    ('eg', 'Sawaal: Simplify karo - 3(x + 4) + 2(x - 1).',
     '(1) Pehla bracket: 3(x + 4) = 3x + 12. (2) Doosra bracket: 2(x - 1) = 2x - 2. (3) Jod: 3x + '
     '12 + 2x - 2. (4) Samaan pad jodo: (3x + 2x) + (12 - 2) = 5x + 10. (5) Jaanch: x = 1 rakho - '
     '3(5) + 2(0) = 15; doosri taraf 5(1) + 10 = 15 - sahi.'),
    ('h2', '3. Sarvalikaran aur bhinn (factorisation)'),
    ('p', 'Teen zyada chalne wale identity: (a + b)^2 = a^2 + 2ab + b^2; (a - b)^2 = a^2 - 2ab + b^2; '
          '(a + b)(a - b) = a^2 - b^2. Ulta kaam - kisi expression ko gunankhand me todna '
          '(factorisation) - common pad bahar nikaal kar hota hai: 6x^2 + 9x = 3x(2x + 3). Identity '
          'se bhi tod sakte hain: x^2 + 6x + 9 = (x + 3)^2; x^2 - 25 = (x + 5)(x - 5).'),
    ('tbl', ['Expression', 'Gunankhand'],
     [['6x^2 + 9x', '3x(2x + 3)'],
      ['x^2 + 6x + 9', '(x + 3)^2'],
      ['x^2 - 25', '(x + 5)(x - 5)'],
      ['4a^2 - 9b^2', '(2a + 3b)(2a - 3b)'],
      ['x^2 + 5x + 6', '(x + 2)(x + 3)']]),
    ('sol', 'Sawaal: x^2 + 7x + 12 ko gunankhand me todo.',
     '(1) Compare karo (x + a)(x + b) = x^2 + (a + b)x + ab se. (2) Yahan a + b = 7 aur ab = 12. '
     '(3) Aise do number dhoondho - 3 aur 4 (jod 7, guna 12). (4) Isliye x^2 + 7x + 12 = (x + 3)'
     '(x + 4). (5) Jaanch: expand karo - x^2 + 4x + 3x + 12 = x^2 + 7x + 12 - sahi.'),
    ('warn', 'Galti: x^2 aur x ko jod dena - 3x^2 + 2x = 5x^3 likh dena. Ye alag pad hain, jod nahi '
             'hote; jod sirf samaan char aur samaan ghat me hota hai.'),
    ('note', 'Yaad rakho: "2a" aur "a^2" alag hain - 2a matlab a + a, aur a^2 matlab a x a. Chhote '
          'se lekar bade tak - algebra me har akshar ka apna "naam" hota hai; naam alag to jod '
          'nahi.'),
    ('quiz', '5x + 3x = ?', '8x.'),
    ('quiz', '(x + 2)^2 ka expansion?', 'x^2 + 4x + 4.'),
    ('try', 'Apne expression banao', 'Teen expression banao - jinme ek ka jawab 5x ho, ek ka 12 ho '
            'aur ek ko factorise kiya ja sake. Neeche likho: kaunsa aasan laga.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('7a - 3a + 2a = ?', '6a.'),
        ('2x x 3x = ?', '6x^2.'),
        ('(x - 4)^2 likho.', 'x^2 - 8x + 16.'),
        ('x^2 - 36 ke gunankhand?', '(x + 6)(x - 6).'),
        ('4(x + 3) - 2(x + 1) simplify karo.', '4x + 12 - 2x - 2 = 2x + 10.'),
        ('(a + b)(a - b) ka parinam kya?', 'a^2 - b^2.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Kya 3x aur 3y jod sakte hain?', 'Nahi - alag char hain.'),
        ('8x^2 + 4x ka common factor?', '4x - isliye 4x(2x + 1).'),
        ('(x + 5)(x - 5) = ?', 'x^2 - 25.'),
        ('x^2 + 9x + 20 ka gunankhand?', '(x + 5)(x + 4) - 5 aur 4 se jod 9, guna 20.'),
        ('Agar x = 2, to 3x^2 + 2x kitna?', '12 + 4 = 16 (yani 3 x 4 + 4).'),
        ('Ek line: algebra ka jaadu?', 'Anjaan number ke liye naam le kar usi tarah hisaab - jaise '
         'jaan-pehchaan wale se.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 14: Area
# --------------------------------------------------------------------------
DEEP[(8, 'maths', 'ch14-area')] = [
    ('h2', '1. Kshetrafal (area) aur parimap (perimeter)'),
    ('p', 'Area matlab kisi aakar ke andar ki jagah - varg-ikai me naapte hain (varg-m, varg-cm). '
          'Perimeter matlab aakar ke kinare ki lambai - usi ikai me (m, cm). Dono alag hain: '
          'chart ke chaaron taraf taar lagana "perimeter" hai, aur chart ke andar paint bharana '
          '"area" hai. Area ke sawaal me "bhuja, lambai-chaurai, radius" ka dhyaan rakho - ikai '
          'same hone chahiye.'),
    ('tbl', ['Aakar', 'Area', 'Perimeter'],
     [['Varg (square)', 'bhuja x bhuja', '4 x bhuja'],
      ['Aayat (rectangle)', 'lambai x chaurai', '2 x (lambai + chaurai)'],
      ['Triangle', '1/2 x aadhaar x unchai', 'teenon bhujaon ka jod'],
      ['Samantar chaturbhuj', 'aadhaar x unchai', '2 x (a + b)'],
      ['Trapezium', '1/2 x (a + b) x h', 'teenon/chaaron bhujaon ka jod'],
      ['Vritt (circle)', 'pi x r^2', '2 x pi x r']]),
    ('h2', '2. Har aakar ka formula samajhna'),
    ('p', 'Formula yaad karne ki jagah samjho: aayat ko chhote vargon me todo - lambai x chaurai '
          'varg bante hain. Triangle aayat ka aadha hota hai - isliye 1/2 x aadhaar x unchai. '
          'Parallelogram ko kaat kar aayat bana sakte hain - isliye aadhaar x unchai. Trapezium ko '
          'do triangle me tod kar: 1/2 x (a + b) x h. Circle: pi (lagbhag 3.14 ya 22/7) x r^2 - '
          'kyunki usme teen-teen radius wale varg lagte hain.'),
    ('eg', 'Sawaal: Ek triangle ka aadhaar 12 cm aur unchai 8 cm - area nikaalo.',
     '(1) Formula: Area = 1/2 x aadhaar x unchai. (2) Rakho: 1/2 x 12 x 8. (3) 1/2 x 12 = 6. (4) '
     '6 x 8 = 48 varg-cm. (5) Jaanch: aayat (12 x 8 = 96) ka aadha - 48 - sahi. Isliye area 48 '
     'varg-cm hai.'),
    ('h2', '3. Milne wale aakar (composite) aur circle'),
    ('p', 'Asli jeevan me aakar milne wale hote hain - jaise L-shape ka room (do aayat), garden '
          'me flower bed (aayat + aadha circle). Aise aakar ko chhote-pehchane aakaron me todo, '
          'har ek ka area nikaalo aur jod do (ya ghatav karo agar beech me koi aakar khaali ho). '
          'Circle ke liye radius pehchaan? Diameter diya ho to r = d ÷ 2. Isi tarah "area of '
          'ring" = pi x (R^2 - r^2) - bade circle ka area ghatao chhote ka.'),
    ('tbl', ['Sthiti', 'Todo aise', 'Hisaab'],
     [['L-shape', 'Do aayat', 'A1 + A2'],
      ['Flower bed', 'Aayat + adha vritt', 'l x b + (1/2) pi r^2'],
      ['Ring (challa)', 'Bada circle - chhota circle', 'pi (R^2 - r^2)'],
      ['Farsh me chamak', 'Bada aayat - chhota aayat', 'bada area - chhota area']]),
    ('sol', 'Sawaal: 14 m vyas (diameter) wale gol bagiche ka area nikaalo.',
     '(1) Diameter = 14 m, isliye radius r = 14 ÷ 2 = 7 m. (2) Formula: Area = pi x r^2. (3) pi = '
     '22/7 rakho (kyunki 7 se kaat jaayega). (4) Area = 22/7 x 7 x 7 = 22 x 7 = 154 varg-m. (5) '
     'Jaanch: lagbhag 3.14 x 49 = 153.86 ≈ 154 - sahi. Isliye area 154 varg-m hai.'),
    ('warn', 'Galti: diameter ko seedha formula me daal dena. Area me hamesha radius lagta hai - '
             'pehle d ÷ 2 karo. Aur circle ka area "2 x pi x r" nahi - woh perimeter (paridhi) hai '
             '- dono formula ulte mat karo.'),
    ('note', 'Yaad rakho: 1 varg-m = 10000 varg-cm (100 x 100). Aur 1 hectare = 10000 varg-m - kheti '
          'ki zameen isi me naapte hain. Ghar-plot ke sawaal me area ke saath daam  per varg-foot '
          'ya per varg-yard bhi hota hai - bazaar me yahi chalta hai.'),
    ('quiz', 'Triangle ka area formula likho.', '1/2 x aadhaar x unchai.'),
    ('quiz', 'Circle ka perimeter kya kehlata hai?', 'Paridhi (circumference) = 2 x pi x r.'),
    ('try', 'Apne kamre ka area', 'Apne kamre ki lambai-chaurai naapo (foot/m me). Area aur '
            'perimeter nikaalo. Neeche likho: farsh par kitne varg foot ki dariya lagegi?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Aayat 8 m x 5 m - area aur perimeter?', 'Area 40 varg-m; perimeter 26 m.'),
        ('Varg ki bhuja 9 cm - area?', '81 varg-cm.'),
        ('Triangle 10 cm, 6 cm - area?', '1/2 x 10 x 6 = 30 varg-cm.'),
        ('Circle r = 5 cm - area (pi = 3.14)?', '78.5 varg-cm.'),
        ('Parallelogram aadhaar 7, unchai 4 - area?', '28 varg-cm.'),
        ('Trapezium a = 6, b = 10, h = 4 - area?', '1/2 x 16 x 4 = 32 varg-cm.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Circle ka diameter 20 m - area?', 'r = 10, area = 314 varg-m (3.14 x 100).'),
        ('1 hectare me kitne varg-m?', '10000.'),
        ('L-shape ke do aayat 4x3 aur 2x3 - kul area?', '12 + 6 = 18 varg-cm.'),
        ('Ring R = 7, r = 4 - area?', '22/7 x (49 - 16) = 22/7 x 33 = 103.71 varg-cm (lagbhag).'),
        ('Perimeter aur area ki ikai alag kyun?', 'Perimeter lambai (m, cm); area varg-ikai (varg-m, '
         'varg-cm).'),
        ('Ek line: area ka sabse bada faayda?', 'Zameen-farsh-paint ka hisaab - kitna chahiye, kitna '
         'kharch.'),
    ]),
]

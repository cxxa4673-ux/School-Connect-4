#!/usr/bin/env python3
"""
deep_7_maths_2.py - Class 7 Maths, chapter 6-10.

Aankde (data aur graph), triangle ke gun, bhinn ke guna-bhaag, congruent-similar
shakal, aur integers ke kaam - solved udaharan ke saath.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Chapter 6: Numbers Tell Us Things (Number Play)
# --------------------------------------------------------------------------
DEEP[(7, 'maths', 'ch06-numbers-tell-us-things')] = [
    ('h2', '1. Data aakhir kya hai?'),
    ('p', 'Data ka matlab hai jaankari ke aankde - jaise tumhari class ke bachchon ki lambai, pasandida '
          'khel, mahine ki baarish ya bijli ka bill. Data ko sajaa kar dekhne se sawaalon ke jawab milte '
          'hain - ise "data handling" kehte hain.'),
    ('tbl', ['Shabd', 'Matlab'],
     [['Data', 'aankdon ki jaankari - jaise 12, 15, 10, 13'],
      ['Range', 'sabse bada - sabse chhota'],
      ['Ausat (mean)', 'kul jod / kitne hain'],
      ['Bahu (mode)', 'sabse zyada baar aane wala'],
      ['Madhyak (median)', 'sabko kram me lagane par beech wala']]),
    ('h2', '2. Represent kaise karein?'),
    ('p', 'Data ko dikhane ke kai tarike: tabel (table), chhin (pictograph - tasveer se ginti), '
          'dand-chitra (bar graph), rekha-chitra (line graph) aur vritt-chitra (pie chart). Bar graph me '
          'sabse aam cheez pehchaan aati hai - sabse ooncha danda sabse bada number.'),
    ('tbl', ['Graph', 'Kab use karte hain'],
     [['Bar graph', 'alag-alag cheezon ka muqabla'],
      ['Line graph', 'samay ke saath badlav - jaise taapman'],
      ['Pie chart', 'poora ka hissa - percentage'],
      ['Pictograph', 'chhote data ke liye - tasveer se']]),
    ('h2', '3. Mean, mode aur median nikalna'),
    ('p', 'Maan lo numbers hain: 4, 7, 7, 9, 13. (1) Mean = (4+7+7+9+13)/5 = 40/5 = 8. (2) Mode = 7 '
          '(sabse zyada baar). (3) Median: kram me lagao - 4, 7, 7, 9, 13; beech wala 7. (4) Range = 13 '
          '- 4 = 9. Inhe "measures of central tendency" bhi kehte hain.'),
    ('sol', 'Sawaal: 6 bachchon ke marks: 12, 15, 9, 12, 18, 14. Mean, mode, median aur range nikaalo.',
     '(1) Jod: 12+15+9+12+18+14 = 80. (2) Mean = 80/6 = 13.33 (lgbhag). (3) Mode = 12 (do baar aaya). '
     '(4) Kram: 9, 12, 12, 14, 15, 18 - beech ke do: 12 aur 14, median = (12+14)/2 = 13. (5) Range = 18 - 9 '
     '= 9. (6) Ant me likho: mean sabka barabar hissa, mode sabse aam, median beech wala.'),
    ('warn', 'Galti: median nikaalte waqt data ko kram me na lagana. Pehle chhote se bade kram me lagao, '
             'phir beech wala dekho - warna galat aata hai.'),
    ('note', 'Yaad rakho: agar numbers ki ginti sam (even) ho, to median beech ke do numbers ka average '
             'hota hai. Mean sabse zyada use hota hai - jaise marks ka average.'),
    ('quiz', 'Mean ka formula likho.', 'Mean = sabka jod / kitne hain.'),
    ('quiz', 'Mode kya hota hai?', 'Sabse zyada baar aane wala number.'),
    ('try', 'Class ka survey', 'Apni class ke 15 bachchon se ek sawaal poochho - jaise pasandida fal. '
            'Table banao aur mode nikaalo. Ant me likho: kaunsa fal sabse zyada pasand aaya.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Data kya hai?', 'Jaankari ke aankde - numbers ke roop me.'),
        ('Range kaise nikalte hain?', 'Sabse bada - sabse chhota.'),
        ('2, 4, 4, 6 ka mean?', '16/4 = 4.'),
        ('5, 5, 6, 7, 8 ka mode?', '5.'),
        ('3, 8, 5 ka median?', 'Pehle kram me lagao: 3, 5, 8 - median 5.'),
        ('Line graph kahan use hota hai?', 'Samay ke saath badlav dikhane me - jaise taapman ya barish.'),
    ]),
    ('ex', 'Aur abhyas: graph padho', [
        ('Bar graph me sabse ooncha danda kya batata hai?', 'Sabse zyada value.'),
        ('Pie chart me poora gol kitna hota hai?', '360° (ya 100%).'),
        ('10, 20, 20, 30 ka mean?', '80/4 = 20.'),
        ('Ek line likho: data se pehle kya hota tha?', 'Andaza - ab sahi aankde se faisla hota hai.'),
        ('Median ke liye data kaise lagana chahiye?', 'Chhote se bade (ya bade se chhote) kram me.'),
        ('Bahu aur mean ek hi ho sakte hain?', 'Haan - kai baar ho sakta hai; dono alag cheezein hain.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 7: A Tale of Three Intersecting Lines (Triangles)
# --------------------------------------------------------------------------
DEEP[(7, 'maths', 'ch07-three-intersecting-lines')] = [
    ('h2', '1. Triangle ke prakar - bhuja se'),
    ('p', 'Teen rekhaayein milakar ek band aakaar banati hain - triangle (tribhuj). Bhujaon ke naap se '
          'teen prakar: samabahu (teenon barabar), samdvibahu (do barabar), vishambahu (teenon alag). Aur '
          'kono ke naap se: nyoon-kon (teenon 90° se kam), samkon (ek 90°), adhik-kon (ek 90° se zyada).'),
    ('tbl', ['Prakar', 'Khaas baat'],
     [['Samabahu', 'teenon bhuja barabar, har kona 60°'],
      ['Samdvibahu', 'do bhuja barabar, samne ke do kone barabar'],
      ['Vishambahu', 'teenon bhuja alag'],
      ['Samkon', 'ek kona 90° - karn sabse lamba'],
      ['Adhik-kon', 'ek kona 90° se bada']]),
    ('h2', '2. Kono ka jod - 180°'),
    ('p', 'Har triangle ke teen kono ka jod hamesha 180° hota hai - jaise samkon triangle me 90° + 40° + '
          '50° = 180°. Agar kono ka jod 180° na ho to triangle banega hi nahi. Isi niyam se anjaan kona '
          'nikalte hain.'),
    ('p', 'Do zaroori niyam: (1) triangle ki do bhujaon ka jod teesri bhuja se bada hota hai (3, 4, 5 se '
          'banta hai; 1, 2, 5 se nahi). (2) Badi bhuja ke saamne bada kona hota hai.'),
    ('tbl', ['Sthiti', 'Triangle?'],
     [['3 cm, 4 cm, 5 cm', 'haan (3+4 > 5)'],
      ['2 cm, 3 cm, 5 cm', 'nahi (2+3 = 5, bada nahi)'],
      ['6 cm, 6 cm, 6 cm', 'haan - samabahu'],
      ['8 cm, 3 cm, 2 cm', 'nahi (3+2 < 8)']]),
    ('h2', '3. Khaas rekhaayein'),
    ('p', 'Triangle me char khaas rekhaayein hoti hain: lamba (altitude - sheesh se samne wali bhuja '
          'par 90°), madhyika (median - sheesh se samne wali bhuja ke beech tak), kona-ardhak (angle '
          'bisector - kona aadha karta hai) aur lamba-ardhak (perpendicular bisector - bhuja ko aadha '
          'karta hai, 90° par).'),
    ('sol', 'Sawaal: Triangle ke do kone 55° aur 70° hain. Teesra kona nikaalo aur triangle ka prakar '
            'batao.',
     '(1) Kono ka jod 180° hota hai. (2) 55 + 70 = 125. (3) Teesra kona = 180 - 125 = 55. (4) Do kone '
     'barabar (55°, 55°) - isliye ye samdvibahu triangle hai. (5) Teesra kona 55° nyoon hai - isliye '
     'nyoon-kon triangle bhi hai. (6) Ant me likho: kono ke jod ka niyam sabse kaam ka niyam hai.'),
    ('warn', 'Galti: ye kehna ki ek triangle me do samkon (90°) ho sakte hain - nahi, kyunki 90 + 90 = '
             '180 hi khatam, teesra kona bachega hi nahi. Isi tarah do adhik-kon (jaise 95° + 95°) bhi '
             'nahi.'),
    ('note', 'Yaad rakho: samabahu triangle ka har kona 60° hota hai. Aur "badi bhuja ke saamne bada '
             'kona" - isi niyam se pata chalta hai konsa kona sabse bada hai.'),
    ('quiz', 'Triangle ke teen kono ka jod kitna?', '180°.'),
    ('quiz', 'Samabahu triangle ke har kone ka naap?', '60°.'),
    ('try', 'Triangle ka jaanch', 'Kaagaz par cat (straws) ya matchstick se triangle banao: 3-4-5, '
            '2-3-5 aur 4-4-6. Dekho kaunsa nahi banta. Ant me likho: do bhujaon ke jod ka niyam kya '
            'sikhata hai.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Samkon triangle kya hai?', 'Jisme ek kona 90° ka hota hai.'),
        ('Do kone 90° aur 30° - teesra?', '180 - 120 = 60°.'),
        ('Samdvibahu triangle ki khaas baat?', 'Do bhuja barabar aur unke saamne ke do kone barabar.'),
        ('3 cm, 5 cm, 7 cm se triangle banta hai?', 'Haan - 3+5 > 7.'),
        ('Adhik-kon triangle me ek kona kitna se zyada?', '90° se zyada.'),
        ('Median kya hota hai?', 'Sheesh se samne wali bhuja ke beech-bindu tak ki rekha.'),
    ]),
    ('ex', 'Aur abhyas: kone nikaalo', [
        ('Samkon samdvibahu me kone?', '90°, 45°, 45°.'),
        ('60° aur 60° ke saath teesra kona?', '60° - samabahu triangle.'),
        ('Kya 2, 4, 6 se triangle banega?', 'Nahi - 2+4 = 6, bada nahi.'),
        ('Ek line likho: kono ka jod kyun kaam ka?', 'Isse anjaan kona turant nikal jaata hai.'),
        ('Lamba (altitude) kis par 90° hota hai?', 'Samne wali bhuja par.'),
        ('Triangle ka sabse bada kona kis bhuja ke saamne?', 'Sabse lambi bhuja ke saamne.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 8: Working with Fractions
# --------------------------------------------------------------------------
DEEP[(7, 'maths', 'ch08-working-with-fractions')] = [
    ('h2', '1. Bhinn ki yaad'),
    ('p', 'Bhinn (fraction) poore ke hisse batate hain - 3/4 ka matlab poore ke 3 hisse, jab poora 4 '
          'barabar hisson me bata ho. Upar wale number ko ansh (numerator) aur neeche wale ko har '
          '(denominator) kehte hain.'),
    ('tbl', ['Prakar', 'Udaharan', 'Khaas'],
     [['Uchit bhinn', '3/4, 2/5', 'ansh < har - 1 se kam'],
      ['Visham bhinn', '7/4, 9/2', 'ansh > har - 1 se zyada'],
      ['Misrit bhinn', '1 3/4, 2 1/2', 'poora + bhinn'],
      ['Tulya bhinn', '1/2, 2/4, 3/6', 'barabar value']]),
    ('h2', '2. Jod-ghatav aur guna-bhaag'),
    ('p', 'Jod/ghatav ke liye har barabar karo (LCM), phir ansh jodo. Guna ke liye ansh x ansh aur har x '
          'har - barabar karne ki zaroorat nahi. Bhaag ke liye doosri bhinn ko ulta karke guna kar do '
          '(3/4 ÷ 2/5 = 3/4 x 5/2).'),
    ('tbl', ['Kriya', 'Niyam', 'Udaharan'],
     [['Jod', 'har barabar karo', '1/2 + 1/3 = 3/6 + 2/6 = 5/6'],
      ['Ghatav', 'har barabar karo', '3/4 - 1/2 = 3/4 - 2/4 = 1/4'],
      ['Guna', 'ansh x ansh, har x har', '2/3 x 3/5 = 6/15 = 2/5'],
      ['Bhaag', 'doosri ko ulta karke guna', '1/2 ÷ 1/4 = 1/2 x 4/1 = 2']]),
    ('h2', '3. Bhinn ka tulana'),
    ('p', 'Tulana ke liye har barabar karo - 2/3 aur 3/4 me 8/12 aur 9/12; isliye 3/4 bada. Trick: '
          '"cross multiplication" - 2x4 = 8 aur 3x3 = 9; 9 bada to 3/4 bada. Same ansh ho to chhota har '
          'bada hissa deta hai (1/3 > 1/4).'),
    ('sol', 'Sawaal: 2 1/2 + 1 3/4 = ? aur 3/4 x 2/3 = ?',
     '(1) Misrit ko visham me badlo: 2 1/2 = 5/2, 1 3/4 = 7/4. (2) Har barabar: 5/2 = 10/4. (3) Jod: '
     '10/4 + 7/4 = 17/4 = 4 1/4. (4) Guna: 3/4 x 2/3 = (3x2)/(4x3) = 6/12 = 1/2. (5) Ant me likho: jod me '
     'har barabar, guna me seedha ansh-har.'),
    ('warn', 'Galti: jod me har bhi jod dena (1/2 + 1/3 = 2/5 likhna). Har same karke joda jaata hai - '
             'jawab 5/6 hai. Aur guna ke baad bhinn ko saral karna mat bhoolo.'),
    ('note', 'Yaad rakho: kisi bhi bhinn ka har 1 likhna (jaise 5 = 5/1) bhaag ke sawaalon me kaam aata '
             'hai. Aur multiplication me kram badalne se jawab nahi badalta.'),
    ('quiz', 'Bhaag me doosri bhinn ka kya karte hain?', 'Ulta karke guna karte hain.'),
    ('quiz', '1/2 + 1/4 = ?', '3/4.'),
    ('try', 'Bhinn ki roti', 'Ek roti (kaagaz ka gola) lo aur usse 1/2, 1/4 aur 1/8 me kaato. Phir '
            '1/2 + 1/4 joro. Ant me likho: 3/4 ka hissa kitna bada hai.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('2/5 x 3/4 = ?', '6/20 = 3/10.'),
        ('1/3 ÷ 1/6 = ?', '1/3 x 6/1 = 2.'),
        ('3/8 + 1/8 = ?', '4/8 = 1/2.'),
        ('5/6 - 1/3 = ?', '5/6 - 2/6 = 3/6 = 1/2.'),
        ('2/3 aur 4/5 me kaun bada?', 'Cross: 2x5 = 10, 4x3 = 12 - isliye 4/5 bada.'),
        ('3 1/3 ko visham bhinn me likho.', '10/3.'),
    ]),
    ('ex', 'Aur abhyas: roz ke sawaal', [
        ('Aadha kilo aur paav kilo (1/4) ka jod?', '1/2 + 1/4 = 3/4 kilo.'),
        ('2/3 me kitne 1/6 hote hain?', '4.'),
        ('7/8 me se 3/8 ghatav?', '4/8 = 1/2.'),
        ('Ek line likho: bhinn ka fayda?', 'Hissa-batwara sahi hota hai - khana, paisa, zameen.'),
        ('Bhinn ko saral kaise karte hain?', 'Ansh-har ko kisi saman number (jaise 2, 3) se bhaag karo.'),
        ('Kya 5/5 poora hai?', 'Haan - 1 ke barabar.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 9: Geometric Twins (Congruence)
# --------------------------------------------------------------------------
DEEP[(7, 'maths', 'ch09-geometric-twins')] = [
    ('h2', '1. Congruent kya hai?'),
    ('p', 'Do aakaar "congruent" hote hain jab unka shape aur size dono barabar ho - ek ko doosre par '
          'rakh den to dhoop taira ho jaaye. Jaise do same chaabi, do same rupye ke sikke, do copy ke '
          'page. Congruence ka chinh "congruent" hota hai.'),
    ('tbl', ['Shabd', 'Matlab'],
     [['Congruent', 'shape bhi same, size bhi same - poora match'],
      ['Similar', 'shape same, size alag - jaise chhota-bada triangle'],
      ['Original', 'asal aakaar'],
      ['Copy/Parchhaai', 'nakal - dhoop, taar, kaagaz se']]),
    ('h2', '2. Triangle ke congruence ke niyam'),
    ('p', 'Triangle me sab kuch na naap kar sirf teen cheezein jaan kar congruence pakka hota hai. Niyam: '
          'SSS (teen bhuja), SAS (do bhuja aur beech ka kona), ASA (do kona aur beech ki bhuja), RHS '
          '(samkon me karn aur ek bhuja). Aur AAA se congruence NAHI hota - sirf similarity dikhti hai.'),
    ('tbl', ['Niyam', 'Kya chahiye', 'Note'],
     [['SSS', 'teenon bhuja barabar', 'sabse aasan'],
      ['SAS', 'do bhuja aur unke beech ka kona', 'beech ka kona zaroori'],
      ['ASA', 'do kona aur beech ki bhuja', 'kono ka jod 180 check'],
      ['RHS', 'samkon, karn aur ek bhuja', 'sirf samkon triangle me']]),
    ('h2', '3. Congruence kaam kaise aata hai'),
    ('p', 'Congruence se hum adarsh (unknown) cheezein nikaalte hain - jaise do congruent triangles me ek '
          'ki bhuja pata ho to doosri ki bhi wahi hogi. Isi se naksha, imaarat aur makaan ka kaam hota '
          'hai.'),
    ('sol', 'Sawaal: Do triangles me AB = PQ, BC = QR aur angle B = angle Q hai. Congruent hain? Kaunsa niyam?',
     '(1) Do bhuja barabar: AB = PQ, BC = QR. (2) Beech ka kona barabar: angle B = angle Q (AB aur BC ke beech). '
     '(3) Isliye SAS niyam lagta hai. (4) Congruence: triangle ABC congruent triangle PQR. (5) Isse AC = PR bhi mil jata hai. '
     '(6) Ant me likho: SAS me kona dono bhujaon ke beech hona zaroori hai.'),
    ('warn', 'Galti: SAS ke jagah "do bhuja aur koi bhi kona" likhna. Kona dono bhujaon ke beech wala '
             '(included angle) hona chahiye - warna congruence pakka nahi hota. Aur AAA bhula dena - '
             'AAA se congruence nahi hota.'),
    ('note', 'Yaad rakho: congruent aakaar ka area aur perimeter dono barabar hote hain. Similar aakaar '
             'me sirf angles barabar; bhujaon ka anupat same hota hai.'),
    ('quiz', 'Congruence ke chaar niyam likho.', 'SSS, SAS, ASA, RHS.'),
    ('quiz', 'Similar aur congruent me farak?', 'Similar me shape same, size alag; congruent me dono same.'),
    ('try', 'Congruent nakal', 'Tracing paper se kisi aakaar (erajer, coin, leaf) ki nakal banao aur '
            'mila kar dekho. Phir 2 congruent triangles kaagaz se kaato (kagaz mukao). Ant me likho: '
            'congruence ka matlab dhoop.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('SSS ka matlab?', 'Teenon bhuja barabar hone se congruence.'),
        ('SAS me kya zaroori?', 'Beech ka kona (included angle).'),
        ('RHS kis triangle me?', 'Samkon triangle me.'),
        ('AAA se congruence hota hai?', 'Nahi - sirf similar hota hai.'),
        ('Do congruent triangles ke area?', 'Barabar.'),
        ('Congruence ka chinh?', 'congruent.'),
    ]),
    ('ex', 'Aur abhyas: pehchano niyam', [
        ('Teenon bhuja barabar?', 'SSS.'),
        ('Do kona aur beech ki bhuja?', 'ASA.'),
        ('Ek 90° kona, karn aur ek bhuja?', 'RHS.'),
        ('Ek line likho: congruence ka fayda?', 'Anjaan bhuja-kone bina naape nikal jaate hain.'),
        ('Do same sikkon me congruence?', 'Haan - shape, size aur sab barabar.'),
        ('Similar triangle ki bhuja ka rishta?', 'Anupat (ratio) same hota hai - ek doosre ka guna.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 10: Operations with Integers
# --------------------------------------------------------------------------
DEEP[(7, 'maths', 'ch10-operations-with-integers')] = [
    ('h2', '1. Integers kya hain?'),
    ('p', 'Positive numbers (+1, +2, +3), negative numbers (-1, -2, -3) aur zero - sab milkar integers '
          'kehlate hain. Negative numbers hamare aas-paas hain: temperature -5°C, bank me udhar -500 '
          'rupye, samundar ki gehrai -200 m, lift ka -2 floor.'),
    ('tbl', ['Sthiti', 'Integer'],
     [['Subah 8 baje', '+8 ya 8'],
      ['Jaisalmer me -5°C', '-5'],
      ['Bank se 500 rupye udhar', '-500'],
      ['Lift ka doosra tala (basement)', '-2'],
      ['Samudra tal se 200 m neeche', '-200']]),
    ('h2', '2. Jod-ghatav ke niyam'),
    ('p', 'Number line par jod "aage badhna" (positive) aur ghatav "peeche hatna" (negative ki taraf) '
          'hai. Same chinh ho to joro aur chinh rakh do: (-4) + (-3) = -7. Alag chinh ho to bada '
          'ghatao aur bade ka chinh lagao: (-7) + 4 = -3 (kyunki 7 bada hai).'),
    ('tbl', ['Kriya', 'Niyam', 'Udaharan'],
     [['Jod (same chinh)', 'joro, chinh wahi', '(-4) + (-3) = -7'],
      ['Jod (alag chinh)', 'bada ghatao, bade ka chinh', '(-7) + 3 = -4'],
      ['Ghatav', 'ghatane wale ka chinh badal kar joro', '5 - (-3) = 5 + 3 = 8'],
      ['Guna', '(-) x (+) = (-), (-) x (-) = (+)', '(-2) x 4 = -8'],
      ['Bhaag', 'guna ke jaise chinh', '(-12) ÷ (-4) = +3']]),
    ('h2', '3. Guna-bhaag ka chinh (sign)'),
    ('p', 'Guna/bhaag me sirf chinh ka khel hai: do same chinh ka jawab positive, do alag chinh ka jawab '
          'negative. Jaise (-3) x (-5) = +15, (-20) ÷ 4 = -5, 6 x (-2) = -12. Yaad rakhne ka aasan '
          'tarika: "dost ka dost dost, dushman ka dushman dost; dushman ka dost dushman".'),
    ('sol', 'Sawaal: (-35) ÷ 7 + (-4) x 3 - (-2) ka jawab nikaalo.',
     '(1) BODMAS: pehle bhaag aur guna. (2) (-35) ÷ 7 = -5. (3) (-4) x 3 = -12. (4) Ab: -5 + (-12) - (-2). '
     '(5) -5 + (-12) = -17; phir -17 - (-2) = -17 + 2 = -15. (6) Ant me likho: jawab -15. (Chinh ka '
     'dhyan har kadam par rakho.)'),
    ('warn', 'Galti: ghatav ke waqt chinh badalna bhool jaana - jaise 7 - (-2) ko 7 - 2 = 5 likh dena. '
             'Asal me 7 - (-2) = 7 + 2 = 9 hota hai ("minus minus plus").'),
    ('note', 'Yaad rakho: kisi bhi integer ka opposite (aisa hi number ulta chinh) jodne par jawab 0 aata '
             'hai: 7 + (-7) = 0. Isi tarah 0 na positive hai na negative.'),
    ('quiz', '-8 + 5 = ?', '-3.'),
    ('quiz', '(-6) x (-7) = ?', '+42.'),
    ('try', 'Number line par khel', 'Ek number line banao (-10 se +10). Us par chalkar dikhao: (1) 3 + '
            '(-7), (2) -2 + 5, (3) -4 - 3. Ant me likho: kis kriya me number line kis taraf chali.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Integer kya hai?', 'Pos, neg numbers aur 0 - sab milkar.'),
        ('(-9) + (-4) = ?', '-13.'),
        ('6 - (-2) = ?', '8.'),
        ('(-3) x 5 = ?', '-15.'),
        ('(-24) ÷ (-8) = ?', '3.'),
        ('-10 + 10 = ?', '0.'),
    ]),
    ('ex', 'Aur abhyas: roz ke hisaab', [
        ('Ghar me 200 rupye bache, 350 kharch ho gaye - kitna?', '-150 (dar ke).'),
        ('Taapman -3 se 8 tak pahuncha - kitna badha?', '11 degree.'),
        ('(-5) + 12 - 3 = ?', '4.'),
        ('Ek line likho: integers ka fayda?', 'Udhar, gehrai aur thand ke hisaab sahi dikhte hain.'),
        ('(-2) x (-3) x (-1) = ?', '-6 (teen negative - jawab negative).'),
        ('Ek pankha 5 foot uupar aur -3 foot neeche - kul?', '2 foot uupar.'),
    ]),
]

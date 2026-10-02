#!/usr/bin/env python3
"""
deep_7_maths_1.py - Class 7 Maths, chapter 1-5.

Bade numbers (Indian place value), arithmetic expressions (BODMAS), decimals,
letter-numbers (algebra), aur parallel-intersecting lines - har step solved.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Chapter 1: Large Numbers Around Us
# --------------------------------------------------------------------------
DEEP[(7, 'maths', 'ch01-large-numbers')] = [
    ('h2', '1. Bade numbers ka kram'),
    ('p', 'Jaise hum chhote numbers ginte hain, waise hi bade numbers ka bhi apna kram hota hai. 10 '
          'hazaar = 1 \'lakh\'? Nahi! Pehle kram samjho: 10 chhote = 1 bada, 100 = 1 sau, 1000 = 1 '
          'hazaar, 100 hazaar = 1 lakh, 100 lakh = 1 crore, 100 crore = 1 arab, 100 arab = 1 kharab.'),
    ('tbl', ['Naam', 'Kaisa likhna hai', 'Kitna'],
     [['1 hazaar', '1,000', '10 sau'],
      ['1 lakh', '1,00,000', '100 hazaar'],
      ['10 lakh', '10,00,000', '1 million'],
      ['1 crore', '1,00,00,000', '100 lakh'],
      ['1 arab', '1,00,00,00,000', '100 crore'],
      ['1 kharab', '1,00,00,00,00,000', '100 arab']]),
    ('h2', '2. Indian place-value system'),
    ('p', 'Bharat me numbers ko "hazaar-lakh-crore" wale kram me likhte hain aur comma uske hisaab se '
          'lagate hain. Pehle 3 ankon (hazaar tak), phir har 2 ankon ka group. Jaise 4,56,78,901. English '
          'system me group 3-3 ka hota hai (456,789,012). Dono me digits wahi hote hain, sirf comma ki '
          'jagah badalti hai.'),
    ('tbl', ['Indian', 'English', 'Dono me'],
     [['4,56,78,901', '456,789,012', 'char-crore chhepan lakh...'],
      ['1,00,000', '100,000', 'ek lakh'],
      ['25,00,000', '2,500,000', 'pachees lakh'],
      ['7,00,00,000', '70,000,000', 'saat crore']]),
    ('h2', '3. Bade number padhna aur likhna'),
    ('p', 'Number ko padhne ka tarika: group karke padho. 8,34,67,105 = "aath crore chauntis lakh '
          'sadsath hazaar sau paanch". Pehle crore, phir lakh, phir hazaar, phir sau. Digit ka place '
          'dekho: har jagah (place) ka apna value hota hai - 7 lakh me 7 = 7 x 1,00,000.'),
    ('sol', 'Sawaal: 5,07,26,340 ko Indian aur English system me likho aur padh kar batao.',
     '(1) Indian: 5,07,26,340 - "paanch crore saat lakh chhabbis hazaar teen sau chalis". (2) English: '
     '50,726,340 - "fifty million seven hundred twenty-six thousand three hundred forty". (3) Place value: '
     '5 -> 5 crore, 0 -> lakh, 7 -> 7 lakh, 2 -> 20 hazaar, 6 -> 6 hazaar, 3 -> 3 sau, 4 -> 40. (4) Ant me '
     'likho: digits wahi, groups alag.'),
    ('warn', 'Galti: English tarike se Indian commas lagana (1,000,000 ko Indian me 10,00,000 likhna '
             'hai). Ek aur galti: sabse chhoti face ka digit aur sabse bada digit me confuse hona - '
             'dhyan se place dekho.'),
    ('note', 'Yaad rakho: 1 million = 10 lakh aur 1 billion = 100 crore. Isi liye news me "crore" zyada '
             'aur "million" kam sunai deta hai - dono ek hi tarah naapo.'),
    ('quiz', '1 crore me kitne lakh hote hain?', '100 lakh.'),
    ('quiz', '1 arab me kitne crore hote hain?', '100 crore.'),
    ('try', 'Bade number khud likho', 'Apne ghar ke sabse bade number likho - jaise pincode, mobile '
            'numbers, units of bijli, paani bill. Unhe Indian aur English dono tarah se likho. Ant me '
            'likho: kis number me kitne crore hain.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('1 lakh me kitne hazaar hote hain?', '100 hazaar.'),
        ('1 million kitne lakh hota hai?', '10 lakh.'),
        ('Indian system me comma kahan lagta hai?', 'Pehle 3 ankan ke baad, phir har 2 ankan par.'),
        ('4,00,00,000 ko shabdon me likho.', 'Chaar crore.'),
        ('50,00,000 ko English system me likho.', '5,000,000.'),
        ('Digits ka place value kya batata hai?', 'Digit kis jagah (crore/lakh/hazaar) par hai - wahi value '
         'ka swaroop batata hai.'),
    ]),
    ('ex', 'Aur abhyas: hisaab lagao', [
        ('10 lakh + 5 hazaar?', '10,05,000 = das lakh paanch hazaar.'),
        ('1 crore ka 10 guna?', '10 crore.'),
        ('Sabse bada 5-ankan number?', '99,999.'),
        ('Kya 1 arab > 1 kharab?', 'Nahi - 1 kharab = 100 arab, isliye chhota.'),
        ('2,34,56,789 me 3 ka place value?', '3 lakh (3,00,000).'),
        ('Ek line likho: bade number kahan kaam aate hain?', 'Jansankhya, paisa, doori aur bijli ke hisaab '
         'me - sab jagah.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 2: Arithmetic Expressions
# --------------------------------------------------------------------------
DEEP[(7, 'maths', 'ch02-arithmetic-expressions')] = [
    ('h2', '1. Expression kya hai?'),
    ('p', 'Jab hum numbers aur chinh (+, -, x, ÷) milakar likhte hain to use arithmetic expression '
          'kehte hain - jaise 7 + 3 x 2. Ek hi expression ka jawab alag-alag tarike se nikalne par alag '
          'aata hai - isliye ek niyam chahiye. Isi niyam ko BODMAS kehte hain.'),
    ('tbl', ['Akshar', 'Matlab', 'Kram'],
     [['B', 'Bracket ( )', 'sabse pehle'],
      ['O', 'Of (ka / guna)', 'dusra'],
      ['D', 'Division (÷)', 'teesra'],
      ['M', 'Multiplication (x)', 'chautha'],
      ['A', 'Addition (+)', 'paanchva'],
      ['S', 'Subtraction (-)', 'sabse aant me']]),
    ('h2', '2. BODMAS kaam kaise karta hai'),
    ('p', 'Jab ek hi expression me kai chinh ho, to left se right BODMAS ke kram me kaam karo. Jaise '
          '5 + 3 x 4 me pehle guna hoga: 3 x 4 = 12, phir 5 + 12 = 17. Agar hum galat tarike se 5 + 3 = 8 '
          'karke 8 x 4 = 32 kar dete, to jawab galat ho jata.'),
    ('p', 'Bracket ke andar wala hamesha pehle. Bracket ke bhi prakar hote hain: gol ( ), chaukor [ ], '
          'aur curly (braces) - inhe bahar se andar kholte hain. Jaise {3 x (2 + 4)} = {3 x 6} = 18.'),
    ('tbl', ['Expression', 'Sahi jawab', 'Pehla kadam'],
     [['10 + 2 x 5', '20', '2 x 5 = 10'],
      ['(10 + 2) x 5', '60', '10 + 2 = 12'],
      ['20 - 12 ÷ 4', '17', '12 ÷ 4 = 3'],
      ['3 x (4 + 6) - 5', '25', '4 + 6 = 10'],
      ['16 ÷ 4 + 2 x 3', '10', '16 ÷ 4 = 4, 2 x 3 = 6']]),
    ('sol', 'Sawaal: 18 ÷ 3 + (7 - 4) x 2 ka jawab nikaalo - har kadam likho.',
     '(1) Bracket: 7 - 4 = 3. (2) Ab expression: 18 ÷ 3 + 3 x 2. (3) Division: 18 ÷ 3 = 6. (4) '
     'Multiplication: 3 x 2 = 6. (5) Addition: 6 + 6 = 12. (6) Ant me likho: jawab 12 - BODMAS ke kram '
     'se.'),
    ('warn', 'Galti: left se right sirf isaaf-chain ki tarah kaam kar dena (jaise 2 + 3 x 4 = 20 likhna). '
             'Division aur multiplication pehle, isliye dhyan se kram lagao.'),
    ('note', 'Yaad rakho: + aur - ek hi darje ke hain, aur x aur ÷ bhi ek hi darje ke - aise me left se '
             'right chalo. Jaise 12 ÷ 4 x 3 = 3 x 3 = 9.'),
    ('quiz', 'BODMAS me B ka kya matlab hai?', 'Bracket - sabse pehle.'),
    ('quiz', '7 + 2 x 6 = ?', '19 (pehle 2 x 6 = 12, phir 7 + 12).'),
    ('try', 'Apna expression banao', 'Teen numbers - 2, 3 aur 5 - aur chaar chinh use karke 3 alag '
            'expressions banao jo alag jawab dein. Har ek me BODMAS ke kram likho. Ant me likho: kaunse '
            'expression ka jawab sabse bada nikla.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('BODMAS ka laga kram likho.', 'Bracket, Of, Division, Multiplication, Addition, Subtraction.'),
        ('(6 + 4) x 2 = ?', '20.'),
        ('20 - 5 x 3 = ?', '5.'),
        ('36 ÷ 6 + 4 x 2 = ?', '14 (6 + 8).'),
        ('Bracket ke prakar likho.', 'Gol ( ), chaukor [ ], phool { }.'),
        ('Expression aur equation me farak likho.', 'Expression me = nahi hota; equation me = hota hai - '
         'dono taraf barabar.'),
    ]),
    ('ex', 'Aur abhyas: himmat wale sawaal', [
        ('4 x (3 + 5) - 10 ÷ 2 = ?', '27 (32 - 5).'),
        ('100 - [20 + (5 x 4)] = ?', '60.'),
        ('(12 + 8) ÷ (7 - 3) = ?', '5.'),
        ('Bina bracket ke kaam karne se kya hota hai?', 'Jawab galat aa jaata hai - isliye BODMAS '
         'zaroori hai.'),
        ('Ek line likho: BODMAS kahan kaam aata hai?', 'Har hisaab me - bill, dawai ki khurak, khel ke '
         'score.'),
        ('15 ÷ 3 x 2 = ?', '10 (left se right: 5 x 2).'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 3: A Peek Beyond the Point
# --------------------------------------------------------------------------
DEEP[(7, 'maths', 'ch03-beyond-the-point')] = [
    ('h2', '1. Dashamlav (decimal) kya hai?'),
    ('p', 'Jab hum kisi cheez ka poora hissa aur usse chhota hissa dono likhna chahte hain, to decimal '
          'use karte hain. Bindu (.) ke baad wale ankh sthan (place) batate hain: dasva (1/10), sauva '
          '(1/100), hazaarva (1/1000). Jaise 4.5 = 4 + 5/10.'),
    ('tbl', ['Decimal', 'Bhinna me', 'Padhna'],
     [['0.1', '1/10', 'dasva hissa'],
      ['0.01', '1/100', 'sauva hissa'],
      ['0.001', '1/1000', 'hazaarva hissa'],
      ['4.5', '4 + 5/10', 'char point paanch'],
      ['2.75', '2 + 7/10 + 5/100', 'do point saat paanch']]),
    ('h2', '2. Decimal ko bhinn aur bhinn ko decimal'),
    ('p', 'Decimal ko bhinn banane ke liye: bindu ke baad jitne digit utne 10, 100, 1000 neeche likho - '
          '0.25 = 25/100 = 1/4. Bhinn ko decimal banane ke liye ansh ko har se bhaag do - 3/4 = 0.75. '
          'Kuch bhinn "khatam nahi hote" - jaise 1/3 = 0.333... (repeat). Unhe 0.3 ke oopar bar '
          'lagakar likhte hain.'),
    ('tbl', ['Bhinn', 'Decimal'],
     [['1/2', '0.5'], ['1/4', '0.25'], ['3/4', '0.75'],
      ['2/5', '0.4'], ['1/8', '0.125'], ['1/3', '0.333... (repeat)']]),
    ('h2', '3. Decimal ka jod-ghatav aur tulana'),
    ('p', 'Jod-ghatav me bindu ek line me rakho - phir aam numbers ki tarah joro. Jaise 4.50 + 2.75 = '
          '7.25. Tulana ke liye pehle poora hissa dekho, barabar ho to bindu ke baad wale digit ek-ek '
          'compare karo: 0.5 > 0.45 (kyunki 0.50 > 0.45).'),
    ('sol', 'Sawaal: 9.6 - 4.85 = ? aur 0.7 + 0.35 = ?',
     '(1) 9.6 = 9.60 likho (barabar decimal places). (2) 9.60 - 4.85: 0 se 5 nahi jayega, isliye 6 se '
     'udhar: 10-5=5, 5-8 nahi to 9 se udhar: 15-8=7, 8-4=4. Jawab 4.75. (3) 0.7 + 0.35 = 0.70 + 0.35 = '
     '1.05. (4) Ant me likho: bindu line me rakhne se galti nahi hoti.'),
    ('warn', 'Galti: decimal ke aage-peeche zero na lagana - 9.6 ko 9.60 likhna zaroori tha. Aur ek '
             'galti: 0.05 ko 0.5 samajh lena (0.05 bahut chhota hai).'),
    ('note', 'Yaad rakho: 1 rupya = 100 paisa, 1 metre = 100 cm, 1 kg = 1000 g. Isi liye paise, lambai '
             'aur wazan ke tarazu me decimal itna aam hai.'),
    ('quiz', '0.25 ko bhinn me likho.', '25/100 = 1/4.'),
    ('quiz', '1/2 ko decimal me likho.', '0.5.'),
    ('try', 'Ghar ka bazaar', 'Bazaar ke 5 saaman ke daam likho (jaise 12.50, 8.75, 45.00) aur unka kul '
            'nikalo. Phir 100 rupye me se kitne bachenge - likho. Ant me likho: decimal ke bina hisaab '
            'mushkil kyun hota.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('0.7 ka matlab kya hai?', '7/10 = bindu ke baad saat dasva hissa.'),
        ('3.45 me 4 ka place value?', '4/10 (dasva hissa).'),
        ('5/8 ko decimal me likho.', '0.625.'),
        ('2.5 + 3.75 = ?', '6.25.'),
        ('7.2 - 0.85 = ?', '6.35.'),
        ('0.6 aur 0.06 me kaun bada?', '0.6 (0.60 > 0.06 - dasso guna).'),
    ]),
    ('ex', 'Aur abhyas: chhote sawaal', [
        ('1.5 me kitne 0.5 hote hain?', '3.'),
        ('0.125 ko bhinna me?', '125/1000 = 1/8.'),
        ('Ek line likho: decimal kahan dekhte ho?', 'Paise, wazan, lambai, temperature - roj.'),
        ('0.9 + 0.1 = ?', '1.0 = 1.'),
        ('2.75 metro me kitne centimetre?', '275 cm.'),
        ('0.05 ko shabdon me likho.', 'Paanch sauva hissa (5/100).'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 4: Expressions using Letter-Numbers
# --------------------------------------------------------------------------
DEEP[(7, 'maths', 'ch04-letter-numbers')] = [
    ('h2', '1. Akshar sankhya kyun?'),
    ('p', 'Kabhi-kabhi humein aisi sankhya likhni hoti hai jiska pata nahi hota - jaise "ek tokri me x '
          'aam hain" ya "ek kitaab ki keemat p rupye". Isi liye hum akshar (x, y, z, a, b, p) ko sankhya '
          'ki jagah use karte hain. Isi ko algebra kehte hain - aur ye ganit ki short-language hai.'),
    ('tbl', ['Shabd', 'Algebra'],
     [['5 zyada hai x se', 'x + 5'],
      ['x ka 3 guna', '3x'],
      ['x me se 7 kam', 'x - 7'],
      ['x ko 4 se bhaag', 'x/4'],
      ['x ka do-teencha', '2x/3']]),
    ('h2', '2. Expression ke ang'),
    ('p', 'Expression ke hisse: pada (term), gunank (coefficient), chark aur asthir. Jaise 3x + 5y me '
          '"3x" aur "5y" pada hain; 3 aur 5 gunank; x aur y chark; aur koi bhi bina akshar wala number '
          '(jaise + 4) asthir hota hai.'),
    ('tbl', ['Expression', 'Kitaab', 'Gunank', 'Asthir'],
     [['3x + 5y', '3x, 5y', '3, 5', '0'],
      ['7a - 2b + 4', '7a, -2b, 4', '7, -2', '4'],
      ['x + 3', 'x, 3', '1', '3'],
      ['5m/2 - 6', '5m/2, -6', '5/2', '-6']]),
    ('h2', '3. Value nikalna aur sadhe ang'),
    ('p', 'Agar x ki value pata ho to expression ki value nikal sakte hain - jaise x = 4 par 3x + 2 = 3 x '
          '4 + 2 = 14. Sadhe ang (like terms) wahi hote hain jinme chark same ho: 3x + 5x = 8x, par 3x + '
          '5y ko aise nahi joda ja sakta - kyunki x aur y alag hain.'),
    ('sol', 'Sawaal: x = 5 ke liye 4x - 3 aur x² + 2 ki value nikaalo.',
     '(1) 4x - 3 = 4 x 5 - 3 = 20 - 3 = 17. (2) x² + 2 = 5 x 5 + 2 = 25 + 2 = 27. (3) Sadhe ang test: 4x '
     'aur 3 alag hain, isliye jod nahi hote - kyunki 3 me x nahi hai. (4) Ant me likho: x ki value '
     'daal kar expression ki value milti hai.'),
    ('warn', 'Galti: 3x + 5 ko 8x likh dena. Sirf same chark wale pada jode jaate hain - 3x + 5x = 8x, '
             'par 3x + 5 = 3x + 5 hi rehta hai. Aur 4x ka matlab 4 guna x hota hai, 4 + x nahi.'),
    ('note', 'Yaad rakho: 6x - x = 5x hota hai (x ka gunank 1 hota hai, likhte nahi). Isi tarah 2a + 3a = '
             '5a, par 2a + 3b = 2a + 3b.'),
    ('quiz', '3x me 3 kya kehlata hai?', 'Gunank (coefficient).'),
    ('quiz', '5x + 2x = ?', '7x.'),
    ('try', 'Apni aayu ka formula', 'Maan lo tumhari aayu x saal hai. (1) 5 saal baad kya hogi? (2) 3 '
            'saal pehle? (3) Tumhari maa ki aayu tumse 25 saal zyada ho to? (4) Dada ji 4 guna - to? Har '
            'jawab me expression likho.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Algebra me akshar kyun use karte hain?', 'Anjaan sankhya ko dikhane ke liye.'),
        ('7y me gunank aur chark batao.', 'Gunank 7, chark y.'),
        ('2x + 4x = ?', '6x.'),
        ('x = 3 par 5x ki value?', '15.'),
        ('"x ka 4 guna se 3 kam" ko likho.', '4x - 3.'),
        ('Kya 3a + 4b ko joda ja sakta hai?', 'Nahi - a aur b alag chark hain.'),
    ]),
    ('ex', 'Aur abhyas: likho aur jodo', [
        ('5 + 4x me asthir kaun?', '5.'),
        ('x = 10 par x/2 + 1?', '5 + 1 = 6.'),
        ('9x - 4x = ?', '5x.'),
        ('Ek imaarat me h floor aur har floor par 6 kamre. Kul kamre?', '6h.'),
        ('Ek line likho: algebra ka fayda?', 'Chhote shabdon me bade niyam likh sakte hain.'),
        ('(3x) + (2x) + 5 ka saral roop?', '5x + 5.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 5: Parallel and Intersecting Lines
# --------------------------------------------------------------------------
DEEP[(7, 'maths', 'ch05-parallel-and-intersecting-lines')] = [
    ('h2', '1. Rekhaon ke rishte'),
    ('p', 'Do rekhaayein ek doosre se milti hain to unhe "pratichhedi" (intersecting) kehte hain. Jo '
          'rekhaayein kabhi na milein - chahe jitni aage badhao - unhe "samantar" (parallel) kehte hain. '
          'Railway ki patriyan aur exercise book ki lines samantar hoti hain.'),
    ('tbl', ['Naam', 'Kya', 'Udaharan'],
     [['Samantar (parallel)', 'kabhi nahi milti, doori barabar', 'patri, note-book ki line'],
      ['Pratichhedi (intersecting)', 'ek bindu par milti hain', 'plus chinh, kainchi'],
      ['Lambwat (perpendicular)', '90° par milti hain', 'deewar aur farash'],
      ['Transversal', 'do rekhaon ko kaatti hui tirchi rekha', 'patri ke upar se jaati sarak']]),
    ('h2', '2. Kone kaise bante hain'),
    ('p', 'Do rekhaayein miltin hain to 4 kone bante hain. Samne wale kone "shirshabhimukhi" (vertically '
          'opposite) hote hain aur barabar hote hain. Jab ek transversal do samantar rekhaon ko kaatti '
          'hai, to aaur bhi khaas kone bante hain - samgna, ekantarik aur saha-antarik.'),
    ('tbl', ['Kone ka naam', 'Kya', 'Gun'],
     [['Sangat (corresponding)', 'ek hi taraf, ek hi stithi par', 'barabar'],
      ['Ekantarik (alternate)', 'aamne-saamne, transversal ke alag alag', 'barabar'],
      ['Saha-antar (co-interior)', 'ek hi taraf ke andar ke kone', 'jod 180°'],
      ['Shirshabhimukhi', 'milne par samne ke kone', 'barabar']]),
    ('h2', '3. Kone ke naam unke naap se'),
    ('p', 'Kone naap ke hisaab se: nyoon (acute - 90° se kam), samkon (right - 90°), adhik (obtuse - 90° se '
          'zyada par 180° se kam), rinn (straight - 180°), prativarti (reflex - 180° se zyada) aur poorn '
          '(360°). Do kone "poorak" (complementary) hote hain jab unka jod 90° ho, aur "sampurak" '
          '(supplementary) jab jod 180° ho.'),
    ('sol', 'Sawaal: Do samantar rekhaon ko transversal kaatta hai. Ek kona 65° ka hai. Baaki saat kone '
            'nikalo.',
     '(1) Shirshabhimukhi: samne wala bhi 65°. (2) Saha-antar (co-interior): 180 - 65 = 115°. (3) Sangat '
     '(corresponding): wahi 65°. (4) Ekantarik: 115°. (5) Isi tarah chaar kone 65° ke aur chaar 115° ke '
     'honge. (6) Ant me likho: samantar hone se chaar kone barabar aur apne saha-antar ke jod 180°.'),
    ('warn', 'Galti: saha-antar kono ko barabar samajhna. Saha-antar kone barabar nahi hote - unka jod '
             '180° hota hai (sampurak). Sirf sangat aur ekantarik kone barabar hote hain.'),
    ('note', 'Yaad rakho: samantar rekhaon ka "sabse chhota" doori har jagah same hota hai - isi liye '
             'rail ki patriyan kabhi nahi miltin. Aisa doori naapne ke liye 90° par naapo.'),
    ('quiz', 'Samantar rekhaayein kab milti hain?', 'Kabhi nahi - chahe jitna aage badhao.'),
    ('quiz', 'Do kone poorak kab hote hain?', 'Jab unka jod 90° ho.'),
    ('try', 'Rekhaon ki khoj', 'Apne aas-paas (kamre, school, sadak) se 3 samantar, 3 pratichhedi aur 3 '
            'lambwat jodiyan dhoondho aur likho. Ant me likho: sabse aam kaun sa jodi mili.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Parallel aur intersecting me farak likho.', 'Parallel kabhi nahi milti; intersecting ek bindu '
         'par milti hai.'),
        ('Lambwat kone kitne ka hota hai?', '90°.'),
        ('Transversal kya hai?', 'Wo rekha jo do rekhaon ko kaatti hai.'),
        ('Sangat kone ka gun?', 'Barabar hote hain.'),
        ('Saha-antar kono ka jod?', '180° (sampurak).'),
        ('Ek kona 45°, uska sampurak?', '135°.'),
    ]),
    ('ex', 'Aur abhyas: kone pehchano', [
        ('120° kaunsa kona hai?', 'Adhik (obtuse) - 90° se zyada, 180° se kam.'),
        ('Do kono ka jod 180° - inhe kya kehte hain?', 'Sampurak (supplementary).'),
        ('Ek kona 30°, uska poorak?', '60°.'),
        ('Vertical (shirshabhimukhi) kone kaise hote hain?', 'Barabar.'),
        ('Ek line par bane do kone ka jod?', '180° - rinn kone.'),
        ('Ek line likho: kone kaam kahan aate hain?', 'Architecture, naksha, khel ke maidan aur '
         'deewar-farash - har jagah.'),
    ]),
]

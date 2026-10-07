#!/usr/bin/env python3
"""
deep_6_maths_1.py - Class 6 Maths (Ganita Prakash), chapter 1-5 ka poora explanation.

Har chapter: niyam aur sutra saaf-saaf, ek-ek kadam me solved example, aam
galtiyon ka box, FAQ aur extra abhyas (jawab ke saath). Content school-roman
me hai - Hindi/Sanskrit books ki tarah chhapai ke waqt Devanagari banti hai.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Chapter 1: Patterns in Mathematics
# --------------------------------------------------------------------------
DEEP[(6, 'maths', 'ch01-patterns-in-mathematics')] = [
    ('h2', '1. Pattern kya hota hai?'),
    ('p', 'Pattern ek aisa kram hota hai jo ek hi niyam (rule) se badhta chalta hai. Jaise 2, 4, 6, 8, ... '
          'me har baar 2 jodte hain. Pattern dhoondhne ke liye pehle ek cheez dekho: do lagatar numbers me '
          'kya badla? Agar har baar ek hi badlav dikhe, to wahi rule hai.'),
    ('p', 'Pattern sirf numbers me nahi hote - aakaar, rang, chaal aur aawaz me bhi hote hain. Ghar ki farsh '
          'ki tile, rangoli, pankhe ki pankhadiyan aur machhli ke chheente - inme bhi koi na koi niyam chhupa '
          'hota hai.'),
    ('h2', '2. Number patterns ke kuch khaas parivaar'),
    ('p', 'Counting numbers: 1, 2, 3, 4, ... - har baar 1 jodte hain. Even numbers: 2, 4, 6, 8, ... - har '
          'number 2 se bhaajit hote hain. Odd numbers: 1, 3, 5, 7, ... Square numbers: 1, 4, 9, 16, 25, ... - '
          'ye 1x1, 2x2, 3x3, 4x4, 5x5 se bante hain.'),
    ('p', 'Triangular numbers: 1, 3, 6, 10, 15, ... - inhe gendon ki teen kono wali dher ki tarah sajaa sakte '
          'hain. Har baar 2, 3, 4, 5 jodte jaate hain. Formula: n(n+1)/2. Jaise 6th triangular number = '
          '6 x 7 / 2 = 21.'),
    ('p', 'Fibonacci pattern: 1, 1, 2, 3, 5, 8, 13, ... - isme har number pichhle do numbers ka jod hota hai '
          '(1+1=2, 1+2=3, 2+3=5). Isi pattern se soorajmukhi ke beej, ananas ke chhilke aur shankh ki '
          'ghoomti lines banti hain.'),
    ('tbl', ['Pattern', 'Pehle 6 pad', 'Rule', 'Formula'],
     [['Counting', '1, 2, 3, 4, 5, 6', 'har baar +1', 'n'],
      ['Even', '2, 4, 6, 8, 10, 12', 'har baar +2', '2n'],
      ['Odd', '1, 3, 5, 7, 9, 11', 'har baar +2', '2n - 1'],
      ['Square', '1, 4, 9, 16, 25, 36', '1x1, 2x2, 3x3...', 'n x n'],
      ['Triangular', '1, 3, 6, 10, 15, 21', '+2, +3, +4, +5...', 'n(n+1)/2'],
      ['Fibonacci', '1, 1, 2, 3, 5, 8', 'pichhle do ka jod', 'a(n) = a(n-1) + a(n-2)']]),
    ('h2', '3. Multiplication aur addition ke patterns'),
    ('p', 'Kuch patterns ginne me bachaate hain. Jaise 9 ka table: 9, 18, 27, 36, 45, ... - har sankhya ke '
          'ankshetr (digits) ka jod 9 hota hai (1+8=9, 2+7=9, 3+6=9). Dusra: 5 ke guna me aakhir me 0 ya 5 '
          'hi aata hai.'),
    ('p', 'Guna ke doosre patterns: kisi bhi number ko 10 se guna karne par uske aage 0 lag jaata hai; 100 se '
          'guna karne par do 0; 1000 se guna karne par teen 0. Aur 11 se guna karna aasan hai - 23 x 11 = 253 '
          '(2 aur 3 ke beech unka jod 2+3=5 baith jaata hai).'),
    ('p', 'Palindrom bhi ek mazedaar pattern hai: 121, 1331, 12321 - ulta padhne par bhi wahi number. 11 x 11 '
          '= 121, 111 x 111 = 12321, 1111 x 1111 = 1234321 - yahi pattern badhta jaata hai.'),
    ('h2', '4. Aakaar aur chaal ke patterns'),
    ('p', 'Tiling (farsh ki tile) me aakaar bina gap ke dohrate hain - square, rectangle, chhata (hexagon) aur '
          'tribhuj se farsh bhar sakte hain. Chhata (hexagon) se bina gap tiling banti hai, isliye madhumakkhi '
          'ke chhatte chhataakaar kosh banaate hain.'),
    ('p', 'Ghoomne ke patterns bhi hote hain: 1/4 ghoom (90 degree) karne par square ki taraf waise hi dikhti '
          'hai; 1/2 ghoom me "h" ulta ban jaata hai aur "s" waise hi. Isi ko ghoorniy symmetry kehte hain, jo '
          'aage class me aur gehrai se padhenge.'),
    ('sol', 'Pattern poora karo: 2, 6, 12, 20, 30, __, __. Rule kya hai?',
     '(1) Farak dekho: 6-2 = 4, 12-6 = 6, 20-12 = 8, 30-20 = 10 - farak har baar 2 badh raha hai. '
     '(2) Agla farak 12 hoga: 30 + 12 = 42. (3) Uske baad 14: 42 + 14 = 56. (4) Rule asaan roop me: '
     'n x (n+1) - jaise 1x2=2, 2x3=6, 3x4=12, 4x5=20, 5x6=30, 6x7=42, 7x8=56. Jawaab: 42, 56.'),
    ('eg', '6th triangular number nikalo aur batao ki 10th triangular number 55 kyun hai?',
     '(1) Formula: n(n+1)/2. (2) n = 6 rakho: 6 x 7 / 2 = 42/2 = 21. (3) n = 10: 10 x 11 / 2 = 110/2 = 55 - '
     'sahi hai. (4) Check bhi karo: 11th number = 11 x 12/2 = 66, aur 55 + 11 = 66 - pattern me har baar n '
     'jodte hain, isliye sahi hai.'),
    ('warn', 'Pattern me sirf ek farak dekh kar rule maan lena galti hai. Hamesha kam se kam teen padon par '
             'rule jaancho: jaise 1, 2, 4, 8 ka rule "+1, +2, +4" bhi likha ja sakta hai aur "x2" bhi - '
             'agle pad se faisla hota hai.'),
    ('note', 'Square numbers ka ek sundar pattern: 1 = 1, 1+3 = 4, 1+3+5 = 9, 1+3+5+7 = 16. Matlab pehle n '
             'odd numbers ka jod n ka square hota hai.'),
    ('quiz', '2, 4, 8, 16, ... ka agla number kya hoga?', '32 - har baar 2 se guna hota hai (doubling).'),
    ('quiz', 'Fibonacci pattern me 8 ke baad kya aata hai?', '13 - kyunki 5 + 8 = 13.'),
    ('try', 'Apna pattern banao', 'Apni copy par 5 panktiyon ka pattern banao - pehli pankti me 1 bindu, '
            'doosri me 3, teesri me 6... (triangular pattern). 6th pankti me kitne bindu honge? Ginti kar ke '
            'likho aur formula se check karo.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('3, 6, 9, 12, ... ka 10th pad kya hoga?', '30 - kyunki ye 3 ka table hai (3 x 10 = 30).'),
        ('Triangular numbers ka formula likho aur 8th number nikalo.', 'n(n+1)/2; 8 x 9 / 2 = 36.'),
        ('Fibonacci pattern ke pehle 8 pad likho.', '1, 1, 2, 3, 5, 8, 13, 21.'),
        ('11 x 111 kitna hota hai?', '1221 (111 x 11 = 1110 + 111 = 1221).'),
        ('Madhumakkhi ke chhatte me kaunsa aakaar hota hai aur kyun?', 'Chhataakaar (hexagon) - isse bina gap '
         'jaal banta hai aur shahad kam jagah me zyada bachta hai.'),
        ('Ek pattern likho jisme farak har baar 3 badhta ho.', '2, 5, 11, 20, 32, ... (farak 3, 6, 9, 12 - '
         'har baar 3 badhta hai).'),
    ]),
    ('ex', 'Aur abhyas: pattern pehchaano', [
        ('1, 4, 9, 16, 25, ... agla pad?', '36 (6 x 6).'),
        ('1, 2, 4, 7, 11, 16, ... agla pad?', '22 - farak 1, 2, 3, 4, 5, 6 badhta hai.'),
        ('121, 1331, 14641 - ye kis pattern ke hain?', '11 ki ghaat (11^2 = 121, 11^3 = 1331, 11^4 = 14641).'),
        ('Har even number ko 2n likh sakte hain; 50th even number kya hai?', '2 x 50 = 100.'),
        ('Square numbers aur odd numbers ka rishta likho.', 'Pehle n odd numbers ka jod n x n (n ka square) '
         'hota hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 2: Lines and Angles
# --------------------------------------------------------------------------
DEEP[(6, 'maths', 'ch02-lines-and-angles')] = [
    ('h2', '1. Bindu, rekha, rekha-khand aur kiran'),
    ('p', 'Bindu (point) ki koi lambai, chaudai ya motai nahi hoti - ye sirf ek jagah ka nishaan hai. Rekha '
          '(line) dono taraf be-intiha badhti hai (aakhir nahi hota). Rekha-khand (line segment) ke dono sira '
          'tay hote hain - jaise scale se khinchi hui 5 cm ki rekha. Kiran (ray) ek sira se shuru hoti hai aur '
          'doosri taraf be-intiha jaati hai - jaise sooraj se nikalne wali roshni.'),
    ('p', 'Do rekhaayein ek bindu par milti hain to unhe katt-ti (intersecting) rekhaayein kehte hain. Agar do '
          'rekhaayein khinchne par bhi kabhi na milein, to wo samantar (parallel) hoti hain - jaise railway '
          'line ke dono patte. Jab do rekhaayein 90 degree par milein, to wo lambvat (perpendicular) hoti '
          'hain - jaise farsh aur deewar.'),
    ('h2', '2. Kon (angle): do kiranon ka mel'),
    ('p', 'Jab ek hi bindu se do kiranayein nikalti hain, to unke beech bana jhaaj (opening) kon kehlata hai. '
          'Jis bindu par kiranayein milti hain use shirsh (vertex) aur dono kiranon ko kon ki bhujaayein '
          '(arms) kehte hain. Kon ko degree (degree) me naapte hain; ek poora chakkar 360 degree ka hota hai.'),
    ('tbl', ['Kon ka naam', 'Naap', 'Udaharan'],
     [['Shunya kon', '0 degree', 'Do kiranayein ek hi disha me'],
      ['Nyoon (acute)', '0 se 90 degree ke beech', '30, 45, 60 degree'],
      ['Samkon (right)', 'Theek 90 degree', 'Kitab ka kona, deewar-farsh'],
      ['Adhikt (obtuse)', '90 se 180 degree ke beech', '120 degree'],
      ['Ritu (straight)', 'Theek 180 degree', 'Ek seedhi rekha'],
      ['Sampoorn (reflex)', '180 se 360 degree ke beech', 'Ghoomte pankhe ka kon']]),
    ('h2', '3. Kon naapna: protractor ke saath'),
    ('p', 'Protractor ek adhachandra (semicircle) hota hai jisme 0 se 180 tak nishaan hote hain. Kon naapne ke '
          'kadam: (1) protractor ka beech ka nishaan kon ke shirsh par rakho, (2) protractor ka 0 nishaan kon '
          'ki ek bhuja par rakho, (3) doosri bhuja jis nishaan par pade, wahi kon ka maap hai. '
          'Dhyan: protractor me do scale hote hain (andar aur bahar) - jo scale 0 se shuru hui ho, wahi padho.'),
    ('p', 'Kabhi-kabhi kon ka maap diya hota hai aur doosra kon nikalna hota hai. Do niyam yaad rakho: (1) ek '
          'seedhi rekha par saare kone mil kar 180 degree banate hain - isliye agar ek kon 65 degree hai to '
          'doosra 180 - 65 = 115 degree hoga; (2) ek bindu ke chaaron taraf saare kone 360 degree ke hote '
          'hain.'),
    ('sol', 'Ek seedhi rekha par do kone hain - ek 47 degree ka hai. Doosra kitna hoga?',
     '(1) Seedhi rekha = 180 degree. (2) Doosra kon = 180 - 47 = 133 degree. (3) Jaanch: 47 + 133 = 180 - '
     'sahi hai. (4) Dekho 133 degree 90 se bada hai, isliye wo adhikt kon hai - yeh nazar se bhi theek lagta '
     'hai.'),
    ('h2', '4. Ghadi aur ghoom ke kon'),
    ('p', 'Ghadi ki sui ek chakkar me 360 degree ghoomti hai, aur ek chakkar 12 ghante ka hota hai. Isliye har '
          'ghante me ghante ki sui 360/12 = 30 degree chalti hai. 3 baje par minute wali sui 12 par aur '
          'ghante wali 3 par hoti hai - dono ke beech 3 x 30 = 90 degree ka kon hota hai.'),
    ('p', 'Ghoomna bhi kon se naapte hain: 1/4 ghoom = 90 degree, 1/2 ghoom = 180 degree, 3/4 ghoom = 270 '
          'degree, poora ghoom = 360 degree. Tumne jo "left turn" liya, wo bhi 90 degree ka kon tha!'),
    ('warn', 'Protractor par sabse aam galti: 0 nishaan ko bhool kar ulta scale padhna. Agar kon 60 degree ka '
             'hai aur tum 120 padh lo, to jawaab galat. Isliye pehle dekho ki kon chhota hai (90 se kam) ya '
             'bada - phir scale chuno.'),
    ('note', 'Kon ki bhujaayein lambi ya chhoti karne se kon ka maap nahi badalta - kon sirf jhaaj (opening) '
             'par nirbhar karta hai, bhujaon ki lambai par nahi.'),
    ('quiz', '180 degree ke kon ko kya kehte hain?', 'Ritu kon (straight angle) - ye ek seedhi rekha jaisa '
            'dikhta hai.'),
    ('quiz', '2 baje ghadi ke dono suiyon ke beech ka kon kitna hai?', '60 degree - kyunki 2 x 30 = 60.'),
    ('try', 'Apne naam ke kone naapo', 'Apne naam ke pehle akshar ko moti rekha me likho. Uske har kone ko '
            'protractor se naapo aur likho ki kaun sa nyoon, kaun samkon aur kaun adhikt hai. Apne dost ke '
            'naam se mila kar dekho - kiske naam me sabse zyada samkon hain?'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Rekha aur rekha-khand me kya farak hai?', 'Rekha dono taraf be-intiha jaati hai; rekha-khand ke dono '
         'sira tay hote hain.'),
        ('Theek 90 degree ka kon kya kehlata hai?', 'Samkon (right angle) - kitab ke kone jaise.'),
        ('Ek kon 110 degree hai - wo kaunsa kon hai?', 'Adhikt (obtuse) kon, kyunki 90 se bada aur 180 se '
         'chhota hai.'),
        ('Seedhi rekha par teen kone 40, 60 aur x hain. x nikalo.', 'x = 180 - (40 + 60) = 80 degree.'),
        ('Samantar aur lambvat rekha ka ek-ek udaharan do.', 'Samantar: railway line ke patte; Lambvat: farsh '
         'aur deewar.'),
        ('Protoctor se kon naapne ka pehla kadam kya hai?', 'Protractor ka beech ka nishaan kon ke shirsh '
         '(vertex) par rakhna.'),
    ]),
    ('ex', 'Aur abhyas: kon aur ghoom', [
        ('90 degree ka kon kitne hisson me 45 degree banega?', 'Do hisson me (90/45 = 2).'),
        ('Ek adhikt kon ka maap 90 se 180 ke beech hota hai - ek udaharan likho.', '120 degree, 150 degree '
         'jaise koi bhi.'),
        ('3/4 ghoom kitne degree ka hota hai?', '270 degree (3 x 90).'),
        ('Agar ek kon 15 degree hai to uska sampoorn (reflex) kon kitna hoga?', '360 - 15 = 345 degree.'),
        ('Ghante ki sui 4 ghante me kitne degree ghoomti hai?', '4 x 30 = 120 degree.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 3: Number Play
# --------------------------------------------------------------------------
DEEP[(6, 'maths', 'ch03-number-play')] = [
    ('h2', '1. Sthaan-man (place value) aur bade numbers'),
    ('p', 'Har ank ka maan uski jagah par nirbhar karta hai. 45,678 me: 4 ka maan 40,000 (das hazaar), 5 ka '
          '5,000 (hazaar), 6 ka 600 (sau), 7 ka 70 (das) aur 8 ka 8 (ikayi) hai. Isi ko sthaan-man kehte '
          'hain - ank wahi, par jagah badalne se maan badal jaata hai.'),
    ('p', 'Bharat me numbers ko is tarah likhte hain: ikayi, das, sau, hazaar, das hazaar, lakh, das lakh, '
          'crore. Alag-alag karne ke liye comma lagate hain: 45,678 (45 hazaar 678) aur 4,56,789 (4 lakh 56 '
          'hazaar 789). Dhyan do: hamare system me pehle teen ank (hazaar tak) alag hote hain, uske baad do-do '
          'ank (hazaar, lakh, crore).'),
    ('tbl', ['Sankhya', 'Kaise padhein', 'Sabse bada ank ka sthaan'],
     [['6,543', 'Chhah hazaar paanch sau tentaalis', '6 (hazaar)'],
      ['45,678', 'Paintalis hazaar chhah sau athhattar', '4 (das hazaar)'],
      ['4,56,789', 'Chaar lakh chhapan hazaar saat sau navasi', '4 (lakh)'],
      ['23,45,678', 'Teis lakh paintalis hazaar chhah sau athhattar', '2 (das lakh)']]),
    ('h2', '2. Tulna, kram aur bade-chhote ankon ka khel'),
    ('p', 'Do numbers me se bada kaun hai? Pehle ankhon (digits) ki ginti dekho - jis number me zyada ank hain '
          'wo bada hota hai. Agar ginti same ho, to left se pehla alag ank dekho: 45,678 aur 45,876 me pehle '
          'teen ank same (4, 5), chauthe par 6 aur 8 - isliye 45,876 bada hai.'),
    ('p', 'Ankon ke khel me aksar poochha jaata hai: "diye gaye ankh 3, 7, 0, 5, 8 se sabse bada aur sabse '
          'chhota paanch-ank ka number banao (har ank ek hi baar)". Sabse bada: ankh ko ghatte kram me rakho - '
          '87,530. Sabse chhota: ankh ko badhte kram me rakho - par 0 pehle nahi aa sakta, isliye 0 ke baad '
          'sabse chhota ank - 30,578.'),
    ('sol', 'Ankh 2, 9, 0, 4 se chaar-ank ka sabse bada aur sabse chhota number banao (har ank ek baar).',
     '(1) Sabse bada: 9, 4, 2, 0 ghatte kram me = 9420. (2) Sabse chhota: 0 pehle nahi aa sakta, isliye '
     'doosra sabse chhota ank pehle: 2049. (3) Jaanch: 9420 > 2049, aur dono me 2, 9, 0, 4 - chaaron ank '
     'ek-ek baar. (4) Agar 0249 likh dein to wo 249 ho jaata, chaar-ank ka number nahi rehta.'),
    ('h2', '3. Rounding aur andaza (estimation)'),
    ('p', 'Rounding ka matlab: number ko nazdeeki gol number me badalna. Nearest 10 ke liye ikayi ka ank dekho '
          '- 5 ya usse zyada ho to upar, kam ho to neeche: 47 -> 50, 43 -> 40. Nearest 100 ke liye das ka ank '
          'dekho: 456 -> 500, 431 -> 400. Nearest 1000 ke liye sau ka ank: 4,700 -> 5,000.'),
    ('p', 'Andaza (estimation) se jaldi jawaab mil jaata hai aur galti pakdi jaati hai. Jaise 198 + 203 ka '
          'andaza: 200 + 200 = 400 - asli jawaab 401 hai, bahut nazdeek. Bazaar me jab saat cheezein khareedte '
          'hain, to andaza kaam aata hai ki jeb me paisa kaafi hai ya nahi.'),
    ('tbl', ['Sankhya', 'Nearest 10', 'Nearest 100', 'Nearest 1000'],
     [['47', '50', '0', '0'],
      ['456', '460', '500', '0'],
      ['4,732', '4,730', '4,700', '5,000'],
      ['38,268', '38,270', '38,300', '38,000']]),
    ('eg', 'Ek dukaan me 1,248 pen aur 2,635 pencil hain. Andaza se total kitna hoga aur asli jod kitna?',
     '(1) Andaza: 1,248 -> 1,000 aur 2,635 -> 3,000; total lagbhag 4,000. (2) Asli jod: 1,248 + 2,635 = '
     '3,883. (3) Farak sirf 117 ka hai - matlab andaza kaam ka hai. (4) Yaad rakho: andaza "galat jawaab" '
     'nahi hota, wo jaldi milne wala nazdeeki jawaab hota hai.'),
    ('warn', 'Rounding me sabse badi galti: "nearest 100" karte samay ikayi ka ank dekhna. Nearest 100 ke '
             'liye das ka ank dekhte hain - 4,732 me 3 (das) ke kaaran 4,700 banta hai, 4,800 nahi.'),
    ('quiz', '7,865 ko nearest 100 me round karo.', '7,900 - kyunki das ka ank 6 hai, jo 5 se bada hai.'),
    ('quiz', 'Place value: 5,94,236 me 9 ka maan kya hai?', '90,000 (nau hazaar) - wo das-hazaar wali jagah '
            'par hai.'),
    ('try', 'Andaza ka khel', 'Apne ghar ke bazaar ke 6 saamaan ke daam likho (jaise 42, 18, 105, 87, 9, 65). '
            'Sabse pehle har daam ko nearest 10 me round karke jod do - ye tumhara andaza. Phir asli jod '
            'nikalo. Dono me kitna farak aaya?'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('3,08,427 me 8 ka sthaan-man kya hai?', '8,000 (aath hazaar), kyunki wo hazaar wali jagah par hai.'),
        ('Do numbers me bada kaun: 98,765 ya 9,876?', '98,765, kyunki usme 5 ank hain aur 9,876 me 4.'),
        ('Ankh 5, 0, 3, 8 se sabse bada 4-ank number banao.', '8530 (ghatte kram me).'),
        ('Nearest 1000: 6,420 kya hoga?', '6,000 - sau ka ank 4 hai, jo 5 se chhota hai.'),
        ('Andaza: 397 + 612 kitna hoga?', '400 + 600 = 1,000 (asli jawaab 1,009).'),
        ('"Sabse chhota number" banate samay 0 ko pehle kyun nahi rakhte?', 'Kyunki tab wo number chhote ankon '
         'ka ho jaata (jaise 0249 = 249) aur chaar-ank ka nahi rehta.'),
    ]),
    ('ex', 'Aur abhyas: number khel', [
        ('1,23,456 me kitne hazaar hain (poore)?', '123 hazaar (1,23,456 / 1000 = 123.456, poore 123).'),
        ('Kya 0 ka koi sthaan-man hota hai?', 'Haan, wo khali jagah bharta hai (jaise 405 me 0 das ke sthaan '
         'par hai).'),
        ('Ankh 4, 7, 2 se bane saare 3-ank numbers me sabse bada kaunsa?', '742.'),
        ('Integer 43, 40, 45, 48 me se kaun 43 ke sabse nazdeek hai?', '43 khud - ya 40 (farak 3) aur 45 '
         '(farak 2) me 45 nazdeek hai.'),
        ('Bazaar me 9 rupaye, 15 rupaye aur 22 rupaye ke saamaan ka andaza likho.', 'Nearest 10: 10 + 20 + 20 '
         '= 50 rupaye (asli 46).'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 4: Data Handling and Presentation
# --------------------------------------------------------------------------
DEEP[(6, 'maths', 'ch04-data-handling')] = [
    ('h2', '1. Aankde (data) kya hote hain?'),
    ('p', 'Jab hum kisi baat ke baare me jaankari ikattha karte hain, to us jaankari ko aankde (data) kehte '
          'hain. Jaise class ke bachchon ki pasand ke phal, mahine ki baarish, ya roz ka taapman. Aankde '
          'ikattha karne ka pehla kadam hota hai ek saaf sawaal - "tumhe kaunsa phal pasand hai?" - aur phir '
          'har bachche se poochhna.'),
    ('p', 'Aankde ikattha karne ke liye hum talika (table) aur tally-chinh (tally marks) banate hain. Har '
          'jawab ke liye ek chhoti khadi rekha lagate hain, aur paanchvi rekha tirchhi (cross) hoti hai - isse '
          'paanch- paanch ki ginti aasan ho jaati hai. Jaise chaar jawab = |||| aur paanch = |||| (tirchhi '
          'rekha ke saath).'),
    ('tbl', ['Phal', 'Tally chinh', 'Kitne bachche'],
     [['Aam', '|||', '3'],
      ['Kela', '||||', '4'],
      ['Seb', '|||| |', '6'],
      ['Santara', '||', '2'],
      ['Kul', '-', '15']]),
    ('h2', '2. Chitr aalekh (pictograph)'),
    ('p', 'Pictograph me aankde ko chhote chitr se dikhate hain. Sabse zaroori baat hoti hai "scale" - jaise '
          'ek kela = 2 bachche. Agar kela ke aage 3 kele ke chitr hain to matlab 3 x 2 = 6 bachchon ne kela '
          'chuna. Scale ka na likhna sabse badi galti hai - bina scale ke chitr ka matlab nahi pata chalta.'),
    ('p', 'Pictograph padhne ke niyam: (1) poore chitr ginte hain, (2) aadha chitr = scale ka aadha, (3) scale '
          'hamesha likha ho, aur (4) har chitr ka matlab same ho.'),
    ('h2', '3. Daand aalekh (bar graph)'),
    ('p', 'Bar graph me har aankde ke liye ek daand (bar) banate hain. Do aksh (axes) hote hain: kshetij '
          '(horizontal) me naam aur lambavat (vertical) me sankhya. Zaroori baatein: (1) saare daand ki chaudai '
          'same ho, (2) daandon ke beech barabar jagah ho, (3) akshon par scale likha ho, (4) har daand ke '
          'upar uski sankhya likhna achhi aadat hai.'),
    ('tbl', ['Din', 'Baarish (mm)', 'Daand ki oonchai (matlab)'],
     [['Somvar', '10', '1 cm'],
      ['Mangalvar', '30', '3 cm'],
      ['Budhvar', '20', '2 cm'],
      ['Guruvar', '40', '4 cm']]),
    ('sol', 'Ek bar graph me 1 unit = 5 bachche ka scale hai. Kela wala daand 4 unit ooncha hai. Kitne '
            'bachchon ne kela chuna?',
     '(1) Scale: 1 unit = 5 bachche. (2) Daand 4 unit = 4 x 5 = 20 bachche. (3) Tabhi tulna kar sakte ho: '
     'agar aam ka daand 3 unit hai to 15 bachche. (4) Kela, aam se 1 unit - matlab 5 bachche - zyada '
     'pasand hai.'),
    ('eg', 'Bar graph padhne ke liye 4 baatein likho jo zaroor check karni chahiye.',
     '(1) Dono aksh (axes) par kya likha hai - naam aur sankhya. (2) Scale kitna hai (1 unit = kitna). '
     '(3) Daand ki oonchai kis sankhya tak jaati hai. (4) Sabse chhota aur sabse bada daand kaun hai - isse '
     'tulna saaf ho jaati hai.'),
    ('h2', '4. Aankde se jawaab nikalo'),
    ('p', 'Aankde ikattha karne ke baad unse sawaalon ke jawaab dhoondhne hote hain: sabse zyada kya pasand '
          'hai? sabse kam kya? kitne bachchon ne jawab diya? kitne bachchon ne aisa jawab diya jo list me nahi '
          'tha? In sab ke jawaab table ya graph se seedha nikalte hain - andaza nahi lagana padta.'),
    ('p', 'Kabhi-kabhi hum do cheezein tulna karte hain, jaise ladke aur ladkiyon ki pasand. Iske liye do '
          'daandon wala bar graph kaam aata hai - ek hi sawaal ke do jawab saath-saath dikhte hain aur tulna '
          'ek nazar me ho jaati hai.'),
    ('warn', 'Aankde ka natija sirf usi sawaal ke liye hota hai jo poochha gaya tha. "Class ke 20 bachchon me '
             'se 12 ko aam pasand hai" ka matlab ye nahi ki poore school me bhi wahi hissa aise hi hoga - '
             'isliye kabhi apne natije ko badha-chadha kar mat likho.'),
    ('note', 'Achhe table ki pehchaan: upar heading hoti hai, aakhir me kul (total) likha hota hai, aur har '
             'aankda apni jagah par hota hai - koi khali khana nahi chhodna.'),
    ('quiz', 'Tally me paanchvi rekha tirchhi kyun lagate hain?', 'Kyunki paanch ki ginti ek nazar me pata '
            'chal jaati hai aur badi ginti aasan ho jaati hai.'),
    ('try', 'Class ka survey', 'Apni class ke 20 bachchon se poochho: "tumhe kaunsa khel pasand hai - cricket, '
            'futbol, kabaddi, khokho?" Tally table banao, phir bar graph banao. Ant me likho: kaunsa khel '
            'sabse zyada pasand hai aur kitne bachchon ne jawab diya.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Data (aankde) kya hote hain?', 'Kisi sawaal ke jawabon me ikattha ki gayi jaankari - jaise class ke '
         'bachchon ki pasand.'),
        ('Pictograph me scale kyun likhna zaroori hai?', 'Kyunki bina scale ke pata nahi chalta ki ek chitr '
         'kitne logon ko dikhaata hai.'),
        ('Bar graph ke do aksh ke naam likho.', 'Kshetij (horizontal) - naam, aur lambavat (vertical) - '
         'sankhya.'),
        ('Agar 1 unit = 10 bachche aur daand 7 unit ka hai, to kitne bachche?', '7 x 10 = 70 bachche.'),
        ('Bar graph me daand ki chaudai alag-alag ho to kya dikkat hogi?', 'Tulna galat lagne lagegi - bada '
         'daand zyada dikhega chahe sankhya kam ho.'),
        ('Table me "kul" (total) kyun likhte hain?', 'Taaki poora hisaab ek jagah dikhe aur ginti check ho '
         'sake.'),
    ]),
    ('ex', 'Aur abhyas: aankde se jawaab', [
        ('Aankde me sabse zyada aur sabse kam wala hissa kaise dhoondhenge?', 'Table me sabse badi aur sabse '
         'chhoti sankhya dekh kar.'),
        ('Pictograph me aadha chitr ka kya matlab hai?', 'Scale ka aadha - jaise 1 chitr = 4 to aadha = 2.'),
        ('Bar graph me kis aksh par sankhya likhte hain?', 'Lambavat (vertical) aksh par.'),
        ('Kya aankde se galti pakdi ja sakti hai?', 'Haan - jaise total 15 likha ho par jod 16 bane, to turant '
         'galti pata chal jaati hai.'),
        ('Do sawaal likho jo tum apni class se poochh kar graph bana sakte ho.', 'Udaharan: pasandida ritu '
         '(season), aur school aane ka sadhan (paidal/cycle/bus).'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 5: Prime Time
# --------------------------------------------------------------------------
DEEP[(6, 'maths', 'ch05-prime-time')] = [
    ('h2', '1. Guna-khand (factors) aur gunaj (multiples)'),
    ('p', 'Jab koi sankhya doosri sankhya se poori tarah bhaajit ho jaaye (shesh 0 bache), to bhaajak us '
          'sankhya ka guna-khand kehlata hai. Jaise 12 ko 1, 2, 3, 4, 6 aur 12 se bhaag diya ja sakta hai - '
          'isliye 12 ke guna-khand ye chhah sankhyaayein hain. Kisi sankhya ke guna-khand uske barabar ya usse '
          'chhote hote hain.'),
    ('p', 'Gunaj ulta hota hai: kisi sankhya ka table likhne par jo aaye, wo uske gunaj hain. 4 ke gunaj: 4, '
          '8, 12, 16, 20, ... Gunaj sankhya ke barabar ya usse bade hote hain, aur unki ginti be-intiha hoti '
          'hai. 1 har sankhya ka guna-khand hota hai, aur har sankhya khud apna guna-khand hoti hai.'),
    ('h2', '2. Abhajya (prime) aur sanyukt (composite) sankhyaayein'),
    ('p', 'Jis sankhya ke sirf do guna-khand hon - 1 aur wo khud - use abhajya sankhya kehte hain: 2, 3, 5, 7, '
          '11, 13, ... Jis sankhya ke do se zyada guna-khand hon use sanyukt sankhya kehte hain: 4, 6, 8, 9, '
          '10, 12, ... Dhyan do: 1 na abhajya hai na sanyukt, kyunki uske paas sirf ek hi guna-khand (khud 1) '
          'hai.'),
    ('p', '2 ekmatra sam (even) abhajya sankhya hai - baaki saare abhajya visham (odd) hote hain. 100 tak ke '
          'abhajya: 2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, '
          '89, 97 - kul 25.'),
    ('h2', '3. Bhaajakta ke niyam (divisibility rules)'),
    ('tbl', ['Se bhaajit', 'Niyam', 'Udaharan'],
     [['2', 'Aakhir ka ank sam (0, 2, 4, 6, 8)', '4,678 - haan'],
      ['3', 'Ankon ka jod 3 se bhaajit', '4,782: 4+7+8+2 = 21 - haan'],
      ['4', 'Aakhir ke do ank 4 se bhaajit (ya 00)', '7,316: 16 - haan'],
      ['5', 'Aakhir ka ank 0 ya 5', '4,305 - haan'],
      ['6', '2 aur 3 dono se bhaajit', '4,782 - haan'],
      ['8', 'Aakhir ke teen ank 8 se bhaajit', '5,120: 120 - haan'],
      ['9', 'Ankon ka jod 9 se bhaajit', '4,581: 4+5+8+1 = 18 - haan'],
      ['10', 'Aakhir ka ank 0', '4,530 - haan'],
      ['11', 'Visham sthaan ke ankon ka jod - sam sthaan ka jod, 0 ya 11 ka gunaj', '2,728: (2+2) - (7+8) = -11 - haan']]),
    ('sol', 'Batao ki 4,782 kis-kis se bhaajit hai: 2, 3, 4, 5, 6, 9?',
     '(1) 2: aakhir ka ank 2 (sam) - haan. (2) 3: ankon ka jod 21, 21/3 = 7 - haan. (3) 4: aakhir ke do ank '
     '82, 82/4 = 20.5 - nahi. (4) 5: aakhir ka ank 2 - nahi. (5) 6: 2 aur 3 dono se bhaajit - haan. '
     '(6) 9: jod 21, 21/9 = 2.33 - nahi. (7) Natija: 4,782 sirf 2, 3 aur 6 se bhaajit hai.'),
    ('h2', '4. Abhajya gunankhandan (prime factorisation)'),
    ('p', 'Kisi bhi sanyukt sankhya ko abhajya sankhyaon ke guna-phal ke roop me likha ja sakta hai - ise '
          'abhajya gunankhandan kehte hain. Jaise 72 = 2 x 2 x 2 x 3 x 3. Do tarike hain: (1) kadam-wriksh '
          '(factor tree) - sankhya ko do guna-khand me todte jao jab tak sab abhajya na ho jaayein; '
          '(2) bhaag vidhi - chhote abhajya se bhaag dete jao.'),
    ('p', 'Abhajya gunankhandan kaam aata hai HCF aur LCM nikalne me, aur ye bhi batata hai ki koi sankhya '
          'kis-kis se ban sakti hai. Jaise 72 ke gunankhand 2^3 x 3^2 hain - matlab 72 me do ke teen aur teen '
          'ke do guna hain.'),
    ('h2', '5. M.S.G. (HCF) aur L.S.G. (LCM)'),
    ('p', 'Mahan samapvartak (HCF) sabse badi sankhya hai jo dono diye gaye numbers ko poori tarah bhaag de. '
          'Laghu samapvartya (LCM) sabse chhoti sankhya hai jo dono numbers ke table me aati hai. Do tarike: '
          '(1) guna-khand/gunaj likh kar, (2) abhajya gunankhandan se.'),
    ('p', 'Do numbers ke liye ek sundar rishta: HCF x LCM = dono numbers ka guna-phal. Jaise 12 aur 18: HCF '
          '= 6, LCM = 36, aur 6 x 36 = 216 = 12 x 18 - sahi hai!'),
    ('eg', '12 aur 18 ka HCF aur LCM nikalo aur formula se jaanch karo.',
     '(1) 12 = 2 x 2 x 3, 18 = 2 x 3 x 3. (2) HCF me sirf aam (common) guna-khand: 2 x 3 = 6. (3) LCM me '
     'har guna-khand ki sabse badi ghaat (power): 2^2 x 3^2 = 4 x 9 = 36. (4) Jaanch: 6 x 36 = 216 aur '
     '12 x 18 = 216 - formula sahi hai.'),
    ('warn', 'Do galtiyan aam hain: (1) 1 ko abhajya sankhya maan lena - 1 na abhajya hai na sanyukt; '
             '(2) HCF aur LCM ke shabd wale sawaalon me ulat-pulat karna. "Dono ghantiyaan saath-saath kab '
             'bajengi?" -> LCM. "Sabse badi barabar tokriyan" -> HCF.'),
    ('note', 'Shabd wale sawaal ka pakka niyam: (1) "phir se saath aana / saath-saath bajna / milna" = LCM. '
             '(2) "sabse bada / barabar baantna / sabse lambi paimaaish" = HCF.'),
    ('quiz', 'Kya 91 abhajya sankhya hai?', 'Nahi - 91 = 7 x 13, isliye ye sanyukt hai.'),
    ('quiz', '8 aur 12 ka LCM kya hai?', '24 - kyunki 8 ke gunaj: 8, 16, 24 aur 12 ke gunaj: 12, 24.'),
    ('try', 'Bhaajakta ka jaadu', 'Apni copy me 1 se 100 tak ke numbers likho aur chhanni (sieve) se abhajya '
            'chhaano: pehle 2 ke baad ke sab 2 ke gunaj kaat do, phir 3, 5, 7 ke gunaj. Ant me jo bache - 25 '
            'abhajya sankhyaayein - unhe gino.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('24 ke saare guna-khand likho.', '1, 2, 3, 4, 6, 8, 12, 24.'),
        ('Kya 2 sabse chhoti abhajya sankhya hai?', 'Haan - aur ye ekmatra sam abhajya sankhya bhi hai.'),
        ('72 ka abhajya gunankhandan likho.', '72 = 2 x 2 x 2 x 3 x 3 = 2^3 x 3^2.'),
        ('15 aur 25 ka HCF nikalo.', '15 = 3 x 5, 25 = 5 x 5; HCF = 5.'),
        ('6 aur 8 ka LCM nikalo.', '6 ke gunaj 6, 12, 18, 24; 8 ke 8, 16, 24; LCM = 24.'),
        ('Ek sankhya 3 aur 5 dono se bhaajit hai - kya wo 15 se bhi bhaajit hogi?', 'Haan - kyunki 3 aur 5 '
         'abhajya hain, unka LCM 15 hai.'),
    ]),
    ('ex', 'Aur abhyas: HCF, LCM aur Gunankhand', [
        ('16 aur 40 ka HCF nikalo.', '16 = 2^4, 40 = 2^3 x 5; HCF = 8.'),
        ('9 aur 12 ka LCM nikalo.', '36 (9 ke 9, 18, 27, 36; 12 ke 12, 24, 36).'),
        ('HCF x LCM ka formula likho aur 10 aur 15 par jaancho.', 'HCF x LCM = dono ka guna-phal; 5 x 30 = '
         '150 = 10 x 15 - sahi.'),
        ('Ek dukaandaar 18 laddoo aur 24 barfi barabar tokriyon me baantna chahta hai. Kitni tokriyan?',
         'HCF nikalna: 18 = 2 x 3^2, 24 = 2^3 x 3; HCF = 6 tokriyan.'),
        ('Do ghantiyaan 8 aur 12 minute ke antraal par bajti hain. Saath-saath kitne minute baad bajengi?',
         'LCM = 24 minute baad.'),
        ('Kya 1 ko abhajya kaha ja sakta hai? Kaaran likho.', 'Nahi - abhajya ke liye do guna-khand (1 aur '
         'khud) chahiye; 1 ke paas sirf ek hi hai.'),
    ]),
]

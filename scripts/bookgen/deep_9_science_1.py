#!/usr/bin/env python3
"""
deep_9_science_1.py - Class 9 Science, chapters 1-5.

Entering science, the cell, tissues, motion, and mixtures. Full textbook
depth, Hinglish style, with solved examples, tables and exercise keys.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 1: Entering Science
# --------------------------------------------------------------------------
DEEP[(9, 'science', 'ch01-entering-science')] = [
    ('h2', '1. Science ka tareeka - sochne ka riyaz'),
    ('p', 'Secondary class me science sirf aur jaankari nahi, ek tarika hai sochne ka. Isi ko '
          'vaigyanik vidhi (scientific method) kehte hain: pehle dhyan se dekho (observation), '
          'phir sawaal banao, uska ek test ho sakne wala andaaza (hypothesis) likho, prayog '
          'karke data lo, data se nishkarsh nikalo - aur agar nishkarsh andaaze se ulat ho to '
          'andaaza badlo, sach ko nahi. Jaise school ke aangan ke paudhe khidki ke paas tez '
          'badhte dikhein: sawaal bana - "kya roshni se vruddhi hoti hai?", hypothesis bana - '
          '"zyada roshni wale paudhe tez badhenge", aur phir do samuh bana kar test kiya.'),
    ('tbl', ['Kadam', 'Matlab', 'Udaharan'],
     [['Nirikshan', 'Dhyan se dekhna aur likhna', 'Paudha khidki ke paas tez badha'],
      ['Prashna', 'Sawaal banana', 'Roshni se badhne me farak padta hai?'],
      ['Anumaan (hypothesis)', 'Test ho sakne wala andaaza', 'Roshni badhne se vruddhi tez hogi'],
      ['Prayog', 'Fair test karna', 'Do samuh - roshni aur chhaya'],
      ['Data aur vishleshan', 'Naap kar table banana', 'Har hafte unchai (cm) likhna'],
      ['Nishkarsh', 'Natija aur dobara jaanch', 'Roshni wale paudhe aage nikle']]),
    ('h2', '2. Maap - SI units aur yantra'),
    ('p', 'Science me "laga" se kaam nahi chalta; maap (measurement) chahiye. Duniya bhar me '
          'SI (Systeme International) units use hote hain. Saat mool (base) rashiyan hain: lambai '
          '- metre (m), dar - kilogram (kg), samay - second (s), taapman - kelvin (K), vidyut '
          'dhara - ampere (A), padarth ki matra - mole (mol) aur jyoti teevrata - candela (cd). '
          'Badi-chhoti value ke liye upasarg (prefix) lagte hain: kilo (x1000), centi (1/100), '
          'milli (1/1000) aur micro (1/1000000). Chhote upasarg me naap ka dhyan rakho - '
          '1 km = 1000 m, par 1 cm = 0.01 m.'),
    ('tbl', ['Rashi', 'SI unit', 'Chinh', 'Yantra'],
     [['Lambai', 'metre', 'm', 'Scale, tape, measuring rod'],
      ['Dar (mass)', 'kilogram', 'kg', 'Beam balance'],
      ['Samay', 'second', 's', 'Stopwatch, ghadi'],
      ['Taapman', 'kelvin', 'K', 'Thermometer'],
      ['Aayatan (volume)', 'cubic metre', 'm3', 'Measuring cylinder (mL)'],
      ['Tvaran', 'metre per second squared', 'm/s2', 'Speedometer + stopwatch']]),
    ('h2', '3. Lab me suraksha, shuddhata aur vaigyanik soch'),
    ('p', 'Prayog-shala me sabse pehla niyam hai - suraksha. Apron aur (jahan kaha jaaye) '
          'goggles pehno, khule baal band karo, kuchh bhi chakh kar na dekho, tezab (acid) ko '
          'paani me daalo - paani ko tezab me kabhi nahi, kyunki garam heat uthti hai. Test '
          'tube ko munh se door rakh kar halka ghumao. Maap me do baatein yaad rakho: shuddhata '
          '(accuracy) matlab asli value ke paas hona, aur sthairya (precision) matlab baar-baar '
          'ek hi jaisa naap milna. Ek hi reading se natija nahi nikalte - kam se kam teen '
          'reading lo aur ausat (mean) nikalo. Yantra ki sabse chhoti value (least count) '
          'padhna seekho; scale ki least count 1 mm hoti hai.'),
    ('tbl', ['Karo', 'Mat karo'],
     [['Teacher ki dekh-rekh me hi prayog karo', 'Akela naya prayog try karna'],
      ['Tezab ko paani me daalo (halka se)', 'Paani ko tezab me daalna'],
      ['Test tube ko munh se door ghumao', 'Chemistry ka munh apni taraf rakhna'],
      ['Kaanch ki cheez tuti ho to batao', 'Haath se chamakdar tuti kaanch uthana'],
      ['Kam se kam 3 reading lo, ausat likho', 'Ek reading se nishkarsh nikalna']]),
    ('sol', 'Sawaal: Ek chhoti patthar ka aayatan (volume) measuring cylinder se kaise naapoge?',
     '(1) Measuring cylinder me 50 mL paani lo aur uski reading likho (shuruaati level); (2) '
     'patthar ko dhaage me bandh kar dhire-dhire paani me utaaro taaki paani na chhehke; (3) '
     'ab naya level padho (aakhir level); (4) patthar ka aayatan = aakhir level - shuruaati '
     'level (jaise 62 mL - 50 mL = 12 mL); (5) 1 mL = 1 cubic centimetre, isliye aayatan '
     '12 cm3. Patthar paani ko nigalta nahi, isliye yahi sahi tarika hai.'),
    ('warn', 'Galti: gaya-guzaar paani nikalna bhi nahi. Kabhi patthar ko cylinder me upar se '
             'phekna mat - paani chhehkar gir sakta hai aur reading galat aayegi. Aur agar '
             'padarth paani me ghul jaaye (jaise namak) to displacement method kaam nahi karega, '
             'wahan dikhne wala ghanatva (density) ya geometry se aayatan nikaalo.'),
    ('note', 'Yaad rakho: SI system 1960 me apnaya gaya; kilogram hi ek aisa mool unit hai '
             'jisme prefix (kilo) pehle se hai. Paryavaran ka pehla data 10 dino tak likho - '
             'vaigyanik banna shuruaat me thoda bore lagta hai, par sach numbers se hi milta hai.'),
    ('quiz', 'SI me lambai ki unit kaunsi hai?', 'Metre (m) - iski chhoti unit cm aur mm hai.'),
    ('quiz', 'Scale ki least count kya hai?', '1 mm (0.1 cm) - ek chhote khaane ki value.'),
    ('try', 'Meri maap', 'Apni kitaab ki lambai, chaudai aur motai ek hi scale se teen baar '
            'naapo. Har baar value likho aur ausat nikalo. Ab uska aayatan (lambai x chaudai x '
            'motai) cm3 me nikaalo. Tumhari teen readings me kitna farak aaya - least count se '
            'zyada ya kam?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Vaigyanik vidhi ke chhah kadam likho.', 'Nirikshan, prashna, hypothesis, prayog, data-vishleshan, nishkarsh.'),
        ('Hypothesis aur theory me farak likho.', 'Hypothesis ek testable andaaza hai; theory kai test ke baad banki vaigyanik vyakhya hai.'),
        ('SI ke saat mool units ke naam likho.', 'Metre, kilogram, second, kelvin, ampere, mole, candela.'),
        ('Precision aur accuracy me farak?', 'Precision = baar-baar ek jaisa naap; accuracy = asli value ke paas hona.'),
        ('Acid ko paani me kyun daalte hain, ulta kyun nahi?', 'Acid-paani milne me garmi nikalti hai; acid ko paani me daalne se garmi fail jaati hai, ulta karne se chheh (splash) hota hai.'),
        ('Scientific method me hypothesis galat nikle to?', 'Andaaza badlo aur naya prayog banao - galat hypothesis bhi gyaan deta hai.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Least count ka matlab?', 'Yantra ki sabse chhoti naapne yogya value - jaise scale ka 1 mm.'),
        ('1 km kitne metre?', '1000 m.'),
        ('Kisi theos (solid) ka ghanatva kaise nikaaloge?', 'Dar ko aayatan se baanto - d = m / V.'),
        ('Lab me kaanch ka saman kaise uthana chahiye?', 'Broom aur dustpan se - kabhi haath se nahi.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 2: The Cell
# --------------------------------------------------------------------------
DEEP[(9, 'science', 'ch02-cell')] = [
    ('h2', '1. Cell - jeevan ki sabse chhoti ikai'),
    ('p', 'Cell jeevan ki sabse chhoti ikai hai - sab jeev ek ya zyada cellon se bane hain. '
          'Robert Hooke ne 1665 me cork ki patli khaal ko microscope me dekh kar in chhote '
          'khaanon ko "cell" naam diya. Baad me van Leeuwenhoek ne jeete cell dekhe, Robert '
          'Brown ne nucleus khoja aur Purkinje ne protoplasm. Virchow ne kaha - "har cell '
          'pehle se mojood cell se hi banta hai". Isi ko cell theory kehte hain: (1) sab jeev '
          'cellon se bane hain, (2) cell jeevan ki mool ikai hai, (3) naya cell purane cell se '
          'banta hai. Bacteria ek hi cell ke (unicellular) hote hain, hum karoron cell ke '
          '(multicellular). Cell ka aakar kaam ke hisaab se hota hai - nerve cell lamba, RBC '
          'gol, muscle cell khinchne wala.'),
    ('tbl', ['Khoj', 'Vaigyanik', 'Yogdaan'],
     [['1665', 'Robert Hooke', 'Cork me cell dekhe aur naam diya'],
      ['1674', 'van Leeuwenhoek', 'Pehli baar jeete cell dekhe'],
      ['1831', 'Robert Brown', 'Nucleus khoja'],
      ['1839-40', 'Schleiden aur Schwann', 'Cell theory ka prarup'],
      ['1855', 'Rudolf Virchow', 'Har cell purane cell se banta hai']]),
    ('h2', '2. Cell ke ang aur unke kaam'),
    ('p', 'Har cell ke teen bade hisse hote hain: plasma membrane (chunavi parda jo andar-bahar '
          'aane-jaane ka faisla karta hai), cytoplasm (jelly jaisa drav jisme organelles tairte '
          'hain) aur nucleus (nirdesh kendra). Nucleus me chromosome aur DNA hote hain - yahi '
          'sharir ka poora naksha aur nirdesh rakhte hain. Mitochondria ko "cell ka powehouse" '
          'kehte hain - yahan shwasan se ATP oorja banti hai. Plastids sirf paudha cell me hote '
          'hain: chloroplast (hara, photosynthesis), chromoplast (rang) aur leucoplast (bhandar). '
          'Endoplasmic reticulum (ER) protein aur fat bhejne ka raasta hai; Golgi body unhe '
          'pack karke bhejti hai; lysosome purane ang ko pacha deta hai (isliye "suicide bag"); '
          'ribosome protein banate hain; vacuole paani aur kachra sambhalta hai.'),
    ('tbl', ['Ang', 'Kaam', 'Khaas baat'],
     [['Plasma membrane', 'Chunavi parda - aane-jaane ka niyam', 'Paudha cell me iske bahar cell wall bhi hoti hai'],
      ['Nucleus', 'Nirdesh kendra, DNA', 'Prokaryotic me nahi hota'],
      ['Mitochondria', 'Shwasan se ATP oorja', 'Apna DNA bhi rakhta hai'],
      ['Chloroplast', 'Photosynthesis (khana banana)', 'Sirf paudha cell me'],
      ['Lysosome', 'Pachan, safai', '"Suicide bag" - chot par phat kar cell tod deta hai'],
      ['Golgi body', 'Pack aur bhejna', 'Protein-fat ka post office'],
      ['Vacuole', 'Paani, bhandar', 'Paudha cell me bada, jantu me chhota']]),
    ('h2', '3. Paudha aur jantu cell - aur cell ka badlav'),
    ('p', 'Paudha cell aur jantu cell me teen saaf farak hain: paudha cell ke bahar mazboot cell '
          'wall hoti hai (iske karan paudhe seedhe khade rehte hain), paudha cell me plastids '
          'aur ek bada vacuole hota hai. Jantu cell me small vacuole aur centriole hote hain. '
          'Membrane sirf chunavi (selectively permeable) hai - paani osmosis se apne aap andar '
          'jaata hai. Isliye sukhi kishmish paani me rakhne par phool jaati hai aur namak-paani '
          'me rakhe aalu se paani nikal kar woh sikud jaata hai (plasmolysis). Cell badhta hai, '
          'aur bantta bhi hai: mitosis se ek cell se do same cell bante hain (badhne aur ghaav '
          'bharne ke liye), aur meiosis se char cell bante hain jinme chromosome aadhe hote hain '
          '(prajanan ke liye).'),
    ('tbl', ['Lakshan', 'Paudha cell', 'Jantu cell'],
     [['Cell wall', 'Hoti hai (cellulose ki)', 'Nahi hoti'],
      ['Plastids', 'Hote hain (chloroplast etc.)', 'Nahi hote'],
      ['Vacuole', 'Ek bada', 'Kai chhote'],
      ['Centriole', 'Nahi hota', 'Hota hai'],
      ['Aakar', 'Choukas, khada', 'Gol ya aniyamit']]),
    ('sol', 'Sawaal: Sukhi kishmish paani me daalne par phool jaati hai - kaise? Samjhao.',
     '(1) Sukhi kishmish me cheeni aur namak ki matra zyada rehti hai, paani kam; (2) bahar '
     'saaf paani hai yaani bahar paani ki matra zyada (adhik pandh); (3) plasma membrane '
     'chunavi hai - paani bahar se andar osmosis se ghusta hai; (4) andar paani bharne se cell '
     'phool jaate hain aur kishmish phooli dikhti hai; (5) ulta namak-paani me rakho to bahar '
     'paani ki matra kam hoti hai aur kishmish sikud jaati hai. Yahi osmosis hai - paani '
     'zyada se kam ki taraf jaata hai.'),
    ('warn', 'Galti: cell wall aur plasma membrane ko ek hi samajhna. Cell wall nirjiv (dead) '
             'hai aur sirf paudhe-bacteria me hoti hai; plasma membrane jivant hai aur sab '
             'cell me. Isi tarah yeh maan lena ki "cell chhoti hai to kaam kam hai" - RBC me '
             'nucleus nahi hota aur nerve cell bahut lamba hota hai, kyunki kaam ne aakar tay '
             'kiya hai.'),
    ('note', 'Yaad rakho: prokaryotic (bacteria, blue-green algae) me nucleus nahi hota - '
             'DNA seedha cytoplasm me hota hai; eukaryotic (paudha, jantu, fungi, protozoa) me '
             'nucleus hota hai. Mitochondria aur chloroplast apna thoda DNA rakhte hain, isliye '
             'unhe "cell ke andar chhote cell" kaha jaata hai.'),
    ('quiz', 'Cell ka power house kaunsa ang hai?', 'Mitochondria - yahan shwasan se ATP banti hai.'),
    ('quiz', 'Paudha cell me paani ka bada bhandar kaunsa?', 'Vacuole - paudha cell me ek bada vacuole.'),
    ('try', 'Kishmish ka osmosis test', 'Do gilas lo - ek me saaf paani, doosre me 2 chammach '
            'namak ka paani. Ek-ek sukhi kishmish dono me daalo aur 30 minute baad dekho. '
            'Kishmish ka aakar aur sakht (texture) likho aur batao - kis me osmosis hua? '
            'Nishkarsh apne shabdon me likho.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Cell theory ke teen bindu likho.', 'Sab jeev cellon se; cell jeevan ki ikai; naya cell purane cell se.'),
        ('Nucleus ka kaam kya hai?', 'Nirdesh dena - DNA/chromosome se poore sharir ka control.'),
        ('Mitochondria aur chloroplast me antar?', 'Mitochondria ATP oorja deta hai (sab cell me); chloroplast khana banata hai (sirf paudha cell me).'),
        ('Cell wall kiske cell me hoti hai?', 'Paudha, fungi aur bacteria me - jantu cell me nahi.'),
        ('Plasma membrane ko "chunavi" kyun kehte hain?', 'Yeh har cheez ko aane-jaane nahi deta; kuchh chun kar andar-bahar bhejta hai.'),
        ('Mitosis aur meiosis me ek farak?', 'Mitosis me 2 same cell; meiosis me 4 cell jinme chromosome aadhe hote hain.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('RBC gool kyun hota hai?', 'Taaki khoon ki nali me aasani se beh kar oxygen pahuncha sake.'),
        ('Lysosome ko suicide bag kyun kehte hain?', 'Chot par phat kar apne cell ke ang ko pacha deta hai.'),
        ('Prokaryotic cell ka ek udaharan?', 'Bacteria (aur blue-green algae).'),
        ('Cell ka aakar kya tay karta hai?', 'Uska kaam - nerve cell lamba, muscle cell khinchne wala.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 3: Tissues
# --------------------------------------------------------------------------
DEEP[(9, 'science', 'ch03-tissues')] = [
    ('h2', '1. Tissue kya hai - aur paudha tissue'),
    ('p', 'Ek jaise cellon ka samooh jo ek hi kaam karta hai, use tissue kehte hain. Paudhon '
          'me do bade prakar ke tissue hote hain - badhne wale (meristematic) aur pakke hue '
          '(permanent). Meristem sirf un jagah hota hai jahan paudha badhta hai: shirsh (apical) '
          'me oopar ki badhotri, paksh (lateral) me motai, aur antar-provart (intercalary) me '
          'ghaas-jaisi paudhon me patte ke niche. Permanent tissue do prakar ka hai - saral '
          '(simple): parenchyma (khana aur paani sambhalna), collenchyma (patte ka lachila '
          'support) aur sclerenchyma (mazboot nirjiv rakh); aur sanyukt (complex): xylem aur '
          'phloem, jo paani aur khana dho le jaate hain.'),
    ('tbl', ['Tissue', 'Kaam', 'Jagah'],
     [['Meristem (apical)', 'Oopar ki lambai badhna', 'Tana aur jad ki chhoti'],
      ['Parenchyma', 'Khana banana, bhandar karna', 'Patte, tana, fal ki guda'],
      ['Collenchyma', 'Lachila support', 'Patti aur naye tane'],
      ['Sclerenchyma', 'Mazbooti (nirjiv)', 'Nariyal ki khal, patte ki nas'],
      ['Xylem', 'Paani aur khanij oopar pahunchana', 'Jad se patte tak'],
      ['Phloem', 'Banaya khana har jagah bhejna', 'Patte se sab ang tak']]),
    ('h2', '2. Jantu tissue - chaar bade prakar'),
    ('p', 'Jantuon me char bade tissue hote hain. (1) Epithelial tissue: sharir aur angon ko '
          'dhakta hai, kuchh jagah avshoshan (absorption) aur sraav (secretion) karta hai - '
          'twacha, munh ki parat, aant ki lining. (2) Connective tissue: angon ko jodta aur '
          'sahara deta hai - areolar (jodne wala), adipose (charbi ka bhandar), bone (mazboot '
          'dhancha), cartilage (lachila jod), blood (taranhar - safed-pan), tendon (muscle ko '
          'haddi se jodta) aur ligament (haddi ko haddi se jodta). (3) Muscular tissue: '
          'khinchav se hilna - striated (ichchha se, pair-baazu), smooth (ichchha ke bina, pet '
          'aur aant me) aur cardiac (hriday ki deewar, bina thake chalta hai). (4) Nervous '
          'tissue: signal bhejna - neuron iska sabse chhota kaam karne wala hissa hai.'),
    ('tbl', ['Muscular tissue', 'Control', 'Kahan', 'Khaas baat'],
     [['Striated (rekhadar)', 'Hamari ichchha se', 'Baazu, pair, kore', 'Jaldi thakta hai, thekedar patti'],
      ['Smooth (chikna)', 'Ichchha ke bina', 'Pet, aant, rudhir nali', 'Dheere par thakta nahi'],
      ['Cardiac (hriday)', 'Ichchha ke bina', 'Sirf hriday', 'Saari umra bina ruke dhadakta hai']]),
    ('h2', '3. Tissue se ang tak - aur paudh-jantu antar'),
    ('p', 'Cell milkar tissue banate hain, tissue milkar ang (organ), ang milkar ang-tantra '
          '(organ system) aur ang-tantra milkar poora jeev. Paudhon me zyada tissue nirjiv '
          'hota hai (xylem ke nali, sclerenchyma) kyunki paudhe khade rehte hain aur unhe sirf '
          'support aur paani chahiye; jantuon me tissue zyada sakriya aur lachila hai. Khoon '
          'ek taranhar connective tissue hai - usme plasma (paani+safed) aur teen cell: RBC '
          '(oxygen), WBC (raksha) aur platelets (khoon jamaana). Ek hi kaam karne wale tissue '
          'ka samooh hi sharir ko chalata hai - jaise aant me epithelial (avshoshan), smooth '
          'muscle (harkat) aur connective (sahara) saath milkar kaam karte hain.'),
    ('tbl', ['Prakar', 'Kaam', 'Udaharan'],
     [['Epithelial', 'Dhakna, avshoshan, sraav', 'Twacha, aant ki parat, gland'],
      ['Connective', 'Jodna, sahara, bhandar', 'Haddi, cartilage, khoon, charbi'],
      ['Muscular', 'Khinchav se harkat', 'Striated, smooth, cardiac'],
      ['Nervous', 'Signal aur control', 'Mastishk, reedh ki haddi, neuron']]),
    ('sol', 'Sawaal: Xylem aur phloem ke kaam aur unke teen antar likho.',
     '(1) Xylem paani aur khanij jad se patte tak le jaata hai; phloem patte me bana khana '
     'poore paudhe tak pahunchata hai. (2) Xylem me sirf paani upar ki taraf chalta hai; '
     'phloem me khana upar aur niche dono taraf. (3) Xylem ke nali (trachea aur vessel) mazboot '
     'aur nirjiv hote hain; phloem me sieve tube jivant hote hain. (4) Xylem paudhe ko sahara '
     'bhi deta hai, phloem sirf bhejne ka kaam karta hai.'),
    ('warn', 'Galti: paudhon me maan lena ki tissue badhta nahi. Paudhe bhi badhte hain - '
             'meristem tissue se. Stambh ki motai sirf lateral meristem se badhti hai. Isi '
             'tarah ghayal paudha ghaav par naya tissue bana lete hain (callus) - yeh meristem '
             'ki hi karishma hai.'),
    ('note', 'Yaad rakho: sclerenchyma pakne par nirjiv ho jaata hai, par woh paudhe ko jhukne '
             'se bachata hai; cartilage lachila hai aur ise jodna aasan hai, haddi mazboot hai '
             'par todne par hi juri hai. Yeh do tissue shakti ka sabse achha udaharan hain.'),
    ('quiz', 'Xylem ka kaam kya hai?', 'Paani aur khanij jad se patte tak pahunchana.'),
    ('quiz', 'Striated muscle kis kaam me alag?', 'Yeh hamari ichchha se chalta hai - baazu-pair me.'),
    ('try', 'Mera tissue chart', 'Ek chart banao jisme chaar jantu tissue ke chitr aur ek-ek '
            'line ka kaam likho. Paudha ke xylem-phloem ka chitr bhi jodo. Class me chart lagao '
            'aur dekho - kis tissue ka chitr sabse zyada sahi label hua.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Tissue kise kehte hain?', 'Ek jaise cellon ka samooh jo ek hi kaam karta hai.'),
        ('Xylem aur phloem dono milkar kya banate hain?', 'Sanyukt (complex) paudha tissue - dho le jaane ko.'),
        ('Jantu tissue ke chaar prakar likho.', 'Epithelial, connective, muscular, nervous.'),
        ('Collenchyma ka kaam?', 'Patte aur naye tane ko lachila support dena.'),
        ('Khoon kaunse tissue ka udaharan hai?', 'Taranhar (fluid) connective tissue.'),
        ('Neuron kya hai?', 'Nervous tissue ka sabse chhota kaam karne wala hissa - signal bhejta hai.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Hriday ki deewar me kaunsa muscle hai?', 'Cardiac muscle - bina thake, ichchha ke bina.'),
        ('Adipose tissue kya karta hai?', 'Charbi bhandar, garmi aur chot se bachav.'),
        ('Tissue ka kram aage kaise chalta hai?', 'Cell - tissue - ang - ang-tantra - jeev.'),
        ('Paudhon me nirjiv tissue zyada kyun?', 'Unhe support aur paani chahiye; jantu zyada hilte hain isliye jivant lachila tissue rakhte hain.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 4: Motion
# --------------------------------------------------------------------------
DEEP[(9, 'science', 'ch04-motion')] = [
    ('h2', '1. Gati, doori aur visthapan'),
    ('p', 'Gati (motion) tab hoti hai jab cheez ka sthan samay ke saath badalta hai. Do cheezein '
          'alag samajhna zaroori hai: doori (distance) kitna chal chuki, aur visthapan '
          '(displacement) shuru se ant tak sidha antar. Ghar se school 400 m chal kar jaao aur '
          'wapas aa jao - doori 800 m hui par visthapan 0. Isliye doori scalar hai (sirf value) '
          'aur visthapan vector (value + disha). Cheez dhoomti bhi hai - gati ke saath disha bhi '
          'ghoomti hai. Samaanya (uniform) gati me barabar samay me barabar chal, vishama '
          '(non-uniform) me badalti chal.'),
    ('tbl', ['Rashi', 'Scalar / vector', 'SI unit'],
     [['Doori (distance)', 'Scalar', 'metre (m)'],
      ['Visthapan (displacement)', 'Vector', 'metre (m)'],
      ['Chaal (speed)', 'Scalar', 'm/s'],
      ['Veg (velocity)', 'Vector', 'm/s'],
      ['Tvaran (acceleration)', 'Vector', 'm/s2']]),
    ('h2', '2. Chaal, veg, tvaran aur gati ke samikaran'),
    ('p', 'Chaal = kul doori / kul samay. Veg = visthapan / samay (disha ke saath). Aussat '
          'chal me kul doori aur kul samay ka hi bhag dete hain - beech me kahan ruke the, woh '
          'hisab me nahi aata. Tvaran (acceleration) = veg me badlav / samay; agar veg ghat '
          'rahi hai to tvaran rinaatm (negative) hota hai, use mandan (retardation) kehte hain. '
          'Samaan tvaran ke teen samikaran yaad rakho: (1) v = u + at (2) s = ut + (1/2)at^2 '
          '(3) v^2 = u^2 + 2as. Yahan u = shuruaati veg, v = ant veg, a = tvaran, t = samay '
          'aur s = chal. Numerical me pehle diya hua likho, phir jo chahiye uska samikaran chuno.'),
    ('tbl', ['Samikaran', 'Kab lagta hai', 'Kya deta hai'],
     [['v = u + at', 'Jab samay aur tvaran diya ho', 'Ant veg'],
      ['s = ut + (1/2)at^2', 'Jab samay diya ho', 'Chal (doori)'],
      ['v^2 = u^2 + 2as', 'Jab samay na diya ho', 'Veg aur chal ka rishta'],
      ['Chaal = doori / samay', 'Roz ke sawaal', 'Aussat chaal']]),
    ('h2', '3. Graaf aur vrtti gati'),
    ('p', 'Graaf padhna seekho to poora adhyay aasan ho jaata hai. Samay-doori graaf ka dhalan '
          '(slope) chaal deta hai; samaanya chaal me yeh seedhi line hoti hai. Samay-veg graaf '
          'ka dhalan tvaran deta hai, aur graaf ke niche ka kshetrafal (area) chal (doori) deta '
          'hai. Ruka hua (stationary) cheez ki samay-doori line samay ke saath seedhi chalti '
          'hai - dhalan zero. Ab ek khaas gati: vrtti (circular) gati me cheez barabar samay me '
          'barabar chakkar lagati hai - chaal samaanya rehti hai par disha badalti hai, isliye '
          'yeh tvrit gati (accelerated motion) hai. Is tvaran ko abhikendriy (centripetal) '
          'tvaran kehte hain jo kendra ki taraf hota hai.'),
    ('tbl', ['Graaf', 'Dhalan (slope)', 'Kshetrafal (area)'],
     [['Samay - Doori', 'Chaal', 'Ka koi seedha matlab nahi'],
      ['Samay - Veg', 'Tvaran', 'Chal (doori)'],
      ['Samay - Tvaran', 'Tvaran me barabar badlav', 'Veg me badlav'],
      ['Samaanya chaal', 'Seedhi line, dhalan zero', 'Aayat (rectangle)']]),
    ('sol', 'Sawaal: Ek car 20 m/s ki chaal se chal rahi hai. Driver dhire karke 5 second me '
            'gadi rok deta hai. (a) Tvaran nikaalo (b) rukne se pehle kitni doori chali?',
     '(1) Diya hua: u = 20 m/s, v = 0 m/s, t = 5 s. (2) Samikaran: v = u + at se 0 = 20 + 5a, '
     'isliye a = -4 m/s2 (mandan 4 m/s2). (3) Chal nikalne ke liye s = ut + (1/2)at^2 = '
     '(20 x 5) + (1/2)(-4)(25) = 100 - 50 = 50 m. (4) Jaanch karo: v^2 = u^2 + 2as se '
     '0 = 400 + 2(-4)s, isliye s = 50 m - jawab milta hai. (5) Kahani ka matlab: gadi 50 m me '
     'ruki aur tvaran rinaatm tha kyunki chaal ghut rahi thi.'),
    ('warn', 'Galti: doori aur visthapan ko ek hi maan lena. Mela ghoom kar wapas aa gaye to '
             'doori bahut par visthapan zero - dono alag hai. Aur numerical me unit ka dhyaan '
             'rakho: km/h ko m/s me badalna ho to 5/18 se guna karo, aur samay ko second me '
             'likho, warna jawab galat aayega.'),
    ('note', 'Yaad rakho: 1 km/h = 5/18 m/s (aur 1 m/s = 18/5 km/h). Samaanya vrtti gati me '
             'chaal badalti nahi, phir bhi tvaran hota hai kyunki disha badalti hai. Samay-veg '
             'graaf ke niche ka area doori deta hai - isi liye graaf ko chhote aayat me baanto.'),
    ('quiz', 'Tvaran ka SI unit?', 'metre per second squared (m/s2).'),
    ('quiz', 'Visthapan kab zero ho sakta hai?', 'Jab cheez wapas shuru ki jagah aa jaaye.'),
    ('try', 'Meri daud ka data', 'School ke 50 m track par apni daud ka samay naapo (do dost - '
            'ek time-keeper). Chaal = 50 m / samay. Teen baar dohrao, ausat chaal nikalo aur '
            'samay-doori graaf banao. Apni chaal m/s aur km/h dono me likho.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Doori aur visthapan me do farak likho.', 'Doori kul chal (scalar); visthapan sidha antar (vector).'),
        ('Samaanya tvaran ke teen samikaran likho.', 'v = u + at; s = ut + (1/2)at^2; v^2 = u^2 + 2as.'),
        ('Chaal aur veg me kya antar hai?', 'Chaal scalar hai; veg vector hai - disha ke saath.'),
        ('Mandan kya hai?', 'Rinaatm tvaran - jab veg ghat rahi ho.'),
        ('Samay-veg graaf ka area kya deta hai?', 'Chal (doori) deta hai.'),
        ('Vrtti gati tvrit gati kyun hai?', 'Chaal constant rehti hai par disha badalti rehti hai, isliye tvaran hota hai.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('36 km/h ko m/s me badlo.', '36 x 5/18 = 10 m/s.'),
        ('Ek bus 5 s me 0 se 20 m/s ki chaal pakde - tvaran?', '(20 - 0)/5 = 4 m/s2.'),
        ('Samay-doori graaf me rukne ka matlab?', 'Line samay ke saath seedhi, dhalan zero.'),
        ('Centripetal tvaran kis taraf hota hai?', 'Kendra ki taraf.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 5: Mixtures and Pure Substances
# --------------------------------------------------------------------------
DEEP[(9, 'science', 'ch05-mixtures')] = [
    ('h2', '1. Shudh padarth aur mishran'),
    ('p', 'Shudh padarth (pure substance) me ek hi prakar ke kan hote hain - woh element ya '
          'compound hota hai. Mishran (mixture) me do ya zyada padarth bina rasayanik bandhan '
          'ke mil jaate hain. Hawa ek mishran hai (oxygen + nitrogen + argon...), jabki paani '
          'ek compound hai jisme hydrogen aur oxygen ka mass anupat hamesha 1:8 rehta hai. '
          'Mishran do prakar ke hote hain - samaivisham (homogeneous) me poore drav me ek jaisi '
          'sangh rachana hoti hai (namak-paani, hawa), aur visham (heterogeneous) me hisse alag '
          'dikhte hain (mitti-paani, salad). Mishran ko bina rasayanik abhikriya se hi alag '
          'karna aasan hai; compound ko todne ke liye abhikriya chahiye.'),
    ('tbl', ['Aadhar', 'Shudh padarth', 'Mishran'],
     [['Banaavat', 'Ek hi prakar ke kan', 'Do ya zyada padarth'],
      ['Ghatak', 'Element ya compound', 'Element + element ya compound bhi'],
      ['Galti', 'Bina abhikriya se alag nahi', 'Bhauteek tarike se afalag'],
      ['Galti ka guna', 'Hamesha ek jaisi', 'Badalta rahta hai'],
      ['Udaharan', 'Paani, loha, namak', 'Hawa, dudh, namak-paani']]),
    ('h2', '2. Vilayan, kolloid aur nilamban'),
    ('p', 'Vilayan (solution) ek samaivisham mishran hai: usme vilayak (solute) dravak '
          '(solvent) me ghul jaata hai, uske kan aankh se dikhte nahi aur woh roshni ki kirn '
          'ko nahi bikharthe. Vilayan kam-sandrat (dilute) ya adhik-sandrat (concentrated) ho '
          'sakta hai; santuapt (saturated) me aage nahi ghulta, aur atisantuapt (supersaturated) '
          'me garam karke zyada ghulaya gaya hota hai. Kolloid ke kan bade hote hain (1 se 1000 '
          'nm) - unse roshni ka rasta dikhta hai (Tyndall prabhav), jaise sun ki kirn me dhuaan. '
          'Nilamban (suspension) ke kan sabse bade hote hain - woh beithe hain aur filter paper '
          'par ruk jaate hain. Dudh, makkhan, dhuaan aur rubber ka latex kolloid ke udaharan hain.'),
    ('tbl', ['Prakar', 'Kan ka aakar', 'Tyndall prabhav', 'Udaharan'],
     [['Vilayan', '1 nm se chhota', 'Nahi', 'Namak-paani, cheeni-paani'],
      ['Kolloid', '1 - 1000 nm', 'Haan', 'Dudh, ande ka safed, dhuaan'],
      ['Nilamban', '1000 nm se bada', 'Haan (kan dikhte bhi)', 'Mitti-paani, chalk-paani']]),
    ('h2', '3. Mishran alag karne ke tareeke'),
    ('p', 'Alag karne ka tarika is baat par nirbhar karta hai ki mishran ke ghatak me kya '
          'antar hai - kan ka aakar, ghulanshilta, kvathankan (boiling point) ya chumbkiyata. '
          'Haath se chunna (handpicking) - patthar-chawal; chhalni (sieving) - aata-chokar; '
          'nishpavn (winnowing) - bhoosa-dhan; avsheshan (filtration) - nilamban se theos; '
          'vapnan (evaporation) - namak-paani se namak; sphatikikaran (crystallisation) - shudh '
          'kachchan; sambhav (sedimentation/decatation) - geela-chikna paani; utpadan '
          '(distillation) - alag kvathankan ke drav (paani-alcohol); pralai (sublimation) - '
          'naphthalene, camphor; aur unmad ki sahayta se ranjit padarthon ko alag karna '
          '(chromatography) - syahi, rang.'),
    ('tbl', ['Tarika', 'Kis liye', 'Udaharan'],
     [['Avsheshan (filtration)', 'Theos ko drav se alag', 'Chai chhan-na, chalk-paani'],
      ['Vapnan', 'Ghule theos ko paani se', 'Namak-paani se namak'],
      ['Utpadan', 'Do drav - alag kvathankan', 'Paani aur alcohol, kachche tel ke hisse'],
      ['Sublimation', 'Seedha gas ban-ne wale theos', 'Camphor, naphthalene balls'],
      ['Chromatography', 'Rang (dyes) alag karna', 'Ink ke rang kaagaz par chadhna'],
      ['Magnet', 'Chumbak wale se', 'Loha-chook se lohe ka bhura']]),
    ('sol', 'Sawaal: Samudra ke paani se saaf aur shudh namak kaise banoge? Panch kadam likho.',
     '(1) Samudra ka paani ek bade anokhe (shallow) tank me lo aur dhoop me rakho; (2) dhoop se '
     'paani bhaap banta hai aur namak peeche bacha rehta hai (vapnan); (3) tank ke tal me '
     'bache namak aur raet ko halke paani me ghulao aur chhan lo (avsheshan); (4) chhane hue '
     'namak-paani ko phir se dhoop me sookho - ab namak milta hai; (5) sabse shudh namak '
     'chahiye to dohrao (sphatikikaran) - ghrann ban kar tumhe shudh kachchan (namak ke crystal) '
     'milega. Yahi samudra se namak banane ka kaam hai.'),
    ('warn', 'Galti: yeh maan lena ki "filter paper sab kuchh alag kar deta hai". Ghule hue '
             'padarth (namak, cheeni) filter paper ke chhote chhidron se nikal jaate hain - '
             'avsheshan sirf avilet (insoluble) theos ko rokta hai. Ghule theos ke liye vapnan '
             'ya sphatikikaran chahiye. Isi tarah Tyndall prabhav se vilayan aur kolloid me '
             'faisla hota hai - yeh pehchan ka aasan test hai.'),
    ('note', 'Yaad rakho: khushi se bhaap ud jaye par namak nahi - isi liye vipnan se namak '
             'milta hai; aur jale hue tel me paani ka kvathankan alag hone se aag tez hoti hai. '
             'Chromatography ka asli naam "rang likhna" hai - ek boond kali syahi bhi do-teen '
             'rang dikha deti hai.'),
    ('quiz', 'Kolloid ka pehchan test kaunsa hai?', 'Tyndall prabhav - roshni ka rasta dikhta hai.'),
    ('quiz', 'Namak-paani se namak nikalne ka tarika?', 'Vapnan (evaporation) - paani bhaap ban jaata hai.'),
    ('try', 'Chromatography ka jaadu', 'Ek kaagaz ki patti lo aur ek boond (kaale ya bhure) '
            'inkh ki patti me 2 cm oopar lagao. Patti ka neeche wala sira thode paani me rakho '
            '(inkh paani me nahi doobna chahiye). 15 minute baad dekho - kitne rang alag dikhe? '
            'Chitr banao aur likho: inkh ek mishran kyun hai?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Shudh padarth aur mishran me teen farak likho.', 'Banaavat alag; ghatak alag; alag karne ka tarika alag.'),
        ('Vilayan, kolloid aur nilamban ke kan ka aakar likho.', 'Vilayan 1 nm se chhota; kolloid 1-1000 nm; nilamban 1000 nm se bada.'),
        ('Tyndall prabhav kya hai?', 'Kolloid ke kan roshni ko bikharte hain - raasta dikhta hai.'),
        ('Utpadan aur chhanna me kya farak?', 'Utpadan do dravo ke kvathankan se; chhanna avilet theos ke liye.'),
        ('Dudh kis prakar ka mishran hai?', 'Kolloid (taranhar, Tyndall dikhata hai) - pani me charbi aur protein.'),
        ('Sphatikikaran kya deta hai?', 'Shudh ghrann (crystals) - jaise namak ya alum.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Alloy kaisa mishran hai?', 'Samaivisham theos mishran (solid solution) - pital, chumani.'),
        ('Sublimation se do theos alag karne ka udaharan?', 'Camphor + namak - camphor bhaap ban kar alag ho jaata hai.'),
        ('Kaun si mishran se lohe ko magnet se alag karenge?', 'Loha + raet (chumbak wala theos) - bhauteek tarika.'),
        ('Atisantuapt vilayan kya hai?', 'Garam karke zyada ghula diya gaya; thanda hone par crystal bankar alag ho jaata hai.'),
    ]),
]

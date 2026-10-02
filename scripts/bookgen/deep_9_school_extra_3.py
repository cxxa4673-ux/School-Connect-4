#!/usr/bin/env python3
"""
deep_9_school_extra_3.py - Class 9 school-extra units 13-18 aur revision (ch13-ch18, ch91).

Health & Physical Education: fitness aur training, poshan aur lifestyle bimariyan,
prathmik chikitsa (first aid), mansik swasthya, team games ke niyam, adventure
aur recreation - aur aakhir me poore book ka revision sheet.
Hinglish depth style.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 13: Fitness and Training
# --------------------------------------------------------------------------
DEEP[(9, 'school-extra', 'ch13-pe-fitness-training')] = [
    ('h2', '1. Fitness ke paanch component'),
    ('p', 'Fitness sirf "dubla ya mota" hone ka naam nahi hai. Iske paanch mukhya component '
          'hote hain: shakti (strength - kuch uthaana, dhakka dena), sahan-shakti (endurance - '
          'der tak daudna), loch (flexibility - ang ka mudna), gati (speed - tezi se daudna) '
          'aur tala-mel (coordination/balance - haath-pair ka saath). Ek accha khiladi inme se '
          'kaiya mein aage hota hai: kushti wale ki strength, khiladi ki speed aur yog karne '
          'wale ki flexibility.'),
    ('tbl', ['Component', 'Matlab', 'Test', 'Sudhaar'],
     [['Strength', 'Shakti', 'Push-up, sit-up', 'Bodyweight abhyas, danda-baithak'],
      ['Endurance', 'Der tak tikna', '800 m daud, 12 min run', 'Roz daud, cycling'],
      ['Flexibility', 'Loch', 'Sit and reach', 'Yog, stretching'],
      ['Speed', 'Gati', '50 m sprint', 'Sprint, ladder drill'],
      ['Coordination', 'Tala-mel', 'Shuttle run', 'Zig-zag, ball drill']]),
    ('h2', '2. Training ke niyam - overload, progression, recovery'),
    ('p', 'Sharir aaram se zyada kaam karta hai to thoda mazboot hota hai - isi ko overload kehte '
          'hain. Lekin ek dam bhaari bojh uthana galti hai: har hafte thoda-thoda badhao, yeh '
          'progression hai. Aur sabse zaroori - recovery: abhyas ke baad sharir train hota hai, '
          'aur usko 24-48 ghante chahiye. Bina aaram ke sirf thakavat badhti hai, taakat nahi.'),
    ('p', 'Har training session ke teen hisse hote hain: warm-up (5-10 minute - halki daud aur '
          'stretching, jisse ang ke liye garam aur chot ka khatra kam), mukhya abhyas, aur '
          'cool-down (halki daud aur stretching, jisse dil ki dhadkan dheere hoti hai aur '
          'dard kam hota hai). Warm-up chhodna sportsperson me sabse badi galti hai.'),
    ('sol', 'Sawaal: Ek student 100 metre 15 second me daudta hai, aur 3 mahine me 13.5 second '
            'karna chahta hai. Plan banao.', '(1) Lakshya SMART banao: 90 din, 6 din abhyas, '
            '50 metre sprint ka samay. (2) Hafte 1-2: roz warm-up, 5 x 50 m sprint, beech me '
            'poora aaram - speed ke liye aaram zaroori hai. (3) Hafte 3-6: 6 x 50 m, aur ek din '
            'bodyweight strength (squat, lunges, push-up). (4) Hafte 7-10: 3 x 100 m time '
            'naapo. (5) Har hafte ek din poora aaram (recovery day) - bina uske speed nahi '
            'badhta. (6) Khaana: protein (dal, andaa, chana) + energy ke liye complex carb '
            '(roti, oats), 8-10 glass paani, 8 ghante neend. (7) Aakhir me - har 2 hafte par '
            'record likho, khud dekho ki badlav aaraha hai.'),
    ('warn', 'Galti: bina warm-up seedha sprint ya bhaari vajan - muscle khinch jaati hai. '
             'Doosri galti: roz ek hi abhyas karna aur aaram na dena - thakavat badhti hai, '
             'performance girta hai. Teesri galti: sirf protein powder par bharosa; poora '
             'khaana (anaj, dal, sabzi, doodh) hi asli fuel hai.'),
    ('note', 'Yaad rakho: BMI = vajan (kg) / [lambaai (m)]^2. Aaram ki dhadkan (resting pulse) '
          'acchi fitness ka nishaan hai: jitna kam, utna achha. Aur teesra niyam - warm-up, '
          'abhyas, cool-down, teenon zaroori.'),
    ('quiz', 'Flexibility naapne ka ek test?', 'Sit and reach.'),
    ('quiz', 'Overload aur progression me farak bataao.', 'Overload = thoda zyada kaam dena; '
             'progression = dheere-dheere badhaana.'),
    ('try', 'Mera fitness card', 'Apna BMI nikalo, 5 component me se kisi do ka test karo (sprint '
            'ka samay, push-up ginti, sit and reach), aur 4 hafte ka sudhaar plan likho.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Fitness ke paanch component likho.', 'Strength, endurance, flexibility, speed, '
         'coordination.'),
        ('Warm-up aur cool-down me farak batao.', 'Warm-up pehle (ang garam, chot se bachav); '
         'cool-down baad me (dil aur muscle shaant).'),
        ('Overload ka matlab kya hai?', 'Sharir ki aadat se thoda zyada kaam - isse sudhaar '
         'aata hai.'),
        ('Recovery kyun zaroori hai?', 'Abhyas ke baad hi sharir mazboot hota hai - 24-48 '
         'ghante aaram chahiye.'),
        ('BMI ka formula likho.', 'Vajan (kg) / lambaai (m) x lambaai (m).'),
        ('Endurance badhane ka ek tarika?', 'Roz 12 minute ki halki daud ya cycling.'),
        ('Training me protein ka kaam kya hai?', 'Muscle ki marammat aur growth - dal, andaa, '
         'doodh, chana.'),
        ('Sprint me aaram kyun zaroori hai?', 'Gati ke liye muscle ko har run ke beech poora '
         'aaram chahiye.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 14: Health - Nutrition and Lifestyle Diseases
# --------------------------------------------------------------------------
DEEP[(9, 'school-extra', 'ch14-health-nutrition-lifestyle')] = [
    ('h2', '1. Poshan ke bunte - macro aur micro nutrient'),
    ('p', 'Khaane me do tarah ke nutrient hote hain. Macro nutrient woh hain jinhe body badi '
          'matra me chahti hai: carbohydrate (energy - roti, chawal), protein (banawat aur '
          'marammat - dal, andaa, chana), aur fat (energy ka bhandaar - ghee, tel, mungfali). '
          'Micro nutrient kam matra me chahiye, lekin unke bina kaam nahi chalta: vitamin '
          '(phhal, sabzi) aur khanij (doodh-dahi me calcium, dal-bhaji me iron).'),
    ('p', 'Santulit thali ka aasan naap: aadha hissa sabzi-phhal, chauthai anaj (roti/chawal), '
          'aur chauthai protein (dal, chana, andaa, dahi). Iske saath ek glass doodh aur 8-10 '
          'glass paani - bas poori thali tayyar. Fiber (chokar wala anaj, salad, chhilke wali '
          'sabzi) pet saaf rakhti hai aur ' + 'sugar ko dheere chadhaati hai.'),
    ('tbl', ['Nutrient', 'Kaam', 'Kahan milega'],
     [['Carbohydrate', 'Turant energy', 'Roti, chawal, alu, oats'],
      ['Protein', 'Ang banawat aur marammat', 'Dal, chana, andaa, murgi, paneer'],
      ['Fat', 'Energy bhandaar, vitamin ghulna', 'Ghee, tel, mungfali, badam'],
      ['Vitamin', 'Bimari se bachav', 'Gajar, santra, palak, amla'],
      ['Khanij (iron, calcium)', 'Khoon aur haddi', 'Palak, gud, doodh, til'],
      ['Fiber + paani', 'Pachan aur safai', 'Salad, chhilke wali sabzi, 8 glass paani']]),
    ('h2', '2. Lifestyle bimariyan aur jaanch'),
    ('p', 'Lifestyle diseases woh hain jo hamari aadat se aati hain, kisi keede se nahi: motapa '
          '(obesity), madhumeh (diabetes), uchch raktachaap (hypertension) aur dil ki bimari. '
          'Kaaran lagbhag ek hi hain - zyada tel-chini-ghee wala khaana, bina vyayam baithna, '
          'neend kam hona aur stress. Inme se koi bhi bimari ek din me nahi aati; saalon tak '
          'aadat banti hai.'),
    ('p', 'Bachav ka tarika: chini aur samose-jalebi par lagaam, roz 30-40 minute chalna-daudna, '
          'neend 8 ghante, aur regular jaanch (screening) - blood sugar, BP aur wajan. Jaanch ka '
          'faayda yahi hai ki bimari lakshan dikhne se pehle pakdi jaati hai. Ghar me kisi ko '
          'diabetes ho to apna sugar saal me ek baar zaroor jaancho.'),
    ('sol', 'Sawaal: Ek student subah bhookha school jaata hai, dopahar me sirf samosa aur kold '
            'drink leta hai, aur raat 1 baje tak phone chalata hai. Uski sehat ka kya hoga aur '
            'sudhaar kaise?', '(1) Samasya saaf hai: subah khali pet (energy nahi), dopahar '
            'tel-chini (turant energy par poshan nahi), raat ko neend kam. (2) Subah: dahi-poha, '
            'ya paratha + doodh - bhookh aur dhyan dono sudhrenge. (3) Dopahar: roti-sabzi-dal '
            'ya chawal-dal-sabzi; samosa chhod do. (4) Sandhya: bhuni chana + phhal - pet bhi '
            'rahega aur tel bhi nahi. (5) Raat 10 baje phone door, 8 ghante neend. (6) Roz 30 '
            'minute khel ya chalna. (7) 3 mahine baad wazan, kamar ka naap aur khud ki '
            'urjaa-jaanch - farak saaf dikhega.'),
    ('warn', 'Galti: "mota hona matlab sehatmand" ya "patla hona matlab kamzor" maan lena - '
             'asli naap thali ka santulan aur fitness hai. Doosri galti: thak kar ek din bharpur '
             'khaana aur phir bhookh ki dawa se sudhaarna. Teesri galti: 5 ghante neend ko '
             'shaana-pan samajhna - isse wajan aur mood dono bigadte hain.'),
    ('note', 'Yaad rakho: thali ka niyam - aadha sabzi-phal, chauthai anaj, chauthai protein. '
             'Jaanch (screening) se bimari pehle pakdi jaati hai - isliye saal me ek baar sugar, '
             'BP aur wajan jaancho.'),
    ('quiz', 'Macro aur micro nutrient me farak bataao.', 'Macro badi matra me (carb, protein, '
             'fat); micro chhoti matra me (vitamin, khanij).'),
    ('quiz', 'Fiber ka ek faayda?', 'Pachan saaf rakhti hai aur sugar dheere chadhaati hai.'),
    ('try', 'Diet plan', 'Apna 1 din ka santulit diet plan likho - subah, dopahar, sandhya, '
            'raat. Neeche likho ki aaj kya khaaya aur kya chhodna hai (jaise cold drink).'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Macro nutrient ke teen naam likho.', 'Carbohydrate, protein, fat.'),
        ('Santulit thali ka naap likho.', 'Aadha sabzi-phal, chauthai anaj, chauthai protein.'),
        ('Vitamin ka kaam kya hai?', 'Bimari se bachav aur sharir ki suraksha.'),
        ('Iron ki kami se kya hota hai?', 'Khoon ki kami (anaemia) - thakan aur kamzori.'),
        ('Lifestyle bimari ke chaar naam likho.', 'Obesity, diabetes, hypertension, dil ki '
         'bimari.'),
        ('Diabetes se bachav ke do tarike?', 'Chini kam, roz vyayam, vazan santulit.'),
        ('Screening ka faayda likho.', 'Bimari lakshan dikhne se pehle pakdi jaati hai.'),
        ('Paani kitna peena chahiye aur kyun?', '8-10 glass - pachan, shareer ka taapmaan aur '
         'kamzori se bachav.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 15: Health - First Aid and Emergency Care
# --------------------------------------------------------------------------
DEEP[(9, 'school-extra', 'ch15-health-first-aid')] = [
    ('h2', '1. First aid ke teen P aur CPR'),
    ('p', 'Prathmik chikitsa (first aid) woh turant madad hai jo doctor ke aane se pehle kisi '
          'prashikshit vyakti se milti hai. Iske teen maksad hain - teen P: Preserve life (jaan '
          'bachaao), Prevent injury (chot badhne se roko), Promote recovery (jaldi sudhaar). '
          'First aid ka pehla kadam hamesha yahi hota hai: jagah surakshit karo, phir mareez '
          'ko dekho, phir madad bulao (108/112 ambulance).'),
    ('p', 'CPR (Cardiopulmonary Resuscitation) aise vyakti ke liye hai jo saans nahi le raha aur '
          'jiska dil ruk gaya ho. Uske seena ke beech me dono haath rakhkar tez aur gehra dabao '
          '(seena 5-6 cm andar jaaye, lagbhag 100-120 dabao har minute). Agar prashikshan ho to '
          '30 dabao ke baad 2 baar artificial saans do; warna sirf dabao chalate raho jab tak '
          'madad na pahunche. CPR sirf prashikshit vyakti ko dena chahiye.'),
    ('tbl', ['Sthiti', 'Turant kya karo', 'Kya nahi karna'],
     [['Behoshi', 'Lita kar pair uthao, hawa kholo, 108 par call', 'Pani na pilao'],
      ['Saans rukna', 'CPR - tez, gehra dabao', 'Bina prashikshan CPR na karo'],
      ['Chot/moch', 'RICE - aaram, barf, patti, uthana', 'Chot par garam paani nahi'],
      ['Jalan (burn)', 'Thanda paani 15-20 min, saaf dhakna', 'Barf ya toothpaste nahi'],
      ['Kata (saanp)', 'Ang ko hilaao mat, saaf patti, hospital', 'Chira lagana ya muh na lagana'],
      ['Nakseer/katna', 'Seedha dabao, 5-10 min, aage jhukao', 'Sir peechhe na jhukao']]),
    ('h2', '2. RICE aur khaas soorat haal'),
    ('p', 'Khelte waqt kabhi ang mud jaata hai. Us waqt RICE kaam aata hai: Rest (aaram - ang '
          'na hilao), Ice (barf 15 minute ke liye, kapde me lapet kar), Compression (halki '
          'patti - sujan kam), Elevation (ang ko dil se upar rakho). Garam paani ya maalish '
          'pehle 48 ghante me bilkul nahi - sujan badh jaati hai.'),
    ('p', 'Kuch khaas soorat haal me samay hi jaan hai: saans rukna, dil rukna, bahut khoon '
          'behna, aag se jalan aur saanp ka katna. Inmein ek minute bhi nahi bigaadna - turant '
          '108/112 par call karo aur jagah khaali karo. Aur yaad rakho: kisi ki chot ka photo '
          'social media par daalna ya taaksi lagaana madad nahi hai; usse pehle madad pahunchao.'),
    ('sol', 'Sawaal: Khel ke maidan me ek dost giro aur uski taang mud gayi, turant sujan aane '
            'lagi. Tum kya karoge?', '(1) Uska ang hilao mat - aaram karne do. (2) Turant '
            'teacher/coach ko bulao aur 108 par call karo agar woh bahut dard me ho. (3) Kapde '
            'me lapet kar barf/halka thanda 15 minute ke liye lagao. (4) Halki patti (crepe '
            'bandage) se sujan par dabaao, lekin itni kas ke nahi ki khoon ruke. (5) Taang ko '
            'takiyon par dil se upar rakho. (6) 48 ghante me bilkul maalish aur garam paani '
            'nahi. (7) Doctor ko dikhao - fracture hai ya nahi, yeh X-ray se hi pata chalta '
            'hai.'),
    ('warn', 'Galti: Jale hue ang par barf, toothpaste ya tel lagana - yeh chot badha deta hai; '
             'sirf thanda paani. Doosri galti: saanp katne wale ko saans dilana ya kaat ke nikalna '
             '- zeher tez phailta hai; ang seedha aur shaant rakho. Teesri galti: bina prashikshan '
             'CPR karna.'),
    ('note', 'Yaad rakho: teen P - Preserve life, Prevent injury, Promote recovery. RICE - Rest, '
          'Ice, Compression, Elevation. Emergency number 108 (ambulance), 112 (sabhi aapadaayen), '
          '102 (maaein aur shishu).'),
    ('quiz', 'RICE ke chaar shabd likho.', 'Rest, Ice, Compression, Elevation.'),
    ('quiz', 'First aid ka pehla kadam kya hai?', 'Jagah surakshit karo, phir mareez ko dekho, '
             'phir madad bulao.'),
    ('try', 'First aid kit', 'Apne ghar ya school ke liye 12 cheezon ki first aid kit banao - '
            'list likho aur ek dabba sajaao (patti, cotton, antiseptic, bandage, scissors, '
            'thermometer...).'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('First aid ke teen P likho.', 'Preserve life, Prevent injury, Promote recovery.'),
        ('CPR kab dete hain?', 'Jab saans ruk jaaye aur dil dhadakna band ho - prashikshit '
         'vyakti ke saath.'),
        ('RICE ka poora naam likho.', 'Rest, Ice, Compression, Elevation.'),
        ('Jale hue ang par pehla kaam kya hai?', 'Thanda paani 15-20 minute, phir saaf kapde se '
         'dhak do.'),
        ('Barf ko seedha chot par kyun nahi lagate?', 'Ang jal jaata hai - kapde me lapet kar '
         'lagao, 15 minute tak.'),
        ('Saanp katne par kya nahi karna chahiye?', 'Kaata hua ang hilana, chira lagana, zeher '
         'muh se nikalna.'),
        ('Emergency number likho.', '108 ambulance, 112 (sabhi), 102 (maaein aur shishu).'),
        ('Nakseer (nose bleeding) me kya karte hain?', 'Aage jhuk kar naak ka naram hissa 5-10 '
         'minute dabao.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 16: Health - Mental Health and Stress Management
# --------------------------------------------------------------------------
DEEP[(9, 'school-extra', 'ch16-health-mental-stress')] = [
    ('h2', '1. Mansik swasthya - bhaavna aur soch ka santulan'),
    ('p', 'Mansik swasthya ka matlab hai - apni bhaavnaon ko samajhna, unhe sahi tarah se bahar '
          'laana, aur mushkil me bhi kaam kar paana. Iska matlab "hamesha khush rehna" nahi hai; '
          'dukh, dar aur gussa bhi swasth mann ka hissa hain. Swasth mann ki nishani yahi hai ki '
          'woh bhaavnaon ko dabata nahi, balki unhe pehchaankar baat karta hai.'),
    ('p', 'Stress sharir ka javaab hai jab kaam zyada aur samay kam lagta hai. Thoda stress '
          'achha hai - exam se pehle padhne ki pushti deta hai. Lekin lamba stress neend, '
          'bhookh, dhyan aur yaad par asar daalta hai. Iske aam kaaran school me hain: pariksha '
          'ka dar, apeksha (khud ki aur ghar ki), social media par tulna, aur dost-ban'
          'gye-sabka rishta.'),
    ('tbl', ['Kaaran', 'Shanaakht (sign)', 'Upay'],
     [['Pariksha', 'Ghabrahat, neend na aana', 'Sahi time-table, chhote lakshya'],
      ['Apeksha', 'Har waqt "kam pad raha hoon" lagna', 'Khud se tulna band, tithi set karo'],
      ['Social media', 'Mood bigadna, tulna', 'Screen time kam, feed saaf karo'],
      ['Dost/rishta', 'Chidchidapan, mann bhaari', 'Baat karo - dost, teacher, maa-papa'],
      ['Sharirik thakavat', 'Sar dard, bhookh badalna', 'Neend 8 ghante, vyayam, paani']]),
    ('h2', '2. Tareeke jo turant kaam aate hain'),
    ('p', 'Deep breathing (4-7-8): 4 ginti me saans lo, 7 ginti rok lo, 8 ginti me chhodo - '
          '5 baar. Isse dil ki dhadkan dheere hoti hai aur dimaag shaant. Iske saath: roz 30 '
          'minute vyayam ya khel, journaling (raat ko 3 line - aaj kya achha hua, kya bura, '
          'kya kal karunga), aur sangeet ya drawing jaise shauk. Jo cheez kaam karti hai, use '
          'roz karo - ek din ke mood se nahi, aadat se farak padta hai.'),
    ('p', 'Sabse badi dawa baat karna hai. Mann bhaari lage to kisi ek vyakti ko pakka banao: '
          'maa-papa, teacher, dost ya school counsellor. Agar 2 hafte se zyada udaasi, bhookh-'
          'neend me badlav, aur "kuch nahi kar sakta" jaisi soch rahe, ya khud ko nuksaan '
          'pahunchane ka khyaal aaye - to turant badon ko batao aur doctor/counsellor se milo. '
          'Ye kamzori nahi hai, ilaaj hai.'),
    ('sol', 'Sawaal: Exam se 5 din pehle ek student padhai me dhyan nahi laga pa raha, neend '
            'bhi nahi aa rahi. Uske 5 din ka plan banao.', '(1) Panik ki jagah poora syllabus '
            'likho aur 3 hisson me baanto - jo aata hai (dohrao), jo aadha aata hai (padho), jo '
            'nahi aata (sirf board wale sawal). (2) Har din 4 sits: 45 minute padhai + 10 '
            'minute aaram - phone doosre kamre me. (3) Raat 10:30 baje screen band, 15 minute '
            '4-7-8 saans aur kal ka plan likho. (4) Subah 20 minute halki daud ya stretching. '
            '(5) Roz 2 baje poora khaana aur 4 baje ek phhal. (6) Ek din pehle sirf dohraayi '
            'aur so jao. (7) Har din shaam ko 5 minute kisi se baat - ghar me ya dost se.'),
    ('warn', 'Galti: udaasi ko "nasamajhi" samajhkar chhupa lena - isse cheez gahri hoti hai. '
             'Doosri galti: stress me ghanton reels dekhna - isse neend aur dhyan dono tootte '
             'hain. Teesri galti: doosron ki neend-padhai se tulna karna; tumhari raftaar '
             'tumhari hai.'),
    ('note', 'Yaad rakho: 4-7-8 saans, roz 30 minute khel, 8 ghante neend, aur baat karna. '
             'Counsellor ya teacher se milna bahaduri ka kaam hai. Koi bhi mushkil akeli nahi '
             'lagti jab koi sunta hai.'),
    ('quiz', '4-7-8 ka matlab kya hai?', '4 ginti me saans lo, 7 rok do, 8 me chhodo - 5 baar.'),
    ('quiz', 'Stress ka ek achha pehlu kya hai?', 'Thoda stress kaam ke liye pushti deta hai - '
             'par lamba stress nuksaan karta hai.'),
    ('try', 'Mood journal', '5 din tak raat ko 3 line likho: aaj kya achha hua, kya mood bigaada, '
            'kal kya karunga. Last din dekho ki pattern kya nikla.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Mansik swasthya kya hai - ek line me?', 'Bhaavnaon ko samajhna, sambhalna aur sahi '
         'tarah bahar laana.'),
        ('Stress ke do kaaran aur do upay likho.', 'Pariksha aur social media; time-table aur '
         'screen time kam.'),
        ('Deep breathing kaise karte hain?', '4-7-8 ginti ke saath, 5 baar - dhadkan dheere '
         'hoti hai.'),
        ('Journaling se kya hota hai?', 'Mann ki baat likhne se bhaav saaf hote hain aur kal ka '
         'plan saaf dikhta hai.'),
        ('Kis-se baat karni chahiye?', 'Maa-papa, teacher, dost ya school counsellor - kisi ek '
         'ko pakka banao.'),
        ('Depression ke do lakshan likho.', '2 hafte se zyada udaasi; bhookh-neend me badlav.'),
        ('Madad lene me sharm kyun nahi karni?', 'Mann ki sehat bhi baaki sehat jaisi hai - '
         'ilaaj karne wala samajhdaar hota hai.'),
        ('Ek shauk kyun zaroori hai?', 'Shauk mann ko aaram deta hai - sangeet, drawing, khel, '
         'gaana.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 17: Physical Education - Team Games and Rules
# --------------------------------------------------------------------------
DEEP[(9, 'school-extra', 'ch17-pe-team-games')] = [
    ('h2', '1. Khel ke prakar - chaar parivaar'),
    ('p', 'Duniya ke saare khel ko chaar got me baant sakte hain. Invasion games me ek team doosre '
          'ke ilaake me jaakar goal/point karti hai - football, hockey, basketball. Net/wall '
          'games me ball ya shuttle net ke upar se aage-peechhe jaati hai - volleyball, badminton, '
          'tennis. Striking/fielding games me ek team maarti hai aur doosri field karti hai - '
          'cricket, rounders, baseball. Target games me nishana lagaana hota hai - archery, '
          'goli, bocce.'),
    ('tbl', ['Khel', 'Parivaar', 'Kitne khiladi (ek team)', 'Scoring'],
     [['Football', 'Invasion', '11', 'Goal - 1 point'],
      ['Hockey', 'Invasion', '11', 'Field goal 1, penalty corner bhi 1'],
      ['Basketball', 'Invasion', '5', 'Basket 2 ya 3, free throw 1'],
      ['Volleyball', 'Net', '6', 'Rally point - 25 ka set'],
      ['Cricket', 'Striking/fielding', '11', 'Run aur wicket'],
      ['Kabaddi', 'Invasion (tag)', '7', 'Touch/kanth par point']]),
    ('h2', '2. Niyam, rotation aur fair play'),
    ('p', 'Har khel me niyam ka apna kaam hai: cricket me ek over me 6 ball, LBW ka niyam aur '
          'wicket ke prakar (bowled, caught, run out, stumped); hockey me 15 minute ke chauka '
          'hote hain aur penalty corner/corner ka tay tarika; football me 90 minute (45-45), '
          'offsides aur penalty kick. Niyam bina khel sirf bheed ban jaati hai - isliye '
          'umpire/referee ka faisla hamesha maanna, chahe ghalat lage.'),
    ('p', 'Volleyball aur basketball me rotation ka apna niyam hai: volleyball me point ke baad '
          'team ghoomti hai (clock-wise), taaki har khiladi sab jagah khele; basketball me '
          'dribble karte waqt 2 kadam se zyada nahi, aur 24 second ke andar shot lena zaroori '
          'hai. Team game ka asli sabak fair play hai - bina umpire ki aankh ka faayda uthaana '
          '(cheating) jeet nahi, haar hai.'),
    ('sol', 'Sawaal: Ek team football match ke aakhri 10 minute me 0-1 se peeche hai. Coach '
            'kya karega aur team ko kaun se niyam dhyan me rakhne hain?', '(1) Pehle surakshit '
            'rakhne ke liye defenders ko samjhao - sab aage na jayein, warna counter attack. '
            '(2) Ek striker aur ek winger aage bhejo, ball jaldi aage pass karo - lambi cross '
            'se pressure banao. (3) Niyam yaad rakho: goal kick aur throw-in ka sahi tarika, '
            'offsides ki line, aur penalty area me foul na karein. (4) Har free kick par samay '
            'barbaad na karo - 30 second me set ho kar khelo. (5) Goal ho jaaye to turant '
            'jashn nahi, ball wapas center me - samay bacha hai. (6) Aakhir tak sportsmanship - '
            'umpire ka faisla maano, rival ka apmaan nahi.'),
    ('warn', 'Galti: jeetne ke liye niyam todna ya umpire se jhagda karna - isse team par '
             'badnaam aur penalty aati hai. Doosri galti: sirf star player par bharosa - team '
             'game me sabka role hota hai. Teesri galti: warm-up aur stretching chhod kar '
             'seedha match khelna - chot lagne ka khatra.'),
    ('note', 'Yaad rakho: chaar parivaar - invasion, net/wall, striking/fielding, target. Fair '
          'play ke teen sutra: niyam maano, umpire ka samman karo, rival team ko bhi khiladi '
          'maano.'),
    ('quiz', 'Volleyball ke parivaar ka naam aur team size?', 'Net/wall game, 6 khiladi.'),
    ('quiz', 'Fair play ka ek sutra likho.', 'Umpire ka faisla bina bahas maanna.'),
    ('try', 'Court Banao', 'Kisi ek khel (volleyball ya basketball) ka court kaagaz par naapo '
            'ke saath banao - net ki lambaai, baseline, centre line, aur ek-ek hisse ka naam '
            'likho.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Invasion game kya hota hai? Do udaharan do.', 'Doosri team ke ilaake me jaakar goal '
         'karne wala khel - football, hockey.'),
        ('Cricket me ek over me kitni ball hoti hain?', '6 ball.'),
        ('Football ka samay likho.', '90 minute - 45-45 minute ke do half.'),
        ('Volleyball me rotation kaise hoti hai?', 'Point ke baad team clock-wise ghoomti '
         'hai.'),
        ('Basketball me 24 second ka niyam kya hai?', 'Itne samay me shot lena zaroori.'),
        ('Wicket nikalne ke teen prakar likho.', 'Bowled, caught, run out.'),
        ('Sportsmanship ka matlab kya hai?', 'Jeet me vinamr, haar me shaant, niyam ka samman.'),
        ('Hockey me 15 minute ka niyam kya hai?', 'Ek chauka (quarter) 15 minute ka hota '
         'hai - chaar chauke.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 18: Physical Education - Adventure and Recreation
# --------------------------------------------------------------------------
DEEP[(9, 'school-extra', 'ch18-pe-adventure')] = [
    ('h2', '1. Sahasi khel aur unse kya milta hai'),
    ('p', 'Adventure sports woh hain jinme kuch anishchit hota hai aur sahasi ki zaroorat hoti '
          'hai: trekking (pahad par paidal chalna), rock climbing (patthar par chadhna), '
          'rafting (nadi me naav chalana), cycling-tours, camping, aur ziplining. Inme khel ka '
          'maqsad medal nahi, balki prakriti ke saath apne dar ko paar karna hota hai.'),
    ('p', 'Isse sirf maza nahi milta - teen badlav aate hain: sahas aur atm-vishwas (mushkil '
          'kaam khud karne ka bharosa), teamwork (roup me sab ek saath chalte hain), aur '
          'prakriti se jodna (parvat, nadi, jungle ko samajhna). Adventure ke baad padhai me bhi '
          'dhyan badhta hai, kyunki thakan ke baad neend gehri hoti hai aur mood khush.'),
    ('tbl', ['Gatividhi', 'Saman (basic)', 'Suraksha ki baat'],
     [['Trekking', 'Sahi boot, bag, paani, topi', 'Guide ke saath, raasta bhatko mat'],
      ['Rock climbing', 'Helmet, harness, rope', 'Sirf prashikshit trainer ke saath'],
      ['Rafting', 'Helmet, life jacket, oar', 'Grade ke hisaab se - tez nadi shuru me nahi'],
      ['Camping', 'Tent, torch, khana, medicine', 'Aag aur jaanvar se door'],
      ['Cycling tour', 'Helmet, cycle light, patch kit', 'Trafik me kinare chalo, ishare do']]),
    ('h2', '2. Suraksha ke niyam aur recreation'),
    ('p', 'Adventure me safalta se pehle suraksha aati hai. Teen cheezein kabhi na chhodo: gear '
          '(helmet, life jacket, sahi joote), guide/parichit raasta, aur mausam. Pahad me '
          'mausam minaton me badalta hai; baraish, aandhi ya andhera dekh kar lena chahiye. '
          'Akele kabhi na jao - kam se kam 4 log, aur ghar me batao ki kahan ja rahe ho, kab '
          'wapas aaoge.'),
    ('p', 'Recreation ka matlab hai aisa aaram jo mann ko taaza kare: khel, sangeet, naach, '
          'chitrakala, bageeche ka kaam, ya local jheel-talab ki sair. Screen ke bahar ka aaram '
          'asli aaram hai - isse dimaag ekdum aazaad ho jaata hai aur agli padhai ke liye urja '
          'mil jaati hai. Isliye achhe school aur gharon me "khel ka samay" bhi padhai jitna '
          'zaroori maana jaata hai.'),
    ('sol', 'Sawaal: School 2 din ka trek kar raha hai. Ek student ka plan banao - saman aur '
            'suraksha ke saath.', '(1) Raasta pehle pata karo: kitne kilometre, kitna chadhna, '
            'paani kahaan milega. (2) Saman: aaramdayak joota (naya nahi!), capri/pant, halka '
            'bag, 2 litre paani, sukhi roti-biscuit, titar-phal, raincoat, torch, whistle, '
            'chhota first-aid, namak-nimbu ka ghol. (3) Suraksha: teacher aur do guide, koi '
            'peeche na chhoote, aage-peeche ka naam tay. (4) Bheegte raaste par daudna nahi - '
            'chhote kadam. (5) Dhool aur keede se bacho; kuch bhi jaanvar ko chhuo nahi. (6) '
            'Kachra wapas laao - pahad saaf rakho. (7) Ghar me bata kar jao ki kab wapas aaoge.'),
    ('warn', 'Galti: naye joote pehankar lamba trek - chhaale ban jaate hain. Doosri galti: '
             'bina guide andar ki taraf badhna ya raat me naav chalana. Teesri galti: life '
             'jacket, helmet chhod dena - "hum tez tairna jaante hain" par bharosa nahi karna.'),
    ('note', 'Yaad rakho: suraksha ke teen sutra - gear, guide, mausam. Akele nahi, raat me '
          'nahi, aur bina bataye nahi. Trek ka dil yahi hai: safar bhi suhaana ho aur wapsi '
          'bhi surakshit.'),
    ('quiz', 'Adventure ke do faayde likho.', 'Sahas aur atm-vishwas badhta hai; teamwork aur '
             'prakriti se judaav.'),
    ('quiz', 'Rafting me kaun si do cheezein zaroori hain?', 'Life jacket aur helmet - prashikshit '
             'guide ke saath.'),
    ('try', 'Adventure plan', 'Ek din ki trek ka plan banao - samay, saman ki suchi, raasta, '
            'suraksha ke niyam, aur emergency number. Ghar walon ko dikhaao.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Adventure sports ke chaar naam likho.', 'Trekking, rock climbing, rafting, camping.'),
        ('Adventure se kya seekh milti hai?', 'Sahas, atm-vishwas, teamwork aur prakriti ki '
         'samajh.'),
        ('Trek me kaun sa joota pehnna chahiye?', 'Aaramdayak, pehna hua closed joota - naya '
         'joota nahi.'),
        ('Suraksha ke teen sutra likho.', 'Gear, guide aur mausam ka dhyan.'),
        ('Bheegte raaste par chalne ka tarika?', 'Chhote kadam, dheere - phisalne ka khatra '
         'kam.'),
        ('Camping me aag se door kyun rehna chahiye?', 'Aag se jangal jal sakta hai aur jaanvar '
         'aakarshit hote hain.'),
        ('Recreation ka matlab kya hai?', 'Aisa aaram jo mann ko taaza kare - khel, sangeet, '
         'drawing, sair.'),
        ('Ghar me batakar jaana kyun zaroori hai?', 'Kuch ho jaaye to log tumhe dhoondh '
         'paayein - suraksha ka pehla niyam.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 91: Revision sheet - poore book ka dohraav
# --------------------------------------------------------------------------
DEEP[(9, 'school-extra', 'ch91-revision-sheet')] = [
    ('h2', '1. Poori book - unit-wise yaad rakhne wali baatein'),
    ('p', 'Exam se pehle poori book dohraane ka sabse tez tarika yahi hai: har unit ka mukhya '
          'vichaar ek line me, aur uske liye ek zaroori shabd. Neeche ki suchi ko padho, phir '
          'kitab band karke khud likho - jo yaad na rahe, use us chapter me dhoondho. Yahi '
          '"active revision" hai, sirf padhte jaana nahi.'),
    ('tbl', ['Unit', 'Ek line ka saar', 'Zaroori shabd'],
     [['1. Computer system', 'Input-process-output-storage ka chakra, CPU dimaag, driver setu',
       'peripheral, IPO, RAM/ROM'],
      ['2. OS aur files', 'OS user-hardware ka setu; extension file ka prakaar batata hai',
       'OS, extension, path, backup'],
      ['3. Word documents', 'Styles se TOC and ek jaisa format; PDF me layout fix',
       'styles, TOC, track changes'],
      ['4. Spreadsheet', 'Relative khisakta hai, absolute ($) chipka rehta hai; SUM-IF-COUNTIF',
       'reference, COUNTIF, chart'],
      ['5. Database', 'Table = vishay, row = record, column = field, primary key = pehchaan',
       'record, field, SQL'],
      ['6. Web aur HTML', 'Tag jode me; head me jaankari, body me dikhne wala saaman',
       'HTML, tag, index.html'],
      ['7. Communication', 'Sender-message-receiver-feedback; 7-38-55 ka niyam',
       'verbal, listening, feedback'],
      ['8. Self-management', 'Samay + lakshya + anushasan; SMART lakshya',
       'SMART, entrepreneur, skill'],
      ['9. Cyber security', 'OTP/password kisi ko nahi; 2FA; backup; helpline 1930',
       'malware, phishing, 2FA'],
      ['10. Drawing', 'Dekho 2 minute, banao 2 minute; negative space aur anupat',
       'observation, proportion, shading'],
      ['11. Painting', 'Patli se moti, sookhne ke baad layer; wash-dry brush-sgraffito',
       'wash, layering, texture'],
      ['12. Art heritage', 'Ajanta-Jataka, Mughal-miniyatur, Rajput-Krishnaleela, Pahadi-Kangra',
       'Tanjore, Madhubani, conservation'],
      ['13. Fitness', 'Strength-endurance-flexibility-speed-coordination; overload-progression-'
       'recovery', 'BMI, warm-up, recovery'],
      ['14. Nutrition', 'Aadha sabzi-phal, chauthai anaj, chauthai protein; lifestyle bimari',
       'macro, micro, fiber, screening'],
      ['15. First aid', 'Teen P; RICE; jalne par thanda paani; 108/112',
       'CPR, RICE, emergency'],
      ['16. Mental health', '4-7-8 saans, 30 minute khel, 8 ghante neend, baat karo',
       'stress, journaling, counsellor'],
      ['17. Team games', 'Invasion, net/wall, striking and fielding, target; fair play',
       'rotation, scoring, sportsmanship'],
      ['18. Adventure', 'Gear, guide, mausam; akele nahi, raat me nahi',
       'trekking, rafting, recreation']]),
    ('h2', '2. Aakhri hafte ka revision plan'),
    ('p', 'Ek hafte me poori book dohraane ka plan: pehle 3 din sirf IT aur employability '
          '(unit 1-8), agle 2 din kala aur cyber (unit 9-12), aakhri 2 din fitness-health-khel '
          '(unit 13-18). Har din 4 sits: 45 minute padho, 10 minute aaram, phir usi unit ke '
          'sawaal bina dekhe likho. Raat me sirf "zaroori shabd" wali line dohrao.'),
    ('sol', 'Sawaal: Sirf 1 din bacha hai aur 18 unit hain - kaise padhoge?', '(1) Panik chhodo; '
            'upar ki suchi se 18 line padho - yeh poora book ka nichod hai. (2) Har unit ke '
            '"zaroori shabd" wali column ko dhak kar khud likho. (3) Jo 5-6 unit kamzor lagein, '
            'unhi ke chapter kholo aur sirf unke "Board ki drishti se" wale box padho. (4) Har '
            'chapter ke aakhir ke abhyas ke sawaal muh se bolo - likhne ka samay nahi hai to '
            'bolna kaafi hai. (5) Raat ko 40 minute me IT ke saare formula/term dohrao. (6) 8 '
            'ghante so jao - rat-jaga kar padha hua exam me bhool jaata hai. (7) Subah sirf '
            'suchi aur ek apna summary page padho.'),
    ('warn', 'Galti: revision me sirf padhte jaana aur likhkar jaanch na karna - exam me jawab '
             'yaad nahi aata. Doosri galti: poore din ek hi unit par baith jaana. Teesri galti: '
             'exam se pehle raat bhar jaagna; neend yaad rakhne ka kaam karti hai, isliye usko '
             'kaatna nuksaan hai.'),
    ('note', 'Yaad rakho: revision = padho, dhako, likho, jaancho. Exam ke din samay ka hisaab '
             'lagao (1 mark = 1.5 minute), pehle jaldi aane wale sawaal, aur diagram/tala yaad '
             'rakho - markers wahan aasani se number dete hain.'),
    ('quiz', 'Revision ka sahi tarika kya hai?', 'Padho-chhupao-likho-jaancho, sirf padhna '
             'nahi.'),
    ('quiz', 'Ek mark ke liye kitna samay?', 'Lagbhag 1.5 minute.'),
    ('try', 'Mera summary page', 'Ek A4 page par 18 unit ka apna summary banao - har unit ki ek '
            'line aur do zaroori shabd. Yahi page exam se pehle padhna.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('IPO chakra kya dikhata hai?', 'Input - process - output - storage ka poora daura.'),
        ('Extension file ke bare me kya batata hai?', 'File ka prakaar - .docx document, .mp3 '
         'audio.'),
        ('TOC automatic kaise banega?', 'Headings par style lagao - TOC khud ban jaati hai.'),
        ('Absolute reference ka chinh kya hai?', '$ - jaise $A$1.'),
        ('Database me primary key kaisi hoti hai?', 'Unique - do record me dohrai nahi jaati.'),
        ('HTML me head aur body me farak?', 'Head me jaankari (title), body me dikhne wala '
         'saaman.'),
        ('7-38-55 ka niyam kya batata hai?', 'Shabd 7%, awaaz 38%, shareer ki bhasha 55% - '
         'communication me asar.'),
        ('SMART ke paanch shabd likho.', 'Specific, Measurable, Achievable, Relevant, '
         'Time-bound.'),
        ('Phishing se bachav ka ek tarika?', 'Link par OTP/password kabhi nahi daalna.'),
        ('Negative space kya hai?', 'Cheez ke aas-paas ki khaali jagah - usko sahi banane se '
         'cheez sahi banti hai.'),
        ('Sgraffito technique kya hai?', 'Upar ka rang sookhne par kurak kar neeche ka rang '
         'dikhana.'),
        ('Ajanta ki chitrakala kis katha par hai?', 'Jataka kathayein - Buddha ke poorv janm.'),
        ('Fitness ke paanch component?', 'Strength, endurance, flexibility, speed, '
         'coordination.'),
        ('RICE ke chaar shabd?', 'Rest, Ice, Compression, Elevation.'),
        ('4-7-8 ka matlab?', 'Saans lene, rokne aur chhodne ki ginti - stress me shaant hone '
         'ke liye.'),
        ('Fair play ka ek sutra?', 'Umpire ka faisla bina bahas maanna.'),
    ]),
]

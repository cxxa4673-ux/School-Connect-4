#!/usr/bin/env python3
"""
deep_7_school_extra_3.py - Class 7 School Subjects, units 17-23.

Craft (paper & fabric), fitness and sports skills, yoga and pranayama,
nutrition, disease prevention and first aid, sports rules, safety and
teamwork. Roman school-Hinglish.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Unit 17: Craft - Paper and Fabric
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch17-craft-paper-fabric')] = [
    ('h2', '1. Craft kya hai?'),
    ('p', 'Craft ka matlab hai haath se kaam - kagaz, kapda, dhaaga, mitti aur lakdi se sundar aur '
          'kaam ki cheezein banana. Craft me sirf sundarta nahi, sabr aur safai bhi sikhti hai - '
          'naap, katai, jod aur finishing. Bharat me craft ki purani parampara hai - kantha (Bengal), '
          'bandhani (Gujarat-Rajasthan), chikankari (Lucknow), pattachitra (Odisha) aur warli-paithkar '
          '(Maharashtra).'),
    ('tbl', ['Craft ka prakar', 'Saamagri', 'Udaharan'],
     [['Kagaz-craft', 'Kagaz, glue, kainchi', 'Origami, quilling, greeting card'],
      ['Kapda-craft', 'Kapda, dhaaga, sui', 'Kantha, silai, patchwork'],
      ['Rang-craft', 'Rang, brush', 'Block print, tie-dye'],
      ['Mitti-lakdi', 'Mitti, lakdi, taar', 'Khilone, murti, mask']]),
    ('h2', '2. Kagaz ke kaam - naap aur takneek'),
    ('p', 'Kagaz craft ke buniyadi kaam: (1) Origami - kagaz ko mod-mod kar cheezein banana (bina '
          'glue), jaise hawa ka jahaaz, mendhak, phool. (2) Quilling - patli kagaz ki patti (strip) '
          'ko ghuma kar aakaar banana. (3) Collage - purane kagaz/photo katar kar ek naya chitra '
          'banao. (4) Greeting card - mod kar likho sajao. Har kaam me pehle naap aur crease '
          '(silwat) sahi karo - ek galti mod ke poore aakaar badal deti hai.'),
    ('tbl', ['Kaam', 'Kya chahiye', 'Ek shabd seekh'],
     [['Origami', 'Chauko nahi kagaz', 'Sabr - step-by-step modna'],
      ['Quilling', 'Patli kagaz ki patti, sui', 'Barabar golai'],
      ['Collage', 'Purani tasveerein, kainchi', 'Soch - kaise jodna'],
      ['Card', 'Kagaz, glue, ribbon', 'Saaf finishing']]),
    ('h2', '3. Kapde par kaam'),
    ('p', 'Kapde par kaam ke aasan tarike: (1) Block printing - lakdi ke chhap (block) par rang '
          'lagakar kapde par thapna, phir dohrana. (2) Tie-dye - kapde ko baandh kar rang me daalna, '
          'khulne par nirale aakaar bante hain. (3) Kantha - purane kapde ki kai parat ko chhote '
          'tanke se jodna (Bengal ki parampara). (4) Patchwork - chhote kapde ke tukde jod kar bada '
          'kaam banane ke liye. Pehle kapda dho kar sookha lo, naap likho, aur sui se hosh kar - '
          'aanguli bachao.'),
    ('sol', 'Sawaal: Kagaz se phool banane ke kadam likho (origami style).',
     'Step 1: Cheers-square kagaz lo (15x15 cm). Step 2: Tirchha (diagonal) ka jod do - dal '
     '(triangle) ban jaaye. Step 3: Aadha mod kar chhota triangle banao. Step 4: Kinare ko center '
     'tak mod kar pankhudi banao - charon traf dohrao. Step 5: Pankhuriyan bahar kholo - phool '
     'taiyaar. Aakhir me likho: ek galti par bhi mod dobara khole ja sakte hain - isliye sabr se '
     'karo.'),
    ('warn', 'Galti: rang lagane se pehle kapde ko test na karna. Har rang har kapde par ek jaisa '
             'nahi chadhta - chhote tukde par pehle try karo; warna poora kaam bigadta hai.'),
    ('note', 'Yaad rakho: "Kanthar" ke tanke me sirf dhaaga nahi, purani cheez ko nayi zindagi dene '
             'ki soch hoti hai - yahi "best from waste" ka asli udaharan hai. Ek purani shart ko '
             'kaat kar naya banane se kachra bhi kam hota hai aur kala bhi nayi banati hai.'),
    ('quiz', 'Origami me glue kyun nahi lagti?', 'Kyunki kagaz sirf mod kar aakaar banta hai - '
            'kate-bina.'),
    ('quiz', 'Tie-dye me nirale aakaar kaise bante hain?', 'Kapde ko baandh kar rang me daalne se - '
            'bandhi jagah rang nahi lagta.'),
    ('try', 'Apna craft banana', 'Kagaz ki quilling/strip se ek sundar card banao - apne dost ke '
            'liye. Neeche likho: kaunsi takneek use ki (origami/quilling/collage) aur kaunsi '
            'mushkil aayi.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Craft se kya-kya sikhte hain?', 'Sabr, safai, naap, jod aur finishing - haath ki safai.'),
        ('Origami aur collage me antar likho.', 'Origami me kagaz mod kar aakaar banta hai; collage me '
         'katar kar joda jaata hai.'),
        ('Kantha kahan ki kala hai?', 'Bengal (Bangladesh/Paschim Banga) ki.'),
        ('Block printing kaise karte hain?', 'Lakdi ke chhap par rang lagakar kapde par thapna - phir '
         'dohrana.'),
        ('Kapda rangne se pehle kya karna chahiye?', 'Kapda dhona-sookhana aur chhote tukde par rang '
         'test karna.'),
        ('Craft me "best from waste" ka matlab?', 'Purani/bekaar cheez se nayi sundar cheez banana.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Ek purani parampara craft ka naam likho.', 'Kantha, chikankari, pattachitra, warli.'),
        ('Quilling me kya use hota hai?', 'Patli kagaz ki patti - ghuma kar aakaar banta hai.'),
        ('Sui kaam me savdhani kya?', 'Ungli bachao - sui ka rukh bahar rakho.'),
        ('Patchwork ka faayda?', 'Chhote kapde ke tukde kaam ate hain - kachra kam.'),
        ('Card me finishing kaise saaf karte hain?', 'Kinare barabar kato, glue kam, ribbon sahi '
         'laga do.'),
        ('Ek line: craft ka sabse bada sabak?', 'Dhairya - thoda-thoda karke sundar kaam banta hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 18: Physical Fitness and Sports Skills
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch18-fitness-skills')] = [
    ('h2', '1. Sharirik swasthya aur fitness'),
    ('p', 'Fitness ka matlab hai - sharir mein itni shakti aur sthairya ho ki din-bhar ka kaam aasani '
          'se ho aur thakan na lage. Fitness ke chaar hisse hote hain: (1) shaardi taakat '
          '(strength), (2) sahanshakti (endurance), (3) loch (flexibility) aur (4) santulan-taal '
          '(balance-coordination). Achhi fitness se padhai me dhyan lagta hai, neend achhi aati hai '
          'aur bimaari door rehti hai.'),
    ('tbl', ['Fitness ka hissa', 'Matlab', 'Kaise badhaye'],
     [['Taakat (strength)', 'Muscles ka bal', 'Push-up, squats, rope-skipping'],
      ['Sahanshakti', 'Der tak kaam kar paana', 'Daud, cycle, lambi walk'],
      ['Loch (flexibility)', 'Sharir ka mudna', 'Stretching, yoga'],
      ['Santulan-taal', 'Balan aur timing', 'Gymnastics, dance, sports']]),
    ('h2', '2. Vyayam ke niyam - warm-up aur cool-down'),
    ('p', 'Khelne se pehle 5-10 minute ka warm-up zaroori hai - halka daud, jogging-in-place, haath '
          'ghumaana, ankle rotate karna. Isse muscles garam hote hain aur chot lagne ka khatra kam '
          'hota hai. Khelne ke baad cool-down - dhima chalkar saans shaant karna aur stretching. '
          'Cool-down ke bina addh (sudden stop) se chakkar aate hain aur kal muscle dard hota hai. '
          'Sahi tarika: kam khane ke baad na khelna, paani peete rehna, aur apni shakti ke hisaab se '
          'hi mehnat badhana.'),
    ('tbl', ['Samay', 'Kya karein'],
     [['Khel se pehle', 'Warm-up - jog, haath-panv ghumaana (5-10 min)'],
      ['Khel ke dauran', 'Paani thoda-thoda - ruk-ruk kar'],
      ['Khel ke baad', 'Cool-down - dhima chalna, stretching'],
      ['Raat', 'Achhi neend - 7-8 ghante'],
      ['Har din', 'Kam se kam 60 minute khel-khood']]),
    ('h2', '3. Sports skills aur team bhavna'),
    ('p', 'Sports skill ka matlab hai - khel ki khaas kaabiliyat: cricket me batting-bowling, football '
          'me dribbling-passing, kabaddi me saans rok kar dhaav, kho-kho me tez bhaag aur palti. '
          'Skill ke saath team bhavna zaroori hai - saathi ko pass dena, uski galti par himmat '
          'badhana, referee ka adar karna. Haar-jeet khel ka hissa hai; sikhna aur imandaari sabse '
          'bada inaam hai.'),
    ('sol', 'Sawaal: Khel se pehle warm-up kyun karte hain? Chaar baat likho.',
     '(1) Muscles garam ho jaate hain aur lachile ban jaate hain. (2) Chot lagna (moch, khinchav) kam '
     'hota hai. (3) Dil ki dhadkan aur saans khel ke liye taiyaar ho jaate hain. (4) Dhyan aur '
     'reflex tez hote hain - khel achha lagta hai. (5) Aakhir me likho: warm-up sirf 5-10 minute ka '
     'hai, par risk bahut kam kar deta hai.'),
    ('warn', 'Galti: khelne se pehle khoob bhaari khana kha lena ya bilkul paani na peena. Kam se kam '
             '2 ghante ka antar rakho aur beech-beech me paani piyo - warna pet dard aur chakkar.'),
    ('note', 'Yaad rakho: "60 minute roz khelein" - WHO ki salah hai ki bachche har din itni '
             'sharirik harkat karein. Iska aadha hissa khel me, aadha daud-cyling-yoga me nikal '
             'jaata hai. Mobile ki screen time ke badle khel ka time badhao - dono kaam hote hain.'),
    ('quiz', 'Fitness ke chaar hisse likho.', 'Strength, endurance, flexibility, balance-'
            'coordination.'),
    ('quiz', 'Cool-down kyun karte hain?', 'Saans-dhadkan shaant karne aur muscle dard se bachne ke '
            'liye.'),
    ('try', 'Mera 10-minute fitness plan', 'Apne liye 10 minute ka plan banao - 3 min warm-up, 5 min '
            'kaam (squats/skipping), 2 min stretching. Ek hafta roz karo aur likho: pehle din aur '
            'saatve din me kya farak laga.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Strength aur endurance me antar likho.', 'Strength - muscle ka bal; endurance - der tak kaam '
         'kar paana.'),
        ('Warm-up me kya-kya karte hain?', 'Halka daud/jogging, haath-panv ghumaana, ankle-rotate.'),
        ('Flexibility badhane ka ek tarika?', 'Roz stretching aur yoga.'),
        ('Khel ke dauran paani kyun peena chahiye?', 'Pasina se paani kam hota hai - thakan aur '
         'chakkar se bachne ke liye.'),
        ('Sports skill ka do udaharan likho.', 'Cricket me batting-bowling; football me passing-'
         'dribbling.'),
        ('Team bhavna ka ek udaharan?', 'Saathi ko pass dena aur galti par himmat badhana.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Roz kitni harkat chahiye?', 'Kam se kam 60 minute - WHO ki salah.'),
        ('Khel ke baad turant rukna kyun bura?', 'Dhadkan-saans sabit nahi hoti - chakkar aa sakte '
         'hain.'),
        ('Ek aisa khel jo santulan sikhaaye?', 'Gymnastics, cycle, surya namaskar.'),
        ('Bhaari khane ke baad khelne se kya hota?', 'Pet dard, ulti, cramp ka khatra.'),
        ('Imandaari ka ek udaharan khel se.', 'Referee ka faisla maan lena - cheating na karna.'),
        ('Ek line: fitness aur padhai ka rishta?', 'Swasth sharir me hi dhyan tikta hai - fitness '
         'padhai me madad karta hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 19: Yoga and Pranayama
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch19-yoga-pranayama')] = [
    ('h2', '1. Yoga kya hai?'),
    ('p', 'Yoga sirf vyayam nahi - sharir, saans aur mann ko jodne ki vidya hai. "Yog" ka matlab hai '
          '"judna". Yoga se loch badhti hai, muscles mazboot hote hain, pet ke ango ko aaram milta '
          'hai, dhyan aur neend sudhrti hai. Yoga ke chaar bade ang: aasan (posture), pranayama '
          '(saans), dhyan (meditation) aur saaf aadat (jaisa khana-jeena). Bharatiya parampara me '
          'yoga hazaaron saal purana hai - 21 June ko Vishwa Yoga Diwas manaya jaata hai.'),
    ('tbl', ['Aasan', 'Kaise', 'Faayda'],
     [['Tadasana', 'Seedhe khade - haath upar kheench', 'Lamba aur balanced banna'],
      ['Vrikshasana', 'Ek panv par - doosra ghutne par', 'Santulan aur dhyan'],
      ['Bhujangasana', 'Pet ke bal - sir upar uthao', 'Kamr aur reedh ki loch'],
      ['Vajrasana', 'Ghutno par baith - kamar seedhi', 'Paachan me madad - khane ke baad'],
      ['Shavasana', 'Peeth ke bal - poora aaram', 'Thakan-mann shaant']]),
    ('h2', '2. Pranayama - saans ka abhyas'),
    ('p', 'Pranayama ka matlab hai saans par dhyan. Aasan: (1) Anulom-vilom - ek naak se saans lo, '
          'doosri se chhodo; agli baar ulta. Isse dhyan shaant aur saans barabar hoti hai. (2) '
          'Kapalbhati - tez-tez saans chhodna (pet se), saaf-suthre pet ke liye. (3) Bhramari - '
          'kaan band kar "mmmm" ki gunjan ke saath saans chhodo - gussa aur ghabrahat kam. (4) '
          'Bhastrika - tez saans lena-chhodna. Hamesha khali pet, khuli hawa, saaf jagah me, aur '
          'aaram se karo.'),
    ('tbl', ['Pranayama', 'Kaise', 'Kab'],
     [['Anulom-vilom', 'Ek naak se lo - doosri se chhodo', 'Subah, padhai se pehle'],
      ['Kapalbhati', 'Tez chhoti saans chhodo', 'Subah khali pet'],
      ['Bhramari', 'Gunjan ke saath saans chhodo', 'Gussa/ghabrahat me'],
      ['Bhastrika', 'Tez saans lo-chhodo', 'Subah, thoda samay']]),
    ('h2', '3. Yoga ke niyam'),
    ('p', 'Yoga ke zaroori niyam: khali pet karo (khane ke 2-3 ghante baad); saaf aur hawa-daar '
          'jagah; mat par bare panv; dhile kapde; aaram se - dard tak force nahi; aasan ke beech '
          'saans rukna nahi; aur jo cheez apni shakti se bahar lage usse bachna. Bimaari, chot ya '
          'shanka ho to teacher/doctor se poochh kar karo. Roz 15-20 minute ka yoga bhi bada badlav '
          'laata hai.'),
    ('sol', 'Sawaal: Anulom-vilom pranayama kaise karte hain? Kadam likho.',
     '(1) Vajrasana ya sukhasana me aaram se baitho - kamar seedhi. (2) Daaye haath ki ungliyan '
     'ghutne par - bayein naak ki taraf. (3) Daaye naak ko anguthe se band karo, badi naak se dhima '
     'saans lo. (4) Badi naak band karo, daaye naak se dhima chhodo. (5) Ab ulta dohraao - yeh ek '
     'chakkar. Aakhir me likho: 5 minuti roz karne se dhyan aur mansik shaanti badhti hai.'),
    ('warn', 'Galti: pranayama ko zor se ya rafafe me karna - isse chakkar aa sakte hain. Kabhi '
             'khane ke turant baad na karo; aur kapalbhati/bhastrika tez wale pranayama bade '
             'teacher ki dekh-rekh me hi karo.'),
    ('note', 'Yaad rakho: 21 June - Vishwa Yoga Diwas (United Nations ne 2014 me manao), kyunki yeh '
             'saal ka sabse lamba din hota hai (Uttar golardh me). "Surya Namaskar" 12 step ka '
             'poorna vyayam hai - poore sharir ko halchal deta hai.'),
    ('quiz', 'Yoga ka matlab kya hai?', '"Judna" - sharir, saans aur mann ka jod.'),
    ('quiz', 'Shavasana ka faayda kya hai?', 'Poora aaram - thakan aur mansik tanav kam karta hai.'),
    ('try', 'Yoga diary', 'Ek hafta roz shuru me Tadasana-Vrikshasana, ant me Shavasana karo. Har din '
            'diary me likho: kitne minute, kaisa laga, saans kaisi rahi.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Yoga ke chaar ang likho.', 'Aasan, pranayama, dhyan aur saaf aadat (jeevan-shaili).'),
        ('Vajrasana kab karte hain?', 'Khane ke baad aaram se - paachan me madad karta hai.'),
        ('Anulom-vilom se kya faayda?', 'Saans barabar, dhyan shaant aur stress kam.'),
        ('Bhramari se kis cheez me aaram?', 'Gussa aur ghabrahat me - gunjan ke saath saans chhodne '
         'se.'),
        ('Yoga khali pet kyun karte hain?', 'Paachan sahi rahe aur bhaari pet me discomfort na ho.'),
        ('Vishwa Yoga Diwas kab manate hain?', '21 June.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Tadasana ka aakaar kaisa?', 'Seedha khada - haath upar, sharir lamba.'),
        ('Vrikshasana kis cheez ki practice hai?', 'Santulan (balance) aur ekagrata ki.'),
        ('Bhujangasana kis hisse ko laabh?', 'Reedh (spine) aur kamar ko - loch badhti hai.'),
        ('Yoga ke do niyam likho.', 'Khali pet; saaf-hawadar jagah; dhile kapde; force na karna.'),
        ('Surya Namaskar me kitne step?', '12.'),
        ('Ek line: yoga kis liye sabse zaroori?', 'Mann aur sharir dono ko shaant aur swasth '
         'rakhne ke liye.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 20: Nutrition and Healthy Eating
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch20-nutrition-healthy-eating')] = [
    ('h2', '1. Santulit bhojan kya hai?'),
    ('p', 'Sharir ko badhne, kaam karne aur rog se ladne ke liye alag-alag paudh-tatv (nutrients) '
          'chahiye - carbohydrate (urja), protein (badhna-marammat), vitamin aur mineral (suraksha), '
          'chikna (fats - energy-khazana) aur paani. Jab hum har hisse se sahi matra me khana khaate '
          'hain, use "santulit bhojan" kehte hain. Sirf pet bhar lena kaafi nahi - sahi cheez, sahi '
          'matra me zaroori hai.'),
    ('tbl', ['Paudh-tatv', 'Kaam', 'Kahan milta hai'],
     [['Carbohydrate', 'Turant urja', 'Chawal, roti, aalu, gud'],
      ['Protein', 'Badhna aur marammat', 'Dal, doodh, andaa, soya, chana'],
      ['Vitamin', 'Bimaari se bachaav', 'Phal-sabzi, gajar, nimbu, doodh'],
      ['Mineral', 'Hadii-khoon sahi', 'Loha (palak), calcium (doodh), namak'],
      ['Fats', 'Urja-khazana', 'Tel, ghee, badam - thoda'],
      ['Paani', 'Har kaam chalana', '8-10 glass roz']]),
    ('h2', '2. Achhi aadat aur junk food'),
    ('p', 'Achhi khane ki aadat: subah ka nashta kabhi skip na karo (dimag ko ghumne ke liye urja '
          'chahiye), har thali me rang-barangi sabziyan, mausam ke phal, dudh-dahi, aur thoda-thoda '
          'paani. Junk food (chips, cold drink, samosa-barfi zyada) me namak-teel-cheeni zyada aur '
          'nutrients kam hote hain - isse mota-pan, daant kharab aur thakan bhari lagti hai. Chakhna '
          'kabhi-kabhi theek hai, roz nahi.'),
    ('tbl', ['Achha vikalp', 'Kyun'],
     [['Bhuna chana / mung', 'Protein zyada, sasta'],
      ['Dahi-chaas', 'Calcium - dant aur haddi'],
      ['Seasonal phal', 'Vitamin-fibre, sasti'],
      ['Gud-moongfali (thoda)', 'Loha-urja - thanda mausam'],
      ['Paani / nimbu-shikanji', 'Cheeni wale drink se behtar']]),
    ('h2', '3. Safai aur khaana'),
    ('p', 'Khana banane se pehle haath dhona, sabzi-phal paani se dho kar khana, khule/sade khane se '
          'bachna aur pakka hua khana dhak kar rakhna - yeh chhoti aadatein rog rok leti hain. Kachra '
          'khane se pet kharab, ulti-dast aur zyada bimaari hoti hai. Aur garmi me khane ko 2 '
          'ghante se zyada bahar na rakho - khaas kar dudh aur bana hua khana.'),
    ('sol', 'Sawaal: Ek din ka santulit bhojan kaise plan karoge? Chaar baat likho.',
     '(1) Subah nashta: dudh, andaa/chana aur roti ya poha - protein aur urja. (2) Dopahar: roti/'
     'chawal, dal, sabzi aur dahi - poora bhookh aur nutrients. (3) Shaam ka halka nashta: phal ya '
     'bhuna chana - chips nahi. (4) Raat: halki sabzi-roti, softe (dheeme) khane ke baad 2 ghante '
     'ante sona. (5) Aakhir me likho: 8-10 glass paani bhi plan me jodna.'),
    ('warn', 'Galti: "mota hote hain isliye khana chhod du". Khana kam karna ya bhookhe rehna sabse '
             'badi galti hai - kamzor aur bimaar kar deta hai. Sahi kaam: junk kam, harkat zyada - '
             'khana chhodo nahi, badlo.'),
    ('note', 'Yaad rakho: "santulit thali" me sabse zyada hissa sabzi-anaaj ka, thoda dal-dudh ka aur '
             'kam tel-cheeni ka hota hai. Aur protein ke liye har thali me koi ek cheez (dal, chana, '
             'andaa, soya) zaroor rakho.'),
    ('quiz', 'Protein ka kaam kya hai?', 'Sharir ka badhna aur marammat - muscles aur haddi.'),
    ('quiz', 'Nashta skip karne se kya hota hai?', 'Din-bhar thakan aur dhyan bhatakta hai - dimag ko '
            'urja nahi milti.'),
    ('try', 'Thali ka chitra', 'Ek kaagaz par apni thali ka chitra banao - anaaj, dal, sabzi, dahi, '
            'phal. Neeche likho: kaunsa paudh-tatv kahan se mila aur kya badal sakte ho.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Santulit bhojan kise kehte hain?', 'Har paudh-tatv sahi matra me milne wala bhojan.'),
        ('Vitamin ka kaam kya hai?', 'Rog se bachav - immuni badhana.'),
        ('Calcium kahan milta hai?', 'Doodh, dahi, chaas, til - haddi aur daant ke liye.'),
        ('Iron (loha) kahan milta hai?', 'Palak, gud, chana, - khoon ke liye.'),
        ('Junk food zyada khane se kya nuksan?', 'Mota-pan, daant kharab, thakan aur kamzori.'),
        ('Khane se pehle haath dhona kyun?', 'Keetanu haath se pet me chale jaate hain - isse rog.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Din me kitna paani peena chahiye?', '8-10 glass - garmi me thoda zyada.'),
        ('Fibre kahan milta hai?', 'Sabzi, phal, chhilka-daar anaaj - paachan ke liye.'),
        ('Thali me sabse zyada kya hona chahiye?', 'Sabzi-anaaj; tel-cheeni-MITHAI kam.'),
        ('Ek shabd: urja ka turant srot?', 'Carbohydrate (chawal-roti-gud).'),
        ('Mausami phal kyun achha?', 'Sasta, taaza aur us mausam ki zaroorat ke hisaab se '
         'vitamin.'),
        ('Ek line: achhi khane ki aadat ka faayda?', 'Din-bhar urja, achhi neend aur kam bimaari.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 21: Disease Prevention and First Aid
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch21-disease-first-aid')] = [
    ('h2', '1. Bimaari kaise failti hai?'),
    ('p', 'Kuchh bimaariyan sankramak (infectious) hoti hain - ek se doosre tak pahunchti hain, jaise '
          'sardi-khansi, hasbahar, TB, malaria, dengue aur pet ke rog. Inke keetanu (germs/virus) '
          'hawa, paani, khana, chhu-ne ya machhar-makkhi se failte hain. Kuchh bimaariyan sankramak '
          'nahi hoti - jaise madhumj (diabetes), kamzori ya mota-pan; inka rishta khane-jeevan '
          'shaili se hota hai.'),
    ('tbl', ['Kaise failti hai', 'Udaharan', 'Bachaav'],
     [['Hawa se', 'Sardi, khansi, TB, corona', 'Mask, khansi me rumaal, haath dhona'],
      ['Paani-khane se', 'Dast, pet ke rog, hasbahar', 'Ubla paani, saaf khana, haath dhona'],
      ['Machhar se', 'Malaria, dengue, chikungunya', 'Machhardani, paani na rukne dena'],
      ['Chhu-ne se', 'Aankh-daant ke rog', 'Haath dhona, alag towel'],
      ['Jeevan-shaili', 'Diabetes, mota-pan', 'Achha khana, roz vyayam']]),
    ('h2', '2. Bachav aur ras (immunity)'),
    ('p', 'Bimaari se bachne ke liye: saaf paani, safai, sahi khana, poori neend, roz vyayam aur '
          'tike (vaccine) lagwana. Vaccine sharir me kamzor keetanu daal kar usse ladne ki shakti '
          'banati hai - isliye bachpan me BCG, polio, khasra (measles) ke tike lagte hain. Kuchh '
          'bimaariyan samay par pehchaan kar ilaaj karna zaroori hai - jaise dengue me platelet '
          'girte hain, TB me lambi dawa chalti hai.'),
    ('tbl', ['Rog', 'Khaas pehchaan', 'Kya karein'],
     [['Sardi-khansi', 'Naak band, gala dard', 'Aaram, garam paani, doctor agar bukhar'],
      ['Dast-ulti', 'Pet dard, baar-baar shauch', 'ORS ka ghol, paani - turant doctor'],
      ['Dengue', 'Tez bukhar, jod dard, daane', 'Turant aspatal - paracetamol, paani'],
      ['TB', 'Lambi khansi, wazan girna', 'Lambi ilaaj poora karo - beech me band nahi'],]),
    ('h2', '3. Prathmik upchaar (first aid)'),
    ('p', 'First aid ka matlab hai - bimaari/chot ke turant baad ka pehla dhyaan, jab tak doctor na '
          'mile. Ghar-school me first-aid box rakho - patti, cotton, antiseptic, band-aid, ORS, '
          'thermometer. Aam haalat ka tarika: chhoti kata-kaat - haath dhokar antiseptic aur '
          'patti; jalan - thanda paani 10-15 minute, kanghee na lagao; naak se khoon - sir aage '
          'juka kar naak dabao; moch - aaram, thanda patti, uchchai, patti; chakkar - jamin par '
          'litao, panv thoda upar. Har badi chot me turant bado/doctor ko batao; CPR jaisa kaam '
          'sikhaya hua vyakti hi kare.'),
    ('sol', 'Sawaal: Dengue hone par kya-kya karein aur kya nahi? Chaar baat likho.',
     '(1) Tez bukhar par turant aspatal/doctor se milo. (2) Bukhar ke liye paracetamol hi lein - '
     'aspirin/ibuprofen nahi. (3) Bahut paani, ORS, nariyal paani peete raho - daha (dehydration) '
     'rokne ke liye. (4) Aaram karo aur platelet ki jaanch karate raho. (5) Aakhir me likho: paani '
     'ko rukne na dein - machhar wahi paida hote hain.'),
    ('warn', 'Galti: jalan par makkhan/tel/masala lagana, ya chhoti chot ko saaf na karna. Shahar me '
             'bhi dhool wali chot me tika (TT) ki zaroorat pad sakti hai - saaf na karna sabse badi '
             'galti.'),
    ('note', 'Yaad rakho: ORS ka ghar-par nuskha - 1 litre saaf paani + 6 chammach cheeni + aadha '
             'chammach namak. Dast-ulti me ORS jaan bachata hai. Aur bimaari se pehle suraksha: saaf '
             'paani, safai aur vaccine - teen hathiyar.'),
    ('quiz', 'Malaria aur dengue kaise failte hain?', 'Machhar ke katne se - machhar ka paani me '
            'paida hona rokna zaroori.'),
    ('quiz', 'First-aid box me kya-kya rakhein?', 'Patti, cotton, antiseptic, band-aid, ORS, '
            'thermometer.'),
    ('try', 'Ghar ka first-aid box', 'Apne ghar ka first-aid box dekho aur suchi banao - kya hai, '
            'kya nahi hai. Neeche likho: kya-kya jodna chahiye aur kyun.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Sankramak bimaari kya hoti hai?', 'Jo ek vyakti se doosre tak pahunchti hai - keetanu se.'),
        ('Vaccine kaise kaam karta hai?', 'Kamzor keetanu se sharir me ladne ki shakti banata hai.'),
        ('ORS kab dete hain?', 'Dast-ulti me - paani aur namak-cheeni ki kami poori karne ke liye.'),
        ('Jalan par sabse pehle kya?', 'Thanda paani 10-15 minute - phir saaf dhakkan/patti.'),
        ('Naak se khoon aaye to?', 'Sir thoda aage juka kar naak ke narm hisse ko 5-10 minute dabao.'),
        ('Dengue me kaunsa dawa nahi lena?', 'Aspirin/ibuprofen - platelet par asar, doctor se '
         'poochho.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('TB ka ilaaj adhoora chhodne se kya?', 'Bimaari dobara aur zyada khatarnak ho jaati hai - '
         'dawa poori karni hai.'),
        ('Machhar se bachne ka do tarika?', 'Machhardani, paani na rukne dena, repellant.'),
        ('Moch par kaunse chaar kaam?', 'Aaram, ice (thanda patti), uchchai aur patti/dabav.'),
        ('Chhoti kata-kaat ka pehla kadam?', 'Haath dhona, antiseptic lagana, patti bandhna.'),
        ('Aankh me kuchh gir jaaye to?', 'Saaf paani se dho kar turant doctor/aspatal.'),
        ('Ek line: first aid ka matlab?', 'Doctor ke aane se pehle turant pehla dhyaan - jaan bachata '
         'hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 22: Sports and Its Rules
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch22-sports-rules')] = [
    ('h2', '1. Khel ke niyam kyun zaroori hain?'),
    ('p', 'Har khel me niyam (rules) hote hain - kaun kaise khelega, kitna samay, kaun jeeta. Niyam '
          'khel ko saaf-suthra, imandar aur mazedaar banate hain. Niyam ke bina khel jhagda ban '
          'jaata hai. Referee/umpire ka kaam niyam par nazar rakhna hai - uska faisla maanna '
          'khiladi ki sabse badi imandaari hai, chahe faisla apne khilaf ho.'),
    ('tbl', ['Khel', 'Team', 'Samay', 'Khaas niyam'],
     [['Cricket', '11 khiladi', 'Overs/innings', 'Ek over me 6 gend; LBW-out ke niyam'],
      ['Football', '11 khiladi', '90 minute (2 half)', 'Haath se nahi - sirf goalkeeper'],
      ['Kabaddi', '7 khiladi', '2 half', 'Ek saans me dhaav - "kabaddi kabaddi" bolna'],
      ['Kho-kho', '9 ya 12', '2 innings', 'Ek hi disha me bhaag - palti ok nahi'],
      ['Badminton', 'Ek/do', '21 point game', 'Net par gend - 3 game tak match'],
      ['Volleyball', '6 khiladi', '25 point set', 'Gend zameen na chhue - 3 touch ke andar']]),
    ('h2', '2. Khel kaise khelte hain - buniyadi baatein'),
    ('p', 'Har khel me shuruat (kick-off/serve/coin), scoring, foul (galti) aur jeet ke niyam hote '
          'hain. Jaise football me sirf goalkeeper haath lagata hai, offside ka niyam hota hai; '
          'cricket me 6 gend ka over, no-ball aur wicket ke prakar; kabaddi me saans tootne par '
          'wapsi. Khel ki safai (fair play) - cheating nahi, doosre khiladi ko chot nahi, referee ka '
          'adar - yeh sab khel ko sundar banate hain.'),
    ('tbl', ['Shabd', 'Matlab'],
     [['Umpire/referee', 'Faisla karne wala'],
      ['Foul', 'Niyam todna'],
      ['Penalty', 'Galti ki sazaa - free kick/point'],
      ['Fair play', 'Imandaari se khelna'],
      ['Timeout', 'Khel beech me rukna - team ki baat-chit'],
      ['Trophy/medal', 'Jeet ka inaam']]),
    ('h2', '3. Khel se jeevan me kya milta hai'),
    ('p', 'Khel se sirf fitness nahi, kai zindagi ki seekh milti hai - team me kaam karna, haar '
          'ko sahna, jeet par ghuroor (arrogance) na karna, niyam ka adar, time ki pabandi aur '
          'saathi ki madad. Khel me chot lagne par turant batana aur ilaaj karana chahiye. Aaj '
          'Bharat me kai khel pratiyogitaayein hain - local, school, district se lekar Olympics tak; '
          'khiladi ko achhi khaan-paan, neend aur abhyas teeno chahiye.'),
    ('sol', 'Sawaal: Football aur cricket ke teen-ten niyam likho.',
     '(1) Football: 11 khiladi, 90 minute (2 half), sirf goalkeeper haath lagata hai, aur galti par '
     'free kick/penalty. (2) Cricket: 11 khiladi, 6 gend ka over, out ke prakar (bowled, catch, LBW) '
     'aur no-ball/wide par extra run. (3) Dono me: umpire/referee ka faisla maanna aur fair play. '
     '(4) Chot lagnpar khel rukta hai - khiladi ki suraksha pehle. (5) Aakhir me likho: niyam khel '
     'ka "saancha" hai - isse hi khel khel lagta hai.'),
    ('warn', 'Galti: haar kar referee ya saathi ko dosh dena. Faisla galat lage to captain ke zariye '
             'shaant tareeke se baat karo - gussa khel aur team dono bigadta hai.'),
    ('note', 'Yaad rakho: hockey Bharat ka rashtriya khel mana jaata hai - Major Dhyan Chand ki '
          'salana (birthday 29 August) "National Sports Day" hai. Olympics me Bharat ne hockey me '
          'sabse zyada medal jeete (8 gold). Khel ko khaas pehchaan dene ke liye "Khel Ratna" '
          'award milta hai.'),
    ('quiz', 'Referee ka kaam kya hai?', 'Niyam par nazar rakhna aur faisla dena - imandaari se.'),
    ('quiz', 'Fair play ka matlab kya?', 'Imandaari se khelna - cheating aur chot se bachna.'),
    ('try', 'Khel ka scorecard', 'Kisi ek khel ka scorecard banao (jaise cricket ke 5 over ka ya '
            'badminton ka 21-point). Uske niyam neeche likho - scoring kaise hoti hai.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Har khel me niyam kyun zaroori hain?', 'Khel saaf-imandar aur mazedaar rehta hai, jhagda '
         'nahi hota.'),
        ('Football me kitne khiladi hote hain?', '11 - ek goalkeeper ke saath.'),
        ('Kabaddi ka khaas niyam kya hai?', 'Ek saans me dhaav - "kabaddi kabaddi" bolte hue.'),
        ('Foul aur penalty me antar likho.', 'Foul = galti; penalty = us galti ki sazaa.'),
        ('Khel se kaunsi zindagi ki seekh milti hai?', 'Teamwork, niyam, samay-pabandi, haar-jeet '
         'sahna.'),
        ('National Sports Day kab hai?', '29 August - Major Dhyan Chand ka janmdin.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Cricket me ek over me kitni gend?', '6.'),
        ('Kho-kho me khiladi kitne?', '9 ya 12.'),
        ('Badminton match kitne game ka?', '3 game tak - har game 21 point ka.'),
        ('Chot lagne par pehla kadam?', 'Khel rokna, first aid, doctor/bado ko batana.'),
        ('Volleyball me ek team me kitne khiladi?', '6.'),
        ('Ek line: khel ka sabse bada inaam?', 'Sikhna aur imandaari - trophy uske baad.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 23: Safety, Discipline and Teamwork
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch23-safety-teamwork')] = [
    ('h2', '1. Suraksha ke niyam - ghar, school aur bahar'),
    ('p', 'Suraksha ka matlab hai - soch kar kaam karna, taaki chot na ho. Sadak par: left-right dekh '
          'kar chalo, zebra-crossing use karo, bus me latak kar safar na karo, helmet/patti '
          'zaroori. Ghar me: geele haath se switch na chhuo, gas badhne par turant band karo, sharab '
          'ke keede khane se pehle maa-papa ko batao. School me: seedhi par daudna nahi, pyala-bottle '
          'se dhakke nahi. Paani me: bade ke saath hi, gehri jagah nahi. Aag lage to paani ke baj'
          'aye - ruk kar "fire brigade 101" aur bado ko batao.'),
    ('tbl', ['Jagah', 'Khatra', 'Bachav'],
     [['Sadak', 'Gaadiyan', 'Left-right dekh kar, zebra-crossing, helmet'],
      ['Ghar', 'Bijli, gas, garam bartan', 'Geele haath nahi, gas band, handle pakad kar uthana'],
      ['School', 'Seedhi, khel, dhaak', 'Daurna nahi, niyam manna'],
      ['Paani', 'Doobna', 'Bade ke saath, ekel mein nahi'],
      ['Aag', 'Bhaagne me khatra', 'Ruk kar - 101, bado ko batao, lift se nahi - seedhi se']]),
    ('h2', '2. Anushasan (discipline) kya hai?'),
    ('p', 'Anushasan ka matlab hai - niyam manna apne aap ki marzi se, kyunki woh sahi hai. Subah '
          'samay par uthna, school time par pahunchana, homework waqt par karna, apni cheezein sambhal '
          'ke rakhna - yeh sab anushasan hai. Anushasan se samay aur urja bachti hai; bade aadmi '
          'banne ka pehla kadam yahi hai. Iska ulta hai aalas aur laaparwahi - dono apni aur '
          'doosron ki taklif ka kaaran bante hain.'),
    ('tbl', ['Anushasan', 'Kaisa farak'],
     [['Samay par uthna-sona', 'Din theek chalta hai, taza raho'],
      ['Homework waqt par', 'Padhai me aage, tension kam'],
      ['Safai rakhna', 'Bimaari kam, khushbu'],
      ['Baat karne ka tarika', 'Rishte achhe, jhagda kam'],
      ['Niyam manna', 'Suraksha aur bharosa']]),
    ('h2', '3. Teamwork - mil kar kaam karna'),
    ('p', 'Teamwork ka matlab hai - ek lakshya ke liye sab milkar kaam karna, har kisi ka kaam baanta '
          'hua. Achhe team ke lakshan: ek-doosre ki baat sunna, apna kaam theek se karna, zaroorat '
          'par saathi ki madad, jhagda hote hi shaant karna, aur jeet ka shrey team ko dena. Achha '
          'leader sirf saamne nahi daudta - woh saathi ki shakti pehchaan kar sahi kaam deta hai aur '
          'galti apni maanta hai.'),
    ('sol', 'Sawaal: Ek achhe team ki paanch khaas baat likho.',
     '(1) Lakshya saaf hota hai - sab ek disha me chalte hain. (2) Kaam baanta jaata hai - har '
     'vyakti ki shakti ke hisaab se. (3) Baat-cheet khuli hoti hai - sunte hain, dosh nahi dete. '
     '(4) Saathi ki madad aur badhai dono milti hai. (5) Galti par sulah - "humari galti" kehte '
     'hain, "teri galti" nahi. Aakhir me likho: team mil kar wo kar sakti hai jo akela nahi kar '
     'sakta.'),
    ('warn', 'Galti: woh sochna ki "jaan par khatra hai to veerta dikhana hai". Aag-ho ya paani, '
             'turant nikalna aur bado ko batana hi samajhdari hai - ladne ka dikhawa nahi. Aur '
             'khuli chhat-roof ya khade paani me akela jana bilkul mana.'),
    ('note', 'Yaad rakho: aapaatkaal (emergency) ke number - Police 100, Fire 101, Ambulance 102 '
          '(ya 108), Aapda prabandhan 108/112. Inhe zubani yaad rakho aur bade ke saath ek baar '
          'practice karo - kis call me kya bolna hai.'),
    ('quiz', 'Aag lagne par kaunsa number?', '101 - fire brigade (aur bado ko bhi turant batao).'),
    ('quiz', 'Anushasan ka matlab kya hai?', 'Niyam manna apni marzi se kyunki woh sahi hai.'),
    ('try', 'Team project', 'Apne 3 doston ke saath milkar ek chhota project karo - school ka safai '
            'abhiyan ya paudhe lagana. Kaam baanto (ek kaagaz, ek paani, ek likhne wala). Neeche '
            'likho: kaun kya karta hai aur kaise kaam aasan laga.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Sadak par suraksha ke do niyam likho.', 'Left-right dekh kar chalo; zebra-crossing aur '
         'helmet use karo.'),
        ('Ghar me bijli ki suraksha ka ek niyam?', 'Geele haath se switch/plug na chhuo.'),
        ('Aag, bijli ya paani ki aapda me kya karna?', 'Ruk kar bado ko batana aur 101/108 par call - '
         'bina soch samajhe koodna nahi.'),
        ('Anushasan se kya-kya faayde?', 'Samay bachta hai, padhai aage, bimaari kam, rishte achhe.'),
        ('Achhe team ke do lakshan likho.', 'Ek-doosre ki baat sunna; kaam baant kar karna.'),
        ('Aapda ka number likho - police, fire, ambulance.', '100, 101, 108/102 (emergency 112).'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Ek kaam jisme teamwork zaroori?', 'Cricket match, school drama, safai abhiyan.'),
        ('Leader ka ek khaas gun likho.', 'Saathi ki shakti pehchaan kar kaam dena; galti apni maanna.'),
        ('School me suraksha ka ek niyam?', 'Seedhi par daudna nahi - ek line me.'),
        ('Kya khade paani me akela jaana theek?', 'Nahi - bade ke saath, safety ke saath.'),
        ('Kisi se jhagda ho jaaye to kya?', 'Shaant ho kar baat karo aur zaroorat par teacher/bado ko '
         'batao.'),
        ('Ek line: suraksha, anushasan aur teamwork ka jod?', 'Teenon mil kar achha vidyarthi aur '
         'achha samaj banate hain.'),
    ]),
]

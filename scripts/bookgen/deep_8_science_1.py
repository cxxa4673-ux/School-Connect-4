#!/usr/bin/env python3
"""
deep_8_science_1.py - Class 8 Science, chapters 1-5.

Investigative science, invisible living world (microorganisms), health,
electricity (magnetic + heating effects), exploring forces.
Full textbook depth, Hinglish style.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 1: Exploring the Investigative World of Science
# --------------------------------------------------------------------------
DEEP[(8, 'science', 'ch01-investigative-science')] = [
    ('h2', '1. Science kaise kaam karti hai?'),
    ('p', 'Science sirf kitaab ka gyaan nahi - ek tarika hai sochne ka: dekho, poochho, test karo aur '
          'natija samjho. Isi ko "scientific method" kehte hain. Jaise subah khet me patte peele '
          'dikhein - sawaal bana: kyun peele hain? Andaaza lagaya: paani ki kami se. Phir ek chhota '
          'prayog - kuchh paudhon ko paani diya, kuchh ko nahi. Natija dekha aur samjha. Yahi science '
          'hai - shak (doubt) se shuru, saboot (evidence) par ant.'),
    ('tbl', ['Kadam', 'Matlab', 'Udaharan'],
     [['Nirikshan', 'Dhyan se dekhna aur likhna', 'Patte peele dikhe'],
      ['Prashna', 'Sawaal banana', 'Patte peele kyun hue?'],
      ['Anumaan (hypothesis)', 'Test ho sakne wala andaaza', 'Paani ki kami se'],
      ['Prayog', 'Test karna - sirf ek cheez badlo', 'Paani wale vs bina paani wale paudhe'],
      ['Natija', 'Data dekh kar nishkarsh', 'Paani wale hare rahe'],
      ['Punravritti', 'Dohra kar jaanch', 'Kai baar, kai paudhon par']]),
    ('h2', '2. Fair test aur variable'),
    ('p', 'Fair test me sirf ek cheez badli jaati hai (independent variable) aur baaki sab same '
          '(controlled) rakha jaata hai. Phir jo naapa jaata hai (dependent variable) uska faisla '
          'hota hai. Agar do cheezein saath badal den (paani aur khaad) to pata nahi chalega ki asar '
          'kisne dikhaya. Isliye "ek baar me ek" ka niyam yaad rakho. Aur jahan possible ho, "central '
          '(control) group" bhi rakho - jise kuchh nahi diya.'),
    ('tbl', ['Variable', 'Matlab', 'Udaharan'],
     [['Independent', 'Jo hum jaanbujhkar badalte hain', 'Paani diya ya nahi'],
      ['Dependent', 'Jo naapte hain (natija)', 'Paudhe ki unchai, patte ka rang'],
      ['Controlled', 'Jo same rakhte hain', 'Mitti, dhoop, patra (pot), samay'],
      ['Control group', 'Bina badlav wala samuh', 'Bina paani wale paudhe']]),
    ('h2', '3. Maap, safai aur scientific soch'),
    ('p', 'Science me maap (measurement) ka bada role hai - lambai metre se, ganit litre se, samay '
          'second se, taapman degree se, dar (mass) kilogram se. Maap ke bina natija sirf "laga" '
          'rehta hai - number me likhne se saaf hota hai. Scientific soch ke gun: jigyasa (curiosity), '
          'imandaari - jo mila wahi likho, dohra kar jaanch, aur doosron ke vichaar sunna. "Mujhe '
          'lagta hai" se "mere data se pata chalta hai" tak ka safar hi science hai.'),
    ('sol', 'Sawaal: "Kya khaad se paudhe tez badhte hain?" - is sawaal ka fair test kaise karoge?',
     '(1) Anumaan: khaad wale paudhe tez badhenge. (2) Do samuh lo - ek me khaad, doosre me nahi. '
     '(3) Baaki sab same rakho: mitti, paani ki matra, dhoop, patra, paudhe ki shuruaati unchai. '
     '(4) Har hafte 4 hafton tak unchai naapo aur likho. (5) Natija: agar khaad wala samuh zyada '
     'badha to anumaan sahi; warna galat - dono natija science hai. Aakhir me likho: dohra kar '
     'jaanch karna zaroori hai.'),
    ('warn', 'Galti: ek hi prayog ke ek hi paudhe se nishkarsh nikalna. Ek paudha ka natija ittefaq '
             'ho sakta hai - kam se kam 5-10 paudhe har samuh me lo, aur kai baar dohrao.'),
    ('note', 'Yaad rakho: "hypothesis" galat hone se science fail nahi hoti - galat hypothesis bhi '
             'gyaan deta hai ki "yeh raasta nahi hai". Thomas Edison ne bulb ke liye 1000 se zyada '
             'tarike try kiye; usne kaha - main fail nahi hua, 1000 tarike dhoondh liye jo kaam nahi '
             'karte.'),
    ('quiz', 'Scientific method ka doosra kadam kya hai?', 'Prashna (sawaal) banana - nirikshan ke '
            'baad.'),
    ('quiz', 'Fair test me kitne variable badalte hain?', 'Sirf ek (independent variable).'),
    ('try', 'Mera chhota prayog', 'Ghar par ek fair test karo - do gilas me same paani, ek me cheeni '
            'ki chammach, doosre me nahi. Kis me zyada der tak kuchh dikhta hai? Data likho aur '
            'nishkarsh banao.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Scientific method ke chaar kadam likho.', 'Nirikshan, prashna, anumaan, prayog - phir natija '
         'aur punravritti.'),
        ('Anumaan aur nishkarsh me antar likho.', 'Anumaan = pehle ka testable andaaza; nishkarsh = '
         'data ke baad ka faisla.'),
        ('Controlled variable ka matlab batao.', 'Jo cheezein same rakhi jaati hain, taaki natija saaf '
         'ho.'),
        ('Maap ke teen udaharan aur unki ikai likho.', 'Lambai (metre), dar (kg), samay (second).'),
        ('Fair test kyun zaroori hai?', 'Taaki pata chale ki asar kis cheez ne dikhaya - saaf natija.'),
        ('Ek line: science ka asli hathiyar kya hai?', 'Saboot (evidence) aur jaanch (test).'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Agar hypothesis galat nikle to kya karein?', 'Naya hypothesis banao aur dobara test karo - '
         'yeh science ka normal hissa hai.'),
        ('Control group kyun rakhte hain?', 'Tulna ke liye - kuchh nahi hua to bhi kya hota, yeh dekhne '
         'ke liye.'),
        ('Ek "laga" bhaav wala sa waqt likho jab data ne kuchh aur bataya.', 'Apne anubhav se likho.'),
        ('Safai se kya matlab?', 'Prayog saaf-suthra karna, auzaar saaf, natija imandaari se likhna.'),
        ('Do scientific attitude likho.', 'Jigyasa aur imandaari (doubt karna, jaanch karna).'),
        ('Ek aisa sawaal likho jo test ho sake.', 'Jaise: "gehun paani ki kitni matra me sabse tez '
         'ugta hai?"'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 2: The Invisible Living World - Microorganisms
# --------------------------------------------------------------------------
DEEP[(8, 'science', 'ch02-invisible-living-world')] = [
    ('h2', '1. Sukshm jeev (microorganisms) kya hain?'),
    ('p', 'Microorganisms wo jeev hain jo aankh se nahi dikhte - unhe microscope se dekhte hain. Ye '
          'har jagah hain - hawa, paani, mitti, sharir ke andar aur bahar. Sabse chhote virus hote '
          'hain, naak ke chhote bacteria, usse bade fungi aur protozoa. Kuchh laabh dete hain, kuchh '
          'bimaari - isliye unhe dushman nahi, do tarah ke doston-jaisa samajhna chahiye.'),
    ('tbl', ['Prakar', 'Udaharan', 'Khaas baat'],
     [['Bacteria', 'Lactobacillus, Rhizobium', 'Dahi, daalein, nitrogen pakadna'],
      ['Virus', 'Corona, polio, influenza', 'Zinda-koshika ke andar hi badhta hai'],
      ['Fungi', 'Yeast, mushroom, kavak', 'Bread, idli, kai bimariyan'],
      ['Algae', 'Spirogyra, kelp', 'Paani me - oxygen banate hain'],
      ['Protozoa', 'Amoeba, Plasmodium', 'Malaria jaise rog']]),
    ('h2', '2. Laabhdayak microorganisms'),
    ('p', 'Useful microorganisms: (1) Dahi, chaas, paneer - Lactobacillus (bacteria). (2) Bread, '
          'idli, dosa, bhature - yeast (fungi) se achai (fermentation) - woh aata (dough) me badhkar '
          'CO2 chhodta hai. (3) Achaar-bhang - bhi bacteria se. (4) Antibiotic - Penicillin '
          '(Penicillium fungus se) - bacteria ke rog ka ilaaj. (5) Vaccine - kamzor keetanu se '
          'sharir me immunity. (6) Khadir me Rhizobium aur blue-green algae hawa ka nitrogen pakad '
          'kar mitti upjau banate hain. (7) Safai - kachre paani ko saaf karne me bacteria kaam '
          'karte hain.'),
    ('tbl', ['Kaam', 'Kaunsa jeev', 'Natija'],
     [['Dahi-jaman', 'Lactobacillus', 'Dahi, chaas, paneer'],
      ['Achai (fermentation)', 'Yeast', 'Bread, idli, alcohol'],
      ['Antibiotic', 'Penicillium', 'Penicillin - rog ka ilaaj'],
      ['Vaccine', 'Kamzor keetanu', 'Immunity - bimaari se bachaav'],
      ['Nitrogen pakadna', 'Rhizobium', 'Mitti upjau - daalein'],
      ['Kachra saaf karna', 'Bacteria', 'Saaf paani (sewage treatment)']]),
    ('h2', '3. Hanikarak microorganisms aur bachaav'),
    ('p', 'Kuchh microorganisms bimaari dete hain: typhoid, TB, cholera, food poisoning (bacteria), '
          'sardi-khansi, corona, polio (virus), malaria-dengue (protozoa/machhar), daad-khajli '
          '(fungi). Spread: hawa, paani, khana, chhu-ne aur machhar se. Bachaav: saaf paani, haath '
          'dhona, khana dhak kar khana, tike (vaccine) lagwana, machhardani aur paani rukne na dena. '
          'Aur antibiotic sirf doctor ke kehne par - bina zaroorat khane se bacteria "dawa-tike" '
          'ban jaate hain.'),
    ('sol', 'Sawaal: Dahi jamne me microorganisms ka kya role hai? Kram me likho.',
     '(1) Doodh ko halka garam karke usme thoda dahi (starter) milate hain. (2) Starter me '
     'Lactobacillus bacteria hote hain. (3) Woh doodh ki cheeni (lactose) ko kha kar lactic acid '
     'banate hain. (4) Acid se doodh ka protein jam kar dahi ban jaata hai - swad khatta. (5) Garmi '
     'me yeh jaldi hota hai, thandi me dheere - isliye dahi jamaane ka samay badalta hai. Aakhir me '
     'likho: isliye dahi ek "jeeta hua" khana hai - usme achhe bacteria hote hain.'),
    ('warn', 'Galti: antibiotic ko sardi-khansi me khud le lena. Sardi-khansi zyadatar virus se hoti '
             'hai - antibiotic virus par asar nahi karta; bina zaroorat lene se harm hi hota hai.'),
    ('note', 'Yaad rakho: Alexander Fleming ne 1928 me Penicillin khoja tha - kai zindagi bachane wali '
             'pehli antibiotic. Aur "pasteurization" (Louis Pasteur) me doodh ko garam karke thanda '
             'karte hain - isse hanikarak bacteria mar jaate hain, swad-khaas khoob rehti hai.'),
    ('quiz', 'Dahi me kaunsa microorganism hota hai?', 'Lactobacillus - bacteria.'),
    ('quiz', 'Yeast se kya banta hai?', 'Bread, idli, dosa - achai (fermentation) se.'),
    ('try', 'Chhota prayog', 'Do glass doodh lein - ek me chamach bhar dahi, doosre me kuchh nahi. '
            'Donon ko same jagah rakho, 6-8 ghante baad dekho. Data likho aur nishkarsh banao.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Microorganisms ke paanch prakar likho.', 'Bacteria, virus, fungi, algae, protozoa.'),
        ('Antibiotic kahan se milta hai?', 'Microorganisms (fungi/bacteria) se - jaise Penicillium se '
         'Penicillin.'),
        ('Vaccine kaise kaam karti hai?', 'Kamzor/mare hue keetanu se sharir me immunity banti hai.'),
        ('Rhizobium ka kya faayda hai?', 'Daalein ki jadon me rehkar hawa ka nitrogen pakadta hai - '
         'mitti upjau.'),
        ('Malaria kaise failta hai?', 'Plasmodium protozoa machhar (female Anopheles) ke katne se.'),
        ('Khaana kharab hone se bachne ke do tarike?', 'Dhak kar rakhna, thanda/fridge me rakhna, '
         'ubal kar khana.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Fermentation kya hai?', 'Microorganisms se cheeni ko alcohol/acid me badalna - CO2 bhi banta '
         'hai.'),
        ('Pasteurization kaise karte hain?', 'Doodh ko ek nishchit taapman tak garam karke jaldi '
         'thanda karna.'),
        ('Virus aur bacteria me ek antar?', 'Virus bahut chhota hai aur zinda koshika ke andar hi '
         'badhta hai.'),
        ('Khaane ko preserva kaise karte hain?', 'Namak, cheeni, tel, sirka (vinegar), fridge - '
         'microbes ki vriddhi rokna.'),
        ('Haath dhone se kaun-kaun se rog rukte hain?', 'Pet ke rog, typhoid, sardi-khansi, corona.'),
        ('Ek line: microorganisms dushman hain ya dost?', 'Dono - kuchh laabh, kuchh nuksan; safai se '
         'hanikarak wale rokte hain.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 3: Health - The Ultimate Treasure
# --------------------------------------------------------------------------
DEEP[(8, 'science', 'ch03-health')] = [
    ('h2', '1. Swasthya kya hai?'),
    ('p', 'Sehat ka matlab sirf bimari na hona nahi - sharir aur mann dono ka swasth hona. Swasth '
          'vyakti ka sharir theek se badhta hai, wazan-mana theek hota hai, woh kaam me tez aur '
          'khush rehta hai. Swasthya ke chaar stambh hain: santulit aahar, vyayam, aaraam-neend, '
          'aur safai (hygiene). Inme se ek bhi kamzor pade to swasthya bigadta hai.'),
    ('tbl', ['Stambh', 'Kya karna'],
     [['Santulit aahar', 'Har paudh-tatv sahi matra me - anaj, dal, doodh, sabzi, phal'],
      ['Vyayam', 'Roz 60 minute khel-daud-yoga'],
      ['Aaraam', '7-9 ghante neend, din me aaram'],
      ['Safai', 'Roz nahana, haath dhona, saaf paani, safai']]),
    ('h2', '2. Nutrients aur kami se hone wale rog'),
    ('p', 'Aahar se hume carbohydrate (urja), protein (badhna-marammat), fat (bhandar), vitamins aur '
          'minerals (suraksha aur kaam) aur paani milta hai. Kisi ek ki lambi kami se "deficiency '
          'disease" hoti hai - jaise vitamin A ki kami se raat me kam dikhna (night blindness), '
          'vitamin C se sarkari (scurvy - maasoode se khoon), vitamin D se reket (hadii kamzor), '
          'loha ki kami se khun ki kami (anaemia), aur iodine ki kami se ghetar (goitre). Isliye '
          'khana rang-barangi lo - ek hi cheez par nahi rehna.'),
    ('tbl', ['Kami kiski', 'Rog', 'Kahan se milta hai'],
     [['Vitamin A', 'Raat me kam dikhna', 'Gajar, papita, doodh, hari sabzi'],
      ['Vitamin C', 'Scurvy - maasoode se khoon', 'Nimbu, santra, amla'],
      ['Vitamin D', 'Rickets - hadii kamzor', 'Dhoop, doodh, andaa'],
      ['Iron (loha)', 'Anaemia - khoon ki kami', 'Palak, gud, chana'],
      ['Iodine', 'Goitre - ghetar', 'Iodine wala namak'],
      ['Calcium', 'Hadii-daant kamzor', 'Doodh, dahi, til']]),
    ('h2', '3. Safai, tike aur jeevan-shaili'),
    ('p', 'Safai: roz nahana, sabun se haath dhona (khane se pehle aur shauch ke baad), naakhun '
          'kaatna, saaf kapde, saaf paani, khana dhak kar rakhna. Tike (vaccination): bachpan me '
          'BCG, polio, DPT, khasra; bade hone par bhi zaroorat ke hisaab se. Aur jeevan-shaili: '
          'junk food kam, screen time seemit, mitha-salt-cheeni kam, dhoompan-sharab se door '
          '(bigdon me unki zaroorat nahi). Mann ki sehat bhi utni hi zaroori - udaasi/krodh ko '
          'pehchaan kar baat karna.'),
    ('sol', 'Sawaal: Santulit aahar ke paanch hisse likho aur har ek ka ek udaharan do.',
     '(1) Carbohydrate (urja) - chawal, roti, aalu. (2) Protein (badhna-marammat) - dal, doodh, '
     'andaa. (3) Fat (bhandar-urja) - ghee, tel (thoda). (4) Vitamins-minerals (suraksha aur kaam) - '
     'sabzi, phal, doodh. (5) Paani-fibre (paachan) - 8-10 glass paani, salat-chhilka anaaj. Aakhir '
     'me likho: thali me rang jitne zyada, poshan utna pura.'),
    ('warn', 'Galti: sirf "pet bhar gaya" ko sehat samajhna. Bazaar ke chips aur cold drink se pet '
             'bhar jaata hai par poshan nahi milta - aise "khaali kaalo" (empty calories) se mota-pan '
             'aur kamzori dono aate hain.'),
    ('note', 'Yaad rakho: "Swasthya hi sabse bada dhan hai" - aur ise bachane ke liye "swasthya '
             'check-up" bhi zaroori hai. Vaccination ki wajah se chechak (smallpox) duniya se '
             'khatam ho gayi aur polio Bharat se lagbhag khatam hai - science ka sabse bada tohfa.'),
    ('quiz', 'Swasthya ke chaar stambh likho.', 'Santulit aahar, vyayam, aaraam-neend, safai.'),
    ('quiz', 'Vitamin C ki kami se kaunsa rog?', 'Scurvy (sarkari).'),
    ('try', 'Mera swasthya audit', 'Ek hafta apni aadatein likho - kitne ghante neend, kitne minute '
            'khel, kitna junk food, kitna paani. Neeche likho: kya ek cheez badloge aur kaise?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Swasthya aur bimari me antar likho.', 'Swasthya = sharir-mann ki achhi sthiti; bimari = '
         'uska bigadna.'),
        ('Protein aur carbohydrate ka kaam batao.', 'Protein - badhna-marammat; carbohydrate - urja.'),
        ('Anaemia kya hai aur kyun hota hai?', 'Khoon ki kami - loha (iron) ki kami se.'),
        ('Goitre kis kami se hota hai?', 'Iodine ki kami se - ghetar.'),
        ('Vaccination kyun zaroori hai?', 'Rog se pehle bachav - immunity banati hai.'),
        ('Safai ke teen niyam likho.', 'Roz nahana, sabun se haath dhona, saaf paani-khana.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Raat me kam dikhna kis kami se?', 'Vitamin A ki kami se.'),
        ('Doodh se kaunse do nutrients milte hain?', 'Calcium aur protein (vitamin D bhi).'),
        ('Vyayam ke do faayde likho.', 'Muscles-bal aur dhyan; neend achhi; bimaari kam.'),
        ('Junk food se kya nuksan?', 'Mota-pan, daant kharab, poshan ki kami.'),
        ('Mann ki sehat kaise rakhein?', 'Baat karo, aaram karo, khelo, screen time seemit rakho.'),
        ('Ek line: sabse sasta aur bada dhan?', 'Swasthya - ise roz banao, ek din me nahi.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 4: Electricity - Magnetic and Heating Effects
# --------------------------------------------------------------------------
DEEP[(8, 'science', 'ch04-electricity-effects')] = [
    ('h2', '1. Vidyut dhara aur uske asar'),
    ('p', 'Bijli ke taar me charge ka bahav (current) hota hai - ampere me naapte hain. Kuchh '
          'padarth current ko aasani se jaane dete hain (conductors - taamba, aluminium) aur kuchh '
          'rok dete hain (insulators - rabber, lakdi, plastic). Jab current kisi taar se guzarta hai '
          'to teen main asar dikh sakte hain: garmi, chumbak (magnetic) aur prakash. Lamp, heater '
          'aur bulb garmi ke asar par chalte hain; motor, bell aur speaker chumbak ke asar par.'),
    ('tbl', ['Asar', 'Kaise', 'Udaharan'],
     [['Heating effect', 'Current se taar garam', 'Heater, iron, bulb, fuse'],
      ['Magnetic effect', 'Current wale taar ke aas-paas chumbak-kshetra', 'Motor, bell, speaker'],
      ['Chemical effect', 'Current se rasayanik badlav', 'Battery charge, electroplating'],
      ['Lighting effect', 'Garmi se roshni', 'Bulb, CFL, LED']]),
    ('h2', '2. Heating effect aur fuse'),
    ('p', 'Garmi (heating effect) ka asar: taar jitna patla aur lamba hoga, utni zyada garmi '
          '(resistance zyada). Isliye heater ke taar motti (nichrome) aur bulb ka filament patla '
          'hoti hai. Isi asar se "fuse" kaam karta hai - ghar ke bijli-taal me patla taar lagta '
          'hai; zyada current aaye to woh pighal kar circuit tod deta hai aur bade upkaran '
          '(appliances) bach jaate hain. Circuit me fuse hamesha "live" taar me lagta hai.'),
    ('tbl', ['Upkaran', 'Kaunsa asar'],
     [['Bulb / LED', 'Heating-light'],
      ['Heater / iron', 'Heating'],
      ['Fuse', 'Heating - safety ke liye'],
      ['Electric bell', 'Magnetic'],
      ['Fan / motor', 'Magnetic'],
      ['Electromagnet (crane)', 'Magnetic - bhaari loha uthana']]),
    ('h2', '3. Magnetic effect aur electromagnet'),
    ('p', 'Oersted ne 1820 me dekha - current wale taar ke paas rakhi compass sui hilti hai. Matlab '
          'current ke aas-paas "chumbak-kshetra" (magnetic field) banta hai. Isse "electromagnet" '
          'banta hai: loha ki keel par insulated taar lipte, current do - keel chumbak ban jaati '
          'hai; current band ho to chumbak-khatam. Isi tarah electric bell, motor, fan, crane aur '
          'speaker chalte hain. Chumbak ke do dhruv hote hain - north-south; same dhruv ek doosre '
          'ko dhakelte hain, alag-alag khinchte hain.'),
    ('sol', 'Sawaal: Ghar ke bijli circuit me fuse kyun lagta hai? Chain me samjhao.',
     '(1) Zyada upkaranon se zyada current maang banta hai. (2) Kharab upkaran ya short-circuit se '
     'current hadd se zyada ho jaata hai. (3) Bina bachaav wale taar garam hokar aag pakad sakte '
     'hain. (4) Fuse ka patla taar zyada current par pighal jaata hai - circuit turant toot jaata '
     'hai. (5) Isliye upkaran aur ghar dono bach jaate hain. Aakhir me likho: fuse ek sasta guard '
     'hai - iski "ampere" rating sahi lagni chahiye.'),
    ('warn', 'Galti: fuse ki jagah taar ya panni (coin) lagana. Usse bachaav khatam ho jaata hai - '
             'bijli ka jhatka lag sakta hai aur aag bhi lag sakti hai. Hamesha sahi rating ka fuse '
             'lagao.'),
    ('note', 'Yaad rakho: "MCB" (Miniature Circuit Breaker) aaj fuse ki jagah aata hai - current '
             'zyada hone par switch khud off ho jaata hai; usse dobara "on" kar sakte hain. Aur '
             'bijli ke kaam me "live, neutral aur earth" teen taar hote hain - geela haath aur '
             'kharab earth bilkul khatarnak hote hain.'),
    ('quiz', 'Oersted ne kya khoja?', 'Current wale taar ke paas chumbak-kshetra hota hai - magnetic '
            'effect.'),
    ('quiz', 'Electromagnet ko chumbak kaise banate hain?', 'Insulated taar ki kanghi (coil) me '
            'current dene se - current band hone par chumbakatv khatam.'),
    ('try', 'Safety check', 'Ghar ke bijli-taal dekho: fuse/MCB ki rating kya likhi hai? Koi taar '
            'jali hui dikhe to bado ko batao. Neeche likho: bijli ki do savdhaniyan.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Conductor aur insulator me antar likho.', 'Conductor current jaane deta hai (taamba); '
         'insulator rok deta hai (rabber).'),
        ('Heating effect ke do upyog likho.', 'Heater/iron aur bulb - garmi/roshni ke liye.'),
        ('Fuse kis dhaatu ka banate hain aur kyun?', 'Sasta aur kam pighalne wala dhaatu - zyada '
         'current par turant pighal jaata hai.'),
        ('Magnetic effect ke do upyog likho.', 'Fan/motor, electric bell, crane ka electromagnet.'),
        ('Electromagnet aur pakka chumbak me antar?', 'Electromagnet current se on-off hota hai; '
         'pakka chumbak laak se.'),
        ('Bijli ke circuit me earth taar kyun lagta hai?', 'Jhatka/leak se bachaav ke liye - current '
         'zameen me chala jaata hai.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Resistance kya hai?', 'Current ke raaste ka rukaavat - patla-lamba taar zyada.'),
        ('Nichrome kis kaam aata hai?', 'Heater/fuse ke taar ke liye - garmi pahanchane wala.'),
        ('MCB kya hai?', 'Auto switch that trips on overload - fuse ka naya roop.'),
        ('Bijli ka jhatka lagna se kaise bachein?', 'Geela haath nahi, switch se band, plastic-rabber '
         'insulated taar.'),
        ('Motor me kya badalta hai?', 'Bijli ki urja ko gati (motion) me - magnetic effect se.'),
        ('Ek line: Oersted ka prayog ka kya matlab?', 'Bijli aur chumbakatv juDe hain - ek se doosra '
         'banta hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 5: Exploring Forces
# --------------------------------------------------------------------------
DEEP[(8, 'science', 'ch05-exploring-forces')] = [
    ('h2', '1. Bal (force) kya hai?'),
    ('p', 'Force matlab dhakka (push) ya khinchav (pull) jo cheez ko hilata, rokta, modta ya aakar '
          'badalta hai. Force ke bina cheez apni halat me nahi badalti - kitaab rakhi rehti hai, '
          'gend chalti rehti hai. Force ka asar: gati shuru-khatam badalna, aakar ya dhaan badalna '
          'aur direction badalna. Force ki ikai newton (N) hai; yeh ek sadish (vector) hai - uski '
          'maatra (magnitude) aur disha (direction) dono hoti hai.'),
    ('tbl', ['Force ka asar', 'Udaharan'],
     [['Sthir cheez hilna', 'Rakhi kitaab ko dhakka'],
      ['Chalti cheez rukna', 'Ball ko pakadna'],
      ['Gati (speed) badalna', 'Cycle par zor lagana'],
      ['Disha badalna', 'Bat se ball ka modna'],
      ['Aakar badalna', 'Aata (dough) ko dabana']]),
    ('h2', '2. Contact aur non-contact force'),
    ('p', 'Contact force tab lagta hai jab cheezein ek doosre ko chhooti hain - jaise hath se dhakka '
          '(muscular), zameen ka fan (friction), deewar ka normal force. Non-contact force door se '
          'lagta hai - jaise gravity (prithvi ka khinchav), chumbakiya (magnet ka khinchav/dhakka) '
          'aur static bijli (electrostatic - baalon me kanghi se chipakna). Friction ek zaroori '
          'contact force hai - iske bina chalna-rukna namumkin hai; par ise tel/grease se kam aur '
          'ret (sandpaper) se zyada karte hain.'),
    ('tbl', ['Force', 'Prakar', 'Udaharan'],
     [['Muscular', 'Contact', 'Bojh uthana, kheench-na'],
      ['Friction', 'Contact', 'Zameen par chalna, brake'],
      ['Normal', 'Contact', 'Mez ka kitaab ko sahara'],
      ['Gravitational', 'Non-contact', 'Seb ka girna, chaand ka prithvi ke aas'],
      ['Magnetic', 'Non-contact', 'Chumbak se pin khinch-na'],
      ['Electrostatic', 'Non-contact', 'Kanghi se kagaz ke tukde']]),
    ('h2', '3. Gharshan (friction), gurutv (gravity) aur dabaav'),
    ('p', 'Friction: do cheezon ki satah (surface) ke beech rukaavat; gati ke viruddh lagti hai. Yeh '
          'kam karne ke liye tel/grease, ball-bearing aur "smooth" satah; badhane ke liye grooved '
          'soles, tyre ke daane aur ret. Gravity: prithvi har cheez ko apni taraf khinchti hai; isi '
          'se wazan (weight) hota hai. Wazan = dar × g (g ~ 9.8 m/s2, aas-paas 10 le lete hain). '
          'Dhruv (mass) har jagah same rehta hai, wazan chaand par kam ho jaata hai - kyunki chaand '
          'ki gravity kam hai.'),
    ('sol', 'Sawaal: Friction ke laabh aur nuksan likho, aur use ghatane-badhane ke tarike batao.',
     '(1) Laabh: chalna-rukna, brake, likhna, kaapi-pencil pakadna, tyre ka grip. (2) Nuksan: '
     'machine ke parts ghiste hain, urja barbad, garmi paida. (3) Ghatane ke tarike: tel/grease '
     'lagana, ball-bearing, satah polish, paani/lehar (streamlined) aakar. (4) Badhane ke tarike: '
     'tyre me daane, farash par groov, ret-farsh, jute ki rassi. (5) Aakhir me likho: friction na '
     'ho to na chalein na rukein - isliye "zaroori bura" hai.'),
    ('warn', 'Galti: wazan (weight) aur dhruv (mass) ko ek samajhna. Dhruv = padarth ki matra (kg), '
             'har jagah same. Wazan = gravity ka khinchav (newton), jagah ke saath badalta hai - '
             'chaand par 1/6.'),
    ('note', 'Yaad rakho: Newton ne bataya - jab tak koi bahari force na lage, cheez apni halat me '
             'rehti hai (sthir sthir, gati me gati). Isi liye bus achanak rukne par hum aage jhukte '
             'hain - yeh "jadata" (inertia) hai, hamari galti nahi.'),
    ('quiz', 'Force ki ikai kya hai?', 'Newton (N).'),
    ('quiz', 'Non-contact force ke do udaharan likho.', 'Gravitational aur magnetic (electrostatic '
            'bhi).'),
    ('try', 'Friction ka test', 'Ek kaagaz/mez par kitaab ko dhakka do - pehle saada, phir kapde ke '
            'tukde par. Kis par zyada force laga? Likho: kyun aisa hua.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Force kise kehte hain?', 'Dhakka ya khinchav jo cheez ki halat badalta hai - gati, aakar ya '
         'disha.'),
        ('Contact aur non-contact force me antar likho.', 'Contact me cheezein chhooti hain; '
         'non-contact door se kaam karta hai.'),
        ('Friction hamesha kis disha me lagti hai?', 'Gati ke viruddh (opposite).'),
        ('Gravity se wazan kaise banta hai?', 'Prithvi ke khinchav se - wazan = mass × g.'),
        ('Chaand par wazan kam kyun hota hai?', 'Chaand ki gravity prithvi se kam hai (lagbhag 1/6).'),
        ('Friction badhane ke do tarike likho.', 'Tyre me daane, farsh par groov/ret.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Muscular force ka ek udaharan likho.', 'Bojh uthana ya rassi kheench-na.'),
        ('Nadi me chalna mushkil kyun?', 'Paani ka bahav (drag) viruddh force lagta hai.'),
        ('Ball-bearing kya karta hai?', 'Ghisat-ghisat ko rolling me badal kar friction kam karta '
         'hai.'),
        ('Mass aur weight ki ikaiyan likho.', 'Mass - kilogram; weight - newton.'),
        ('Static bijli ka ek udaharan do.', 'Kanghi se baal/kagaz ke tukde chipakna.'),
        ('Ek line: force ke bina kya hota?', 'Kuchh nahi badalta - sthir sthir, chalti chalti.'),
    ]),
]

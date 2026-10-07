#!/usr/bin/env python3
"""
deep_7_science_1.py - Class 7 Science, chapter 1-6.

Science kaise badalti hai, acid-base-neutral, bijli ke circuit, dhaatu-adhaatu,
badlav (physical/chemical) aur adolescence - poore explanation ke saath.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Chapter 1: The Ever-Evolving World of Science
# --------------------------------------------------------------------------
DEEP[(7, 'science', 'ch01-ever-evolving-science')] = [
    ('h2', '1. Science ek tarika hai, sirf kitaab nahi'),
    ('p', 'Science ka matlab hai duniya ko samajhne ka tarika - dekhna, sawaal poochhna, sochna, prayog '
          'karna aur natija likhna. Isi kram ko "scientific method" kehte hain. Jo aaj sach maana jaata '
          'hai, kal naye prayog usse badal sakte hain - isi liye science kabhi rukti nahi.'),
    ('tbl', ['Kadam', 'Kya karte hain', 'Udaharan'],
     [['Nirikshan', 'dhyan se dekhna aur likhna', 'paudhe ka din-bhar suraj ki taraf mudna'],
      ['Sawaal', 'kyun/how poochhna', 'paudha suraj ki taraf kyun mudta hai?'],
      ['Anuman (hypothesis)', 'ek samajh banana', 'roshni ki taraf badhta hai'],
      ['Prayog', 'jaanch karna', 'ek paudhe ko andhere me rakho'],
      ['Natija', 'dekhe hue ko likhna', 'andhere me paudha nahi muda -> roshni ka asar']]),
    ('h2', '2. Scientific method - ek asli udaharan'),
    ('p', 'Maanao tumne dekha ki chai ki patti garm paani me jaldi rang chhodti hai. (1) Sawaal: garmi ka '
          'asar kya hai? (2) Hypothesis: garm paani me rang jaldi nikalta hai. (3) Prayog: teen glass lo - '
          'ek thanda, ek normal, ek garm. Teenon me barabar patti aur barabar samay. (4) Natija: garm paani '
          'ka rang sabse gehra. (5) Niskarsh: garmi se rang jaldi nikalta hai.'),
    ('p', 'Dhyan do: prayog me sirf ek cheez badalni chahiye (yahan paani ka taapman), baaki sab (pati ki '
          'maatra, samay, glass) wahi rehna chahiye. Aise prayog ko "controlled experiment" kehte hain.'),
    ('h2', '3. Science roz-marra me'),
    ('p', 'Subah ka alarm, mobile ki battery, doctor ka injection, bijli ka meter, kheti ki khad, mausam '
          'ki bhabhkhawal - sab science hai. Insaan ne science se dawa, machine, sadak, internet aur '
          'aakash-yatra tak ki hai. Par science ke saath zimmedari bhi chahiye - plastic, pradushan aur '
          'land ka galat use hamare hi banaye hue hain.'),
    ('sol', 'Sawaal: Ek "controlled experiment" ka udaharan likho jisme tum batao konsi cheez badal rahi '
            'hai aur konsi same hai.',
     '(1) Sawaal: kaagaz ka tukda kitni jaldi geela hota hai - chashni me ya saade paani me? (2) Badalti '
     'cheez: drav (paani/ chashni). (3) Same cheezein: kaagaz ke tukde ka size, taapman aur samay. '
     '(4) Natija: jo jaldi geela hota hai wo likho. (5) Ant me likho: ek-ek cheez badalne se hi saaf '
     'natija milta hai.'),
    ('warn', 'Galti: ek saath do cheezein badal dena (paani garm bhi karna aur namak bhi daalna) - phir '
             'pata nahi chalta kaunsi cheez ne asar kiya. Isi liye ek baar me ek hi cheez badlo.'),
    ('note', 'Yaad rakho: science me "mujhe lagta hai" kaafi nahi - "prayog se pata chala" chahiye. Sabse '
             'badhiya scientist wah hai jo apni hi baat ko galat sabit karne ki koshish karta hai.'),
    ('quiz', 'Scientific method ke pachh kadam likho.', 'Nirikshan, sawaal, anuman, prayog, natija.'),
    ('quiz', 'Controlled experiment me kitni cheezein badalti hain?', 'Ek.'),
    ('try', 'Meri jaanch', 'Apne ghar me ek chhota experiment socho (jaise: gud ka paani me ghulne ka '
            'samay, ya bulb kitni der me garam hota hai). 5 line me likho - sawaal, anuman, saman, prayog, '
            'natija.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Scientific method kya hai?', 'Dekhne-sawaal-jaanch-likhne ka tarika jisse hum sach tak pahuchte '
         'hain.'),
        ('Hypothesis kya hota hai?', 'Ek samajh/andaaza jo prayog se jaanchta hai.'),
        ('Prayog me saman cheezein kyun rakhni chahiye?', 'Taaki pata chale asar kis cheez ka tha.'),
        ('Science kabhi ruk-ti kyun nahi?', 'Kyunki naye prayog purane vichaar badalte rehte hain.'),
        ('Ek line likho: science ka fayda?', 'Dawa, machine, bijli aur jaankari se zindagi aasan aur '
         'surakshit banti hai.'),
        ('Natija kaise likhna chahiye?', 'Jo dekha wahi saaf-shaf likhna - apni pasand ka nahi.'),
    ]),
    ('ex', 'Aur abhyas: roshni ke saath', [
        ('Nirikshan aur natija me farak likho.', 'Nirikshan me dekte hain; natija me likhte hain ki kya '
         'nikla.'),
        ('Ek sawaal likho jo tum science se poochhna chahoge.', 'Jaise "barish ka paani meetha kyun hota '
         'hai?"'),
        ('Science padhne se kya aadat banti hai?', 'Sawaal poochhna aur saboot maangna.'),
        ('Ek line likho: andha vishwas aur science me farak?', 'Andha vishwas bina jaanch maanta hai; '
         'science jaanch kar maanta hai.'),
        ('Aaj ka ek invention likho jise tum sabse zaroori maante ho.', 'Bijli, dawa, mobile, ya safai ka '
         'system - koi bhi, karan ke saath.'),
        ('Scientist ka kya kaam hota hai?', 'Sawaal poochhna, prayog karna aur sach batana.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 2: Acidic, Basic and Neutral Substances
# --------------------------------------------------------------------------
DEEP[(7, 'science', 'ch02-acidic-basic-neutral')] = [
    ('h2', '1. Teeno prakar ke padarth'),
    ('p', 'Kuch padarth khatte (sour) hote hain - nimbu, imli, sirka, dahi. Inhe acid kehte hain. Kuch '
          'padarth kadwe aur chhuone par saban-wale hote hain - saabun, baking soda, chuna. Inhe base '
          'kehte hain. Aur kuch padarth na khatte na kadwe - paani, namak ka paani. Ye neutral hote hain.'),
    ('tbl', ['Prakar', 'Swad/Ehsas', 'Udaharan'],
     [['Acid (aml)', 'khatta', 'nimbu, sirka, imli, dahi, amrud'],
      ['Base (kshar)', 'kadwa, saban wala', 'saabun, baking soda, chuna, dentifrice'],
      ['Neutral', 'na khatta na kadwa', 'paani, namak ka paani, cheeni ka paani']]),
    ('h2', '2. Indicator se pehchano'),
    ('p', 'Kha kar test karna khatarnak ho sakta hai - isliye "indicator" use karte hain. Indica-tor ek '
          'aisa padarth hai jo acid ya base ke saath milne par rang badalta hai. Litmus paper sabse aam '
          'hai: acid me neela litmus laal ho jaata hai, base me laal litmus neela.'),
    ('tbl', ['Indicator', 'Acid me', 'Base me'],
     [['Neela litmus', 'laal ho jaata hai', 'neela hi rehta hai'],
      ['Laal litmus', 'laal hi rehta hai', 'neela ho jaata hai'],
      ['Haldi', 'peela hi rehta hai', 'laal-brown ho jaata hai'],
      ['Chinar ka phool (China rose)', 'gulabi/dark pink', 'hara ho jaata hai'],
      ['Phenolphthalein', 'rang nahi', 'gulabi ho jaata hai']]),
    ('h2', '3. Natural indicators aur neutralisation'),
    ('p', 'Ghar me milne wale indicator: haldi, chukandar (beetroot) ka ras, chinar/petunia ka phool, '
          'nariyal ka tel. Inhe kaagaz par lagakar ya ras nikaal kar test kar sakte hain.'),
    ('p', 'Acid aur base milane par dono ka asar khatam ho jaata hai aur namak + paani banta hai. Isi ko '
          '"neutralisation" kehte hain. Isi liye pet me acid badhne par doctor "antacid" deta hai (base), '
          'aur kheton me tez khatti mitti me chuna daalte hain.'),
    ('sol', 'Sawaal: Tumhare paas sirka hai. Batao wo acid hai ya base - teen tarikon se, aur likho har '
            'tarike me kya dikhega.',
     '(1) Neela litmus: laal ho jayega - isse pata chala acid hai. (2) Chinar ka phool ka ras: gulabi/dark '
     'ho jayega. (3) Baking soda dalne par: bhaap (bubbles) banegi - acid-base ki re-ektshan. (4) Ant me '
     'likho: teenon test milkar pakka kar dete hain ki sirka acid hai.'),
    ('warn', 'Galti: acid ko kabhi chakhna ya ungli se chhuna nahi - wo jalan (burn) kar sakta hai. Test '
             'sirf indicator se karo. Aur tez acid par paani daalna khatarnak hota hai - acid ko paani me '
             'dhire daalte hain, paani ko acid me nahi.'),
    ('note', 'Yaad rakho: amlaashay (pet) me hydrochloric acid hota hai jo khana pachaata hai. Par zyada '
             'acid se "acidity" hoti hai - antacid (base) usse shaant karta hai.'),
    ('quiz', 'Litmus paper acid me kaisa hota hai?', 'Neela litmus laal ho jaata hai.'),
    ('quiz', 'Neutralisation me kya banta hai?', 'Namak aur paani (acid + base).'),
    ('try', 'Ghar ke padarth test karo', 'Nimbu ka ras, dahi, saabun ka paani, baking soda ka paani aur '
            'saada paani - paanch cheezein lo. Chinar ka phool ka ras ya haldi-paani indicator banao aur '
            'table me likho: kaun acid, kaun base, kaun neutral.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Acid ke do udaharan do.', 'Nimbu aur sirka (ya imli, dahi).'),
        ('Base ke do udaharan do.', 'Saabun aur baking soda (ya chuna).'),
        ('Indicator kya hota hai?', 'Aisa padarth jo acid/base se milne par rang badalta hai.'),
        ('Teen natural indicators ke naam likho.', 'Haldi, chinar ka phool, chukandar.'),
        ('Neutralisation ka ek roz-marra ka udaharan do.', 'Acidity me antacid ya aag par baking soda.'),
        ('Acid barish (acid rain) kis se banti hai?', 'Hawa me pradushan ki gas acid me badal kar barish ke '
         'saath aati hai.'),
    ]),
    ('ex', 'Aur abhyas: socho aur samjho', [
        ('Agar laal litmus base me daalein to kya hoga?', 'Neela ho jayega.'),
        ('Haldi base me kaisa ho jaata hai?', 'Laal-brown.'),
        ('Kya namak ka paani acid hai?', 'Nahi - neutral hai.'),
        ('Doodh kharab hone par khatta kyun ho jaata hai?', 'Bacteria se lactic acid banta hai.'),
        ('Ek line likho: indicator ka fayda?', 'Bina chakhe aur bina khatre acid/base pata chalta hai.'),
        ('Kheton me chuna kyun daalte hain?', 'Khatti mitti ko neutral karne ke liye.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 3: Electricity - Circuits and their Components
# --------------------------------------------------------------------------
DEEP[(7, 'science', 'ch03-electricity-circuits')] = [
    ('h2', '1. Circuit kya hai?'),
    ('p', 'Bijli ek jagah se doosri jagah taar ke andar bahti hai. Jab taar, battery, bulb aur switch '
          'milakar ek band ghera (loop) banate hain, use circuit kehte hain. Circuit band ho to bijli '
          'behti hai (bulb jalta hai), khula ho to nahi.'),
    ('tbl', ['Hissa', 'Kaam'],
     [['Battery/cell', 'bijli ki shakti deti hai'],
      ['Taar (copper)', 'bijli ko le jaata hai'],
      ['Bulb', 'bijli ka asar dikhata hai - roshni'],
      ['Switch', 'circuit band/tod karta hai'],
      ['Fuse', 'zyada bijli se bachaata hai']]),
    ('h2', '2. Change hona aur na hona'),
    ('p', 'Circuit me bijli ke "behne" ke liye sab hisse sahi tarah jude hone chahiye. Agar taar kahi se '
          'kati ho ya switch khula ho, to bijli nahi behti aur bulb nahi jalta. Isi liye ghar me bijli '
          'jane par pehle main switch check karte hain.'),
    ('p', 'Battery ke do sire hote hain: dhan (+ve) aur rinn (-ve). Circuit me bijli dhan se rinn ki taraf '
          'bahti hai (asal me electrons rinn se dhan ki taraf). Bulb jal raha hai to circuit band hai - '
          'yahi pakka saboot hai.'),
    ('tbl', ['Stithi', 'Bulb', 'Kyun'],
     [['Taar sahi se juda', 'jalta hai', 'circuit band hai - bijli beh rahi hai'],
      ['Switch khula', 'nahi jalta', 'circuit toota hua hai'],
      ['Taar katin', 'nahi jalta', 'loop pura nahi hai'],
      ['Battery ulta lagi', 'jalta hai (kuch me nahi)', 'circuit band hai, sirf dhaar ulta']]),
    ('h2', '3. Suvidha aur suraksha'),
    ('p', 'Bijli hamare ghar, school, aspatal sab chalati hai - bulb, pankha, TV, fridge. Par usse '
          'suraksha zaroori hai: bhige haath se switch nahi chhuna, taar khatkhati (loose) na chhodna, ek '
          'socket me zyada plug nahi ghusaana, aur kharab taar bade ko dikhana.'),
    ('sol', 'Sawaal: Tumhari torch nahi jala rahi. Kya-kya karan ho sakte hain aur kaise pata karoge?',
     '(1) Cell khatam: naya cell lagakar dekho. (2) Cell ulti: sahi tarike se lagao (+ se +). (3) Bulb dhila '
     'ya jal gaya: bulb ko ghumao, ya doosra bulb lagao. (4) Connection ka dhila: taar bulb ke base se '
     'sahi lagao. (5) Ant me likho: ek-ek karan badal kar hi pakka karo - kahin ek hi baar me sab na badlo.'),
    ('warn', 'Galti: ghar ki mains bijli (socket) se apne haath se prayog karna. Ye bahut khatarnak hai - '
             'school me sirf battery/cell wale circuit se prayog karo. Aur ek galti: switch ON rakhte hue '
             'taar jodna.'),
    ('note', 'Yaad rakho: bijli ke achhe conductor (taar - copper, aluminium) aur badhe kharab conductor '
             '(rubber, wood, plastic) hote hain. Isliye taar ke oopar rubber/plastic chadha hota hai - '
             'usse current nahi lagti.'),
    ('quiz', 'Circuit band hone ka kya matlab hai?', 'Bijli ka pura ghera poora hai - bijli beh rahi hai.'),
    ('quiz', 'Bulb jal raha hai to kya nishkarsh nikalta hai?', 'Circuit band hai aur bijli beh rahi hai.'),
    ('try', 'Circuit banao', 'Ek cell, do taare, ek bulb aur switch lo (school kit se). Phir switch se '
            'circuit khol-band karke dekho. Ek table banao: switch OFF me bulb, switch ON me bulb - aur '
            'likho kyun.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Circuit kya hai?', 'Taar-battery-bulb ka band ghera jisme bijli behti hai.'),
        ('Circuit khula honay par bulb kyun nahi jalta?', 'Kyunki bijli ka rasta poora nahi hota.'),
        ('Battery ke do sire kaun-kaun?', 'Dhan (+) aur rinn (-).'),
        ('Switch ka kaam kya hai?', 'Circuit band/tod karna - bijli ko rokna ya chalana.'),
        ('Bahut zyada bijli se bachane wala hissa kaunsa hai?', 'Fuse.'),
        ('Bijli suraksha ke do niyam likho.', 'Bhige haath se switch na chhuna; khatkhati taar bade ko '
         'dikhana.'),
    ]),
    ('ex', 'Aur abhyas: conductor aur insulator', [
        ('Do conductor likho.', 'Copper aur aluminium (ya loha).'),
        ('Do insulator likho.', 'Rubber aur plastic (ya lakdi, kaanch).'),
        ('Ek line likho: taar par plastic kyun hota hai?', 'Taaki current humare haath na lage - suraksha.'),
        ('Kya lakdi se bijli guzar sakti hai?', 'Nahi - wo insulator hai (geela ho to khatra).'),
        ('Bijli bachane ke do tarika likho.', 'Bina zaroorat light-fan band karna; LED bulb aur 5-star '
         'samaan use karna.'),
        ('Ek line likho: bijli kahan-kahan se milti hai?', 'Koyla, paani (dam), suraj (solar) aur hawa '
         '(windmill) se.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 4: Metals and Non-metals
# --------------------------------------------------------------------------
DEEP[(7, 'science', 'ch04-metals-and-nonmetals')] = [
    ('h2', '1. Dhaatu aur adhaatu ki pehchaan'),
    ('p', 'Duniya ke sau se zyada tattva hain, unhe do bade hisson me baant sakte hain: dhaatu (metals) '
          'aur adhaatu (non-metals). Dhaatu chamakdar (shiny), kadiya (hard) hoti hain aur chot se ? '
          'chadar (sheet) ya taar (wire) ban jaati hain. Adhaatu aam taur par chamakdar nahi, narm ya '
          'bhaurbhuri hoti hain aur bijli nahi guzaarti.'),
    ('tbl', ['Gun', 'Dhaatu', 'Adhaatu'],
     [['Chamak', 'chamakdar (shiny)', 'chamak bhuri/halka'],
      ['Kadha/', 'kadi', 'naram/ bhaurbhuri'],
      ['Taar/Sheet', 'ban jaate hain', 'toot jaate hain'],
      ['Bijli', 'achhi chalak (conductor)', 'insulator (graphite?)'],
      ['Sanget', 'bajte hain (ghanti)', 'nahi bajte (sulphur)']]),
    ('h2', '2. Acid-base test ke saath dhaatu'),
    ('p', 'Dhaatu acid se mil kar gas banati hain - ye hydrogen gas hoti hai jo jalte mombatti se "pop" '
          'ki aawaz karti hai. Metro me acid daalne par zinc ki chloride banti hai. Adhaatu aam taur par '
          'acid se aise react nahi karti.'),
    ('p', 'Dhaatu aur oxygen mil kar "oxide" banate hain - jaise loha me jang (rust) - ye loha ka oxide '
          'hai. Aise metal oxide aam taur par base hote hain; adhaatu ke oxide (jaise carbon dioxide) acid '
          'hote hain - isliye CO2 paani me daalne par amla banata hai.'),
    ('tbl', ['Padarth', 'Kaam', 'Pehchaan'],
     [['Loha (iron)', 'ghar, pul, machine', 'jang lagta hai - nami se'],
      ['Aluminium', 'bartan, foil, khidki', 'halka hai - hawa me nahi jangta'],
      ['Copper', 'taar, bartan', 'brown-red rang'],
      ['Sona (gold)', 'gehne', 'kabhi jang nahi lagta - mehnga'],
      ['Chandi (silver)', 'gehne, samaan', 'safed chamak']]),
    ('h2', '3. Milaap (alloys)'),
    ('p', 'Do ya zyada dhaatu milaakar "alloy" banate hain - jaise loha + carbon = steel (majboot), '
          'copper + zinc = brass (peela), copper + tin = bronze, aur loha + carbon + nichrome = stainless '
          'steel (jang nahi lagta). Alloy se dhaatu ke gun behtar ho jaate hain.'),
    ('sol', 'Sawaal: Loha, copper aur sona - teeno dhaatu hain, phir bhi sona gehne me kyun use hota hai?',
     '(1) Sona bahut kam react karta hai - hawa-paani se mil kar kharab nahi hota. (2) Isliye wo sadiyon '
     'tak chamakta rehta hai (jang nahi lagta). (3) Loha nami me jaldi jang lagata hai; copper par hari '
     'parat (verdigris) aa jaati hai. (4) Ant me likho: isliye sona mehnga bhi hai aur gehne ke liye '
     'behtar.'),
    ('warn', 'Galti: sone ko "dhaatu nahi" samajhna ya graphite (pencil ka black) ko dhaatu kehna. Graphite '
             'ek adhaatu hai par bijli guzaarti hai - yahi sabse bada exception hai, ise yaad rakho.'),
    ('note', 'Yaad rakho: mercury ek aisi dhaatu hai jo kamre ke taapman par drav (liquid) rehti hai - '
             'thermometer me isi ki istemal hoti thi.'),
    ('quiz', 'Dhaatu ke do gun likho.', 'Chamakdar aur taar/sheet ban jaati hai (aur bijli guzaarti hai).'),
    ('quiz', 'Jang kis dhaatu par lagta hai?', 'Loha - hawa aur nami ke saath mil kar loha ka oxide banta '
            'hai.'),
    ('try', 'Ghar ke dhaatu-nonmetal', 'Ghar se 10 cheezein chuno (chaab, taar, khidki, bartan, pencil, '
            'mombatti) aur table banao: naam | dhaatu/ adhaatu | kyun laga.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Dhaatu ke chaar gun likho.', 'Chamakdar, kadi, taar/sheet banane wale, bijli ka conductor.'),
        ('Adhaatu ke do udaharan do.', 'Sulphur aur carbon (ya oxygen, chlorine).'),
        ('Jang kya hai?', 'Loha par hawa-paani se bana loha ka oxide - laal-bhoora parat.'),
        ('Alloy kya hai? Do udaharan do.', 'Do ya zyada dhaatu ka mel; steel, brass, bronze.'),
        ('Dhaatu acid se mil kar kaunsi gas deti hai?', 'Hydrogen gas - jalti mombatti se "pop" aawaz.'),
        ('Khana pakane ke bartan dhaatu ke kyun hote hain?', 'Kyunki dhaatu garmi achhe se le jaati hai.'),
    ]),
    ('ex', 'Aur abhyas: gun pehchano', [
        ('Sona kis liye mashhoor hai?', 'Kabhi jang nahi lagta - chamak bani rehti hai.'),
        ('Enamel ya paint loha par kyun lagate hain?', 'Hawa-paani se rok kar jang rokne ke liye.'),
        ('Ek dhaatu jo hawa me halki hai?', 'Aluminium.'),
        ('Ek adhaatu jo bijli guzaarta hai?', 'Graphite (pencil me).'),
        ('Ek line likho: khanan (mining) kya hai?', 'Zameen se dhaatu-koyla nikalne ka kaam.'),
        ('Bartan dhone ke baad sukhane ka fayda?', 'Paani se bachav - jang aur kharabi kam.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 5: Changes Around Us
# --------------------------------------------------------------------------
DEEP[(7, 'science', 'ch05-changes-around-us')] = [
    ('h2', '1. Badlav har jagah'),
    ('p', 'Doodh se dahi, paani se barf, aate se roti, kaagaz jalana, loha par jang - sab badlav hain. '
          'Kuch badlav wapas ho jaate hain (reversible) aur kuch nahi hote (irreversible). Kuch me sirf '
          'roop badalta hai (physical) aur kuch me naya padarth banta hai (chemical).'),
    ('tbl', ['Badlav', 'Kya hota hai', 'Wapas?'],
     [['Paani - barf', 'sirf roop (physical)', 'haan - pighal kar paani'],
      ['Kaagaz phadna', 'sirf shape', 'nahi - jodne par bhi nishaan'],
      ['Kaagaz jalna', 'naya padarth (raakh, dhuaan)', 'nahi - chemical'],
      ['Doodh - dahi', 'naya padarth', 'nahi - chemical'],
      ['Mombatti pighalna', 'sirf roop', 'haan - jamne par'],
      ['Loha par jang', 'naya padarth', 'nahi - chemical']]),
    ('h2', '2. Physical aur chemical badlav me farak'),
    ('p', 'Physical badlav me padarth wahi rehta hai - sirf uska aakaar, size ya avastha badalti hai '
          '(paani-baraf-bhaap). Chemical badlav me naya padarth banta hai - uske gun bhi badal jaate hain '
          '(jalna, jang, pachna). Chemical badlav aam taur par wapas nahi hota.'),
    ('tbl', ['Adhaar', 'Physical badlav', 'Chemical badlav'],
     [['Naya padarth', 'nahi banta', 'banta hai'],
      ['Wapas karna', 'aasan', 'mushkil/namumkin'],
      ['Udaharan', 'pighalna, katna, ghulna', 'jalna, jang, dahi jamna'],
      ['Urja (energy)', 'aam taur par lagti nahi', 'garmi/roshni nikal sakti hai']]),
    ('h2', '3. Badlav tez ya dheema'),
    ('p', 'Kuch badlav turant hote hain - kaagaz jalna, dhamaka. Kuch dheere-dheere - loha par jang, '
          'paudhon ka badhna. Kuch badlavon me garmi nikalta hai (jalna - exothermic) aur kuch me lagti '
          'hai (pakna, pighalna). Best example: khana banana - sabzi kaatna physical, pakna chemical badlav '
          'hai.'),
    ('sol', 'Sawaal: Roti banana ek hi kriya me dono badlav kaise hain?',
     '(1) Aata godhna aur belna: physical badlav - sirf shape badalta hai. (2) Roti sekna: chemical badlav - '
     'garmi se aata ka roop aur swad badalta hai, naya padarth banta hai. (3) Roti ke thande hone par uska '
     'friable banna bhi badlav hai. (4) Ant me likho: isliye ek hi kaam me dono badlav milte hain.'),
    ('warn', 'Galti: har "wapas na hone wale" badlav ko chemical samajhna. Kaagaz ka phadna wapas nahi hota '
             'par wo physical hai - kyunki naya padarth nahi bana. Sabse pehla test "naya padarth bana?" '
             'yahi hai.'),
    ('note', 'Yaad rakho: garmi dene wale chemical badlav ko exothermic (jalna) aur garmi lene wale ko '
             'endothermic (khana pakna, ice pighalna) kehte hain.'),
    ('quiz', 'Physical badlav ka ek test likho.', 'Naya padarth nahi banta - sirf roop/size/avastha badalti '
            'hai.'),
    ('quiz', 'Ek irreversible badlav likho.', 'Kaagaz jalna / doodh se dahi / loha par jang.'),
    ('try', 'Badlav ki jaanch', 'Pa paanch kaam karo: kaagaz phadna, kaagaz jalana, cheeni ka ghulna, '
            'mombatti pighalna, aata godhna. Har ek ke saamne likho: physical ya chemical, aur kyun.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Physical badlav kya hai?', 'Badlav jisme naya padarth nahi banta - sirf roop badalta hai.'),
        ('Chemical badlav kya hai?', 'Badlav jisme naya padarth banta hai (jalna, jang).'),
        ('Paani ka bhaap banna kaunsa badlav hai?', 'Physical - sirf avastha badli, paani wahi hai.'),
        ('Doodh se dahi jamna kaunsa badlav hai?', 'Chemical - naya padarth (dahi) banta hai.'),
        ('Exothermic badlav ka ek udaharan do.', 'Kaagaz/mombatti jalna - garmi nikalta hai.'),
        ('Endothermic badlav ka ek udaharan do.', 'Barf pighalna ya khana pakna - garmi lagti hai.'),
    ]),
    ('ex', 'Aur abhyas: socho aur likho', [
        ('Loha par jang dheema badlav hai ya tez?', 'Dheema - hafton me hota hai.'),
        ('Chai me cheeni ka ghulna kaunsa badlav?', 'Physical - ghulne par cheeni wahi rehti hai.'),
        ('Dhamaka kaunsa badlav hai?', 'Chemical - bahut tez, naya padarth aur garmi.'),
        ('Ek line likho: badlav pehchanne ka fayda?', 'Isse pata chalta hai kya wapas ho sakta hai aur kya '
         'nahi - roz ke kaam me kaam aata hai.'),
        ('Aam ka pakaana kaunsa badlav hai?', 'Chemical - swad, rang aur narmi badalte hain.'),
        ('Cutting vegetables is physical or chemical?', 'Physical - sirf shape badalta hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 6: Adolescence
# --------------------------------------------------------------------------
DEEP[(7, 'science', 'ch06-adolescence')] = [
    ('h2', '1. Adolescence kya hai?'),
    ('p', 'Bachpan aur javani ke beech ke samay ko adolescence (kishoravastha) kehte hain - lgbhag 10 se '
          '19 saal. Is samay shareer tezi se badhta hai, awaz badalti hai, chehre par roayen aate hain, '
          'mann me naye vichaar aate hain. Ye badlav hormons (shareer ke ras) ke karan hote hain.'),
    ('p', 'Balavastha (puberty) me ladke-ladkiyon me alag-alag badlav aate hain. Yahi kishor (teenager) '
          'banne ka samay hai - isme koi sharm ki baat nahi; har insaan is daur se guzarta hai.'),
    ('tbl', ['Badlav', 'Ladkiyon me', 'Ladkon me'],
     [['Lambai', 'tez badhti hai', 'tez badhti hai'],
      ['Awaaz', 'halki badalti hai', 'bhaari aur gehari hoti hai'],
      ['Shareer ka dhaal', 'kamar-kulin badhti hai', 'kandhe chaudhe hote hain'],
      ['Roayen', 'sharm ke sthaanon par', 'chehra, jangha, baghal me'],
      ['Pasina/danne', 'badh jaate hain', 'badh jaate hain']]),
    ('h2', '2. Mann ka badlav aur bhaavnaayein'),
    ('p', 'Is umar me mann bhi badalta hai - khushi-gussa-dar udaasi jaldi aate-jaate hain. Dostee '
          'aham hoti jaati hai, apni pehchaan ke sawaal aate hain. Ye sab swabhavik hai. Achhi aadat - '
          'vyayam, neend, khel, kala - is daur ko aasan bana deti hai.'),
    ('h2', '3. Safai aur swasthya'),
    ('p', 'Pasina badhne se shareer ki safai zaroori ho jaati hai: roz nahana, saaf kapde, daant saaf, '
          'antim sthaanon ki safai, aur ladkiyon ko maasik dharm ke samay saaf-safai aur aaram. Har din '
          'poshak-khana aur 7-8 ghante neend zaroori hai - kam neend se chehre par dane aur thakan badhti '
          'hai.'),
    ('p', 'Adolescence me dhyaan rakhne wali baatein: nasha (tambaku, gutkha, sharab) se door rehna, '
          'saheli/dost ke dabaav me galat kaam nahi karna, aur kisi bhi sawaal par maa-paapa ya teacher se '
          'khul kar baat karna.'),
    ('sol', 'Sawaal: Adolescence me "hormons" ka kya kaam hai?',
     '(1) Hormons shareer me bante hain aur badlav ka signal dete hain. (2) Ladkiyon me oestrogen aur '
     'progesterone, ladkon me testosterone. (3) Ye lambai, avaaz, roayen aur prjanan taantra ko chalu '
     'karte hain. (4) Mann par bhi asar daalte hain - mood badalna. (5) Ant me likho: isliye ye samay '
     'badlav ka natural samay hai.'),
    ('warn', 'Galti: is daur ke badlav ko lekar sharm ya mazak banana. Har bachche ka samay alag hota hai - '
             'koi jaldi badhta hai, koi dheere. Yahi swabhavik hai, isliye kisi ka mazak nahi banana.'),
    ('note', 'Yaad rakho: 10-19 saal ko WHO kishoravastha maanta hai. Is umar me poshak-khana aur neend '
             'haddi-dimag ke vikas ke liye sabse zaroori hai.'),
    ('quiz', 'Adolescence ka samay kitna hota hai?', 'Lgbhag 10 se 19 saal.'),
    ('quiz', 'Ladkon me kaunsa hormon mukhya hai?', 'Testosterone.'),
    ('try', 'Mera badlav chart', 'Ek page par likho: pichle do saal me tumme kya-kya badlav aaye (lambai, '
            'swaad, pasand, dostee). Ant me likho: kaunsi aadat tumhe is samay sabse zyada madad kar rahi '
            'hai.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Adolescence kya hai?', 'Bachpan aur javani ke beech ka samay - 10 se 19 saal.'),
        ('Badlav kiske karan hote hain?', 'Hormons ke karan.'),
        ('Ladkiyon me ek badlav likho.', 'Kamar-kulin ka badhna / maasik dharm shuru hona.'),
        ('Ladkon me ek badlav likho.', 'Awaaz gehari hona / chehre par roayen aana.'),
        ('Is samay safai kyun zaroori hai?', 'Pasina aur daane badhne se infection aur badbu se bachne ke '
         'liye.'),
        ('Nasha se door rehna kyun zaroori hai?', 'Isse shareer-dimag kharab hote hain aur padhai-rishite '
         'bigadte hain.'),
    ]),
    ('ex', 'Aur abhyas: mann aur aadat', [
        ('Mood badalna is umar me kyun hota hai?', 'Hormons aur naye anubhavon ke karan - swabhavik hai.'),
        ('Kam neend ka kya asar hota hai?', 'Thakan, chidchidapan aur chehre par dane.'),
        ('Kis se baat karni chahiye agar kuch samajh na aaye?', 'Maa-paapa, teacher ya doctor se.'),
        ('Ek line likho: is umar ki sabse badi taakat?', 'Naye kaam seekhne ki tez shakti aur bhaavna.'),
        ('Vyayam ka kya fayda?', 'Mann shaant, shareer majboot aur neend achhi.'),
        ('Dost galat kaam ke liye kahein to?', 'Saaf manaa karo - achha dost kabhi galat kaam nahi kehta.'),
    ]),
]

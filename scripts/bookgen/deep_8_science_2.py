#!/usr/bin/env python3
"""
deep_8_science_2.py - Class 8 Science, chapters 6-9.

Pressure-winds-storms-cyclones, particulate nature of matter,
elements-compounds-mixtures, solutions. Full textbook depth, Hinglish.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 6: Pressure, Winds, Storms and Cyclones
# --------------------------------------------------------------------------
DEEP[(8, 'science', 'ch06-pressure-winds-storms')] = [
    ('h2', '1. Dabaav (pressure) kya hai?'),
    ('p', 'Pressure = bal / kshetrafal. Matlab jitna kam kshetrafal par utna bal, utna zyada dabaav. '
          'Isi liye kasai sandal (chappal) ka patla strap zyada dabaav deta hai aur nok wali sui '
          'aasani se chubh jaati hai; motor-cycle ka tyre chaura rakha jaata hai taaki zameen par '
          'kam dabaav pade aur tyre dhans na jaaye. Dabaav ki ikai pascal (Pa) hai - 1 Pa = 1 N/m2.'),
    ('tbl', ['Cheez', 'Kshetrafal', 'Dabaav'],
     [['Sui ki nok', 'Bahut kam', 'Bahut zyada - chubh jaati hai'],
      ['Kasai chappal', 'Patla strap', 'Zyada - aaram'],
      ['Tractor ka tyre', 'Chaura', 'Kam - zameen me nahi dhanta'],
      ['Building ki neev', 'Chaudi', 'Kam - zameen sah leti hai']]),
    ('h2', '2. Vayumandal ka dabaav aur hawa'),
    ('p', 'Hawa ka wazan hota hai - isliye woh sab taraf se dabaav deti hai; ise atmospheric pressure '
          'kehte hain. Samundar tal par yeh dabaav sabse zyada hota hai (pahad par kam). Isliye '
          'straw se paani peete hain - moonh se hawa kheenchte hain, andar ka dabaav kam hota hai '
          'aur bahar ka zyada dabaav paani ko upar dhakelta hai. Garam hawa halki hoti hai aur upar '
          'jaati hai - wahan kam dabaav banta hai; thandi hawa wahan daud kar jaati hai - yahi '
          '"hawa ka bahav (wind)" hai.'),
    ('tbl', ['Ghatna', 'Kyun'],
     [['Straw se paani', 'Moonh me kam dabaav - bahar ka zyada dabaav paani upar'],
      ['Garmi me hawa upar', 'Garam hawa halki - upar uthti hai'],
      ['Monsoon barish', 'Samundar se zameen ki taraf nami wali hawa'],
      ['Raat ka "sea breeze" ulta', 'Raat me zameen jaldi thandi - hawa samundar ki taraf']]),
    ('h2', '3. Toofan (storm) aur chakravat (cyclone)'),
    ('p', 'Toofan tab aata hai jab hawa ka dabaav bahut tez badalta hai - hawa tez chalti hai, baadal '
          'ghirte hain, bijli-tadit saath hoti hai. Cyclone ek bada dhabba (spiral) aakaar me ghoomta '
          'hai; uska beech "aankh" (eye) khaali aur shaant hota hai, par uske aas-paas hawa 100 km/h '
          'se zyada. Samudra ke garam paani (27°C se zyada) se energy milti hai, isliye cyclone '
          'samudri kinaron par aata hai. Bharat me Bay of Bengal aur Arabian Sea dono se, par Bay of '
          'Bengal se zyada.'),
    ('tbl', ['Cheez', 'Baat'],
     [['Cyclone ka aankh (eye)', 'Shaant khaali hissa - khatarnak samajh kar wahan na jayein'],
      ['Aankh ki deewar (eyewall)', 'Sabse tez hawa-barish'],
      ['Cyclone ke naam', 'Alag-alag desh ke naam se - jaise Amphan, Fani, Tauktae'],
      ['Warning', 'IMD radar aur satellite se pehle alert deta hai']]),
    ('sol', 'Sawaal: Cyclone aane se pehle kya-kya savdhaniyan leni chahiye? Paanch baat likho.',
     '(1) Radio/TV/mobile par IMD ki warning sunte raho. (2) Ghoshan (announcement) aaye to turant '
     'surakshit jagah - pakka ghar, school ya shelter - chale jao. (3) Dastavej, dawa, torch, paani '
     'aur khana ka ek bag taiyaar rakho. (4) Khidki-darwaze band karo, taar aur puraane ped se '
     'door raho. (5) Cyclone ke "aankh" (eye) me shaanti dekh kar bahar na niklo - doosri taraf '
     'hawa phir aati hai. Aakhir me likho: alert pehle, jaan baad me - mausam kharab hone se pehle '
     'nikalna.'),
    ('warn', 'Galti: samudra ke paas tufan ke samay nikalna ya samundar ki lehron ko dekhne jaana. '
             'Lehar (storm surge) 10-15 metre tak aati hai - bahut door tak bhaag kar aati hai aur '
             'jaan le leti hai.'),
    ('note', 'Yaad rakho: bijli (thunderstorm) me ped ke neeche ya khule maidan me khade na raho; '
             'ghar me bhi bijli ke upkaran unplug karo. IMD (India Meteorological Department) cyclone '
             'ko name deta hai - is se warning aasan hoti hai.'),
    ('quiz', 'Pressure ka formula kya hai?', 'Pressure = bal / kshetrafal (force / area).'),
    ('quiz', 'Cyclone samudra se kyun banta hai?', 'Garam samudri paani se energy milti hai - bhaap '
            'upar jaati hai aur ghoomte hue spiral banta hai.'),
    ('try', 'Dabaav ka prayog', 'Ek plastic bottle me paani bharo aur usme straw duba kar straw se '
            'phef (blow) karo - paani me bulbule bante hain. Ab straw se paani piyo. Dono me kya '
            'antar laga? Likho.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Pressure ki paribhasha aur ikai likho.', 'Bal / kshetrafal; ikai pascal (Pa).'),
        ('Sui ki nok se kyun chubhta hai?', 'Kam kshetrafal par zyada dabaav banta hai.'),
        ('Atmospheric pressure sabse zyada kahan hota hai?', 'Samundar tal par - unchai badhne par kam '
         'hota hai.'),
        ('Garam hawa upar kyun jaati hai?', 'Garam hone par phailti hai, halki hoti hai - upar uthti '
         'hai.'),
        ('Cyclone ka "aankh" kya hota hai?', 'Beech ka shaant khaali hissa - par uske baad hawa phir '
         'tez aati hai.'),
        ('Toofan me bijli ke upkaran kyun unplug karein?', 'Bijli girne par taar se jhatka aur '
         'upkaran kharab hone se bachaav.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Straw se paani peene me kya lagta hai?', 'Atmospheric pressure - bahar ka dabaav paani ko '
         'upar dhakelta hai.'),
        ('Monsoon kis disha se aata hai?', 'Samundar se zameen ki taraf - dakshin-paschim se.'),
        ('Cyclone ka naam kaun rakhta hai?', 'Kshetriya mausam kendr - alag-alag deshon ke naam se.'),
        ('IMD ka kaam kya hai?', 'Mausam ki bhavishyavani aur warning - cyclone/barish ka alert.'),
        ('Ek prakar ka toofan aur uska ek nuksan likho.', 'Cyclone - ghar tootna, ped ukhadna, baadh.'),
        ('Ek line: dabaav ka rozana udaharan?', 'Chappal-dhansi: patla strap zyada dabaav, dabaav '
         'kam karne ke liye chaura.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 7: Particulate Nature of Matter
# --------------------------------------------------------------------------
DEEP[(8, 'science', 'ch07-particulate-nature')] = [
    ('h2', '1. Padarth kanon (particles) se bana hai'),
    ('p', 'Padarth bahut chhote kanon se bana hai jo aankh se nahi dikhte. Inke beech khaali jagah '
          '(space) hoti hai - isliye paani me cheeni ghole to paani ka star (level) nahi badhta; '
          'cheeni ke kan paani ke kanon ke beech chale jaate hain. Kan lagaataar chalte rehte hain - '
          'garam hone par tez, thanda hone par dheeme. Isi gati se khushbu door tak pahunchti hai '
          '(diffusion) aur rang bina hilaye phailta hai.'),
    ('tbl', ['Gun', 'Matlab', 'Udaharan'],
     [['Kanon ka aakar', 'Bahut chhota - micro-level', 'Ek boond paani me karodon kan'],
      ['Kanon ke beech jagah', 'Khaali space', 'Cheeni ghulne par level nahi badhta'],
      ['Kanon ki gati', 'Lagaatar chalte hain', 'Khushbu ka phailna - diffusion'],
      ['Kanon ka aakarshan', 'Ek doosre ko pakadte hain', 'Thos (solid) ka aakaar theek']]),
    ('h2', '2. Teen avastha (states) - thos, drav, gas'),
    ('p', 'Thos (solid): kan kas kar lage, aakaar-nirnay pakka, sirf kam haja (vaibration). Drav '
          '(liquid): kan thode dhile, nishchit aakaar nahi par nishchit aayatan (volume), beh jaate '
          'hain. Gas: kan bahut dhile-door, na aakaar na aayatan, poore bartan me bhar jaati hai. '
          'Taapman badhne par kan tez chalte hain - thos pighal kar drav, drav khau kar gas banta '
          'hai. Thanda karne par ulta - gas se drav (sanghanan/condensation), drav se thos '
          '(jamna).'),
    ('tbl', ['Gun', 'Thos', 'Drav', 'Gas'],
     [['Kanon ki doori', 'Bahut kam', 'Kam', 'Bahut zyada'],
      ['Kanon ki gati', 'Sirf hilte hain', 'Beh jaate hain', 'Tez udte hain'],
      ['Aakaar', 'Pakka', 'Nahi pakka', 'Nahi'],
      ['Aayatan', 'Pakka', 'Pakka', 'Poore bartan me'],
      ['Dabaav se', 'Kam dabta hai (compress)', 'Thoda', 'Bahut dabti hai (compressible)']]),
    ('h2', '3. Badlav aur unke naam'),
    ('p', 'Badlav ke naam: pighalna (melting - thos se drav), jamna (freezing - drav se thos), '
          'khau (evaporation/boiling - drav se gas), sanghanan (condensation - gas se drav), '
          'unmathan (sublimation - thos se seedha gas, jaise camphor, naphthalene, barf). In sab '
          'me taapman ka role hai - bhautik badlav (physical change) me padarth wahi rehta hai, '
          'sirf avastha badalti hai.'),
    ('tbl', ['Badlav', 'Kya se kya', 'Udaharan'],
     [['Pighalna', 'Thos se drav', 'Barf ka paani banana'],
      ['Jamna', 'Drav se thos', 'Paani ka barf banana'],
      ['Khau', 'Drav se gas', 'Kapde sookhna, ubalna'],
      ['Sanghanan', 'Gas se drav', 'Baadal se baarish, thanda glass'],
      ['Unmathan', 'Thos se seedha gas', 'Camphor/naphthalene khatam']]),
    ('sol', 'Sawaal: Cheeni ghulne par paani ka star nahi badalta - kaise? Kanon ke siddhant se samjhao.',
     '(1) Paani ke kanon ke beech khaali jagah hoti hai. (2) Cheeni ke kan utni hi chhote hain ki '
     'un khaali jagahon me chale jaate hain. (3) Woh jagah bhar jaati hai par star (level) nahi '
     'badhta. (4) Saath hi cheeni ke kan paani ke kanon ke beech phail jaate hain - poore paani me '
     'madhur. (5) Aakhir me likho: isse saabit hota hai ki padarth kanon se bana hai aur kanon ke '
     'beech jagah hai.'),
    ('warn', 'Galti: "khau" aur "ubalna" ko alag-alag samajhna. Khau (evaporation) kisi bhi taapman '
             'par hoti hai - thanda paani bhi bhaap banta hai; ubalna ek nishchit taapman par hota '
             'hai. Kapde sookhne me khau hai, patile me ubalna.'),
    ('note', 'Yaad rakho: khau me padarth thanda hota hai - bhaap banne ke liye paani se garmi leti '
          'hai, isliye bahaav (cooling) hota hai. Yahi matke ka paani thanda rehne aur pasina ka '
          'science hai.'),
    ('quiz', 'Padarth kis se bana hai?', 'Kanon (particles) se - bahut chhote, beech me khaali jagah.'),
    ('quiz', 'Sublimation ka ek udaharan do.', 'Camphor ya naphthalene ka seedha gas banna.'),
    ('try', 'Diffusion test', 'Ek glass thanda paani aur ek glass garam paani lo. Dono me ek boond '
            'syahi (ink) daalo aur dekho kaunsa jaldi phailti hai. Likho: kyun? (Kanon ki gati ka '
            'rishta taapman se.)'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Kanon ke beech khaali jagah ka ek saakshya do.', 'Cheeni ghulne par paani ka star nahi '
         'badalta.'),
        ('Gas aur drav me aayatan ka kya antar?', 'Gas poore bartan me phailti hai; drav nishchit '
         'aayatan leta hai.'),
        ('Thos ko dabana mushkil kyun?', 'Kan kas kar lage hote hain - beech me jagah bahut kam.'),
        ('Sanghanan ka ek udaharan do.', 'Thanda glass ke bahar paani ki boondein; baadal se baarish.'),
        ('Physical change kise kehte hain?', 'Jisme padarth wahi rehta hai - sirf avastha/aakaar '
         'badalta hai.'),
        ('Garam paani me cheeni jaldi kyun ghulti hai?', 'Garam me kanon ki gati tez - milna jaldi.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Barf, paani aur bhaap - teenon me kya same hai?', 'Wahi padarth (H2O) - alag avastha me.'),
        ('Matke ka paani thanda kyun?', 'Khau me garmi leta hai - bahaav/cooling hota hai.'),
        ('Kapde sookhna kaunsa badlav?', 'Khau (evaporation) - drav se gas.'),
        ('Dabaav se gas kyun dabti hai?', 'Kan door-door hote hain - paas laa sakte hain.'),
        ('Camphor kahan rakhte hain?', 'Dhak kar - unmathan se khatam na ho jaaye.'),
        ('Ek line: kanon ki gati ka rozana udaharan?', 'Khushbu ka door tak pahunch-na - diffusion.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 8: Elements, Compounds and Mixtures
# --------------------------------------------------------------------------
DEEP[(8, 'science', 'ch08-elements-compounds-mixtures')] = [
    ('h2', '1. Element - sabse shudh padarth'),
    ('p', 'Element ek hi tarah ke parmaanu (atoms) se bana padarth hai - jaise loha (Fe), taamba '
          '(Cu), oxygen (O), hydrogen (H), gold (Au). Ab tak 118 element jaane gaye hain; unme se '
          'lagbhag 94 prithvi par paye jaate hain. Element ko aur tod (split) nahi kiya ja sakta '
          'sadharan rasayanik tarikon se. Element ke chinh (symbol) se hi poori duniya me ek hi '
          'boli chalti hai - H, O, C, N, Na, Cl.'),
    ('tbl', ['Element', 'Chinh', 'Kahan'],
     [['Hydrogen', 'H', 'Paani, gas'],
      ['Oxygen', 'O', 'Hawa, paani - saans'],
      ['Loha (Iron)', 'Fe', 'Dhaatu kaam, khoon'],
      ['Taamba (Copper)', 'Cu', 'Taar, bartan'],
      ['Sona', 'Au', 'Gehne'],
      ['Namak ka sodium', 'Na', 'Namak (NaCl)']]),
    ('h2', '2. Compound aur mixture'),
    ('p', 'Compound do ya zyada element ek nishchit anupat me rasayanik milap se milkar banta hai - '
          'paani H2O (hydrogen:oxygen = 2:1), namak NaCl (1:1), cheeni, chuna. Compound ke gun '
          'apne elements se alag hote hain - hydrogen jalti hai aur oxygen khud jalne me madad '
          'karta hai, par paani jalne me madad karta hai. Mixture me cheezein kisi bhi anupat me '
          'mili hoti hain aur unhe aasani se alag kiya ja sakta hai - jaise hawa (gas mixture), '
          'namak-paani, cheeni-mitti, salad.'),
    ('tbl', ['Pehchaan', 'Compound', 'Mixture'],
     [['Milne ka anupat', 'Nishchit', 'Koi bhi'],
      ['Gun', 'Naye gun - alag', 'Apne gun milkar'],
      ['Alag karna', 'Rasayanik tarike', 'Aasani se (chhaan, wachhan)'],
      ['Udaharan', 'Paani, namak, CO2', 'Hawa, namak-paani, salad']]),
    ('h2', '3. Rasayanik badlav aur symbol-formula'),
    ('p', 'Rasayanik badlav (chemical change) me naya padarth banta hai - usme warna, gas, garmi ya '
          'avadhi (precipitate) badalti dikhti hai, aur wapas purana nahi milta (jaise kagaz jala, '
          'doodh se dahi, loha me zang). Rahi (formula) me element ke chinh aur unki sankhya likhi '
          'jaati hai - H2O, CO2, NaCl, CaCO3. Neeche ki sankhya (subscript) parmaanu ki ginti batati '
          'hai. Isi tarah reaction likhna aasan hota hai.'),
    ('sol', 'Sawaal: Paani compound hai ya mixture? Karan batao.',
     '(1) Paani me hydrogen aur oxygen nishchit anupat 2:1 me rasayanik roop se jude hain. (2) Paani '
     'ke gun hydrogen-oxygen se bilkul alag hain. (3) Paani ko simple chhaan ya wachhan se alag '
     'nahi kar sakte - rasayanik tarike (vidyut apghatan) chahiye. (4) Isliye paani compound hai. '
     '(5) Aakhir me likho: namak-paani mixture hai (koi bhi anupat, aasani se khau se alag), paani '
     'khud compound hai.'),
    ('warn', 'Galti: hawa ko ek "element" samajhna. Hawa kai gas ka mixture hai - nitrogen, oxygen, '
             'CO2, argon. Element sirf ek hi tarah ke atom se banta hai.'),
    ('note', 'Yaad rakho: element ke naam se symbol aksar pehle ek-do akshar se banta hai (Hindi '
          'naam se bhi kabhi) - Fe = Ferrum (loha), Cu = Cuprum (taamba), Au = Aurum (sona), Na = '
          'Natrium. Yahi Latin naam hain. Aur "dravya (alloy)" - jaise peetal (Cu+Zn) aur '
          'kansa (Cu+Sn) - mixture hote hain, compound nahi.'),
    ('quiz', 'Element ki paribhasha likho.', 'Ek hi tarah ke atom se bana shudh padarth - jaise Fe, O.'),
    ('quiz', 'Mixture ko compound se alag kaise karenge?', 'Mixture ko bina rasayanik badlav ke '
            'alag kar sakte hain; compound nahi.'),
    ('try', 'Ghar ke padarth chhaanto', 'Apne ghar ke paanch padarth chuno aur likho - element, '
            'compound ya mixture? Jaise namak (compound), namak-paani (mixture), taar (element/'
            'alloy).'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Element ke do udaharan aur unke chinh likho.', 'Oxygen - O, taamba - Cu.'),
        ('Compound ke do udaharan do.', 'Paani (H2O), namak (NaCl).'),
        ('Rasayanik badlav ke do saakshya likho.', 'Naya padarth, gas/ushma/rang badalna - wapas na '
         'milna.'),
        ('H2O me parmaanu ki ginti batao.', 'Do hydrogen + ek oxygen.'),
        ('Kya loha me zang ek physical badlav hai?', 'Nahi - rasayanik badlav hai, naya padarth banta '
         'hai (iron oxide).'),
        ('Alloy kya hai? Ek udaharan do.', 'Dhaatuon ka mixture - peetal, kansa, steel.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Hawa kya hai?', 'Kai gas ka mixture - N2, O2, CO2, argon.'),
        ('Namak-paani se namak kaise alag karoge?', 'Khau (evaporation) karne se - namak bacha '
         'rehta hai.'),
        ('Kabhi chumaas se loha alag kiya? Kaunsa gun?', 'Haan - chumbakiya gun (magnetic property).'),
        ('Doodh se dahi kaunsa badlav?', 'Rasayanik - naya padarth, swad-gun badla.'),
        ('CO2 ka chinh kya hai?', 'Ek carbon + do oxygen.'),
        ('Ek line: element aur compound me pakka antar?', 'Element ek tarah ka atom; compound nishchit '
         'anupat me jude alag elements.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 9: Solutions - Solutes, Solvents and Solutions
# --------------------------------------------------------------------------
DEEP[(8, 'science', 'ch09-solutions')] = [
    ('h2', '1. Ghol (solution) ke hisse'),
    ('p', 'Jab ek padarth doosre me theek se ghul jaata hai aur mila hua ek jaisa (uniform) dikhta '
          'hai, use solution kehte hain. Solution ke do hisse: solute (jo ghulta hai - kam matra '
          'wala) aur solvent (jisme ghulta hai - zyada matra wala). Paani me cheeni ghuli - cheeni '
          'solute, paani solvent. Aam bolchaal me paani "universal solvent" hai - usme sabse zyada '
          'cheezein ghulti hain.'),
    ('tbl', ['Shabd', 'Matlab', 'Udaharan'],
     [['Solute', 'Jo ghulta hai (kam)', 'Cheeni, namak, oxygen'],
      ['Solvent', 'Jisme ghulta hai (zyada)', 'Paani, doodh, alcohol'],
      ['Solution', 'Uniform mila hua', 'Namak-paani, cold drink, hawa'],
      ['Saturated', 'Aur nahi ghul sakta', 'Namak ka gada ghol'],
      ['Unsaturated', 'Aur ghul sakta hai', 'Halka sharbat'],
      ['Concentrated', 'Zyada solute wala', 'Gada ghol']]),
    ('h2', '2. Ghulne ki shakti (solubility) aur asar dalne wale kaarak'),
    ('p', 'Solubility ka matlab hai - ek nishchit taapman par 100 g solvent me kitna solute ghul '
          'sakta hai. Us par teen cheezein asar karti hain: (1) taapman - garam paani me zyada '
          'ghulta hai (gases ulta - thanda paani me zyada). (2) solute-solvent ki prakriti - cheeni '
          'paani me gholti hai, tel nahi. (3) hilana/milana - hilane se ghulne ki raftaar badhti '
          'hai. Saturated solution ko garam karke ya paani badha kar dobara "unsaturate" kar sakte '
          'hain.'),
    ('tbl', ['Kaarak', 'Asar'],
     [['Taapman badhe', 'Thos ki solubility badhti (gases ki ghatti)'],
      ['Hilana', 'Jaldi ghulta hai - raftaar badhti'],
      ['Kan (particle) chhote', 'Satah zyada - jaldi ghulta'],
      ['Solvent badhe', 'Zyada ghul sakta hai - saturation door']]),
    ('h2', '3. Ghol ke prakar aur udaharan'),
    ('p', 'Solution kai tarah ke hote hain: thos-thos (alloy - peetal), thos-drav (namak-paani), '
          'drav-drav (sirka-paani), gas-drav (cold drink me CO2), gas-gas (hawa). Kuchh cheezein '
          'paani me nahi gholt in - tel, mitti; aise "insoluble" hain. Ghol (true solution) me kan '
          'itne chhote hain ki woh roshni nahi bikherte; "colloid" (doodh, dhuaan) me roshni '
          'bikherti hai (Tyndall effect); "suspension" (mitti-paani) me kan baith jaate hain.'),
    ('sol', 'Sawaal: Garam paani me cheeni jaldi kyun gholti hai? Kanon ke siddhant se samjhao.',
     '(1) Garam paani ke kan tez chalte hain. (2) Tez kan cheeni ke kanon se jaldi takraate hain aur '
     'unhe alag karte hain. (3) Isliye cheeni ke kan jaldi paani ke kanon ke beech phail jaate '
     'hain. (4) Saath hi garam paani me solubility bhi zyada hoti hai - zyada cheeni ghul sakti '
     'hai. (5) Aakhir me likho: thanda hone par zaroorat se zyada cheeni wapas se bahar aa sakti '
     'hai (crystallization).'),
    ('warn', 'Galti: gas wale solution (cold drink) ko bhi "garam me zyada ghulta hai" kehna. Gas ka '
             'ulta hai - thanda/cold drink me zyada gas rehti hai; garam hone par gas nikal jaati '
             'hai aur drink "flat" lagti hai.'),
    ('note', 'Yaad rakho: samundar ka paani "salty solution" hai - usme kai namak ghule hain. Wadlav '
          '(tanker) samundar se meetha paani nikalne ke liye "aasvanan (distillation)" karta hai - '
          'paani bhaap ban kar jamta hai, namak peeche reh jaata hai.'),
    ('quiz', 'Solute aur solvent me antar likho.', 'Solute ghulta hai (kam matra); solvent me ghulta '
            'hai (zyada matra).'),
    ('quiz', 'Saturated solution kya hai?', 'Jisme nishchit taapman par aur solute nahi ghul sakta.'),
    ('try', 'Solubility test', 'Ek glass garam paani aur ek thanda lo. Dono me ek-ek chammach cheeni '
            'daalo aur ghulne ka samay dekho. Likho: kya farak laga aur kyun?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Solution ke do hisse likho.', 'Solute aur solvent.'),
        ('Namak-paani me solute kaun hai?', 'Namak - solute; paani solvent.'),
        ('Solubility kis par nirbhar karti hai?', 'Taapman, solute-solvent ki prakriti, hilana.'),
        ('Gas ki solubility taapman se kaise badalti hai?', 'Taapman badhne par gas ki solubility '
         'ghatti hai.'),
        ('Tyndall effect kya hai?', 'Colloid me roshni ka bikhar-na - doodh/dhuaan me dikhta hai.'),
        ('Suspension aur solution me antar likho.', 'Suspension me kan baith jaate hain; solution '
         'uniform rehta hai.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Peetal kis prakar ka solution hai?', 'Thos-thos - alloy (Cu + Zn).'),
        ('Cold drink me kaunsa gas ghuli hoti hai?', 'Carbon dioxide (CO2).'),
        ('Tel paani me kyun nahi gholta?', 'Prakriti alag - polar/non-polar; halka reh kar upar aa '
         'jaata hai.'),
        ('Ghol se namak kaise wapas milega?', 'Khau/ubal kar - paani udd jaayega, namak bachega.'),
        ('Samundar ka paani meetha kaise banate hain?', 'Aasvanan (distillation) se.'),
        ('Ek line: "universal solvent" kaun?', 'Paani - sabse zyada cheezein usme ghulti hain.'),
    ]),
]

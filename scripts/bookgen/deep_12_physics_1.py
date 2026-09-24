#!/usr/bin/env python3
"""
deep_12_physics_1.py — Class 12 Physics: chapter 1-7 ka poora explanation.
Yahan har chapter NCERT ke saare topic cover karta hai: definition, sutra
(symbols ke saath), derivation ka bhaav, solved numerical aur board angle.
"""

P = 'p'
DEEP = {}

DEEP[(12, 'physics', 'ch01-charges-fields')] = [
    ('h2', '1. Vidyut aavesh aur uske prakar'),
    ('p', 'Kisi bhi padarth me electron aur proton ki sankhya barabar hoti hai, isliye wo udaseen (neutral) rehta hai. '
          'Jab kisi vastu se electron hat jaate hain to usme dhanatmak (positive) aavesh bachta hai; jab electron chale '
          'jaate hain to wo rinatmak (negative) ho jaati hai. Aavesh ka SI maatrak coulomb (C) hai aur ye ek skelar rashi hai.',
          'Aavesh ke do buniyadi gun hamesha yaad rakho: (i) samnaam aavesh ek doosre ko dhakelte hain aur vipreet aavesh '
          'aakarshit karte hain, (ii) aavesh sanrakshit (conserved) hota hai - kisi band tantra me kul aavesh kabhi nahi badalta, '
          'sirf ek vastu se doosri vastu me jaata hai.',
          'Aavesh ka aakar (quantisation): q = ne, jahan e = 1.6 x 10^-19 C. Iska matlab hai ki aavesh sirf e ke poorn gunak me '
          'milta hai - aadha electron ka aavesh kabhi nahi hoga.'),
    ('tbl', ['Rashi', 'Sutra', 'Kahani / note'],
     [['Aavesh', 'q = ne', 'e = 1.6 x 10^-19 C, ek electron ka aavesh'],
      ['Coulomb bal', 'F = k q1 q2 / r^2', 'k = 1/(4 pi epsilon0) = 9 x 10^9 N m^2 C^-2'],
      ['Vidyut kshetra', 'E = F/q0', 'Test aavesh par lagne wala bal, ikai N/C ya V/m'],
      ['Kshetra rekha ghanatva', 'E = N/A (rekha per unaat lamb kshetra)', 'Rekhaayen paas-paas = kshetra tez'],
      ['Flux', 'phi = E A cos theta', 'Kshetra aur kshetrafal ke beech ka kon maayne rakhta hai'],
      ['Gauss ka niyam', 'phi = q/epsilon0', 'Band satah se guzarne wala kul flux']],
     [150, 190, 173]),
    ('h2', '2. Coulomb ka niyam - bina derivation ke samajh lo'),
    ('p', 'Coulomb ne bataya ki do bindu aaveshon ke beech ka bal unke aaveshon ke gunaनphal ke samanupati aur unke beech ki '
          'doori ke varg ke vyutkramानupati hota hai: F = k q1 q2 / r^2. Bal ki disha dono aaveshon ko jodne wali rekha ke anudish '
          'hoti hai - vipreet aavesh me bal aakarshan ka aur samnaam aavesh me apkarshan ka hota hai.',
          'Dhyan do: Coulomb ka bal ek kendraiya bal hai (central force) aur yah Newton ke teesre niyam ka paalan karta hai - '
          'matlab q1 par q2 jitna bal lagata hai, utna hi bal q2 par lagaata hai, bas disha ulti hoti hai.',
          'Vidyut bal gravitation bal se bahut zyada prabal hota hai (lagbhag 10^36 guna) - isliye do kitabon ko ek doosre par '
          'rakhne par unka vidyut aakarshan mehsoos nahi hota: aavesh santulit rehte hain aur bal bahut chhota nikalta hai.'),
    ('h3', 'Madhyam ka asar (dielectric constant)'),
    ('p', 'Jab aavesh kisi madhyam (jaise paani ya kaanch) me rakhe jaate hain to bal kam ho jaata hai: F_madhyam = F_hawa / K, '
          'jahan K madhyam ka parishuddhankan (dielectric constant) hai. Hawa/vacuum ke liye K = 1 aur paani ke liye K = 80 - '
          'isliye paani me vidyut bal lagbhag 80 guna kamzor pad jaata hai. Isi kaaran kathor paani (jismein ion zyada hain) '
          'sabun ki jhaag kam deta hai.'),
    ('h2', '3. Vidyut kshetra aur kshetra rekhaayein'),
    ('p', 'Kisi aavesh ke chaaron taraf ke us kshetra ko vidyut kshetra kehte hain jahan koi doosra aavesh rakhe jaane par bal '
          'mehsoos hota hai. Iski paribhasha hai: E = F/q0, jahan q0 ek chhota dhanatmak test aavesh hai. Iska matlab E ek saadi '
          '(vector) rashi hai - uski disha dhanatmak aavesh par lagne wale bal ki disha hoti hai.',
          'Kshetra rekhaayein kalpana ka sahara hain: ye dhanatmak aavesh se nikal kar rinatmak aavesh me jaati hain, kisi bindu '
          'par do rekhaayein kabhi nahi milti (kyunki ek bindu par E ki ek hi disha ho sakti hai) aur ye kisi chalak ki satah par '
          'lambwat (perpendicular) hoti hain.'),
    ('sol', 'Do aavesh +2 uC aur -3 uC 30 cm door hain. Beech me kis bindu par vidyut kshetra zero hoga?',
            '(1) Dono aavesh vipreet hain, isliye shunya bindu bahar, chhote aavesh (+2 uC) ke peechhe hoga. '
            '(2) Maan lo ye bindu +2 uC se x door hai, to -3 uC se (x + 30) door. '
            '(3) k(2)/x^2 = k(3)/(x+30)^2 -> (x+30)^2/x^2 = 3/2 -> (x+30)/x = 1.22 -> x = 1.35 cm (lagbhag).'),
    ('h2', '4. Dvi-dhruv (dipole)'),
    ('p', 'Do barabar aur vipreet aavesh, jo bahut chhoti doori par alag hon, milkar vidyut dvi-dhruv banate hain. '
          'Dvi-dhruv aaghoorn (dipole moment) p = q x 2a hota hai, jiski disha rinatmak se dhanatmak aavesh ki taraf hoti hai. '
          'Iska maatrak C m hota hai.',
          'Ek samaan vidyut kshetra me rakhe dvi-dhruv par kul bal zero hota hai, par ek aaghoorn (torque) lagta hai: '
          'tau = p E sin theta. Isi kaaran dvi-dhruv kshetra ke anudish ho jaata hai - yahi siddhant water molecule (jo '
          'swabhavik dvi-dhruv hai) par microwave ke saath lagta hai, jisse khana garam hota hai.',
          'Dvi-dhruv kshetra ke nikat (axial) E = 2kp/r^3 aur niraksh (equatorial) E = kp/r^3 - axial kshetra, niraksh se '
          'do guna hota hai aur dono ka r^3 par nirbhar hona yaad rakho.'),
    ('h2', '5. Gauss ka niyam aur uske upyog'),
    ('p', 'Gauss ka niyam kehta hai: kisi bhi kalpanik band satah (closed surface) se guzarne wala kul vidyut flux us satah ke andar '
          'ke kul aavesh ka 1/epsilon0 guna hota hai - phi = q_enclosed/epsilon0. Ye niyam Coulomb ke niyam ka hi doosra roop hai, '
          'par sammitata (symmetry) wale prashnon me ye bahut aasan ho jaata hai.',
          'Gaussian satah chunne ka hunar hi asli sawaal hai: agar aavesh bindu ya golaka hai to satah golaka lo, lambi taar ke liye '
          'belan (cylinder) lo, aur chapati/sheet ke liye dibba (box) lo - jahan kshetra har jagah same ho aur kshetrafal lambwat ho.'),
    ('tbl', ['Sthiti', 'Gaussian satah', 'Kshetra'],
     [['Bindu aavesh / golaka', 'Golaka (sphere)', 'E = kq/r^2'],
      ['Anant lambi रेखा aavesh (linear charge lambda)', 'Belan', 'E = lambda/(2 pi epsilon0 r)'],
      ['Anant chapati (surface charge sigma)', 'Dibba', 'E = sigma/(2 epsilon0)'],
      ['Chalak ki chapati', 'Dibba', 'E = sigma/epsilon0 (bahar), andar 0']],
     [230, 150, 133]),
    ('h2', '6. Chalak, vishistk aur avaran'),
    ('p', 'Chalak (conductor) ke andar vidyut kshetra shunya hota hai, isliye kul aavesh chalak ki bahari satah par jama hota hai. '
          'Isi kaaran ek dhatu ke dibbe ke andar rakhna "vidyut avarodhan" (electrostatic shielding) hai - car me baith kar bijli '
          'girne par bhi suraksha rehti hai.',
          'Vishistk (insulator) me aavesh ek jagah ruk jaate hain aur unke chhote vibhaajan (polarisation) se aakarshit bal banta hai - '
          'isi kaaran charge hui kangi kagaz ke tukdon ko utha leti hai aur gubbaara deewar se chipak jaata hai.'),
    ('try', 'Ghar par karo', 'Ek gubbaare ko balon se ragad kar deewar par laga do aur kuch minute baad hata do. '
            'Phir ek patli paani ki dhaar ke paas le jaao - dhaar mud jaayegi. Kaaran: gubbaare ka aavesh paani ke '
            'dvi-dhruv ko aakarshit karta hai (polarisation).'),
    ('note', 'Numerical ke liye: aavesh C me, doori m me aur bal N me likho. uC ko 10^-6 se badalna na bhoolo - '
             'yahi sabse aam galti hai jisse poora answer galat ho jaata hai.'),
    ('quiz', 'Aavesh ka quantisation ka matlab kya hai?', 'q = ne - aavesh sirf e ke poorn gunak me ho sakta hai.'),
]

DEEP[(12, 'physics', 'ch02-potential-capacitance')] = [
    ('h2', '1. Vidyut vibhav aur vibhav antar'),
    ('p', 'Vidyut vibhav (electric potential) ek skelar rashi hai jo batati hai ki ekank dhanatmak aavesh ko anant (infinity) se '
          'kisi bindu tak laane me kitna kaam karna padta hai: V = W/q0. Iska SI maatrak volt (V) hai, 1 V = 1 J/C.',
          'Do binduon ke beech vibhav antar (potential difference) hi dhara bahaata hai: V_A - V_B = W_AB/q. Battery ka 12 V likhne '
          'ka matlab hai ki wo har coulomb aavesh par 12 joule kaam kar sakti hai - isliye "volt" ko dhakka dene wali taakat samajh lo.',
          'Bindu aavesh ke liye V = kq/r aur sanyojan (superposition) ke karan kul vibhav saare aaveshon ke vibhavon ka yog (algebraic sum) '
          'hota hai - yahan disha ka jhanjhat nahi kyunki V skelar hai.'),
    ('h3', 'Vidyut sthitij urja'),
    ('p', 'Do aaveshon ke tantra ki sthitij urja U = k q1 q2 / r hoti hai. Samnaam aaveshon ke liye U dhanatmak (urja chahiye) aur '
          'vipreet aaveshon ke liye rinatmak (urja nikalti hai) hoti hai. Electron-proton ke bandhan ki energy isi sutra se '
          'aati hai - aage Class 12 ke "hydrogen atom" waale chapter me yahi kaam aayega.'),
    ('h2', '2. Sam-vibhav tal (equipotential surface)'),
    ('p', 'Jis satah ke har bindu par vibhav ek jaisa ho, use sam-vibhav tal kehte hain. Aisi satah par ek aavesh ko hilane me koi '
          'kaam nahi hota (W = q deltaV, aur deltaV = 0), isliye sam-vibhav tal aur kshetra rekhaayein hamesha lambwat (perpendicular) '
          'hoti hain. Bindu aavesh ke sam-vibhav tal golakar (concentric) hote hain aur aaveshit chalak ki poori satah ek sam-vibhav tal hoti hai.'),
    ('h2', '3. Sanchayitrak (capacitor) aur dhara'),
    ('p', 'Do chalak pattiyon ke beech vishistk (dielectric) rakh kar bana upakaran sanchayitrak kehlata hai. Iski dhaarita (capacitance) '
          'C = Q/V hoti hai, jiska maatrak farad (F) hai: 1 F = 1 C/V. Iska matlab hai ki C batata hai ki kitna aavesh sanchit hoga '
          'prati volt par - jaise paani ki tanki ki chaubai.',
          'Dhara pattiyon ke beech ka vidyut kshetra E = V/d hota hai aur ullikhit aavesh Q = C V. Isliye ek hi capacitor me '
          'voltage do guna karne par kshetra bhi do guna ho jaata hai - kyunki d (patti ki doori) nahi badalta.'),
    ('tbl', ['Sanchayitrak', 'Dhaarita', 'Kahan kaam aata hai'],
     [['Samtal patti (parallel plate)', 'C = epsilon0 A / d', 'Camera flash, radio'],
      ['Golakar (spherical)', 'C = 4 pi epsilon0 r', 'Ek alien chalak golaka'],
      ['Belanakar (cylindrical)', 'C = 2 pi epsilon0 l / ln(b/a)', 'Coaxial cable'],
      ['Madhyam ke saath', 'C = K epsilon0 A / d', 'Dielectric se dhaarita K guna']],
     [220, 190, 103]),
    ('h3', 'Urja ka bhandar'),
    ('p', 'Sanchayitrak me urja U = 1/2 C V^2 = 1/2 QV = Q^2/2C hoti hai. Camera ka flash isi urja se turant tez roshni deta hai. '
          'Aaveshit sanchayitrak me urja kshetra me hi sanchit hoti hai - isliye urja ghanatva (energy density) u = 1/2 epsilon0 E^2 hoti hai, '
          'jo poore kshetra me phaili hoti hai.'),
    ('h3', 'Sanyojan (combination)'),
    ('p', 'Shrенi (series) me har capacitor par aavesh same hota hai: 1/C = 1/C1 + 1/C2 + ... aur samantar (parallel) me har capacitor '
          'par voltage same hota hai: C = C1 + C2 + ... Dhyan rakho: shrенi me tulnatmak dhaarita chhoti hoti hai aur samantar me badi - '
          'yeh resistance ke ulta hai (kyunki resistance ka sutra pratirodh ke saath ulta chalta hai).'),
    ('sol', '3 uF aur 6 uF shrенi me jude hain aur unka sanyojan 12 V ki battery se juda hai. Har capacitor ka aavesh aur urja nikalo.',
            '(1) 1/C = 1/3 + 1/6 = 1/2 -> C = 2 uF. (2) Q = C V = 2 x 12 = 24 uC (dono par same). '
            '(3) V1 = Q/C1 = 8 V, V2 = Q/C2 = 4 V (yog 12 V ✓). (4) U = 1/2 QV = 1/2 x 24 x 12 = 144 uJ.'),
    ('warn', 'Urja ka sutra 1/2 CV^2 hai - "CV^2" likhna aadha answer chhoot jaane ki galti hai. Aur uF ko F me badalna '
             'na bhoolo: 3 uF = 3 x 10^-6 F.'),
    ('note', 'Board me "dielectric ka kaam kya hai?" ka answer: dielectric ke andar virodhi kshetra banta hai jo baahari kshetra ko kam '
             'karta hai, isliye usi voltage par zyada aavesh sanchit ho jaata hai aur dhaarita badh jaati hai.'),
    ('quiz', 'Sam-vibhav tal par kaam kyun zero hota hai?', 'Kyunki deltaV = 0 aur W = q deltaV.'),
]

DEEP[(12, 'physics', 'ch03-current-electricity')] = [
    ('h2', '1. Vidyut dhara aur apvaah (drift velocity)'),
    ('p', 'Vidyut dhara (current) aavesh ke bahav ki dar hai: I = q/t, iska SI maatrak ampere (A) hai. Chalak me electron pehle se hi '
          'hote hain, par ve random gati karte hain - jab battery lagti hai to kshetra unhe ek disha me bahaata hai. Ye dheemi '
          'ek-disha gati apvaah veg (drift velocity) kehlati hai, I = n e A v_d.',
          'Dhara ki disha badlav (conventional current) dhanatmak aavesh ki disha maani jaati hai - matlab electron ke bahav ke '
          'ulta. Ye sirf ek parampara hai, par sab numerical isi par hote hain, isliye confuse na ho.'),
    ('h2', '2. Ohm ka niyam'),
    ('p', 'Sthir taapman par chalak me vidyut dhara vibhav antar ke samanupati hoti hai: V = IR, jahan R pratirodh (resistance) hai '
          'aur iska maatrak ohm (Ω) hai. Ohm ka niyam har padarth par nahi lagta - ye dhatu (metal) ke liye lagta hai, par diode, '
          'transistor ya galनit (molten) electrolysis ke liye nahi.',
          'Pratirodh R = rho l / A hota hai: lambi taar ka pratirodh zyada aur moti taar ka kam. Yahi kaaran hai ki lambi '
          'extension wire par bulb halka jalata hai aur heaters me patli, lambe vaale taar (nichrome) lagte hain - jiske rho bahut zyada hota hai.',
          'Taapman badhne par dhatu ka pratirodh badhta hai (R = R0(1 + alpha deltaT)) kyunki atom zyada hilte hain aur electron '
          'ki raah rukaavट se bhar jaati hai. Germanium jaisi ardchаlak me ulta hota hai - wahan taapman se pratirodh kam hota hai.'),
    ('h2', '3. Pratirodhak aur vishist pratirodh'),
    ('p', 'Pratirodhak (resistor) ka kaam dhara ko niyantrit karna hai. Vishist pratirodh (resistivity) rho padarth ka apna gun hai, '
          'ye taar ke aakar par nirbhar nahi karta. Copper ka rho bahut kam (1.7 x 10^-8 ohm m) hai isliye ye wiring me use hota hai, '
          'aur nichrome ka rho zyada (~100 x 10^-8) isliye ye heater/iron me lagta hai.',
          'Kuchh padarth jaise constantan, manganin ka rho taapman ke saath bahut kam badalta hai - isliye standard pratirodh '
          '(resistance box) inhi ke bane hote hain.'),
    ('tbl', ['Sanyojan', 'Dhara', 'Vibhav', 'Tulnatmak pratirodh'],
     [['Shrенi (series)', 'Har jagah same', 'Bant jaata hai', 'R = R1 + R2 + ...'],
      ['Samantar (parallel)', 'Bant jaati hai', 'Har jagah same', '1/R = 1/R1 + 1/R2 + ...']],
     [180, 150, 180, 203]),
    ('h2', '4. Cell, emf aur antarik pratirodh'),
    ('p', 'Cell ka vidyut vahak bal (emf, E) wo voltage hai jab koi dhara nahi behti, aur antarik pratirodh r ke kaaran terminal '
          'voltage V = E - Ir hota hai. Isliye jab cell purana hota hai to r badh jaata hai aur bulb ki chamak kam ho jaati hai, '
          'chahe emf utna hi rahe.',
          'Do cells shrенi me jodne par emf jude jaate hain (E1 + E2) aur samantar me same emf par dhara zyada mil sakti hai. '
          'Kirchhoff ke niyam jab paripath (circuit) sanyukt ho: (i) sandhi (junction) par kul dhara zero hoti hai, '
          '(ii) kisi band loop me vibhav badlavon ka kul yog zero hota hai.'),
    ('sol', 'Ek cell ka emf 2 V aur antarik pratirodh 0.5 ohm hai. Use 3.5 ohm ke pratirodh se joda gaya hai. Dhara aur terminal voltage nikalo.',
            '(1) I = E/(R + r) = 2/(3.5 + 0.5) = 0.5 A. (2) V = IR = 0.5 x 3.5 = 1.75 V. '
            '(3) Check: E - Ir = 2 - 0.5 x 0.5 = 1.75 V ✓ - terminal voltage hamesha emf se kam hota hai.'),
    ('h2', '5. Vidyut urja, shakti aur tap prabhav'),
    ('p', 'Vidyut shakti P = VI = I^2R = V^2/R hoti hai aur khapat wali urja E = P t. Board me energy ke liye kWh (commercial unit) '
          'maanga jaata hai: 1 kWh = 3.6 x 10^6 J. Ghar ke meter isi kWh ko count karte hain.',
          'Joule ka tap niyam H = I^2 R t batata hai ki pratirodh me vidyut urja ushma me badalti hai. Iron, heater, geyser, '
          'bulb sab isi prabhav par chalte hain. Isi prabhav ka bura roop short circuit hai - zyada dhara se taare garam hokar '
          'aag pakad sakte hain, isliye fuse lagta hai (usi rating ka, jo overload par pighal jaata hai).'),
    ('warn', 'Numerical me "per day / per month" ka hisaab karne ke liye pehle W me power, phir ghante ginao, phir unit (kWh) '
             'nikalo - kai bachche W ko seedha kWh maan lete hain.'),
    ('note', 'Wheatstone bridge santulit hone par: P/Q = R/S aur galvanometer me dhara zero. Iska upyog pratirodh naapne ke liye '
             '(metre bridge) hota hai - ye board me 3-mark ka pasandeeda sawaal hai.'),
]

DEEP[(12, 'physics', 'ch04-moving-charges-magnetism')] = [
    ('h2', '1. Chumbkiya kshetra me aavesh par bal'),
    ('p', 'Kisi chumbkiya kshetra B me v veg se chalte aavesh q par bal F = q (v x B) lagta hai. Iska matlab: bal ve jaise aavesh '
          'ki gati ki disha aur kshetra dono ke lambvat (perpendicular) hota hai - isliye ye koi kaam nahi karta aur aavesh ki chaal '
          'nahi badalta, sirf disha badalta hai.',
          'Isi kaaran chumbkiya bal se particle ka path gol (circular) ban jaata hai: q v B = m v^2 / r -> r = mv/qB. Yahi siddhant '
          'cyclotron me kaam aata hai, jahan aaveshit particle ko baar-baar bade ghere me ghumaya jaata hai.',
          'Teen rashi ek doosre ke lambwat hone par bal ki disha Fleming ke left-hand niyam se nikalti hai. Bal ka maan '
          'F = q v B sin theta hota hai - gati kshetra ke samantar ho to bal zero.'),
    ('h2', '2. Dhara-वahak chalak par bal aur do samantar taare'),
    ('p', 'Lambi seedhi taar se I dhara bahne par uske chaaron taraf chumbkiya kshetra B = mu0 I /(2 pi r) banta hai. Do samantar '
          'taaron me dhara ek hi disha me ho to ve ek doosre ko aakarshit karte hain aur vipreet disha me apkarshit - isi par ampere '
          'ki paribhasha tikki hai.',
          'Kshetra ki disha ke liye right-hand thumb rule: angutha dhara ki disha me rakho, ungliyan ghoom kar B ki disha batati hain.'),
    ('h3', 'Biot-Savart se seedha nateeje'),
    ('p', 'Ek chhote taar khand (element) ke karan kshetra dB = (mu0/4 pi) I dl sin theta / r^2 hota hai. Isi ko jod kar '
          'writtakar (circular) loop ke kendra par B = mu0 I /(2R) (ek chakkar) aur N chakkaron ke liye B = mu0 N I/(2R) milta hai. '
          'Solenoid ke andar B = mu0 n I - yahi electromagnet, relay aur MRI ka aadhaar hai.',
          'Ampere ka paripathiya niyam (Ampere circuital law) Gauss ke niyam ka chumbkiya roop hai: kisi band loop par B ka '
          'rasta-sanyojan mu0 x band dhara ke barabar hota hai - isse lambi taar aur solenoid ke kshetra bahut aasani se nikalte hain.'),
    ('tbl', ['Sthiti', 'Chumbkiya kshetra'],
     [['Lambi seedhi taar', 'B = mu0 I /(2 pi r)'],
      ['Writtakar loop ka kendra', 'B = mu0 N I /(2R)'],
      ['Solenoid (andar)', 'B = mu0 n I, n = per unit lambi ke chakkar'],
      ['Toroid (andar)', 'B = mu0 N I /(2 pi r)']],
     [200, 283]),
    ('h2', '3. Galvanometer, ammeter aur voltmeter'),
    ('p', 'Dhara-napak upakaran (moving coil galvanometer) me ek coil chumbkiya kshetra me latakti hai; usme dhara bhejne par aaghoorn '
          'lagta hai jo spring ke dhakke se santulit hota hai: tau = N I A B. Iske aavartन (deflection) se dhara padhi jaati hai.',
          'Ammeter badaane ke liye galvanometer ke saath chhota pratirodh (shunt) samantar me jodte hain, aur voltmeter ke liye '
          'bada pratirodh shrенi me. Aadarsh ammeter ka pratirodh zero aur aadarsh voltmeter ka अनant maana jaata hai - '
          'yahi board ka pasandeeda "kya hota hai agar" sawaal hai.'),
    ('sol', '10 mT ke chumbkiya kshetra me 5 cm trijya ke loop me 2 A dhara hai (200 chakkar). Loop ke kendra par B nikalo aur '
            '10^-27 kg, 10^6 m/s wale proton ke path ki trijya batao (qB ke saath).',
            '(1) B = mu0 N I/(2R) = (4 pi x 10^-7 x 200 x 2)/(2 x 0.05) = 5.03 x 10^-3 T. '
            '(2) r = mv/qB = (1.6 x 10^-19 x ... ) -> r = (1.67 x 10^-27 x 10^6)/(1.6 x 10^-19 x 10^-2) = 1.04 m lagbhag.'),
    ('warn', 'Bal ka sutra likhte samay "v x B" (cross) likhna zaroori hai - yahi batata hai ki bal dono ke lambwat hai. '
             'Sirf "F = qvB" likhne par sin theta ka ansh chhoot jaata hai.'),
    ('quiz', 'Chumbkiya bal kaam kyun nahi karta?', 'Kyunki bal gati ki disha ke lambwat hota hai aur W = F s cos 90 = 0.'),
]

DEEP[(12, 'physics', 'ch05-magnetism-matter')] = [
    ('h2', '1. Chumbak aur uske gun'),
    ('p', 'Kisi bhi chumbak ke do dhruv (poles) hote hain - uttari (N) aur dakshini (S). Samnaam dhruv apkarshit karte hain aur '
          'vipreet aakarshit. Kabhi bhi ek hi dhruv alag nahi milta - chumbak ko todne par har tukda phir do dhruv wala chumbak '
          'ban jaata hai (magnetic monopole nahi hota).',
          'Chumbak ka dvi-dhruv aaghoorn (magnetic dipole moment) m = N I A hota hai. Ek chumbak ko swatantr latka dein to wo '
          'uttar-dakshin disha me thaharta hai - yahi compass ka siddhant hai.'),
    ('h2', '2. Prithvi ka chumbkatav'),
    ('p', 'Prithvi khud ek bada chumbak hai. Uska chumbkiya uttari dhruv (magnetic north) bhugol ke uttar me nahi, '
          'thoda alag jagah hai - isliye dekhlन (declination), nata (dip) aur saamna kshetra (horizontal component) teeno '
          'napte hain: B_H = B cos delta aur B_V = B sin delta, tan delta = B_V/B_H.',
          'Prithvi ke chumbkiya kshetra ka ek bada faayda hai: sooraj se aane wale aaveshit kaण (charges) isi kshetra se '
          'mod kar dhruviya pradesh (polar region) me le jaate hain aur wahan roshni ki sundar rekhaayein (aurora) banti hain.'),
    ('h2', '3. Padarth me chumbkatav (dia, para, ferro)'),
    ('p', 'Har padarth ke andar chhote chumbkiya dvi-dhruv (electron ke chakkar aur spin se) hote hain. Unke vyavhar ke anusaar '
          'padarth teen prakar ke hote hain:',
          '1. Pratichumbkiya (diamagnetic): bahari kshetra ka halka virodh karte hain, kshetra ki taraf thoda dhakel diye jaate hain. '
          'Udaharan - bismuth, paani, copper. Inki chumbkiya pravritti (susceptibility) chi chhoti rinatmak hoti hai.',
          '2. Anuchumbkiya (paramagnetic): bahari kshetra ki taraf kamzor aakarshan. Udaharan - aluminium, sodiऊm, oxygen. '
          'Inki susceptibility chhoti dhanatmak hoti hai.',
          '3. Lalchumbkiya (ferromagnetic): bahut prabal aakarshan aur kshetra hatane par bhi chumbkatav bacha rehta hai. '
          'Udaharan - loha, cobalt, nickel. Curie taapman se upar ye bhi anuchumbkiya ban jaate hain.'),
    ('tbl', ['Prakar', 'Vyavhar', 'Susceptibility (chi)', 'Udaharan'],
     [['Diamagnetic', 'Halka apkarshan', 'Chhoti, rinatmak', 'Bismuth, paani, copper'],
      ['Paramagnetic', 'Halka aakarshan', 'Chhoti, dhanatmak', 'Aluminium, oxygen'],
      ['Ferromagnetic', 'Prabal aakarshan', 'Bahut badi, dhanatmak', 'Loha, cobalt, nickel']],
     [150, 150, 150, 133]),
    ('h2', '4. Histresis, chumbkiya padarth ka upyog aur loha ki visheshta'),
    ('p', 'Ferromagnetic padarth me B aur H ka graafh ek band (loop) banata hai, jise histresis loop kehte hain. Iske andar '
          'urja ki hani hoti hai (kshetra badalne par urja chali jaati hai). Transformer aur motor me soft iron (jiska loop patla hota hai) '
          'lagta hai - isse urja ki hani kam hoti hai; aur sthayi chumbak ke liye steel (mota loop) chahiye.',
          'Practice me chumbkiya padarth ka upyog: electromagnet, loudspeaker, MRI, tape/memory aur electric bell. Isi kaaran '
          'loha ke upkaran ko chumbak se door rakhna padta hai warna unki magnetic yaad (data) kharab ho sakti hai.'),
    ('sol', 'Ek chumbak ka dvi-dhruv aaghoorn 0.5 A m^2 hai. Uske kendra se 20 cm door axial kshetra nikalo (mu0/4pi = 10^-7).',
            'B = (mu0/4 pi) x 2m / r^3 = 10^-7 x 2 x 0.5 / (0.2)^3 = 10^-7 x 1 / 0.008 = 1.25 x 10^-5 T.'),
    ('note', 'Board me "chumbak todne par kya hoga?" ka sahi answer: har tukra ek naya chhota chumbak banega - mono pole nahi milega.'),
]

DEEP[(12, 'physics', 'ch06-emi')] = [
    ('h2', '1. Chumbkiya flux aur viddyut-chumbkiya pravartan'),
    ('p', 'Kisi tal se guzarne wale chumbkiya kshetra ki matra ko chumbkiya flux (magnetic flux) kehte hain: phi = B A cos theta, '
          'jiska maatrak weber (Wb) hai. Theta kshetra aur tal ke lambwat ke beech ka kon hai - isliye tal ghoomane se flux badalta '
          'hai, chahe B same rahe.',
          'Faraday ne dikhaya ki jab bhi flux badalta hai to loop me vidyut vahak bal (emf) paida hota hai: e = -d phi/dt. '
          'Isi ko electromagnetic induction kehte hain - bijli ghar ka generator, cycle ka dynamo, wireless charging aur '
          'induction chulha (stove) sab isi par chalte hain.',
          'Lenz ka niyam rinatmak chinh ki vyakhya karta hai: induit dhara ki disha hamesha aise hoti hai ki wo apne kaaran banne wale '
          'badlav ka virodh kare. Yahi urja sanrakshan ka nateeja hai - warna urja bina kaam ke mil jaati.'),
    ('h2', '2. Emf paida karne ke tarike'),
    ('p', 'Emf char tarah se paida ho sakta hai: (i) chalak ko kshetra me hilana (motional emf e = B l v), (ii) chumbak ko coil ke '
          'paas-andar-bahar karana, (iii) kshetra ko khud badalna, (iv) coil ko ghoomana (AC generator). In sab me asli kaam hai - '
          'flux me badlav.',
          'Motivational emf ka sutra e = B l v tab lagta hai jab chalak, kshetra aur gati teeno ek doosre ke lambwat hon. '
          'Coil me N chakkar hon to e = N B l v.'),
    ('h3', 'Swa-preran (self induction) aur anya-preran (mutual induction)'),
    ('p', 'Jab kisi coil me dhara badalti hai to uske apne andar flux badalta hai aur virodhi emf paida hota hai: e = -L dI/dt. '
          'Ye L swa-prerank (self inductance) hai, jiska maatrak henry (H) hai. Solenoid ke liye L = mu0 N^2 A / l.',
          'Do coils paas-paas hon to ek me dhara badalne se doosre me emf paida hota hai: e2 = -M dI1/dt. Yahi anya-preran hai - '
          'transformer, induction coil aur wireless charging isi par chalte hain.',
          'Coil me sanchit chumbkiya urja U = 1/2 L I^2 hoti hai. Isliye bade inductance wale coil ka dhara turant band karna '
          'khatarnak hota hai - banne wala emf spark paida karta hai.'),
    ('tbl', ['Rashi', 'Sutra', 'Note'],
     [['Flux', 'phi = B A cos theta', '1 Wb = 1 T m^2'],
      ['Faraday ka niyam', 'e = -N d phi/dt', 'Flux me badlav hi asli kaaran'],
      ['Motional emf', 'e = B l v', 'Lambi taar ki gati se'],
      ['Swa-prerank', 'e = -L dI/dt, U = 1/2 L I^2', 'Henry me naapte hain'],
      ['Anya-prerank', 'e2 = -M dI1/dt', 'Transformer ka aadhaar']],
     [170, 200, 113]),
    ('sol', 'Ek 200 chakkar ki coil ka kshetrafal 0.02 m^2 hai. Chumbkiya kshetra 0.5 s me 0.2 T se 0.6 T ho jaata hai. '
            'Induit emf nikalo.',
            'd phi = A dB = 0.02 x 0.4 = 0.008 Wb. e = N dphi/dt = 200 x 0.008/0.5 = 3.2 V.'),
    ('warn', 'Lenz ka niyam bhoolna sabse aam galti hai - answer me likho ki induit dhara ka virodh karti hai, tabhi poore ankh milte hain.'),
    ('try', 'Ghar par karo', 'Ek coil aur ek chumbak le kar coil ke siro par galvanometer (ya LED) jodo aur chumbak ko tez andar-bahar karo. '
            'Sui/LED ka hilna electromagnetic induction ka sabse aasan pramaan hai.'),
]

DEEP[(12, 'physics', 'ch07-alternating-current')] = [
    ('h2', '1. Pratyavarti dhara (AC) aur uske मान'),
    ('p', 'AC dhara ka maan samay ke saath sine curve ki tarah badalta hai: I = I0 sin(omega t). Iska average ek poore chakkar me '
          'zero hota है, isliye kaam ke liye rms (varg-madhya-mool) maan use karte hain: I_rms = I0/root 2 aur V_rms = V0/root 2. '
          'India me ghar ki supply 220 V, 50 Hz hoti hai - yahan 220 V rms hai, choti (peak) value 311 V ke aas-paas.',
          'AC ka faayda ye hai ki uska voltage transformer se aasani se badal jaata hai, isliye door tak bhejne me urja ki hani kam hoti '
          'hai. Isi liye bijli ghar AC me bheji jaati hai.'),
    ('h2', '2. Pratirodh, प्रेरक aur sanchayitrak ka vyavhar'),
    ('p', 'AC paripath me teen tarah ke avरोध (opposition) hote hain:',
          'Pratirodh (R): dhara aur voltage ek hi kaal (phase) me rehte hain, Z = R.',
          'Prakarntrak (inductor L): dhara voltage se 90 degree peeche rehti hai, X_L = omega L = 2 pi f L - frequency badhne par '
          'opposition badhta hai, isliye high-frequency ko L rok leta hai (filter me kaam aata hai).',
          'Sanchayitrak (capacitor C): dhara voltage se 90 degree aage rehti hai, X_C = 1/(omega C) - frequency badhne par opposition '
          'ghat jaata hai, isliye DC ko C rok deta hai aur AC guzar jaati hai (coupling me kaam aata hai).'),
    ('h2', '3. Impedance, anunaad (resonance) aur shakti'),
    ('p', 'Shrенi LCR paripath ka kul avरोध (impedance) Z = root(R^2 + (X_L - X_C)^2) hota hai aur kaal antar (phase) '
          'tan phi = (X_L - X_C)/R. Jab X_L = X_C ho jaata hai to Z keval R bacha jaata hai - is sthiti ko anunaad (resonance) '
          'kehte hain aur dhara sabse zyada ho jaati hai: f0 = 1/(2 pi root(LC)). Radio/TV tuner isi anunaad se station chunta hai.',
          'AC paripath ki shakti P = V_rms I_rms cos phi hai, jahan cos phi shaktि gunank (power factor) hai. Sirf R hi shakti '
          '(watt) khata hai; L aur C urja ko idhar-udhar baantते rehte hain aur net kharach nahi karte - isliye transformer ke '
          'specification me "watt" aur "VA" alag likhte hain.',
          'Choke coil aur transformer me lamiन निर्मित loha ki pattiyan isliye lagti hain ki dhara ke kaaran loha garam na ho - '
          'ye B aur H ke bich kaal antar kam karti hain.'),
    ('tbl', ['Rashi', 'Sutra', 'Note'],
     [['RMS maan', 'I_rms = I0/root 2', 'Ghar ki 220 V yahi hai'],
      ['Prakarntrak avरोध', 'X_L = omega L', 'Dhara 90 degree peeche'],
      ['Sanchayitrak avरोध', 'X_C = 1/(omega C)', 'Dhara 90 degree aage'],
      ['Impedance', 'Z = root(R^2 + (X_L - X_C)^2)', 'LCR shrенi ke liye'],
      ['Anunaad', 'f0 = 1/(2 pi root(LC))', 'Z = R, dhara maximum'],
      ['Shakti', 'P = V I cos phi', 'Sirf R shakti khata hai']],
     [190, 210, 83]),
    ('sol', 'Ek shrенi paripath me R = 30 ohm, X_L = 60 ohm aur X_C = 20 ohm hai; V_rms = 100 V. Impedance, dhara aur power factor nikalo.',
            '(1) Z = root(900 + (60-20)^2) = root(900 + 1600) = 50 ohm. (2) I = V/Z = 2 A. '
            '(3) cos phi = R/Z = 30/50 = 0.6 (phase 53 degree, dhara peeche kyunki X_L > X_C). (4) P = V I cos phi = 100 x 2 x 0.6 = 120 W.'),
    ('warn', 'Numerical me X_L aur X_C ko seedha jodna galti hai - inhe ghataya jaata hai (X_L - X_C) kyunki dono vipreet kaal me hain. '
             'Aur peak se rms me badalne ke liye root 2 se bhaag do.'),
    ('note', 'Transformer ka siddhant V_s/V_p = N_s/N_p hai aur aadarsh transformer me shakti same rehti hai (V_p I_p = V_s I_s) - '
             'step-up me voltage badhta hai to dhara utni hi kam ho jaati hai.'),
]

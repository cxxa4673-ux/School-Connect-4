#!/usr/bin/env python3
"""
deep_12_chemistry_1.py — Class 12 Chemistry: chapter 1-5 ka poora explanation.
Board angle ke saath: definition, sutra (symbols samet), solved numerical,
common mistakes aur revision table.
"""

DEEP = {}

DEEP[(12, 'chemistry', 'ch01-solutions')] = [
    ('h2', '1. Viliyan (solution) aur uske prakar'),
    ('p', 'Do ya adhik padarth ka ek samarup mishran viliyan kehlata hai. Jiski matra zyada hoti hai wo viliayak (solvent) '
          'hai aur kam matra wala viliya (solute). Paani me shakkar ghulne par shakkar solute, paani solvent aur ',
          'shakkar ka jala viliyan banta hai.'),
    ('p', 'Viliyan ke nau prakar bante hain - teen avasthaon (thos, drav, gas) me solvent aur solute ke jode se. '
          'Sabse aam: thos-drav (namak ka paani), drav-drav (alcohol aur paani), gas-drav (oxygen ka paani me ghulna). '
          'Gas-gas viliyan (hawa) aur thos-thos mishradhatu (brass) bhi viliyan hi hain.'),
    ('h2', '2. Sadratta (concentration) ke prakar'),
    ('p', 'Sadratta batati hai ki viliyan me solute kitna hai. Board me chaar prakar aate hain:',
          '1. Molarity (M): viliyan ke per litre me solute ke mole - M = mole/volume (L). Ye taapman ke saath badalti hai '
          'kyunki aayatan (volume) taapman se badalta hai.',
          '2. Molality (m): per kilogram solvent me mole - m = mole/mass of solvent (kg). Ye taapman se nahi badalti, '
          'isliye sulabh (colligative) gunon me yahi use hoti hai.',
          '3. Mole fraction (x): kisi ek ghaatak ke mole / kul mole. Sabhi ghaatak ke mole fraction ka yog 1 hota hai.',
          '4. Mass percent / ppm: 100 g viliyan me gram, aur bahut patle viliyan ke liye ppm (per million).'),
    ('tbl', ['Rashi', 'Sutra', 'Ikai'],
     [['Molarity', 'n / V (litre)', 'mol L^-1'],
      ['Molality', 'n / mass solvent (kg)', 'mol kg^-1'],
      ['Mole fraction', 'n1 / (n1 + n2)', 'koi ikai nahi'],
      ['Mass %', 'solute mass x 100 / total mass', '%'],
      ['ppm', 'solute mass x 10^6 / total mass', 'ppm']],
     [170, 210, 113]),
    ('h2', '3. Raoult ka niyam aur vashpadaab'),
    ('p', 'Raoult ka niyam: viliyan me har vashpasheel ghaatak ka aanshik vashpadaab uska shudh vashpadaab aur uske mole '
          'fraction ka gunaanphal hota hai - p1 = x1 p1^0. Do vashpasheel drav milane par kul daab p = p1 + p2.',
          'Iska seedha nateeja: agar solute avashpasheel ho (jaise shakkar, namak), to vashpadaab ghat jaata hai. '
          'Yahi kaaran hai ki samundar ka paani shudh paani se kam daab par ubaalta hai aur namak daalne se ubaal ka '
          'taapman badh jaata hai (khane me namak daal kar garam karna).'),
    ('h3', 'Aadarsh aur anadarsh viliyan'),
    ('p', 'Aadarsh (ideal) viliyan me Raoult ka niyam har sadratta par lagta hai, deltaH_mix = 0 aur deltaV_mix = 0 hota hai - '
          'jaise benzene aur toluene. Anadarsh viliyan do prakar ke hote hain:',
          'Dhanatmak vichalan (benzene + acetone): A-B aakarshan A-A se kamzor, isliye vashpadaab zyada (positive deviation) aur '
          'ubaal ka taapman ghat jaata hai.',
          'Rinatmak vichalan (chloroform + acetone): A-B aakarshan prabal (hydrogen bond), isliye vashpadaab kam (negative '
          'deviation) aur ubaal ka taapman badh jaata hai.',
          'Anadarsh viliyan jo ek nirdisht sanrachna (composition) par badi vichalan dikhate hain, wahan azhiyotrop (azeotrope) '
          'banta hai. Minimum boiling azeotrope ka udaharan - 95% ethanol + 5% paani (isliye shudh alcohol 100% nahi milta).'),
    ('h2', '4. Sulabh gun (colligative properties)'),
    ('p', 'Sulabh gun woh hain jo sirf kane ki sankhya par nirbhar karte hain, kan ke prakar par nahi. Chaar sulabh gun hote hain:',
          '1. Vashpadaab ka sapan (relative lowering of vapour pressure): (p1^0 - p1)/p1^0 = x2.',
          '2. Kvaank (kathan-bindu) unnayan: deltaT_b = K_b m, jahan K_b ubaalank sthirank hai (paani ke liye 0.52 K kg/mol).',
          '3. Hambindu avanaan: deltaT_f = K_f m, paani ke liye K_f = 1.86 K kg/mol. Isliye sardi me sadak par namak daala jaata hai - '
          'barf pighal jaati hai aur paani 0 degree C par nahi jamta.',
          '4. Parasarani daab (osmotic pressure): pi = CRT = (n/V)RT - ye sabse bada asar deta hai, isliye bahut patle viliyan '
          'ki mol-sankhya (molar mass) naapne ke liye yahi sabse sahi tarika hai.'),
    ('h3', 'van\'t Hoff gunaank i'),
    ('p', 'Aaynik (ionic) padarth paani me tut kar ek se zyada kan dete hain, isliye sulabh gunon ka parimaan badal jaata hai. '
          'Isi ke liye van\'t Hoff gunaank lagaya jaata hai: i = (kan ki asli sankhya)/(formula units ki sankhya). '
          'NaCl ke liye i = 2, CaCl2 ke liye i = 3, aur glucose ke liye i = 1.',
          'Asanbandh (association) me ulta hota hai - benzoic acid benzene me dimer banata hai, isliye i = 1/2 ke aas-paas.'),
    ('sol', '18 g glucose (C6H12O6) 500 g paani me ghula hai. Molality aur ubaalank unnayan nikalo (K_b = 0.52).',
            'Glucose ka mole = 18/180 = 0.1 mol. Solvent ka mass = 0.5 kg -> molality = 0.1/0.5 = 0.2 m. '
            'deltaT_b = K_b x m = 0.52 x 0.2 = 0.104 K - matlab ubaal ka taapman 100 + 0.104 = 100.104 degree C.'),
    ('warn', 'Molarity me volume (L) aur molality me solvent ka mass (kg) likhna zaroori hai - dono ko mix karna sabse aam galti hai. '
             'Aur sulabh gun me solute ke prakar ka koi asar nahi hota, sirf kan ki sankhya chalti hai.'),
    ('note', 'Henry ka niyam: gas ka viliyta (solubility) uske aanshik daab ke samanupati hoti hai - p = K_H x. '
             'Isi kaaran tez daab par chadhne wali diver ko "bends" hoti hai (khoon me ghuli nitrogen ki gais chhodne lagti hai).'),
    ('quiz', '1 molal aur 1 molar viliyan me kya farak hai?',
     '1 molal = 1 kg solvent me 1 mol; 1 molar = 1 L viliyan me 1 mol. Molality taapman se nahi badalti.'),
]

DEEP[(12, 'chemistry', 'ch02-electrochemistry')] = [
    ('h2', '1. Vidhyut-rasayan (electrochemical) cell'),
    ('p', 'Rasayanik urja ko vidyut urja me badalne wale upakaran ko galvanic (voltaic) cell kehte hain - जैसे Daniell cell, '
          'dry cell aur battery. Iska ulta (vidyut urja se rasayanik parivartan) vidhyut-apghatan (electrolysis) hai - '
          'electroplating, aluminium nishkarshan aur chlorine banane me kaam aata hai.',
          'Daniell cell me zinc anode hai (oxidation: Zn -> Zn2+ + 2e-) aur copper cathode (reduction: Cu2+ + 2e- -> Cu). '
          'Anode par oxidation aur cathode par reduction hota hai - ye yaad rakhne ka aasan tareeka: '
          '"Anode aur Oxidation dono A se shuru" (aur dono electron chhodte hain).',
          'Cell ka emf (E_cell) = E_cathode - E_anode hota hai. Standard electrode vibhav (E^0) hydrogen electrode ke saath naapा '
          'jaata hai jiska maan 0.00 V maana jaata hai.'),
    ('tbl', ['Rashi', 'Sutra', 'Note'],
     [['Cell emf', 'E_cell = E_cathode - E_anode', 'Sadaa dhanatmak (spontaneous ke liye)'],
      ['Gibbs urja', 'deltaG = -nFE_cell', 'Spontaneous me deltaG rinatmak'],
      ['Nernst samikaran', 'E = E^0 - (0.059/n) log Q', '25 degree C par'],
      ['Santar (equilibrium)', 'log K = nE^0 / 0.059', 'Cell band hone par'],
      ['Faraday', '1 F = 96500 C/mol', 'Ek mole electron ka aavesh']],
     [160, 230, 103]),
    ('h2', '2. Nernst samikaran'),
    ('p', 'Electrode vibhav ya cell emf sadratta par nirbhar karta hai - ye Nernst samikaran batata hai: '
          'E = E^0 - (RT/nF) ln Q. 25 degree C par ise aasani se likha ja sakta hai: E = E^0 - (0.059/n) log Q, '
          'jahan Q = [products]/[reactants] hai.',
          'Iska mahatva: jab cell "khatam" ho jaata hai, to E = 0 aur Q = K ho jaata hai. Isliye equilibrium sthirank '
          'log K = nE^0/0.059 se nikalta hai - ek hi sutra se cell ka emf bhi aur reaction ka santulan bhi.'),
    ('h3', 'Chaalakta (conductance)'),
    ('p', 'Pratirodh ka ulta chaalakta (G = 1/R) hai, iska maatrak siemens (S) hai. Vishist chaalakta (kappa) = G x l/A hoti hai '
          'aur molar chaalakta (lambda_m) = kappa x 1000 / M hoti hai.',
          'Molar chaalakta dilusion (tanukaran) ke saath badhti hai, kyunki ion ek doosre se door ho jaate hain aur unke beech '
          'ka aakarshan kam hota hai. Kohlrausch ka niyam: anant tanukaran par molar chaalakta kation aur anion ke yog ke barabar '
          'hoti hai - isse kamzor vidyutapaghटak (jaise acetic acid) ki viyojan maatra bhi nikalti hai: alpha = lambda_m/lambda_m^0.'),
    ('h2', '3. Faraday ke vidhyut-apghatan ke niyam'),
    ('p', 'Pehla niyam: electrode par jama padarth ki matra vidyut ke aavesh (Q = It) ke samanupati hoti hai.',
          'Doosra niyam: ek hi aavesh se alag-alag padarthon ki matra unke tatulya bhaar (equivalent weight) ke anupat me hoti hai.',
          'Numerical me yahi use hota hai: mole of electron = Q/F = It/96500, aur usse padarth ka mass = mole x molar mass '
          '(ya mole x M/z). Isse electroplating me jama hui dhatu ki matra ya vidyut-apghatan me nikalne wali gas ka aayatan nikalta hai.'),
    ('h2', '4. Battery aur sangarshan (corrosion)'),
    ('p', 'Battery do prakar ki hoti hai: praathmik (primary) - ek baar khatam, dobara charge nahi (dry cell, mercury cell); '
          'aur dvitiyak (secondary) - dobara charge ho sakti hai (lead storage battery, lithium ion). Fuel cell '
          '(H2-O2 cell) lagatar chal sakti hai aur uska nikalne wala padarth sirf paani hota hai - isliye ye swachh urja ka '
          'bhavishya maani jaati hai (space shuttle me bhi lagti hai).',
          'Sangarshan (corrosion) ek vidyut-rasayanik process hai jisme loha anode ki tarah oxidise hota hai aur oxygen ki '
          'upasthiti me jang (hydrated iron oxide) banti hai. Ise rokne ke liye galvanisation (zinc ki parat), painting, '
          'aur sacrificial anode (zinc ya magnesium ke tukde) use kakarte hain - zinc pehle oxidise hota hai aur loha bach jaata hai.'),
    ('sol', '0.5 A ki dhara 2 ghante tak silver nitrate ke ghol me chali. Cathode par kitna silver jama hoga? (Ag = 108, F = 96500)',
            'Q = It = 0.5 x 7200 = 3600 C. Mole of electron = 3600/96500 = 0.0373 mol. '
            'Ah + e- -> Ag, isliye 0.0373 mole Ag = 0.0373 x 108 = 4.03 g silver jama hoga.'),
    ('warn', 'Numerical me samay ko seconds me badalna bhoolna sabse aam galti hai (2 ghante = 7200 s). '
             'Aur E_cell me "cathode se anode" ghatana - ulte karne par emf rinatmak aa jaayega.'),
    ('quiz', 'Sushk cell (dry cell) ko sirf praathmik battery kyun kehte hain?',
     'Kyunki uske vidyut-apghatan padaarth sthayi nahi hote; dobara charge karne par reaction ulta nahi chal sakta.'),
]

DEEP[(12, 'chemistry', 'ch03-chemical-kinetics')] = [
    ('h2', '1. Abhikriya ki dar (rate of reaction)'),
    ('p', 'Dar (rate) ka matlab hai - ekank samay me sadratta me parivartan. Aavg dar (average rate) = delta[R]/delta t '
          'aur turant dar (instantaneous rate) = -d[R]/dt. kisi abhikriya me reactant ki dar rinatmak aur product ki dar '
          'dhanatmak hoti hai, isliye reactant ke aage minus lagta hai.',
          'Dar ko prabhavit karne wale kaarak: sadratta, taapman, satah kshetrafal, ubhiprerak (catalyst) aur roshni. '
          'Chhote tukde me padarth tez kriyakriya karta hai kyunki satah kshetrafal badhta hai - isliye bhaंbe (churan) tez '
          'aur deखkar (dana) dheema ghulta hai.'),
    ('h2', '2. Dar niyam, koti (order) aur anu-koti'),
    ('p', 'Dar niyam (rate law) experiment se nikalta hai: rate = k[A]^x[B]^y. Yahan x + y abhikriya ki koti (order) hai. '
          'Koti shunya, ardh, ek, do ya teen ho sakti hai - par experimentally pata chalti hai, santulit samikaran se nahi.',
          'Anu-koti (molecularity) ek hi pad (step) me shaamil mole ki asli sankhya hai. Ye sirf poorn sankhya hoti hai, '
          'jabki koti kabhi asaadharan bhi ho sakti hai (jaise 1.5). Dar sthirank k ki ikai koti par nirbhar karti hai: '
          'shunya koti ke liye mol L^-1 s^-1, pratham koti ke liye s^-1, dvitiyak koti ke liye L mol^-1 s^-1.'),
    ('tbl', ['Koti', 'Dar samikaran', 'k ki ikai', 'Aadha jeevan'],
     [['0', 'rate = k', 'mol L^-1 s^-1', 't(1/2) = [A]0 / 2k'],
      ['1', 'rate = k[A]', 's^-1', 't(1/2) = 0.693/k'],
      ['2', 'rate = k[A]^2', 'L mol^-1 s^-1', 't(1/2) = 1/(k[A]0)']],
     [80, 160, 145, 128]),
    ('h2', '3. Samakalit dar samikaran (integrated rate equations)'),
    ('p', 'Shunya koti: [A] = [A]0 - kt - matlab sadratta samay ke saath rekhik (linearly) ghatti hai, graph seedhi line banata hai.',
          'Pratham koti: ln([A]0/[A]) = kt ya k = (2.303/t) log([A]0/[A]). Aadha jeevan (half life) sadratta par nirbhar nahi karta, '
          'isliye radioactive kshati aur pratham koti ke reactions ke liye t(1/2) sthir hota hai. Yahi kaaran hai ki pehli koti ki '
          'abhikriya ka graph "exponential decay" banata hai.',
          'Gram-sthirank (pseudo-first order) abhikriya: agar ek reactant bahut adhik matra me ho (jaise paani), '
          'to uski sadratta badalti nahi - isliye doosri koti ki abhikriya bhi pehli koti jaisi dikhti hai (jal-apghatan iska udaharan).'),
    ('h2', '4. Taapman ka asar - Arrhenius samikaran'),
    ('p', 'Taapman badhne par lagbhag har abhikriya tez hoti hai (lagbhag 10 degree C par dar dugni). Arrhenius ne ise '
          'samjhaya: k = A e^(-Ea/RT), jahan A aavritti kaarak (frequency factor) aur Ea sakriyaण urja (activation energy) hai. '
          'Sirf woh mole kriyakriya karte hain jinki urja Ea se zyada ho.',
          'Logarithm lekar: log (k2/k1) = (Ea/2.303R) (1/T1 - 1/T2). Isliye Ea graafh se bhi nikal sakti hai - '
          'log k aur 1/T ka graph seedhi line deta hai jiska dhaal -Ea/2.303R hota hai.',
          'Ubhiprerak (catalyst) Ea ko kam kar deta hai, isliye dono disha ki dar badh jaati hai par santulan nahi badalta. '
          'Kuch abhikriyaon me ubhiprerak dar ko 10^6 guna tak badha deta hai - isliye industries me yahi jaan bachata hai.'),
    ('h2', '5. Sankatan siddhant (collision theory)'),
    ('p', 'Abhikriya tab hoti hai jab kan takrayein, par har takraav se abhikriya nahi hoti. Do shartein hain: '
          '(i) takraav ki urja deहली (threshold) se zyada ho, aur (ii) takraav sahi disha (proper orientation) me ho.',
          'Sankatan aavritti (Z), prabhavi sankatan (Z_eff) aur aavritti kaarak ke beech sambandh: k = P Z e^(-Ea/RT), '
          'jahan P disha-kaarak (steric factor) hai. Yahi kaaran hai ki bade anu (jaise enzymes ke substrate) ke liye P chhota, '
          'isliye dar thodi kam hoti hai.'),
    ('sol', 'Ek pratham koti ki abhikriya me 100 s me sadratta 0.8 M se 0.2 M ho jaati hai. Dar sthirank aur aadha jeevan nikalo.',
            'k = (2.303/t) log([A]0/[A]) = (2.303/100) log(0.8/0.2) = (2.303/100) x 0.602 = 0.0139 s^-1. '
            't(1/2) = 0.693/k = 0.693/0.0139 = 50 s lagbhag.'),
    ('warn', 'Koti ko santulit samikaran ke gunankon se nikalna sabse badi galti hai - koti hamesha experiment (dar data) se nikalti hai. '
             'Aur log aur ln me farak rakho: 2.303 ka gunaank log ke saath aata hai.'),
]

DEEP[(12, 'chemistry', 'ch04-d-f-block')] = [
    ('h2', '1. Sankraman tatva (transition elements) kaun hain'),
    ('p', 'Jo tatva apni d ya f upkosh me aadhe bhare (partially filled) electron rakhte hain, unhe sankraman tatva kehte hain. '
          'd-block me 3 se 12 group ke tatva aate hain (Sc se Zn tak), aur f-block me lanthanoid aur actinoid aate hain.',
          'Inka naam "sankraman" (transition) isliye hai kyunki ye s-block (bahut kriyashil dhatu) aur p-block (kam kriyashil) '
          'ke beech ka sankraman dikhate hain - gunon me dono ke beech padte hain.',
          'Zinc ko bahut se prashnon me sankraman tatva nahi maana jaata, kyunki uski d upkosh poori bhari hoti hai (3d^10 4s^2) '
          'aur wo koi asaadharan oxidation avastha nahi dikhata. Board me ye trap sawaal aata hai.'),
    ('h2', '2. Saamaanya gun aur unka kaaran'),
    ('p', '1. Dhatvik gun: unme kuchalna (malleability), chamak aur vidyut-chaalakta hoti hai - kyunki d electron bhi bandhan me '
          'hissa lete hain aur mukta gati kar sakte hain.',
          '2. Galनank aur kvaankank unche: d electron bandhan ko prabal banate hain - tungsten (3422 degree C) sabse uncha '
          'galनank rakhta hai, isliye bulb ke filament me lagta hai.',
          '3. Aaynik trijya: pehle kam hoti hai phir thodi badhti hai - kyunki naya electron badhne se parda (shielding) badhta hai '
          'par aavesh bhi badhta hai.',
          '4. Aaynan urja (ionisation enthalpy): upche hote hain (s-block se zyada) aur shreni me badhte hain; Cu aur Cr me '
          'asaadharan kam dikhti hai kyunki unki d upkosh aadhi ya poori bhari hoti hai (sthirta ke kaaran).'),
    ('h2', '3. Mahatvapurn gun: rang, chumbkatav, ubhiprerak'),
    ('p', 'Rang: zyadatar sankraman dhatu ke ion rangeen hote hain kyunki d-d sankraman (transition) se drishya prakash ka '
          'avशoshan hota hai. Jitna bada vibhaajan (splitting), utna chhota wavelength - isliye Cu2+ neela aur Fe3+ peela-bhoora '
          'dikhta hai. Zn2+ aur Sc3+ rangeen nahi hote (d^10 aur d^0 me koi d-d sankraman nahi hota).',
          'Chumbkatav: jinke paas yug्म (pair) nahi bane electron hote hain wo anuchumbkiya (paramagnetic) hote hain. '
          'Chumbkiya aaghoorn ka sutra: mu = root(n(n+2)) BM, jahan n = akele electron ki sankhya hai. Yahi spin-only formula '
          'numerical me use hota hai.',
          'Ubhiprerak: dhatu ki satah aur unke ion dono utprekaran me hissa lete hain - vanadium pentoxide (V2O5) se so2 '
          'se so3, iron se ammonia (Haber process), nickel se hydrogenation. Isi kaaran ye industrial rasayan me sabse zyada '
          'kaam aate hain.',
          'Mishradhatu: sankraman dhatu ek doosre ke saath aasani se mishradhatu banate hain (stainless steel, brass, '
          'bronze) - isliye inka alloy steel industry ka aadhaar hai.'),
    ('tbl', ['Ion', 'Config (d electron)', 'Akele electron (n)', 'Magnetic nature'],
     [['Sc3+', '3d^0', '0', 'Dia-chumbkiya'],
      ['Ti3+', '3d^1', '1', 'Anu-chumbkiya (1.73 BM)'],
      ['Cr3+', '3d^3', '3', 'Anu-chumbkiya (3.87 BM)'],
      ['Fe3+', '3d^5', '5', 'Anu-chumbkiya (5.92 BM)'],
      ['Cu2+', '3d^9', '1', 'Anu-chumbkiya (1.73 BM)'],
      ['Zn2+', '3d^10', '0', 'Dia-chumbkiya']],
     [110, 150, 120, 133]),
    ('h2', '4. Oxidation avastha aur upyog'),
    ('p', 'Sankraman dhatu kai oxidation avastha dikhate hain; bich wale tatva (jaise Mn) me sabse zyada avasthayein dikhti hain. '
          'Sabse unchi oxidation avastha unke d-electron aur s-electron ke yog ke barabar hoti hai (Mn me +7, Cr me +6). '
          'KMnO4 aur K2Cr2O7 inhi uchch avasthaon ke prabal okikaran (oxidising) kaarak hain.',
          'Manganate (MnO4) ka rang baingani aur dichromate (Cr2O7) ka rang narangi hota hai. Dono amliya madhyam me '
          'okikaran karte hain - KMnO4 amliya madhyam me rangheen Mn2+ deta hai (isliye titration me "self indicator" hota hai).'),
    ('h3', 'Lanthanoid aur Actinoid'),
    ('p', 'Lanthanoid (58-71) me 4f upkosh bharta hai. Inki khaas baat hai lanthanoid sankuchan (lanthanoid contraction) - '
          'nucleus ka aavesh badhne se trijya dheere-dheere ghatti hai, isliye Zr aur Hf ke gun lagbhag same ho jaate hain '
          '(iska aage coordination aur periodicity me bahut use hota hai).',
          'Sabhi lanthanoid +3 avastha dikhate hain (Ce +4 aur Eu +2 bhi); inka upyog mishradhatu, flint (chakmak), '
          'laser aur MRI contrast me hota hai. Actinoid radioactive hote hain; uranium se aage ke sabhi tatva pravartit '
          '(man-made) hain - thorium aur uranium ka use nabhik urja me hota hai.'),
    ('sol', 'Fe3+ ion ka spin-only chumbkiya aaghoorn nikalo.',
            'Fe (Z = 26) -> Fe3+ ki config 3d^5 hoti hai, isliye n = 5 akele electron. '
            'mu = root(5 x 7) = root 35 = 5.92 BM.'),
    ('warn', '"Zn sankraman tatva hai ya nahi" - answer: nahi, kyunki 3d^10 poori bhari hoti hai aur koi asaadharan '
             'oxidation avastha nahi dikhati. Aur chumbkiya numerical me electron ginti me (d electron + charge) galti '
             'sabse aam hai - pehle shudh dhatu ki config likho, phir electron hatao.'),
]

DEEP[(12, 'chemistry', 'ch05-coordination-compounds')] = [
    ('h2', '1. Coordination yugm aur uski bhasha'),
    ('p', 'Jab ek kendra dhatu ion ke chaaron taraf kai anion ya neutral aणु (ligand) ek nirdisht sankhya me jude hote hain, '
          'to bane yugm ko coordination yugm kehte hain. Jaise [Co(NH3)6]Cl3 me Co3+ kendra hai, chhah NH3 ligand hain '
          'aur teen Cl- bahari gola (ionisation sphere) me hain.',
          'Ligand ka wo atom jo dhatu se judta hai daan atom (donor atom) kehlata hai. Ligand apne daan atom ke jariye '
          'electron deta hai, isliye ye Lewis kshara (base) jaisa hai aur dhatu Lewis aml (acid).',
          'Samanv sankhya (coordination number) = kendra dhatu se jude daan atom ki sankhya - yahi 2, 4 ya 6 hoti hai. '
          'Yugm ka aavesh (charge) = dhatu ion ka aavesh + saare ligand ke aavesh ka yog.'),
    ('h3', 'Ligand ke prakar aur nomenklatura'),
    ('p', 'Ligand ke naam: H2O - aqua, NH3 - ammine, CO - carbonyl, OH - hydroxo, CN - cyano, Cl - chloro, NO - nitrosyl. '
          'Rinatmak ligand ke naam me "-o" lagta hai, dhanatmak ke aage "-ium" (jaise NH4+ = ammonium).',
          'Daan atom ki sankhya se ligand ke prakar: ek daan atom wala ek-danti (unidentate, jaise NH3), '
          'do daan atom wala dvi-danti (bidentate, jaise ethane-1,2-diamine/en), aur do ya adhik binduo par kendra dhatu '
          'ko jakadne wala chelat (chelate) ligand - jaise EDTA (hexadentate). Chelate yugm adhik sthir hote hain, '
          'ise chelate prabhav kehte hain.',
          'Nomenklatura ke niyam: (i) pahle cation, (ii) ligand varnanukram (alphabetical) me, (iii) ligand ki sankhya ke '
          'liye di, tri, tetra, penta, hexa, (iv) dhatu ka naam aur oxidation avastha Roman ank me - jaise '
          '[Co(NH3)6]Cl3 = hexaamminecobalt(III) chloride.'),
    ('h2', '2. Samghatan (isomerism)'),
    ('p', 'Coordination yugm me do bade prakar ki samghatan hoti hai:',
          '1. Sanrachnatmak samghatan: aaynan samghatan (ionisation), nirdesh samghatan (linkage), samanv sankhya samghatan, '
          'aur hydration (solvate) samghatan.',
          '2. Sthanki (stereo) samghatan: jyamitik (geometric - cis/trans aur fac/mer) aur optik (chiral - d/l rup). '
          'Chaukas samataliya (square planar) [MA2B2] me cis-trans hoti hai, aur okta-edriy [MA3B3] me fac-mer hoti hai - '
          'yahi board ke pasandeeda udaharan hain.',
          'Optik samghatan me do rup aaine ka pratibimb (mirror image) hote hain jo ek doosre par nahi rakhe ja sakte - '
          'jaise [Co(en)3]3+ ka d aur l rup.'),
    ('h2', '3. Bond ka siddhant: VBT'),
    ('p', 'Valence bond siddhant (VBT) me: ligand ke electron dhatu ki khali kaksha me jaate hain aur sankarṇ (hybridisation) '
          'hota hai. Sankaran ke prakar se jyamiti tay hoti hai:',
          'sp3 sankarण - chausa (tetrahedral), jaise [NiCl4]2- (high spin, paramagnetic).',
          'dsp2 - chaukas samataliya (square planar), jaise [Ni(CN)4]2- (diamagnetic).',
          'd2sp3 - okta-edriy (octahedral), inner orbital complex, jaise [Co(NH3)6]3+ (diamagnetic).',
          'sp3d2 - okta-edriy, outer orbital complex, jaise [Ni(NH3)6]2+ (paramagnetic).',
          'Yadav strong ligand (CN-, CO, NO2-) d electron ko yug्मit kar dete hain (inner orbital), aur kamzor ligand '
          '(H2O, F-, Cl-) yug्म nahi banate (outer orbital) - isse chumbkatav tay hota hai.'),
    ('h3', 'Crystal field siddhant (CFT)'),
    ('p', 'CFT kehta hai ki ligand ka kshetra dhatu ki d kakshaon ko do satah me tod deta hai (okta-edriy me t2g teen neeche '
          'aur eg do upar). Is antar ko crystal field vibhaajan (splitting, delta_0) kehte hain. Yahi vibhaajan rang '
          'aur chumbkatav dono ka kaaran hai:',
          'Kam vibhaajan (kamzor ligand) - high spin, zyada akele electron, paramagnetic (jaise [Fe(H2O)6]3+).',
          'Bada vibhaajan (prabal ligand) - low spin, electron yug्म, kam akele electron, diamagnetic (jaise [Fe(CN)6]3-).',
          'Strong field ligand ka kram (spectrochemical series): I- < Br- < Cl- < F- < OH- < H2O < NH3 < en < NO2- < CN- < CO. '
          'Rang ke liye: jon bada delta, utni kam wavelength (zyada frequency) - isliye [Ti(H2O)6]3+ baingani dikhta hai.'),
    ('sol', 'K3[Fe(CN)6] ka naam likho aur batao ki ye chumbkiya hai ya nahi.',
            'Naam: potassium hexacyanoferrate(III). Fe3+ ki config 3d^5, CN- prabal ligand hai isliye electron yug्मit ho jaate '
            'hain -> sirf 1 akele electron bachta hai -> anu-chumbkiya (para) hai, mu = 1.73 BM.'),
    ('warn', 'Naam likhne me ligand ko pehle aur dhatu ko baad me likho, aur oxidation avastha Roman aank me - '
             'yeh do galtiyaan sabse zyada ank katati hain. Aur VBT/CFT ke answer me "strong/weak ligand" ka naam likhna zaroori hai.'),
    ('note', 'Coordination yugm ke vyavaharik upyog: chlorophyll me Mg, haemoglobin me Fe, vitamin B12 me Co; '
             'cyanide ki jaanch, hard water ka titration (EDTA), photographic fixer, aur platinum-based cancer dava (cis-platin).'),
]

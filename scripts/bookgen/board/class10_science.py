#!/usr/bin/env python3
"""
Board pack - Class 10 Science (Code 086), 13 chapters.

Paper design (CBSE, 80 marks theory):
  Section A  20 x 1 mark  (12 MCQ + 4 assertion-reason + 4 objective)
  Section B   6 x 2 marks
  Section C   7 x 3 marks
  Section D   3 x 5 marks
  Section E   3 x 4 marks  (case / source based)
Unit marks: Chemical Substances 25 | World of Living 25 | Natural Phenomena 12 |
Effects of Current 13 | Natural Resources 5.
About half of the paper is competency based, so every chapter here carries
case-based practice, assertion-reason practice and in-text questions.
"""

PACKS = {
    # ------------------------------------------------------------------ 1
    'ch01-chemical-reactions': {
        'focus': {
            'unit': 'Unit 1 - Chemical Substances (Nature and Behaviour): 25 marks ka bhaag',
            'marks': 'Is adhyay se aam taur par 1 MCQ + 1 assertion-reason + ek 2 ya 3 ank ka '
                     'sawaal + case study ka ek hissa (kul 5-7 ank)',
            'asked': 'Reaction ka prakar pehchaanna, samikaran santulit karna, oxidation-reduction '
                     'alag karna, corrosion/rancidity ke upay',
            'tip': 'Samikaran me state symbol (s)(l)(g)(aq) likhna kabhi na bhoolo - 1 ank wahin milta hai.',
        },
        'intext': [
            {'at': 0.3, 'items': [
                ('Kya jang lagne ko bhi ek chemical reaction kaha ja sakta hai? Kaise?',
                 'Haan - loha, hawa ki oxygen aur nami se milkar hydrated iron oxide (Fe2O3.xH2O) banata hai, '
                 'jo naya padarth hai. Isliye ye chemical change hai.'),
                ('Mg ko hawa me jalane par safed churn banta hai - ye kaun sa prakar ki abhikriya hai?',
                 'Sanyojan (combination) - 2Mg + O2 -> 2MgO. Do padarth mil kar ek naya padarth bana rahe hain.'),
            ]},
            {'at': 0.65, 'items': [
                ('Fe + CuSO4 -> FeSO4 + Cu me kaun oxidise hua aur kaun reduce?',
                 'Fe ne electron diye (oxidise), Cu2+ ne electron liye (reduce). Ye ek redox reaction hai.'),
                ('Baking soda aur sirka ki abhikriya me gas banti hai - use kaise pehchaanoge?',
                 'Gas ko chune wale paani (lime water) me se guzaro - wo doodhiya ho jayega, matlab CO2 nikli hai.'),
            ]},
        ],
        'mistakes': [
            'Samikaran likhne ke baad dono taraf parmaanu ginna bhool jaana - yahi sabse zyada ank katwata hai.',
            'Viyojan aur visthapan me gaddi ho jaana: viyojan me EK padarth tootta hai, visthapan me '
            'zyada kriyashil tatva kam kriyashil ko hataata hai.',
            'Redox me "jisne oxygen liya wo oxidise hua" likhna - sahi baat electron ki hai: electron chhodna = oxidation.',
            'Rancidity ke liye sirf "fridge me rakho" likhna - exam me antioxidant, nitrogen flushing aur '
            'air-tight packing teenon likhne se poore ank milte hain.',
            'Displacement reaction me tatvon ki kriyashilta shreni (reactivity series) ka zikr na karna.',
        ],
        'formula': [
            '2Mg(s) + O2(g) -> 2MgO(s)   (sanyojan, utkraman)',
            'CaCO3(s) --heat--> CaO(s) + CO2(g)   (viyojan)',
            '2FeSO4(s) --heat--> Fe2O3(s) + SO2(g) + SO3(g)',
            'Fe(s) + CuSO4(aq) -> FeSO4(aq) + Cu(s)   (visthapan, loha zyada kriyashil)',
            'AgNO3(aq) + NaCl(aq) -> AgCl(s) + NaNO3(aq)   (dvivishthapan, safed avastha)',
            'NaOH(aq) + HCl(aq) -> NaCl(aq) + H2O(l)   (ushmakshepi)',
            '2Pb(NO3)2(s) --heat--> 2PbO(s) + 4NO2(g) + O2(g)   (bhoora gas)',
        ],
        'revision': [
            ['Abhikriya ki 5 nishaniyan', 'rang badalna, gas nikalna, avastha banana, taapman badalna, gandh'],
            ['Sanyojan', 'do ya zyada padarth se ek naya padarth (CaO + H2O)'],
            ['Viyojan', 'ek padarth se do ya zyada (CaCO3, Pb(NO3)2, FeSO4)'],
            ['Visthapan', 'zyada kriyashil tatva dusre ko hataata hai (Fe + CuSO4)'],
            ['Dvivishthapan', 'ionon ka aadan-pradan, avastha banti hai (AgNO3 + NaCl)'],
            ['Redox', 'oxidation (electron chhodna) + reduction (electron lena) saath'],
            ['Utkraman / ushmakshepi', 'heat deta hai (CaO + H2O) / heat leta hai (CaCO3)'],
            ['Corrosion rokna', 'paint, tel-greasing, galvanisation, alloy banana'],
            ['Rancidity rokna', 'antioxidant, nitrogen flushing, air-tight packing, thanda rakhna'],
        ],
        'pyq': [
            ('Fe ki keel CuSO4 ke ghol me rakhi gayi. 20 minute baad do parivartan likho aur %s '
             'kaaran batao.' % 'samikaran likho.', 'Ghol ka neela rang halka hara; keel par Cu ki laal-bhoori '
             'parat. Kaaran: Fe zyada kriyashil hai - Fe + CuSO4 -> FeSO4 + Cu.', 3),
            ('(a) Rancidity kya hai? (b) Chips ke packet me nitrogen kyun bharte hain?',
             '(a) Tel/ghrit ke oxidise hone se gandh aur swad kharab hona. '
             '(b) Nitrogen sukriya (unreactive) gas hai - oxygen ko hawa se hata deta hai, isliye oxidation rukti hai.', 2),
            ('Ek abhikriya me rangheen lead nitrate ka ghol potassium iodide ke ghol se milta hai. '
             '(a) Kaun sa prakar? (b) Kaun sa rang ka avastha banta hai?',
             '(a) Dvivishthapan. (b) Peela avastha (PbI2): Pb(NO3)2 + 2KI -> PbI2 + 2KNO3.', 2),
        ],
        'questions': {
            'mcq': [
                ('Kisi abhikriya me taapman kam hota hai to wo abhikriya hai -',
                 ['ushmakshepi (endothermic)', 'utkraman (exothermic)', 'redox', 'visthapan'], 0),
                ('CaO par paani daalne se kya banta hai?',
                 ['Ca(OH)2 aur heat', 'CaCO3', 'CaCl2', 'CaO2'], 0),
                ('Kis abhikriya me ek hi reactant hota hai?',
                 ['viyojan', 'sanyojan', 'dvivishthapan', 'visthapan'], 0),
                ('AgCl ka rang kaisa hai?',
                 ['safed', 'peela', 'neela', 'hara'], 0),
                ('Jang lagna kaun sa process hai?',
                 ['oxidation', 'reduction', 'viyojan', 'dvivishthapan'], 0),
                ('Zinc + copper sulphate abhikriya me kya banta hai?',
                 ['ZnSO4 + Cu', 'ZnO + CuS', 'ZnCl2 + CuO', 'CuZn alloy'], 0),
            ],
            'ar': [
                ('A: 2Pb(NO3)2 ko garam karne par bhoora gas nikalti hai.',
                 'R: Pb(NO3)2 ka thermal viyojan hota hai jisme NO2 (bhoora) aur O2 nikalti hai.', 0,
                 'Dono sahi hain aur reason hi assertion ki vyakhya hai.'),
                ('A: Loha zang se bachane ke liye use tel se lapetna theek hai.',
                 'R: Tel ki parat hawa aur nami ko loha tak nahi pahunchne deti.', 0,
                 'Dono sahi hain - parat banne se oxidation rukta hai.'),
                ('A: Fe + CuSO4 abhikriya me loha oxidise hota hai.',
                 'R: Fe ne Cu2+ ko electron diye, isliye Fe khud oxidise hua.', 0,
                 'Dono sahi hain - redox me jo electron deta hai wo oxidise hota hai.'),
            ],
            'vsa': [
                ('Santulit samikaran likho: Fe + H2O -> Fe3O4 + H2',
                 '3Fe + 4H2O -> Fe3O4 + 4H2.', 2),
                ('Rancidity rokne ke do tarike likho.',
                 'Antioxidant milana (BHA/BHT) aur nitrogen gas bhar kar air-tight packing.', 2),
                ('Reduction ki paribhasha electron ke aadhar par likho.',
                 'Jis abhikriya me padarth electron leta hai wo reduction hai.', 2),
                ('Decomposition reaction ka ek udaharan samikaran ke saath do.',
                 'CaCO3 --heat--> CaO + CO2 (thermal decomposition).', 2),
                ('Kya N2 aur O2 ka milana abhikriya hai? Kaaran batao.',
                 'Haan - sanyojan abhikriya; taapman bahut zyada par NO banta hai (N2 + O2 -> 2NO).', 2),
            ],
            'sa': [
                ('Corrosion aur rancidity dono ko rokne ke upay likho aur ek-ek udaharan do.',
                 'Corrosion: paint, greasing, galvanisation (loha), alloy (stainless steel). '
                 'Rancidity: antioxidant, nitrogen flushing, vacuum packing, thanda aur andhera bhandaaran.', 3),
                ('(a) Sanyojan aur viyojan me 2-2 antar likho. (b) Har ek ka ek samikaran do.',
                 '(a) Sanyojan: do ya zyada reactant, ek product, aam taur par heat deti hai; '
                 'viyojan: ek reactant, do ya zyada product, heat/light/bijli chahiye. '
                 '(b) 2Mg + O2 -> 2MgO; 2H2O --bijli--> 2H2 + O2.', 3),
                ('Silver chloride ko dhoop me rakhne par kya hota hai? Samikaran likho aur is abhikriya ka naam batao.',
                 'Safed AgCl kaale-gre rang me badal jaata hai (photolytic decomposition): '
                 '2AgCl --sunlight--> 2Ag + Cl2.', 3),
                ('Visthapan abhikriya me reactivity series ki bhumika samjhao, ek udaharan ke saath.',
                 'Jo tatva series me upar (zyada kriyashil) hai wo neeche wale ko uske yogik se hata deta hai. '
                 'Fe + CuSO4 -> FeSO4 + Cu; par Cu + FeSO4 -> kuch nahi (Cu kam kriyashil hai).', 3),
                ('Ek beaker me HCl daala gaya aur usme Zn chhote tukde daale gaye. '
                 '(a) Kaun sa gas nikalti hai? (b) Us gas ko pehchaanne ka tarika likho.',
                 '(a) Hydrogen gas. (b) Jalti hui teeli gas ke paas lao - "pop" ki awaaz ke saath gas jal jaayegi; '
                 'sabun ke ghol me bulb bhi bante hain. Zn + 2HCl -> ZnCl2 + H2.', 3),
            ],
            'la': [
                ('(a) Oxidation aur reduction ko electron ke aadhar par samjhao. '
                 '(b) 2PbO + C -> 2Pb + CO2 me batao kaun oxidise aur kaun reduce hua. '
                 '(c) Is abhikriya ka naam likho.',
                 '(a) Oxidation = electron chhodna, reduction = electron lena; dono saath hone par redox abhikriya. '
                 '(b) C ne electron chhode (oxidised -> CO2), Pb2+ ne electron liye (reduced -> Pb). '
                 '(c) Redox abhikriya.', 5),
                ('Hawa me magnesium ribbon jalane ki poori abhikriya samjhao: '
                 '(i) usse pehle ribbon saaf kyun karte hain (ii) samikaran (iii) product ki prakriti '
                 '(iv) ise kaun sa prakar kaha jaayega.',
                 '(i) Magnesium ke upar MgO ki parat jam jaati hai, jo jalne me badha karti hai. '
                 '(ii) 2Mg(s) + O2(g) -> 2MgO(s). (iii) Safed rang ka churn, paani me ghulne par '
                 'Mg(OH)2 banata hai jo halka kshareeya hai. (iv) Sanyojan abhikriya, aur heat nikalti hai - '
                 'isliye utkraman (exothermic).', 5),
                ('Corrosion ko rokne ke chaar tarike likho aur har ek ka kaam samjhao. '
                 'Sath me batao ki galvanisation me zinc hi kyun chuna jaata hai.',
                 '(i) Painting - hawa-nami ki parat. (ii) Oiling/greasing - chalti machine parts. '
                 '(iii) Galvanisation - loha par zinc ki parat, zinc pehle oxidise hota hai (sacrificial protection). '
                 '(iv) Alloying - stainless steel me chromium-nickel. Zinc isliye ki wo loha se zyada kriyashil hai, '
                 'isliye pehle wo corrode hota hai aur loha bacha rehta hai.', 5),
            ],
            'case': [
                ('Case: Zang (corrosion) ki jaanch',
                 'Ek vidyarthi ne teen loh ki keelein li. Pehli keel ko sirf hawa me rakha, '
                 'dusri ko paani me doobaya aur teesri par tel ki parat lagayi. '
                 'Usne 5 din baad dekha: pehli par halka jang, dusri par gehra bhooka-laal jang, teesri par kuch nahi.',
                 [('(a) Jang ka rasayanik naam aur samikaran likho.', 'Hydrated iron(III) oxide, '
                   '4Fe + 3O2 + xH2O -> 2Fe2O3.xH2O', 1),
                  ('(b) Teesri keel saaf kyun rahi?', 'Tel ki parat ne hawa aur nami ko roka - '
                   'oxygen aur paani ke bina oxidation nahi hoti.', 1),
                  ('(c) Isi tarah ek aur upay likho jo bijli ke khanbon me istemal hota hai.',
                   'Galvanisation (zinc ki parat) - khanbe zink se coated hote hain.', 1),
                  ('(d) Kya jang ek physical change hai? Ek line me kaaran likho.',
                   'Nahi - naya padarth (rust) banta hai, isliye ye chemical change hai.', 1)]),
            ],
        },
    },
    # ------------------------------------------------------------------ 2
    'ch02-acids-bases-salts': {
        'focus': {
            'unit': 'Unit 1 - Chemical Substances (Nature and Behaviour): 25 marks ka bhaag',
            'marks': 'Har saal 2-3 sawaal (1 ank MCQ/AR + 2 ya 3 ank) aur ek case study',
            'asked': 'pH ka mahatva, indikator, neutralisation, baking soda/washing soda/plaster of paris '
                     'ke formula aur upyog, chlor-alkali process',
            'tip': 'pH ka number aur uske rozmarra ke udaharan (dant, acid rain, pet) yaad rakho - '
                   'is ek topic se har saal sawaal aata hai.',
        },
        'intext': [
            {'at': 0.3, 'items': [
                ('Ek vidyarthi ne neem (lemon) ke ras me universal indikator daala - rang kya hoga aur kyun?',
                 'Neela litmus laal, aur universal indikator peela-naranj - kyunki neem me citric acid hai, pH 7 se kam.'),
                ('Kya sookhe HCl gas me litmus paper ka rang badlega?',
                 'Nahi - acid sirf jal me ghulne par H+ ion deta hai. Bina paani ke acidic lakshan nahi dikhte.'),
            ]},
            {'at': 0.62, 'items': [
                ('Kaun acid kanch (glass) ko kha jaata hai, aur kyun plastic me rakha jaata hai?',
                 'Hydrofluoric acid (HF) kanch ke silica se kriyakriya karta hai. Isliye acid ko plastic ya '
                 'kanch-lep ke bartan me rakhte hain - sasta aur surakshit.'),
                ('Namak ke ghol ka pH 7 kyun hota hai?',
                 'Kyunki strong acid aur strong base milkar poora neutralise ho jaate hain; bane hue ion '
                 'paani me pH badalte nahi (NaCl).'),
            ]},
        ],
        'mistakes': [
            'Acid ko paani me daalne ke bajay paani ko acid me daalna - bhautik suraksha ka usool '
            'bhoolna mat: ACID ko paani me, hamesha.',
            'pH paper ko ghol me doobana - use ghol par sirf sehlana chahiye (contamination se galat rang).',
            'Baking soda aur washing soda ke formula aage-peeche likh dena: baking soda NaHCO3, '
            'washing soda Na2CO3.10H2O.',
            'Plaster of Paris ko do-baari giroh kar likh dena: aadha paani (CaSO4.1/2H2O), poora paani '
            'CaSO4.2H2O hone se POP jam jaata hai.',
            'Plaster of paris aur cement ke upyog mila dena.',
        ],
        'formula': [
            'HCl(aq) -> H+(aq) + Cl-(aq)   (acid sirf jal me)',
            'NaOH(aq) -> Na+(aq) + OH-(aq)   (base)',
            'NaOH + HCl -> NaCl + H2O   (neutralisation)',
            'Baking soda: NaHCO3  |  Washing soda: Na2CO3.10H2O',
            'Bleaching powder: Ca(OCl)Cl  |  POP: CaSO4.1/2H2O',
            'Chlor-alkali: 2NaCl(aq) + 2H2O(l) --bijli--> 2NaOH(aq) + Cl2(g) + H2(g)',
            'pH: 7 neutral, 7 se kam acid, 7 se zyada base',
        ],
        'revision': [
            ['Strong acid', 'HCl, H2SO4, HNO3 - paani me poora ionise'],
            ['Weak acid', 'CH3COOH, H2CO3 - halka ionise'],
            ['Indicators', 'litmus, methyl orange, phenolphthalein'],
            ['Olfactory indicator', 'vanaspati tel se bane - pyaz ki gandh wale indikator'],
            ['pH ka matlab', 'H+ ion ki sadrata ka map - pH paper / universal indikator'],
            ['pH 7 se kam', 'Neem, sirka, doodhiya dahi, tamatar, Coca-Cola'],
            ['pH 7 se zyada', 'sabun, soap, baking soda, milk of magnesia'],
            ['Dant ka kyadnapn', 'pH 5.5 se kam par enamel corrode; toothpast halka basic (pH ~8)'],
            ['Baking soda', 'NaHCO3 - sodhe ki tarah, antacid, CO2 ke liye'],
            ['Washing soda', 'Na2CO3.10H2O - kapda dhone, kanch saaf, paani ki kathorta hatana'],
            ['POP', 'CaSO4.1/2H2O - plaster, tooti haddi jodna, khilone'],
            ['Bleaching powder', 'Ca(OCl)Cl - paani saaf karne, kapde safed karne, oxidising agent'],
        ],
        'pyq': [
            ('Ek namak X, jo ek strong acid aur strong base se bana hai, paani me ghul kar pH 7 deta hai. '
             'X ka naam batao aur samikaran likho.', 'NaCl (2 marks); NaOH + HCl -> NaCl + H2O. '
             'Kyunki dono strong hain, ghol neutral hai.', 3),
            ('(a) Plaster of Paris ka formula likho. (b) Ek upyog likho. (c) Isse paani ke sampark me kyun nahi rakhte?',
             '(a) CaSO4.1/2H2O. (b) Tooti haddi par plaster / khilone / sajjan. '
             '(c) Paani milne par CaSO4.2H2O banata hai aur jam jaata hai.', 2),
            ('Neem ke ras ka pH 2 hai. Iska matlab samjhao aur batao is ghol me pheynolphthein ka rang kya hoga.',
             'pH 2 means strong acidic - H+ ion bahut zyada. Phenolphthalein rangheen rehta hai (base me pink hota hai).', 2),
        ],
        'questions': {
            'mcq': [
                ('Neem ke ras me litmus paper ka rang kya hoga?',
                 ['laal', 'neela', 'hara', 'peela'], 0),
                ('Baking soda ka rasayanik naam?',
                 ['sodium hydrogencarbonate', 'sodium carbonate', 'calcium sulphate', 'sodium chloride'], 0),
                ('pH 7 se kam wala ghol kaise hoga?',
                 ['acidic', 'basic', 'neutral', 'amphoteric'], 0),
                ('Washing soda ka formula?',
                 ['Na2CO3.10H2O', 'NaHCO3', 'Na2SO4', 'NaOH'], 0),
                ('Dant kharab hone ka kaaran pH kitna hone par?',
                 ['5.5 se kam', '7.0', '8.0', '9.5'], 0),
                ('Chlor-alkali process me kaun-kaun se padarth bante hain?',
                 ['NaOH, Cl2, H2', 'NaCl, O2', 'Na2O, HCl', 'NaHCO3, CO2'], 0),
            ],
            'ar': [
                ('A: Sookha HCl gas litmus paper ka rang nahi badalta.',
                 'R: Acid ke H+ ion sirf jal ke ghol me mukta hote hain.', 0,
                 'Dono sahi hain aur ye hi vyakhya hai.'),
                ('A: Antacid ke roop me milk of magnesia diya jaata hai.',
                 'R: Milk of magnesia ek halka base hai jo pet ke extra HCl ko neutralise karta hai.', 0,
                 'Dono sahi hain aur reason assertion ki vyakhya hai.'),
                ('A: pH ka pH meter se theek-theek maap liya jaata hai.',
                 'R: pH meter electrical potential maapta hai, isliye rang par nirbhar nahi.', 0,
                 'Dono sahi hain, ye sahi jodi hai.'),
            ],
            'vsa': [
                ('Neutralisation abhikriya ka ek udaharan samikaran ke saath do.',
                 'NaOH + HCl -> NaCl + H2O (namak aur paani).', 2),
                ('Kya acid aur base dono milane par hamesha neutral ghol banta hai? Ek udaharan se samjhao.',
                 'Nahi - strong acid + weak base se acidic namak banta hai (NH4Cl ka ghol acidic hota hai).', 2),
                ('Olfactory indicator kya hai? Ek udaharan do.',
                 'Gandh se pH batane wala indikator, jaise vanaspati tel (pyaz) - acid me gandh gayab.', 2),
                ('Do tarike likho jinse acid ke bartan me le jaana surakshit hota hai.',
                 'Acid ko paani me daalo; plastic/kanch ke bartan istemal karo.', 2),
                ('Bleaching powder ka formula aur ek upyog likho.',
                 'Ca(OCl)Cl - paani ko saaf (disinfect) karne ke liye.', 2),
            ],
            'sa': [
                ('Chlor-alkali process ka samikaran likho aur teenon utpadon ka ek-ek upyog likho.',
                 '2NaCl + 2H2O -> 2NaOH + Cl2 + H2. NaOH: sabun, kapda; Cl2: PVC, bleaching powder, '
                 'paani sanitising; H2: hydrogenation, amonia, fuel.', 3),
                ('pH ka rozmarra ke jeevan me mahatva teen udaharan se samjhao.',
                 'Dant: pH 5.5 se kam par enamel ghulta hai; acid rain se imartein/phool; '
                 'amil alpha ki kheti se pehle mitti ka pH jaanch - sab pH par nirbhar.', 3),
                ('Plaster of Paris ka nirmaan aur ek upyog likho. Ye jaldi jam kyun jaata hai?',
                 'CaSO4.2H2O ko 373 K par garam karke CaSO4.1/2H2O banate hain. Use paani me milane par '
                 'phir poora hydrate banata hai aur crystal jaisa toota jamav banata hai - isliye jam jaata hai.', 3),
                ('Soda-acid fire extinguisher kaise kaam karta hai? Samikaran likho.',
                 'NaHCO3 aur H2SO4 milkar CO2 gas banate hain jo aag par parat banata hai aur oxygen rukta hai. '
                 '2NaHCO3 + H2SO4 -> Na2SO4 + 2H2O + 2CO2.', 3),
                ('Weak acid aur strong acid me kya farak hai? Ek-ek udaharan do aur pH bhi likho.',
                 'Strong acid poora ionise hota hai (HCl, pH 1-2); weak acid halka ionise hota hai '
                 '(CH3COOH, pH 3-4). Isse unki kriyashilta me farak padta hai.', 3),
            ],
            'la': [
                ('(a) pH scale kya hai? (b) 0 se 14 tak ke pH ko samjhao. (c) Teen udaharan likho jahan '
                 'pH ka gyaan rozmarra me kaam aata hai.',
                 '(a) H+ ion ki sadrata maapne ka scale. (b) 0-6 acidic, 7 neutral, 8-14 basic - '
                 'jitna kam pH utna zyada H+. (c) Dant ki dekhbhal (pH 5.5), acid rain se imarat aur '
                 'phoolon ka nuksaan, mitti ka pH aur faslon ki choice.', 5),
                ('Ek vidyarthi ne namak ka ghol banaya. (a) Namak ke prakar kaise bante hain? '
                 '(b) Kya har namak ka ghol neutral hota hai? (c) Do namak likho jinka ghol acidic aur '
                 'do jo basic hote hain.',
                 '(a) Acid + base -> namak + paani; acid ke H+ aur base ke OH- ka mel. '
                 '(b) Nahi - pH strong/weak par nirbhar karta hai. (c) Acidic: NH4Cl, ZnSO4; '
                 'basic: Na2CO3, CH3COONa.', 5),
                ('(a) Baking soda, washing soda aur plaster of paris ke formula likho. '
                 '(b) Har ek ka ek vyavsayik upyog likho. (c) Inme se kaun sa upyog '
                 'aag (fire extinguisher) me hota hai aur kaise?',
                 '(a) NaHCO3, Na2CO3.10H2O, CaSO4.1/2H2O. (b) Baking soda - antacid aur bakery; washing soda - '
                 'kapda kal, kanch saaf; POP - plaster aur khilone. (c) Baking soda - soda-acid extinguisher me '
                 'acid se milkar CO2 deti hai jo aag ko dhak leti hai.', 5),
            ],
            'case': [
                ('Case: Pet me jalan (acidity) ka ilaaj',
                 'Rohan ko khaane ke baad pet me jalan hoti hai. Doctor ne usse antacid diya. '
                 'Antacid me milk of magnesia (Mg(OH)2) hota hai. Dukan par ek doosra product bhi tha '
                 'jisme sodium hydrogencarbonate tha.',
                 [('(a) Pet me jalan ka kaaran kaun sa acid aur kahan banta hai?',
                   'Extra HCl - pet me (gastric glands), pH ~1.5.', 1),
                  ('(b) Antacid kaam kaise karta hai? Ek samikaran likho.',
                   'Base acid ko neutralise karta hai: Mg(OH)2 + 2HCl -> MgCl2 + 2H2O.', 1),
                  ('(c) Baking soda wale antacid me gas kyun banti hai? Naam likho.',
                   'CO2 gas - NaHCO3 + HCl -> NaCl + H2O + CO2; isliye khhate (belching) aati hai.', 1),
                  ('(d) Zyada antacid lene se pet ka pH 7 se zyada ho jaaye to kya nuksaan hoga?',
                   'Pachan kharab hota hai - pachan enzyme (pepsin) kaam karne ke liye acidic pH chahiye.', 1)]),
            ],
        },
    },
    # ------------------------------------------------------------------ 3
    'ch03-metals-non-metals': {
        'focus': {
            'unit': 'Unit 1 - Chemical Substances: 25 marks ka bhaag',
            'marks': '2-3 sawaal: 1 MCQ + ek 2/3-ank aur aksar ek case study (amphoteric oxides, '
                     'ionic yogik, dhatu-nishkarshan)',
            'asked': 'Dhatu/non-metal ke gun, ionic bonding, reactivity series, nishkarshan, '
                     'mishradhatu (alloy), corrosion',
            'tip': 'Table se padho - dhatu/non-metal ke gun aur reactive series ka table gine hue '
                   'ank ka kaam deta hai.',
        },
        'intext': [
            {'at': 0.32, 'items': [
                ('Sodium ko paani me daalne par kya hota hai? Ye itna kriyashil kyun hai?',
                 'Bhapak kar jal jaata hai, hydrogen nikalti hai aur NaOH banta hai. Sodium ka '
                 'ionisation energy kam, isliye hawa-nami se bhi abhikriya karta hai (miti tel me rakhte hain).'),
                ('Metal ke gun me chamek (lustre) hai, par non-metal? Do udaharan likho.',
                 'Non-metals aam taur par bina chamek wale aur bhurbhure hote hain - jaise sulphur, charcoal. '
                 'Par iodine aur graphite me thodi chamek hoti hai (apwaad).'),
            ]},
            {'at': 0.66, 'items': [
                ('Aluminium ka oxide (Al2O3) acid aur base dono se kriyakriya kyun karta hai?',
                 'Ye amphoteric oxide hai - acid se salt + water, base se aluminate salt banata hai. '
                 'Isi karan Al ka bartan khaane ke liye theek nahi.'),
                ('Thermit abhikriya ka samikaran likho aur uska ek upyog batao.',
                 'Fe2O3 + 2Al -> Al2O3 + 2Fe (bahut heat deti hai) - rail ki patti jodne me istemal.'),
            ]},
        ],
        'mistakes': [
            'Dhatu ke saare gun ek hi line me likh dena - exam me at least 4 gun (chamek, tarwad, '
            'aaghat-sthithi, aushmiya-vidyut chalakta) likhna chahiye.',
            'Ionic bond me electron ka adan-pradan aur coulombic attraction dono likhna zaroori hai - sirf '
            '"electron transfer" likhne se poora ank nahi milta.',
            'Reactif series me H2 ka sthan bhool jaana - H2 se upar wali dhatuyein HCl/H2SO4 se '
            'hydrogen nikaal deti hain, neeche wali nahi.',
            'Alloy ke naam aur unke ghatak theek na likhna: brass = Cu + Zn, bronze = Cu + Sn, '
            'solder = Pb + Sn.',
            'Non-metal ka "chamak" aur "vidyut chalakta" ek jaisa maan lena - graphite vidyut ka chalak hai, '
            'heera nahi.',
        ],
        'formula': [
            'Dhatu + O2 -> dhatu oxide   (4Na + O2 -> 2Na2O)',
            'Dhatu + paani -> hydroxide + H2   (2Na + 2H2O -> 2NaOH + H2)',
            'Dhatu + acid -> salt + H2   (Zn + 2HCl -> ZnCl2 + H2)',
            'Amphoteric oxide: Al2O3, ZnO (acid aur base dono se)',
            'Thermit: Fe2O3 + 2Al -> 2Fe + Al2O3',
            'Ionic yogik: Na (2,8,1) + Cl (2,8,7) -> Na+ Cl-',
            'Alloy: brass Cu+Zn, bronze Cu+Sn, solder Pb+Sn, steel Fe+C',
        ],
        'revision': [
            ['Dhatu ke gun', 'chamek, tarwad, aaghat-sthithi, aushmiya-vidyut chalak, sonorous'],
            ['Non-metal ke gun', 'bhurbhura, kam ghanatva, kharab chalak (graphite apwaad), brittleness'],
            ['Metal + water', 'Na/K bahut kriyashil, Mg bhaap se, Fe/Al acid se, Cu/Au se nahi'],
            ['Reactivity series', 'K > Na > Ca > Mg > Al > Zn > Fe > Pb > H > Cu > Hg > Ag > Au'],
            ['Ionic bond', 'electron transfer + electrostatic attraction - strong bond, high m.p.'],
            ['Nishkarshan', 'sulphide/oxide ko carbon se reduce karna (roasting/calcination)'],
            ['Amphoteric', 'Al2O3, ZnO - acid aur base dono ke saath salt'],
            ['Aqua regia', '3 HCl : 1 HNO3 - sona ghul jaata hai'],
            ['Alloy', 'dhatu me doosre tatva milakar gun badhana (stainless steel, brass)'],
            ['Corrosion', 'loha par jang; rokne ke liye paint/galvanisation/alloy'],
        ],
        'pyq': [
            ('Ek dhatu "X" hawa me jal kar safed rang ka churn banati hai, jo paani me ghul kar '
             'halka kshareeya ghol deti hai. X kaun hai? Samikaran likho.',
             'Magnesium: 2Mg + O2 -> 2MgO; MgO + H2O -> Mg(OH)2 (kshareeya).', 3),
            ('(a) Ionic yogik ke do gun likho. (b) Ionic yogik ka melting point zyada kyun hota hai?',
             '(a) Sthai, kshareeya/dravyein me ghulne wale, kristallin. '
             '(b) Ions ke beech strong electrostatic attraction hota hai - todne ke liye zyada energy chahiye.', 2),
            ('Aluminium ka oxide amphoteric hai - ek udaharan se samjhao.',
             'Al2O3 + 6HCl -> 2AlCl3 + 3H2O (acid); Al2O3 + 2NaOH -> 2NaAlO2 + H2O (base). '
             'Isliye ye dono ke saath kriyakriya karta hai.', 2),
        ],
        'questions': {
            'mcq': [
                ('Sodium ko tel me kyun rakha jaata hai?',
                 ['hawa-nami ke sampark me aane se rokne ke liye', 'rang badalne se rokne ke liye',
                  'uska taapman badhane ke liye', 'khada hone se rokne ke liye'], 0),
                ('Sona kis me ghul jaata hai?',
                 ['aqua regia', 'paani', 'HCl', 'NaOH'], 0),
                ('Ionic yogik vidyut ka chalak kyun hota hai?',
                 ['aayane me ions mukta hote hain', 'mein electron hote hain', 'paani hone se',
                  'dhatu hone se'], 0),
                ('Sabse kriyashil dhatu kaun si hai?',
                 ['potassium', 'calcium', 'iron', 'copper'], 0),
                ('Alloy "brass" me kaun-kaun se dhatu hote hain?',
                 ['Cu + Zn', 'Cu + Sn', 'Pb + Sn', 'Fe + C'], 0),
                ('Graphite vidyut ka chalak kyun hai?',
                 ['iske paas ek mukta electron hai', 'ye chamek wala hai', 'ye sonorous hai',
                  'iske phan hai'], 0),
            ],
            'ar': [
                ('A: Ionic yogik paani me ghul jaate hain.',
                 'R: Paani ke dipole ions ke aas-paas jakad kar unhe mukta rehne dete hain.', 0,
                 'Dono sahi hain - isi karan ye ghol vidyut ke chalak bante hain.'),
                ('A: Copper HCl se hydrogen gas nikalti nahi.',
                 'R: Copper, hydrogen se kam kriyashil hai, isliye HCl use oxidise nahi kar sakta.', 0,
                 'Dono sahi hain aur reason assertion ki sahi vyakhya hai.'),
                ('A: Na aur Cl se bana yogik vidyut ka achha chalak hai.',
                 'R: Isme ionon ki sthiti driddh hai, isliye mukta ion nahi hain.', 3,
                 'Assertion galat hai - solid NaCl vidyut ka kharab chalak hai, pighla hua ya ghol chalak hai.'),
            ],
            'vsa': [
                ('Non-metal ka ek aisa udaharan do jo vidyut ka chalak hai aur batao kyun.',
                 'Graphite - carbon ki parat (layer) me ek mukta electron per atom hota hai.', 2),
                ('Sodium ke 3 gun likho.',
                 'Bahut kriyashil, narm (chhuri se kata jaata hai), halka (paani par tairta hai).', 2),
                ('Kya koi dhatu drav (liquid) ho sakte hain? Naam likho.',
                 'Haan - mercury (paras), sabse kam melting point wali dhatu.', 2),
                ('Nishkarshan (extraction) me roasting aur calcination me farak likho.',
                 'Roasting: sulphide ore ko hawa me garam karna; calcination: carbonate ore ko had se kam '
                 'hawa me garam karna.', 2),
                ('Do non-metals likho jo aapke aas-paas paaye jaate hain aur unke ek-ek upyog likho.',
                 'Oxygen - saans, welding; sulphur - dawai aur rubber (vulcanisation).', 2),
            ],
            'sa': [
                ('(a) Ionic yogik ka nirman sodium aur chlorine ke udaharan se samjhao. '
                 '(b) Isme kaun electron deta hai aur kaun leta hai?',
                 '(a) Na (2,8,1) apna 1 electron chhod deta hai -> Na+; Cl (2,8,7) ek electron leta hai -> Cl-. '
                 '(b) Na electron deta hai, Cl leta hai; dono ions ke beech strong attraction se NaCl banta hai.', 3),
                ('Reactif (reactivity) series kya hai? Iska ek vyavharik upyog likho.',
                 'Dhatuon ka kriyashilta ke anusaar kram. Upyog: jaan-na ki kaun si dhatu kis yogik se '
                 'doosri dhatu ko hata sakti hai (Fe + CuSO4) aur nishkarshan me carbon kaun se oxide ko reduce kar sakta hai.', 3),
                ('Ek dhatu ki O2 ke saath, paani ke saath aur HCl ke saath abhikriya likho (Zn ka udaharan le kar).',
                 '2Zn + O2 -> 2ZnO; Zn + paani (bhaap) -> ZnO + H2; Zn + 2HCl -> ZnCl2 + H2.', 3,
                 ),
                ('Dhatu aur non-metal me char-char antar likho.',
                 'Dhatu: chamek, tarwad, aaghat-sthithi, chalak, sonorous. '
                 'Non-metal: kam chamek, bhurbhura, kharab chalak, chamek nahi (iodine apwaad).', 3),
                ('Kya hota hai jab: (a) Zn ko CuSO4 me daala jaaye (b) Fe ko CuSO4 me daala jaaye. '
                 'Kaaran likho.',
                 '(a) Zn ne Cu ko hataya - ZnSO4 + Cu (Zn zyada kriyashil). (b) Fe Ne bhi hataya - '
                 'FeSO4 + Cu (Fe zyada kriyashil); ghol ka rang hara ho jaata hai.', 3),
            ],
            'la': [
                ('(a) Metal ke nishkarshan ke liye 3 steps likho. (b) Har step me kya hota hai? '
                 '(c) Sulphide ore ko pehle oxide me kyun badalte hain?',
                 '(a) Sadharan dhatuyein: concentration -> roasting/calcination -> reduction; '
                 'medium: calcination -> reduction -> refining; (b) ore ko dhatu oxide me badalna aur '
                 'carbon/CO se reduce karna. (c) Sulphide seedhe reduce nahi hoti - pehle oxide banani '
                 'padti hai taaki carbon usse oxygen chheen sake.', 5),
                ('(a) Dhatu ke chaar gun aur non-metal ke chaar gun likho. '
                 '(b) Do apwaad likho jahan non-metal dhatu jaise vyavhar kare.',
                 '(a) Dhatu: chamek, tarwad, chalak, sonorous; non-metal: bina chamek, bhurbhura, '
                 'kharab chalak, chhota ghanatva. (b) Graphite vidyut ka chalak hai aur iodine me '
                 'chamek hoti hai.', 5),
                ('Alloy kya hai? Alloy banane ke do labh likho aur teen alloy ke naam unke ghatak ke saath do.',
                 'Alloy = dhatu me doosra tatva milakar banaya padarth. Labh: karodh (jang) se bachav aur '
                 'mazbooti/melting point me badlav. Udaharan: steel (Fe+C), brass (Cu+Zn), bronze (Cu+Sn), '
                 'solder (Pb+Sn).', 5),
            ],
            'case': [
                ('Case: Kitchen me dhatu ke bartan',
                 'Sita ke ghar me aluminium, copper aur stainless steel ke bartan hain. Usne dekha ki '
                 'tamatar (acidic) ko aluminium ke bartan me zyada der rakhne se swad bigad jaata hai '
                 'aur bartan ki chamek kam ho jaati hai.',
                 [('(a) Tamatar ke acid ka aluminium par kya asar hota hai?',
                   'Al2O3 ki parat acid me ghulti hai, aluminium ghulne lagta hai - isliye swad aur '
                   'bartan dono bigadte hain.', 1),
                  ('(b) Stainless steel me kaun-kaun se tatva hote hain aur jang kyun nahi lagti?',
                   'Fe + C + Cr + Ni; chromium ki parat (oxide layer) hawa-nami se bachaati hai.', 1),
                  ('(c) Copper ke bartan ko tel se saaf kyun karte hain?',
                   'Copper hawa ke sampark se basic copper carbonate (halka hara) banata hai - '
                   'acid (neem) se saaf hota hai par tel parat banakar bachaata hai.', 1),
                  ('(d) Ek alloy ki tark sanrachna likho jo loha ko jang se bachaata hai.',
                   'Stainless steel: Fe + ~18% Cr + ~8% Ni (+ C) - galvanised steel bhi.', 1)]),
            ],
        },
    },
    # ------------------------------------------------------------------ 4
    'ch04-carbon-compounds': {
        'focus': {
            'unit': 'Unit 1 - Chemical Substances: 25 marks ka bhaag',
            'marks': 'Carbon ke yogik se 1 MCQ/AR + ek 3-ank ka sawaal + case study ka hissa',
            'asked': 'Catenation, homologous series, functional group, isomer, soaps aur detergents, '
                     'ethanol aur ethanoic acid ke gun',
            'tip': 'Functional group ka table yaad kar lo - exam me sawaal isi ke aas-paas ghoomta hai.',
        },
        'intext': [
            {'at': 0.3, 'items': [
                ('Carbon ke bahut se yogik kyun hote hain? Do kaaran likho.',
                 'Catenation (apne hi atom se lambi shrankhla banana) aur tetravalency (chaar bond) - '
                 'isliye carbon ke laakhon yogik hain.'),
                ('CH4 aur C2H6 me kaun sa homologous series ka sadasya hai? Chain kya hai?',
                 'Dono alkane series ke hain: CH4 (C1), C2H6 (C2), C3H8 (C3) - har sadasya me CH2 ka farak.'),
            ]},
            {'at': 0.66, 'items': [
                ('Ethanol aur ethanoic acid me kaise pehchaan karoge? Ek test likho.',
                 'NaOH aur litmus test: CH3COOH neela litmus laal karta hai (acid); '
                 'ethanol se sodium carbonate par CO2 nhi nikalti - acid bhi nahi hai.'),
                ('Sabun ki safai kaise karti hai?',
                 'Iska molecule ek sir me hydrofobik tail (gandh tel me ghul jata hai) aur '
                 'hydrofilik head (paani me) hota hai - isliye tel mitti ke micelle ban kar paani me chale jaate hain.'),
            ]},
        ],
        'mistakes': [
            'Saturated aur unsaturated hydrocarbon me gaddi - saturated me sirf single bond (alkane), '
            'unsaturated me double/triple (alkene/alkyne).',
            'Homologous series me sirf "CH2 ka farak" likhna; saath me "same functional group aur '
            'samanya sutra" likhna zaroori hai.',
            'Ethanoic acid aur ethanol ke nirmaan ke samikaran aage-peeche likh dena.',
            'Sabun aur detergent ka antar: sabun hard paani me jhaag nahi deta, detergent deta hai - '
            'yahi ek line sabse zyada poochhi jaati hai.',
            'Micelle ka diagram banate waqt tail (hydrophobic) aur head (hydrophilic) ulta likh dena.',
        ],
        'formula': [
            'Alkane CnH2n+2: CH4, C2H6, C3H8  |  Alkene CnH2n: C2H4  |  Alkyne CnH2n-2: C2H2',
            'Ethanol banana: C2H5OH (fermentation se glucose)',
            'Ethanol ka oxidation: C2H5OH + O2 -> CH3COOH + H2O',
            'Esterification: CH3COOH + C2H5OH + acid -> CH3COOC2H5 + H2O',
            'Saponification: ester + NaOH -> alcohol + sodium salt (sabun)',
            'CH3COOH + NaHCO3 -> CH3COONa + H2O + CO2',
            'Sabun: sodium stearate (C17H35COONa)',
        ],
        'revision': [
            ['Carbon', 'tetravalent - 4 bond, catenation se lambi shrankhla'],
            ['Saturated', 'sirf single bond, alkane, kam kriyashil (butane)'],
            ['Unsaturated', 'double/triple bond, alkene/alkyne, jalti hai (bromine paani ka rang ud jaata hai)'],
            ['Homologous series', 'same functional group, CH2 ka farak, gunon me kram badlav'],
            ['Functional group', 'alcohol -OH, aldehyde -CHO, ketone -CO-, acid -COOH, halo -Cl/Br'],
            ['Isomer', 'same sutra, alag sanrachna (butane ke 2, pentane ke 3)'],
            ['Ethanol', 'C2H5OH - nasha, fuel, dawai me; 21+ ki umar se pehle nahi'],
            ['Ethanoic acid', 'CH3COOH - sirka (5-8%), neela litmus laal, esterification'],
            ['Sabun', 'tel/ghrit + NaOH; hard paani me kam jhaag'],
            ['Detergent', 'sulphonic acid ke sodium salt; hard paani me bhi jhaag deta hai'],
        ],
        'pyq': [
            ('(a) Homologous series ke do gun likho. (b) CH4 se agla sadasya likho.',
             '(a) Same functional group, lagataar sadasyaon me CH2 (14 u) ka farak, gunon me kram-baddh badlav. '
             '(b) C2H6 (ethane).', 2),
            ('Ethanol ko garam kupric oxide (CuO) ke upar se guzara jaata hai - kya banta hai? '
             'Samikaran likho aur abhikriya ka naam batao.',
             'Ethanal (aldehyde) + Cu + H2O: CH3CH2OH + CuO -> CH3CHO + Cu + H2O (oxidation).', 3),
            ('Sabun aur detergent me 3 antar likho.',
             'Sabun: fatty acid ka sodium salt, hard paani me jhaag kam, biodegradable zyada. '
             'Detergent: sodium salt of sulphonic acid, hard paani me achha jhaag, biodegradable kam.', 2),
        ],
        'questions': {
            'mcq': [
                ('Carbon ki valency hai -',
                 ['4', '2', '3', '5'], 0),
                ('C2H5OH ka naam hai -',
                 ['ethanol', 'ethanoic acid', 'ethane', 'ethanal'], 0),
                ('Sirka me kaun sa acid hota hai?',
                 ['ethanoic acid', 'citric acid', 'lactic acid', 'formic acid'], 0),
                ('Isomer ka matlab kya hai?',
                 ['same sutra, alag sanrachna', 'same naam, alag sutra', 'same gun, alag naam',
                  'same sanrachna, alag sutra'], 0),
                ('Ester ki gandh kaisi hoti hai?',
                 ['meethe phal jaise', 'khatti', 'bina gandh', 'jang jaisi'], 0),
                ('Hard paani me sabun jhaag nahi deta kyunki -',
                 ['kailshiyam aur magnesium ke saath avastha banata hai', 'usme namak nahi hota',
                  'usme gandh hoti hai', 'wo garam hota hai'], 0),
            ],
            'ar': [
                ('A: Unsaturated hydrocarbon bromine paani ka rang udaa dete hain.',
                 'R: Double/triple bond khul kar bromine jud jaata hai, isliye rang chala jaata hai.', 0,
                 'Dono sahi - yehi unsaturated hydrocarbon ka test hai.'),
                ('A: Ethanoic acid ka ghol ka pH 7 se kam hota hai.',
                 'R: CH3COOH neela litmus laal kar deta hai aur H+ ion deta hai.', 0,
                 'Dono sahi hain aur yehi kaaran hai.'),
                ('A: Sabun banane ki abhikriya me namak milaya jaata hai.',
                 'R: Namak milane par sabun baith (precipitate) kar alag ho jaata hai - isse saponification kehte hain.',
                 1, 'Dono sahi hain, par namak ke process ka naam "saalting out" hai; '
                    'saponification tel + NaOH ki abhikriya hai - isliye reason vyakhya nahi hai.'),
            ],
            'vsa': [
                ('Ethanol ka ek upyog likho.',
                 'Sanitizer/nasha-copy dawaon me aur fuel (bio-petrol) ke roop me.', 2),
                ('Ethanoic acid ka ek nirmaan (nikalne ka tarika) likho.',
                 'Ethanol ka oxidation, ya sirka (5-8%) nikal kar.', 2),
                ('Catenation kya hai?',
                 'Carbon ka apne hi atom ke saath lambi shrankhla banane ka gun.', 2),
                ('Ek ester ka naam likho aur uska upyog batao.',
                 'Ethyl ethanoate - sugandhit padarth (perfume/essence) me.', 2),
                ('Detergent ka ek labh likho.',
                 'Hard paani me bhi achha jhaag deta hai (sabun nahi deta).', 2),
            ],
            'sa': [
                ('(a) Saturated aur unsaturated hydrocarbon me 2 antar likho. (b) Har ek ka ek udaharan do.',
                 '(a) Saturated: single bond, kam kriyashil; unsaturated: double/triple bond, zyada kriyashil '
                 '(bromine test deta hai). (b) Butane (CH3-CH2-CH2-CH3) aur ethene (CH2=CH2).', 3),
                ('Sabun ki safai kaise karti hai? Micelle ka varnan karo.',
                 'Sabun ke tail (hydrophobic) tel/mitti me ghul jaate hain aur head (hydrophilic) paani me - '
                 'isliye micelle banata hai jisme tel bahar paani ki taraf muh karta hai; '
                 'paani se dhone par tel nikal jaata hai.', 3),
                ('Ethanoic acid ke teen abhikriya likho (a) sodium carbonate ke saath '
                 '(b) ethanol ke saath (c) NaOH ke saath.',
                 '(a) 2CH3COOH + Na2CO3 -> 2CH3COONa + H2O + CO2 (jhaag/gas) '
                 '(b) CH3COOH + C2H5OH --H2SO4--> CH3COOC2H5 + H2O (ester) '
                 '(c) CH3COOH + NaOH -> CH3COONa + H2O (neutralisation).', 3),
                ('Soap ke molecule ki sanrachna likho aur samjhao ki ye jhaag kyun banata hai.',
                 'Sodium stearate - C17H35 (tail, hydrophobic) + COO-Na+ (head, hydrophilic). '
                 'Paani me hilti hai to head paani ki taraf, tail tel ki taraf - isliye hawa ke bulb banate hain (jhaag).', 3),
                ('Ethanol ke teen upyog likho aur ek nuksaan batao.',
                 'Sanitizer, fuel (petrol me milaya jaata hai), dawa/sugandh me; nuksaan - nasha '
                 'aur lever ko hani, isliye 21 saal se kam umar me nahi.', 3),
            ],
            'la': [
                ('(a) Carbon ke catenation aur tetravalency ko samjhao. '
                 '(b) Isse carbon ke bahut se yogik kyun bante hain? (c) Do examples do.',
                 '(a) Catenation - carbon apne hi atom se bond banakar lambi chain/ring banata hai; '
                 'tetravalency - 4 bond. (b) 4 bond aur chains se lakdon sanrachna ban sakti hain. '
                 '(c) Butane (chain) aur cyclohexane (ring).', 5),
                ('(a) Homologous series kya hai? (b) Do udaharan ke saath samjhao. '
                 '(c) Iska ek vyavharik labh likho.',
                 '(a) Ek hi functional group wale yogik jisme lagataar sadasyaon me CH2 ka farak hota hai. '
                 '(b) Alkanes CH4, C2H6; alcohols CH3OH, C2H5OH. (c) Gunon ka kram-baddh badlav samajh '
                 'aata hai - isliye padhna aur yaad rakhna aasan hota hai.', 5),
                ('(a) Sabun aur detergent ka antar likho. (b) Hard paani me sabun ka jhaag kam kyun hota hai? '
                 '(c) Detergent ki har milane wali cheez kyun pasand aati hai?',
                 '(a) Sabun fatty acid ka Na/K salt; detergent sulphonic acid ka Na salt. '
                 '(b) Ca2+/Mg2+ ke saath insoluble scum banata hai. (c) Detergent hard paani me bhi jhaag deta hai '
                 'aur kapde se tel chhodta hai - isliye bazaar me pasand kiya jaata hai (par biodegradable kam).', 5),
            ],
            'case': [
                ('Case: Ghar ka sirka aur sabun',
                 'Meera ne rasoi me sirka (ethanoic acid ka 5-8% ghol) aur sabun dono ka istemal dekha. '
                 'Usne sirka me baking soda daala to jhaag nikli. Doosre din usne hard paani (borewell) me '
                 'sabun se kapde dhone ki koshish ki par jhaag nahi bani.',
                 [('(a) Sirka aur baking soda me kaun si gas nikalti hai? Samikaran likho.',
                   'CO2: CH3COOH + NaHCO3 -> CH3COONa + H2O + CO2.', 1),
                  ('(b) Sabun ke ghol ki gandh test karne ka tarika likho.',
                   'Ethanoic acid ki tikhi gandh; sodium carbonate par jhaag aati hai - acid ka test.', 1),
                  ('(c) Hard paani me jhaag kam kyun?',
                   'Ca2+/Mg2+ sabun ke saath avastha (scum) banate hain, isliye sabun paani me kharcha ho jaata hai.', 1),
                  ('(d) Meera ko kya salah doge?',
                   'Detergent istemal karo (hard paani me jhaag deta hai) ya paani ko soften karo.', 1)]),
            ],
        },
    },
    # ------------------------------------------------------------------ 5
    'ch05-life-processes': {
        'focus': {
            'unit': 'Unit 2 - World of Living: 25 marks ka bhaag',
            'marks': 'Sabse zyada poochha jaane wala jeev-vigyan adhyay - 1 MCQ/AR + ek 3-ank + '
                     'aksar ek 5-ank ka sawaal',
            'asked': 'Photosynthesis ka samikaran, saans aur pachan ke enzyme, dil ki 4 kaksh, '
                     "nephron, transport in plants, stomata",
            'tip': 'Diagram ke saath likho - dil, nephron aur stomata ka naama-nishan (labelling) '
                   'se poore ank milte hain.',
        },
        'intext': [
            {'at': 0.28, 'items': [
                ('Stomata kya hai aur unka khulna-band hona kya control karta hai?',
                 'Patti par chhote chhidra (stomata) gas ke adan-pradan ke liye hote hain. '
                 'Guard cells paani se bharne par khulte hain, sookhne par band hote hain.'),
                ('Chlorophyll ke bina photosynthesis ho sakta hai?',
                 'Nahi - chlorophyll light energy ko absorb kar ke use chemical energy me badalta hai; '
                 'isliye bina chlorophyll ke khana nahi ban sakta (variegated leaf ka starch test yahi dikhata hai).'),
            ]},
            {'at': 0.62, 'items': [
                ('Arteries aur veins me kya farak hai?',
                 'Arteries dil se khoon le jaate hain, thick elastic wall, valve nahi (pulmonary artery chor). '
                 'Veins dil ki taraf laate hain, patli wall, valves hote hain.'),
                ('Kya paudhon me bhi excretion hota hai? Kaise?',
                 'Haan - extra paani transpiration se, aur resin/gum/latex ki tarah chhod diya jaata hai; '
                 'patti girakar bhi paudha kachra hataata hai.'),
            ]},
        ],
        'mistakes': [
            'Photosynthesis ka samikaran likhne me light aur chlorophyll ki jagah nahi dena.',
            'Aerobic aur anaerobic respiration ke product mila dena: aerobic - CO2 + H2O + 38 ATP, '
            'anaerobic - ethanol/lactic acid + 2 ATP.',
            'Dil ke chaar kaksh ke naam aur unka khoon ka rasta theek na likhna (left ventricle sabse '
            'moty wall - kyunki poore sharir me khoon bhejna hai).',
            'Nephron ke hisson me dialyseed (glomelus + Bowman capsule) ka zikr na karna.',
            'Paudhon me translocation aur transpiration ko ek hi maan lena: translocation khana le jaata hai '
            '(phloem), transpiration paani bhaap bankar nikalta hai (xylem).',
        ],
        'formula': [
            'Photosynthesis: 6CO2 + 6H2O --sunlight/chlorophyll--> C6H12O6 + 6O2',
            'Aerobic respiration: C6H12O6 + 6O2 -> 6CO2 + 6H2O + energy (38 ATP)',
            'Anaerobic (yeast): C6H12O6 -> 2C2H5OH + 2CO2 + energy (2 ATP)',
            'Anaerobic (muscle): C6H12O6 -> 2C3H6O3 (lactic acid) + energy',
            'Xylem: paani aur minerals (sirf ek taraf); Phloem: khana (dono taraf)',
            'Khoon ka pH ~7.4, WBC = defence, platelet = clot',
        ],
        'revision': [
            ['Autotrophic', 'khud khana banane wale - hara paudha'],
            ['Heterotrophic', 'doosron par nirbhar - ameba, mushroom, janvar'],
            ['Holozoic', 'poora khana nigalna - ameba (pseudopodia)'],
            ['Saprophytic', 'sade-galey padarth par - mushroom, yeast'],
            ['Parasitic', 'doosre se khana - cuscuta, tapeworm'],
            ['Stomata', 'patti par gas exchange, guard cells se control'],
            ['Digestion', 'muh - amylase, pet - HCl + pepsin, chhoti aant - bile + trypsin + lipase'],
            ['Villi', 'chhoti aant ki bhit par chhote ungli jaisi - absorption badhata hai'],
            ['Respiration', 'mitochondria me; aerobic 38 ATP, anaerobic 2 ATP'],
            ['Transport (plant)', 'xylem - paani; phloem - khana'],
            ['Human heart', '4 kaksh - 2 atria, 2 ventricle; valve blood ka backflow rokta hai'],
            ['Excretion', 'nephron kidney ki ikai - muth (urea, salts, extra paani)'],
            ['Dialyseed', 'glomelus + Bowman capsule - chhanne wala hissa'],
        ],
        'pyq': [
            ('(a) Photosynthesis ke liye zaroori cheezein likho. (b) Samikaran likho.',
             '(a) CO2, paani, chlorophyll, sunlight aur ubhar (taapman). '
             '(b) 6CO2 + 6H2O --sunlight/chlorophyll--> C6H12O6 + 6O2.', 3),
            ('Insaan ke dil ka varnan karo: kaksh, valve aur double circulation.',
             '4 kaksh (2 atrium, 2 ventricle); valve backflow rokte hain; khoon do baar dil se '
             'guzarta hai (pulmonary + systemic) - isse oxygen ka efficient transport hota hai.', 3),
            ('Villi kya hote hain? Unka kaam likho.',
             'Chhoti aant ki bhit ki ungli-numa protrusions; surface area badhakar ghule hue poshak '
             'tatvon ka absorption fast karte hain.', 2),
        ],
        'questions': {
            'mcq': [
                ('Photosynthesis me kaun si gas nikaliti hai?',
                 ['oxygen', 'carbon dioxide', 'nitrogen', 'hydrogen'], 0),
                ('Bile kahan banta hai?',
                 ['yakrit (liver)', 'pancreas', 'pet', 'chhoti aant'], 0),
                ('Anaerobic respiration me kitni ATP milti hai?',
                 ['2', '38', '18', '4'], 0),
                ('Dil ka sabse moty kaksh kaun sa hai?',
                 ['left ventricle', 'right ventricle', 'left atrium', 'right atrium'], 0),
                ('Nephron kis ang me hota hai?',
                 ['kidney', 'yakrit', 'phephde', 'pet'], 0),
                ('Paudhon me paani ka transport kaun karta hai?',
                 ['xylem', 'phloem', 'stomata', 'cambium'], 0),
            ],
            'ar': [
                ('A: Amoeba apna khana pseudopodia se leti hai.',
                 'R: Pseudopodia phaila kar khana gher leta hai (holozoic nutrition).', 0,
                 'Dono sahi hain aur yahi vyakhya hai.'),
                ('A: Anaerobic respiration me energy kam milti hai.',
                 'R: Glucose poora oxidise nahi hota, isliye 2 ATP hi banti hai.', 0,
                 'Dono sahi hain aur sahi jodi hai.'),
                ('A: Veins me valves hote hain.',
                 'R: Valve khoon ka backflow rokta hai kyunki vein me pressure kam hota hai.', 0,
                 'Dono sahi hain - yahi valve ka kaam hai.'),
            ],
            'vsa': [
                ('Stomata ka ek kaam likho.',
                 'Gas ka adan-pradan (CO2 lena, O2 chhodna) aur transpiration.', 2),
                ('Anaerobic respiration ka ek udaharan likho.',
                 'Yeast me: C6H12O6 -> 2C2H5OH + 2CO2; muscle me lactic acid.', 2),
                ('Xylem aur phloem ka ek-ek kaam likho.',
                 'Xylem - paani aur mineral; phloem - khana (sucrose) translocation.', 2),
                ('Khoon ke do kaam likho.',
                 'Oxygen/poshan pahunchana aur sankraman se bachana (WBC) + clot (platelets).', 2),
                ('Transpiration kya hai?',
                 'Patti ke stomata se paani ka bhaap ban kar nikalna - isse paani ka khinchna (pull) upar hota hai.', 2),
            ],
            'sa': [
                ('Ameba me pachan (digestion) kaise hota hai? Samjhao.',
                 'Amoeba pseudopodia se khana gher leti hai (food vacuole), usme digestive juice nikalti hai - '
                 'khana ghulta hai, absorbed hota hai aur bacha hua bahar nikal jaata hai (egestion).', 3),
                ('Human heart me double circulation kyun zaroori hai? Do kaaran likho.',
                 '1. Oxygen-rich aur oxygen-poor khoon alag rehte hain, isliye poore sharir ko saaf oxygen milti hai. '
                 '2. Bhaap (birds/mammals) ki body garam rehne deta hai kyunki energy zyada milti hai.', 3),
                ('Paudhon me khana (translocation) kaise hota hai? Samjhao.',
                 'Patti me bane glucose ko sucrose me badal kar phloem ke through paudhe ke har bhaag '
                 'tak pahuncha jaata hai; is transport ko translocation kehte hain (osmosis aur pressure se).', 3),
                ('(a) Aerobic aur anaerobic respiration me 3 antar likho. (b) Human muscle me lactic acid '
                 'kyun banta hai?',
                 '(a) Oxygen ki zaroorat, product (CO2+H2O vs ethanol/lactic acid), ATP (38 vs 2). '
                 '(b) Zyada daudne par muscle ko oxygen kam milti hai - isliye anaerobically lactic acid banta hai, '
                 'jo cramp deta hai.', 3),
                ('Nephron ka naam-nishan ke saath varnan karo.',
                 'Glomelus (khoon ki kapilaron ka guchha) + Bowman capsule = dialyseed; uske baad '
                 'proximal tubule, loop of Henle, distal tubule aur collecting duct - chhanna aur reabsorption.', 3),
            ],
            'la': [
                ('(a) Photosynthesis aur respiration me 4 antar likho. '
                 '(b) Dono ke samikaran likho. (c) Ye dono ek saath kaise chalta hai?',
                 '(a) Photosynthesis: light chahiye, khana banta hai, O2 nikalti hai, din me; '
                 'Respiration: light nahi chahiye, khana tootta hai, CO2 nikalti hai, din-rat. '
                 '(b) 6CO2 + 6H2O -> C6H12O6 + 6O2; C6H12O6 + 6O2 -> 6CO2 + 6H2O + energy. '
                 '(c) Carbon cycle me aise hi energy aur padarth ka chakr chalta rehta hai.', 5),
                ('(a) Insaan ke pachan tantra ka safar muh se guru aant tak likho. '
                 '(b) Har hisse me kaun sa enzyme kaam karta hai? (c) Chhoti aant me absorption kaise hota hai?',
                 '(a) Muh -> grasnali -> pet -> chhoti aant -> guru aant. (b) Muh: salivary amylase (starch), '
                 'pet: HCl + pepsin (protein), chhoti aant: bile (fats ka emulsification), trypsin, lipase. '
                 '(c) Villi ki surface area se ghule hue padarth khoon me jaate hain.', 5),
                ('(a) Dil ka chitra banao aur kaksh ke naam likho. '
                 '(b) Valve ka kaam likho. (c) Oxygen ka rasta dil-lungs-dil likh kar samjhao.',
                 '(a) 4 kaksh - 2 atria upar, 2 ventricle neeche. (b) Backflow rokna. '
                 '(c) Right atrium -> right ventricle -> pulmonary artery -> phephde -> pulmonary vein -> '
                 'left atrium -> left ventricle -> aorta -> sharir (double circulation).', 5),
            ],
            'case': [
                ('Case: Daudne ke baad cramp',
                 'Ravi ne 800 metre ki daud lagi. Daudne ke dauraan uski saans tez hui, pasina aaya '
                 'aur daudne ke baad uske pairon me cramp ho gaya. Doctor ne kaha ki uski muscle me '
                 'ek padarth bana tha.',
                 [('(a) Daudne ke time heart rate kyun badhta hai?',
                   'Muscle ko zyada oxygen aur glucose chahiye - isliye heart khoon ko tez bhejta hai.', 1),
                  ('(b) Cramp ka rasayanik kaaran likho.',
                   'Anaerobic respiration se lactic acid banta hai: C6H12O6 -> 2C3H6O3.', 1),
                  ('(c) Pasina kyun aata hai? Iska ek labh likho.',
                   'Body ko thanda rakhta hai (evaporation se heat kam hoti hai) - thermoregulation.', 1),
                  ('(d) Aerobic respiration me kitni ATP banti hai aur kahan?',
                   '38 ATP, mitochondria me - isliye mitochondria ko power-house kehte hain.', 1)]),
            ],
        },
    },
    # ------------------------------------------------------------------ 6
    'ch06-control-coordination': {
        'focus': {
            'unit': 'Unit 2 - World of Living: 25 marks ka bhaag',
            'marks': 'Aam taur par 1 MCQ + ek 3-ank ka sawaal (reflex arc, hormone, tropism)',
            'asked': 'Reflex arc ka path, neuron ki sanrachna, pituitary/thyroid/adrenaline ke kaam, '
                     'plant hormones aur tropism',
            'tip': 'Reflex action aur voluntary action ka farak table bana kar yaad karo - '
                   'yahi sabse zyada poochha jaata hai.',
        },
        'intext': [
            {'at': 0.35, 'items': [
                ('Reflex action kaun karta hai - brain ya spinal cord? Kaise?',
                 'Spinal cord - isliye ki jawab bahut jaldi chahiye. Brain ko baad me suchna jaati hai, '
                 'isliye hume pata chalta hai ki kya hua.'),
                ('Ek hi neuron se doosre neuron tak suchna kaise jaati hai?',
                 'Synapse par neurotransmitter (chemical) ke through - electrical signal wahan chemical signal ban jaata hai.'),
            ]},
            {'at': 0.68, 'items': [
                ('Thyroid hormone iodine ke bina kyun nahi ban sakta?',
                 'Thyroxine me iodine ka atom hota hai; iodine ki kami se ghaiga (goitre) ho jaata hai - '
                 'isliye iodised namak istemal karte hain.'),
                ('Paudhon me phototropism kaise hota hai?',
                 'Shoot ke tip par auxin light ke opposite taraf jam jaata hai - us taraf zyada badhne se '
                 'shoot light ki taraf jhukta hai.'),
            ]},
        ],
        'mistakes': [
            'Reflex arc me brain ko pehla sthan dena - reflex spinal cord se chalti hai.',
            'Hormones ke naam aage-peeche likhna: insulin (pancreas), thyroxine (thyroid), '
            'adrenaline (adrenal), growth hormone (pituitary).',
            'Nervous aur hormonal control ka antar na likhna: nervous - bijli ki tarah tez aur short-lived; '
            'hormonal - chemical, dheema par lamba asar.',
            'Tropism aur nastic movement ko mila dena (chhui-mui ka patta Tropism nahi, turgor pressure ka nastic movement hai).',
            'Pituitary aur pineal gland ka kaam ulta likh dena.',
        ],
        'formula': [
            'Reflex arc: receptor -> sensory neuron -> spinal cord -> motor neuron -> effector',
            'Neuron ke bhaag: dendrite, cell body, axon, myelin sheath, nerve ending',
            'Thyroxine: metabolism aur growth; iodine chahiye',
            'Insulin: blood sugar kam karta hai (pancreas)',
            'Adrenaline: emergency hormone - heart rate, saans badhata hai',
            'Growth hormone (pituitary): body ka badhav',
            'Plant hormone: auxin (light ki taraf), gibberellin (stem), cytokinin (cell division), '
            'abscisic acid (patti girna, dormancy)',
        ],
        'revision': [
            ['Nervous tissue', 'neuron - suchna ka transport (electrical + chemical)'],
            ['Reflex action', 'spinal cord se, bahut tez, protective'],
            ['Cerebrum', 'sochna, yaad, bhaav - sabse bada hissa'],
            ['Cerebellum', 'santulan aur body posture'],
            ['Medulla', 'saans, dil ki dhadkan, khoon ka dabaav'],
            ['Pons', 'saans ki gati aur neend'],
            ['Endocrine gland', 'duct ke bina hormone seedha khoon me - pituitary, thyroid, adrenal, pancreas'],
            ['Feedback', 'hormone ki matra balance rakhna (insulin-glucose cycle)'],
            ['Plant hormone', 'auxin, gibberellin, cytokinin, abscisic acid'],
            ['Tropism', 'phototropism, geotropism, hydrotropism, thigmotropism, chemotropism'],
            ['Nastic movement', 'chhui-mui - touch se patta band, turgor se'],
        ],
        'pyq': [
            ('Reflex arc ka path banayein aur ek udaharan do.',
             'Stimulus -> receptor -> sensory neuron -> spinal cord -> motor neuron -> effector (muscle). '
             'Udaharan: garam bartan chhoo kar haath hatana.', 3),
            ('(a) Insulin kahan banta hai? (b) Iska kaam likho. (c) Kami hone par kaun sa rog hota hai?',
             '(a) Pancreas (beta cells). (b) Blood me glucose kam karta hai. (c) Diabetes.', 3),
            ('(a) Phototropism kya hai? (b) Iski ek udaharan do.',
             '(a) Light ki taraf badhna (positive) ya ulta (negative). (b) Sunflower ka phool sooraj ki taraf.', 2),
        ],
        'questions': {
            'mcq': [
                ('Reflex action ka control kahan hota hai?',
                 ['spinal cord', 'cerebrum', 'cerebellum', 'medulla'], 0),
                ('Growth hormone kis gland se nikalti hai?',
                 ['pituitary', 'thyroid', 'adrenal', 'pancreas'], 0),
                ('Emergency hormone kaun sa hai?',
                 ['adrenaline', 'insulin', 'thyroxine', 'testosterone'], 0),
                ('Cerebellum ka kaam?',
                 ['santulan aur posture', 'sochna', 'saans', 'aankh ki roshni'], 0),
                ('Chhui-mui (touch-me-not) me patta band hona kya hai?',
                 ['nastic movement', 'phototropism', 'geotropism', 'chemotropism'], 0),
                ('Thyroid ke liye kaun sa tatva zaroori hai?',
                 ['iodine', 'iron', 'calcium', 'sodium'], 0),
            ],
            'ar': [
                ('A: Hormones khoon me seedhe milkar kaam karte hain.',
                 'R: Endocrine glands me duct nahi hote - isliye ye seedha khoon me chhoote hain.', 0,
                 'Dono sahi hain aur yehi vyakhya hai.'),
                ('A: Reflex action bahut tez hoti hai.',
                 'R: Reflex ka path spinal cord se jaata hai, brain se nahi - isliye time bachta hai.', 0,
                 'Dono sahi hain aur sahi jodi hai.'),
                ('A: Neurons divide karke nayi neurons bana sakte hain.',
                 'R: Neuron me centriole nahi hota isliye division nahi hoti.', 3,
                 'Assertion galat hai - neurons divide nahi hote (isliye nerve damage sthai ho jaata hai).'),
            ],
            'vsa': [
                ('Synapse kya hai?',
                 'Do neurons ke beech ka jod - jahan neurotransmitter se signal aage badhta hai.', 2),
                ('Ek endocrine gland ka naam aur uske hormone ka kaam likho.',
                 'Adrenal - adrenaline; emergency me heart rate aur saans badhata hai.', 2),
                ('Chhui-mui me patta band hona kaun sa movement hai?',
                 'Nastic (touch/turgor pressure) movement - tropism nahi.', 2),
                ('Geotropism kya hai?',
                 'Gurutva ke prati badhna - jad niche (positive), shoot upar (negative).', 2),
                ('Medulla oblongata ke do kaam likho.',
                 'Saans, dil ki dhadkan aur khoon ke dabaav ko niyantrit karta hai.', 2),
            ],
            'sa': [
                ('(a) Nervous aur hormonal control me 3 antar likho. (b) Har ek ka ek udaharan do.',
                 '(a) Nervous: signal bijli jaisa, bahut tez, chhota asar; hormonal: chemical, dheema, '
                 'lamba asar; nervous sirf body me jahan nerve hai. (b) Haath hatana (nervous) aur '
                 'blood sugar ka control (insulin).', 3),
                ('(a) Neuron ka chitra bana kar bhaag likho. (b) Suchna kis roop me chalti hai?',
                 '(a) Dendrite, cell body, axon, myelin sheath, nerve ending. (b) Dendrite par electrical '
                 'signal, axon tak jaata hai, synapse par neurotransmitter (chemical), phir dobara electrical.', 3),
                ('Human brain ke teen bhaag aur unke kaam likho.',
                 'Cerebrum - sochna, yaad, bhaav; cerebellum - santulan aur muscle coordination; '
                 'medulla - saans, dhadkan, BP (brain stem me).', 3),
                ('Reflex action aur voluntary action me 3 antar likho.',
                 'Reflex: spinal cord se, turant, bina soch; voluntary: brain se, soch kar, control me.', 3),
                ('(a) Auxin kya karta hai? (b) Iski maddad se phototropism kaise hota hai?',
                 '(a) Auxin cell ko lamba karta hai (cell elongation). (b) Light ke opposite taraf auxin '
                 'jam jaata hai - us taraf zyada lamba hone se shoot light ki taraf jhukta hai.', 3),
            ],
            'la': [
                ('(a) Endocrine glands kya hote hain? (b) Chaar glands aur unke hormones likho. '
                 '(c) Hormone ka kam aur zyada hona kya karta hai - do udaharan do.',
                 '(a) Duct-less glands jo hormone seedha khoon me chhoote hain. '
                 '(b) Pituitary - growth hormone; thyroid - thyroxine; pancreas - insulin; adrenal - adrenaline. '
                 '(c) Insulin kam = diabetes, zyada = sugar kam (hypoglycaemia); thyroxine kam = ghaiga, zyada = '
                 'metabolism tez.', 5),
                ('(a) Reflex action kya hai? (b) Iska path samjhao. (c) Iska kya labh hai? (d) Do udaharan likho.',
                 '(a) Bahut tez, automatic jawab jo bina soche chalta hai. '
                 '(b) Receptor -> sensory neuron -> spinal cord -> motor neuron -> effector. '
                 '(c) Chot se turant bachav, isliye jawab ka time bachta hai. (d) Garam bartan chhoona, '
                 'aankh me kuch girne par palak band hona.', 5),
                ('(a) Plant hormones ke naam aur kaam likho. (b) Tropism ke 4 prakar udaharan ke saath likho.',
                 '(a) Auxin - elongation aur phototropism; gibberellin - stem ka badhav; cytokinin - cell division; '
                 'abscisic acid - patti girna. (b) Phototropism (light), geotropism (gurutva), '
                 'hydrotropism (paani), thigmotropism (sparsh), chemotropism (rasayan).', 5),
            ],
            'case': [
                ('Case: School me aag se bachav',
                 'Vidyalaya me aag lagne ka abhyas hua. Rohan ne dekha ki dhuaan dekh kar uske dil ki '
                 'dhadkan tez ho gayi, sans tez hui aur usne bhaag kar sab ko bahar nikala. '
                 'Baad me uski teacher ne bataya ki ye sab ek hormone ki wajah se hua.',
                 [('(a) Kaun sa hormone nikla tha aur kahan se?',
                   'Adrenaline - adrenal gland se.', 1),
                  ('(b) Is hormone ke do kaam likho.',
                   'Heart rate badhata hai, saans tez karta hai, khoon muscle me bhejta hai (emergency response).', 1),
                  ('(c) Is situation me nervous system ne bhi kya kiya?',
                   'Dhuaan dekhkar sensory neuron ne signal bheja - spinal cord se reflex aur brain se '
                   'soch kar bhaagne ka faisla.', 1),
                  ('(d) Adrenaline ko "emergency hormone" kyun kehte hain?',
                   'Khatre ke waqt body ko turant ladne ya bhaagne ke liye tayyar karta hai.', 1)]),
            ],
        },
    },
    # ------------------------------------------------------------------ 7
    'ch07-how-organisms-reproduce': {
        'focus': {
            'unit': 'Unit 2 - World of Living: 25 marks ka bhaag',
            'marks': '1 MCQ/AR + ek 3-ank — plus case study (contraception, pregnancy)',
            'asked': 'Asexual reproduction ke prakar, flower ke bhaag, human reproductive system, '
                     'contraception ke tarike, STI',
            'tip': 'Diagram (flower, male/female system) aur contraception ke tarike - dono '
                   'har saal poochhe jaate hain.',
        },
        'intext': [
            {'at': 0.3, 'items': [
                ('Binary fission aur budding me kya farak hai?',
                 'Binary fission me ek cell do me bat jaata hai (amoeba, bacteria). Budding me '
                 'parent par ek chhota ubhaar (bud) banta hai jo alag ho jaata hai (yeast, hydra).'),
                ('Regeneration aur reproduction me kya antar hai?',
                 'Regeneration sirf kata hua bhaag wapas banata hai; reproduction me naya jeev banta hai '
                 '(planaria me regeneration se reproduction bhi hota hai).'),
            ]},
            {'at': 0.66, 'items': [
                ('Bee ka phool tak aana paudhon ke liye kyun zaroori hai?',
                 'Bee pollen ko ek phool se doosre tak le jaati hai - isse cross-pollination hota '
                 'hai aur naye beej banti hain.'),
                ('Contraception ka ek tarika likho jo pregnancy aur STI dono se bachaay. ',
                 'Condom/Nirodh - ye sperm ko rokta hai aur STI (HIV, syphilis) se bhi bachaata hai.'),
            ]},
        ],
        'mistakes': [
            'Asexual reproduction ke prakar list karte waqt "vegetative propagation" ko bhool jaana.',
            'Flower ke male (androecium - stamen) aur female (gynoecium - pistil) bhaag ulta likh dena.',
            'Fertilisation (nishchan) kahan hota hai - yahi sabse zyada gaddi hoti hai: oviduct/fallopian '
            'tube me, uterus me nahi.',
            'IUDs (Copper-T) ka kaam galat likhna - ye sperm ko rokta hai/shukranu nikalna rokta hai, '
            'aur poori tarah pregnancy nahi rok paate (surgical method ka option).',
            'Placenta ka kaam sirf "khana dena" likhna - gas aur kachre ka adan-pradan bhi likhna chahiye.',
        ],
        'formula': [
            'Asexual ke prakar: fission, budding, fragmentation, regeneration, spore, vegetative propagation',
            'Vegetative: patta se (bryophyllum), jad se (sweet potato), tana se (potato/ginger)',
            'Flower ke bhaag: sepal, petal, stamen (anther + filament), pistil (stigma + style + ovary)',
            'Human male: testis me sperm + testosterone',
            'Human female: ovary me egg (ovum) + estrogen/progesterone',
            'Nishchan (fertilisation): oviduct me; zygote banta hai',
            'Contraception: barrier, hormonal, IUD, surgical (vasectomy/tubectomy)',
        ],
        'revision': [
            ['Asexual reproduction', 'ek parent, clone jaise santan (bina gamete)'],
            ['Fission', 'amoeba, bacteria - binary/multiple'],
            ['Budding', 'yeast, hydra'],
            ['Fragmentation', 'spirogyra (kadam-kadam me toot kar)'],
            ['Vegetative propagation', 'potato (tana), bryophyllum (patti), sweet potato (jad)'],
            ['Tissue culture', 'lab me naya paudha - bina beej'],
            ['Pollen', 'male gamete - paraganu'],
            ['Ovule', 'female gamete - andan'],
            ['Pollination', 'pollen ka stigma tak pahunchna (self/cross)'],
            ['Fertilisation', 'ovule + pollen = beej aur phal (ovary se phal)'],
            ['Puberty', '12-14 saal me; hormone ke kaaran badlav'],
            ['Male system', 'testis, vas deferens, semical vesicle, prostate, urethra'],
            ['Female system', 'ovary, oviduct, uterus, cervix, vagina'],
            ['Menstrual cycle', '28 din, ovulation 14ve din - na nishchan par rakt srav'],
            ['Contraception', 'barrier (condom), hormonal (goli), IUD (Copper-T), surgical'],
            ['STI', 'HIV, syphilis, gonorrhoea - condom se bachav'],
        ],
        'pyq': [
            ('(a) Vegetative propagation ke do tarike likho. (b) Iska ek labh likho.',
             '(a) Tana se (potato, ginger) aur patta se (bryophyllum). '
             '(b) Beej ke bina ek hi prakar ke gun wale paudhe milte hain, aur beej ke bina ugne se jaldi.', 3),
            ('(a) Nishchan kahan hota hai? (b) Zygote aur bhrun me farak likho.',
             '(a) Oviduct (fallopian tube) me testis/sperm + ovum = zygote. '
             '(b) Zygote ek single cell hai; bhrun barabar baar-baar bantne se bana padarth hai.', 3),
            ('Contraception ke do tarike likho aur batao kaise kaam karte hain.',
             'Barrier: condom sperm ko rokta hai; hormonal: goli/incision ovulation ya nishchan rokta hai '
             '(IUD aur vasectomy/tubectomy bhi).', 2),
        ],
        'questions': {
            'mcq': [
                ('Yeast me kaun sa reproduction hota hai?',
                 ['budding', 'fission', 'fragmentation', 'vegetative'], 0),
                ('Nishchan kahan hota hai?',
                 ['oviduct', 'uterus', 'ovary', 'vagina'], 0),
                ('Flower ka male bhaag?',
                 ['stamen', 'pistil', 'ovary', 'ovule'], 0),
                ('Kondom kaun se method me aata hai?',
                 ['barrier', 'hormonal', 'IUD', 'surgical'], 0),
                ('Menstrual cycle kitne din ka hota hai?',
                 ['28 din', '14 din', '40 din', '7 din'], 0),
                ('Placenta ka kaam?',
                 ['bhrun aur maa ke beech khana aur gas ka adan-pradan', 'sperm banana',
                  'egg banana', 'haddi banana'], 0),
            ],
            'ar': [
                ('A: Asexual reproduction me santan bilkul ek jaisi hoti hai.',
                 'R: Isme ek hi parent ka DNA use hota hai isliye koi variation nahi hota.', 0,
                 'Dono sahi hain aur yehi vyakhya hai.'),
                ('A: Potato me vegetative propagation tana se hota hai.',
                 'R: Potato ke aankh (bud) wale hisse se naya paudha banta hai.', 0,
                 'Dono sahi hain - potato ka tana hi ugta hai.'),
                ('A: Sexual reproduction me variation zyada hoti hai.',
                 'R: Do parents ke gamete milte hain isliye santan me dono ke gun aate hain.', 0,
                 'Dono sahi hain aur sahi vyakhya hai.'),
            ],
            'vsa': [
                ('Binary fission ka ek udaharan do.',
                 'Amoeba (aur bacteria) - ek cell do me bat jaata hai.', 2),
                ('Pollination ke do prakar likho.',
                 'Self-pollination (same phool me) aur cross-pollination (doosre phool me) - hawa, paani, '
                 'keet, pakshi se.', 2),
                ('Ek IUD ka naam likho aur uska kaam batao.',
                 'Copper-T - uterus me rakha jaata hai; sperm ko aage rokta hai (aur fertilization nahi hone deta).', 2),
                ('Placenta ka ek kaam likho.',
                 'Bhrun ko poshan aur oxygen pahunchana aur kachra nikalna; hormone bhi banata hai.', 2),
                ('Ek STI ka naam aur bachav ka tarika likho.',
                 'HIV / syphilis / gonorrhoea - condom ka istemal aur cleanliness.', 2),
            ],
            'sa': [
                ('(a) Asexual aur sexual reproduction me 3 antar likho. (b) Har ek ka ek udaharan do.',
                 '(a) Asexual: ek parent, gamete nahi, santan identical; sexual: do parents, gamete, variation; '
                 'asexual tez aur simple. (b) Yeast (budding) aur insaan (sexual).', 3),
                ('Flower ka chitra bana kar female bhaag ke naam likho aur unke kaam likho.',
                 'Pistil: stigma (pollen pakadta hai), style (nalk), ovary (ovule) aur bhar me - '
                 'nishchan ke baad ovule beej aur ovary phal banata hai.', 3),
                ('Human female reproductive system ke bhaag aur unke kaam likho.',
                 'Ovary (egg + hormone), oviduct (nishchan), uterus (bhrun ka ghar), cervix, vagina. '
                 'Menstrual cycle se ovulation hoti hai.', 3),
                ('Paudhon me beej bikherne (seed dispersal) ke teen tarike likho.',
                 'Hawa se (halke, pankh wale), paani se (nariyal), jaanvar/insaan se (kantile, chipakne wale), '
                 'aur explosion (balsam).', 3),
                ('(a) Tissue culture kya hai? (b) Iska ek labh likho.',
                 '(a) Lab me ek chhote hisse (tissue) se naye paudhe banana (sterile medium me). '
                 '(b) Bahut kam samay me hazaron ek jaise (disease-free) paudhe mil jaate hain.', 3),
            ],
            'la': [
                ('(a) Asexual reproduction ke 5 prakar likho. (b) Har ek ka ek udaharan do. '
                 '(c) Asexual reproduction ka ek labh aur ek nuksaan likho.',
                 '(a) Fission, budding, fragmentation, regeneration, vegetative propagation/spore. '
                 '(b) Amoeba, yeast, spirogyra, planaria, potato. (c) Labh: tez aur ek jaise paudhe; '
                 'nuksaan: variation nahi hone se ek bimari sab ko laga sakti hai.', 5),
                ('(a) Human male ke reproductive system ka varnan karo. '
                 '(b) Sperm ke bhaag likho. (c) Hormone ka kaam likho.',
                 '(a) Testis (sperm + testosterone) -> vas deferens -> semical vesicle/prostate -> urethra. '
                 '(b) Head (nucleus), middle piece (mitochondria - energy), tail (movement). '
                 '(c) Testosterone se male features aur sperm ka banna.', 5),
                ('(a) Contraception ke chaar tarike likho (b) har ek kaise kaam karta hai '
                 '(c) kaun sa tarika STI se bhi bachaata hai.',
                 '(a) Barrier, hormonal, IUD, surgical. (b) Barrier sperm rokta hai; hormonal ovulation rokta hai; '
                 'IUD uterus me sperm ko rokta hai; surgical vas deferens ya oviduct band kar dete hain. '
                 '(c) Condom (barrier) STI aur pregnancy dono se bachaata hai.', 5),
            ],
            'case': [
                ('Case: Aam ka baug',
                 'Ek kisan ko bahut acchi variety ke aam ke paudhe chahiye the. Usne beej laga kar '
                 'paudhe badhaye, par 7 saal baad pale aam chhote aur khatte the. '
                 'Uske padosi ne bataya ki wo grafting (a form of vegetative propagation) kare.',
                 [('(a) Beej se paudhon me gun ek jaise kyun nahi aate?',
                   'Sexual reproduction me variation hota hai - isliye santan me maa-baap ke gun mil jaate hain.', 1),
                  ('(b) Grafting se kya labh hota hai?',
                   'Wahi achhi variety ke gun same milte hain aur phal jaldi lagte hain.', 1),
                  ('(c) Vegetative propagation ka do aur udaharan likho.',
                   'Potato (tana se), bryophyllum (patti se), sugarcane (tana se).', 1),
                  ('(d) Ye kisan ko kya salah doge?',
                   'Achhi variety ke ped se grafting/budding karo (beej se nahi) aur tissue culture ka vikalp bhi dekho.', 1)]),
            ],
        },
    },
    # ------------------------------------------------------------------ 8
    'ch08-heredity': {
        'focus': {
            'unit': 'Unit 2 - World of Living: 25 marks ka bhaag',
            'marks': '1-2 sawaal: 1 MCQ/AR + ek 3-ank ka genetic cross ka sawaal',
            'asked': 'Mendel ke niyam, monohybrid/dihybrid cross ka Punnett square, dominant-recessive, '
                     'sex determination, acquired vs inherited traits',
            'tip': 'Punnett square ke bina uttar adhoora maana jaata hai - hamesha table banao aur '
                   'phenotypic ratio likho.',
        },
        'intext': [
            {'at': 0.4, 'items': [
                ('F1 generation me sirf lambe paudhe milte hain - chhote kahan gaye?',
                 'Chhota gun (recessive) chhup jaata hai par poori tarah gayab nahi hota - F2 me '
                 '25% paudhe phir chhote milte hain (3:1 ratio).'),
                ('Mendel ne matar (pea) ko kyun chuna?',
                 'Matar me saaf-vipaksh gun (lamba/chhota, peela/hara) hote hain, apni hi dhoom se '
                 'paraganit ho jaati hai aur kam samay me peedhi mil jaati hai - isliye ganit ke niyam saaf dikhte hain.'),
            ]},
        ],
        'mistakes': [
            'Gametes ki sankhya galat likhna - Tt se do gamete (T aur t) bante hain, aadhe-aadhe.',
            'Monohybrid aur dihybrid ka ratio mila dena: mono 3:1 (phenotypic), dihybrid 9:3:3:1.',
            'Galati: "chhota paudha F1 me nahi dikha, isliye gaya ho gaya" - recessive gun sirf chhupa hota hai.',
            'Acquired trait ko inherited batana (jaise weight, warna - ye lifetime me badalte hain isliye santan me nahi jaate).',
            'Sex determination me XX (female) aur XY (male) ulta likh dena; ladka/ladki ka faisla '
            'pita ke sperm (X ya Y) se hota hai.',
        ],
        'formula': [
            'Monohybrid: TT x tt -> F1 sab Tt; F2 = 3 lamba : 1 chhota (1 TT : 2 Tt : 1 tt)',
            'Dihybrid: RRYY x rryy -> F1 sab RrYy; F2 = 9:3:3:1',
            'Genotype vs phenotype: Tt = hetero (phenotype lamba), tt = homo recessive',
            'Test cross: Tt x tt -> 1 lamba : 1 chhota (1:1)',
            'Sex: mother XX, father XY -> 50% ladka, 50% ladki',
            'Mendel ke niyam: dominance ka niyam, segregation ka niyam, independent assortment',
        ],
        'revision': [
            ['Variation', 'same prajati me antar - sexual reproduction se'],
            ['Acquired trait', 'lifetime me mila - santan me nahi (weight, khoon)'],
            ['Inherited trait', 'DNA me - santan me jaata hai (aankh ka rang)'],
            ['Dominant', 'jo dikhta hai - T (lamba)'],
            ['Recessive', 'jo chhup jaata hai - t (chhota)'],
            ['F1', 'pehli peedhi - sab hybrid (Tt)'],
            ['F2', 'F1 x F1 se - 3:1 (phenotypic), 1:2:1 (genotypic)'],
            ['Punnett square', 'gametes ko table me rakhna'],
            ['Mendel', 'matar ke paudhon par 7 saal ka prayog'],
            ['Dihybrid ratio', '9:3:3:1 (free combinations)'],
            ['Sex determination', 'XX maa, XY pita; pita ka sperm ladka/ladki tay karta hai'],
            ['Genetic drift', 'chhoti aabadi me random badlav (selection se nahi)'],
        ],
        'pyq': [
            ('TT (lamba) x tt (chhota) ka cross karo: (a) F1 ka genotype (b) F2 ka ratio',
             '(a) Sab Tt (lamba). (b) F2 me 3 lamba : 1 chhota, genotype 1 TT : 2 Tt : 1 tt.', 3),
            ('(a) Kya acquired trait santan me jaate hain? (b) Kaaran likho.',
             '(a) Nahi. (b) Ye sharir ki cells/vartav me hote hain, DNA me nahi - isliye gametes se '
             'aage nahi jaate (jaise jaise muscular body ya weight kam karna).', 2),
            ('Punnett square banakar batao ki RrYy x RrYy se kaun se ratio milte hain.',
             '9 (round-yellow) : 3 (round-green) : 3 (wrinkled-yellow) : 1 (wrinkled-green).', 3),
        ],
        'questions': {
            'mcq': [
                ('Mendel ne kis paudhe par prayog kiya?',
                 ['matar', 'makka', 'gehun', 'dhan'], 0),
                ('F2 ki monohybrid phenotypic ratio?',
                 ['3:1', '1:1', '9:3:3:1', '1:2:1'], 0),
                ('Tt ka genotype kaise kehlata hai?',
                 ['heterozygous', 'homozygous', 'pure', 'dominant homozygous'], 0),
                ('Insaan me ladka ka chromosome pair?',
                 ['XY', 'XX', 'YY', 'XO'], 0),
                ('Khoon ka group kaun sa trait hai?',
                 ['inherited', 'acquired', 'environmental', 'none'], 0),
                ('Dihybrid cross ka ratio?',
                 ['9:3:3:1', '3:1', '1:1', '9:7'], 0),
            ],
            'ar': [
                ('A: Santan me maa-baap dono ke gun aate hain.',
                 'R: Sexual reproduction me do gametes milte hain isliye DNA dono se aata hai.', 0,
                 'Dono sahi hain aur sahi jodi hai.'),
                ('A: Chhota gun F1 me dikhta nahi.',
                 'R: Recessive gun dominant ke saath chhupa rehta hai par nasht nahi hota.', 0,
                 'Dono sahi hain aur yehi vyakhya hai.'),
                ('A: Ladka ya ladki hone ka faisla maa par nirbhar karta hai.',
                 'R: Maa XX deti hai isliye wo ladka/ladki tay karti hai.', 3,
                 'Assertion galat hai - faisla pita ke sperm (X ya Y) se hota hai.'),
            ],
            'vsa': [
                ('Dominant aur recessive gun me farak likho.',
                 'Dominant (T) dikhta hai; recessive (t) chhup jaata hai par carrier ban jaata hai.', 2),
                ('Acquired trait ka ek udaharan likho.',
                 'Khoon (blood) - sirf jeevan bhar ke liye milta hai, santan me nahi jaata.', 2),
                ('Test cross ka ek udaharan likho.',
                 'Tt x tt -> 1 lamba : 1 chhota (50-50).', 2),
                ('Genotype aur phenotype me antar likho.',
                 'Genotype = genes ka jod (Tt); phenotype = dikhne wala gun (lamba).', 2),
                ('Mendel ka segregation ka niyam ek line me likho.',
                 'Do alleles gametes me alag-alag jaate hain - ek gamete me ek hi allele.', 2),
            ],
            'sa': [
                ('TT x tt ka monohybrid cross Punnett square se samjhao (F1 aur F2 ke saath).',
                 'F1: sab Tt (lamba). F2: Tt x Tt -> TT, Tt, Tt, tt = 3 lamba : 1 chhota; '
                 'genotypic 1:2:1.', 3),
                ('(a) Acquired aur inherited trait me 3 antar likho. '
                 '(b) Har ek ka ek udaharan do.',
                 '(a) Acquired: jeevan me mila, DNA me nahi, santan me nahi; '
                 'inherited: janm se, DNA me, santan me. (b) Khoon/skill vs aankh ka rang/kancha.', 3),
                ('Insaan me sex determination kaise hota hai? Chitra/table se samjhao.',
                 'Maa XX, pita XY - gametes X (maa) aur X ya Y (pita): X + X = ladki, X + Y = ladka. '
                 'Isliye pita ka sperm faisla karta hai.', 3),
                ('(a) Heredity kya hai? (b) Variation kyun zaroori hai?',
                 '(a) Maa-baap ke gun santan me aana. (b) Variation se prajati badalte vatavaran me '
                 'zinda reh paati hai (evolution), warna sab ek bimari se khatam ho jaate.', 3),
                ('Ek dihybrid cross ka Punnett square banao aur ratio likho.',
                 '16 squares, gametes RY, Ry, rY, ry - result 9:3:3:1 (round-yellow, round-green, '
                 'wrinkled-yellow, wrinkled-green).', 3),
            ],
            'la': [
                ('(a) Mendel ke teen niyam likho. (b) Har ek ko ek line me samjhao.',
                 '(a) Dominance ka niyam - F1 me sirf dominant gun dikhta hai; '
                 'Segregation ka niyam - alleles gametes me alag ho jaate hain; '
                 'Independent assortment - do gunon ke alleles azaad-saa milte hain. (b) Yehi 3:1 aur 9:3:3:1 ratio '
                 'deti hain.', 5),
                ('(a) Monohybrid aur dihybrid cross me farak likho. (b) Har ek ka ratio likho. '
                 '(c) Dihybrid cross se Mendel ne kya seekha?',
                 '(a) Monohybrid: ek gun; dihybrid: do gun. (b) 3:1 aur 9:3:3:1. '
                 '(c) Gun ek doosre se azaad milte hain (independent assortment) - isliye chaar combinations bante hain.', 5),
                ('(a) Sex determination ka mechanism samjhao. (b) Kya ye faisla social ya biological hai? '
                 '(c) Iska ek samajik sandesh likho.',
                 '(a) XX/XY system - pita ka sperm (X ya Y) tay karta hai. (b) Poori tarah biological. '
                 '(c) Isliye ladka-ladki hone ka dosh maa par lagana vigyan-virodhi hai - ye sikhana chahiye.', 5),
            ],
            'case': [
                ('Case: Kanchan ka parivaar',
                 'Kanchan aur uske pati dono ki aankhein kali (brown) hain. Unki beti Kirti ki aankhein '
                 'bhi kali hain, par unke bete Kabir ki aankhein neeli (blue) hain - jo unke parivaar me '
                 'kisi ko nahi thi.',
                 [('(a) Kali aankh aur neeli aankh me kaun dominant hai?',
                   'Kali (brown) dominant hai - isliye Kabir me neeli aankh recessive ke roop me '
                   'chhupi hui thi.', 1),
                  ('(b) Kabir ka genotype kaise likhoge?',
                   'Dono alleles recessive - bb (jabki maa-baap Bb hain).', 1),
                  ('(c) Kya Kabir ne ye gun kisi se paaya - kaise?',
                   'Haan - maa-baap dono Bb (carrier) the, isliye 25% chance se dono ne b pass kiya.', 1),
                  ('(d) Ek aur gun likho jo isi tarah chhup kar aa sakta hai.',
                   'Attached earlobe, language roll na kar pana, ya haemophilia jaise rog.', 1)]),
            ],
        },
    },
    # ------------------------------------------------------------------ 9
    'ch09-light-reflection-refraction': {
        'focus': {
            'unit': 'Unit 3 - Natural Phenomena: 12 marks ka bhaag',
            'marks': '1 MCQ/AR + ek 3-ank ka numerical + aksar case study (lens/mirror formula)',
            'asked': 'Mirror aur lens formula ke numerical, magnification, sign convention, '
                     'refractive index, power of lens, ray diagram',
            'tip': 'Sign convention (-u, +v, +f) likhna kabhi na bhoolo - numerical me aadhe ank '
                   'isi ek line se milte hain.',
        },
        'intext': [
            {'at': 0.32, 'items': [
                ('Concave mirror ka focus aur pole ke beech object rakho to image kaisi banegi?',
                 'Virtual, seedhi (erect) aur badi - isliye shaving mirror aur dentist ka mirror '
                 'concave hota hai.'),
                ('Refractive index zyada hone ka kya matlab hai?',
                 'Medium optically denser hai - light usme dheere chalti hai aur zyada jhukti (bend) hai.'),
            ]},
            {'at': 0.66, 'items': [
                ('Convex lens ki power ka chinh (sign) kya hota hai aur kyun?',
                 'Positive - convex lens converging hota hai aur uska focal length positive liya jaata hai (P = 1/f).'),
                ('Kya total internal reflection siraj (diamond) me hota hai?',
                 'Haan - diamond ka critical angle chhota (~24.4 degree) hai, isliye light andar hi '
                 'baari-baari reflected hoti hai aur chamak dikhti hai.'),
            ]},
        ],
        'mistakes': [
            'Sign convention galat lagana - u hamesha negative, aur concave ke liye f negative.',
            'Magnification me chinh bhoolna: m negative ka matlab image ulti (inverted) hai.',
            'Concave mirror aur convex mirror ka upyog ulta likh dena (concave: shaving/dentist; '
            'convex: rear-view/security mirror).',
            'Power of lens ki ikai na likhna - dioptre (D), aur f metre me lena.',
            'Ray diagram me sahi path na banana - pole se jaane wali ray wahi se reflect hoti hai, '
            'centre of curvature se jaane wali wapas usi path par.',
        ],
        'formula': [
            'Mirror formula: 1/v + 1/u = 1/f   (f = R/2)',
            'Lens formula: 1/v - 1/u = 1/f',
            'Magnification (mirror): m = -v/u  |  (lens): m = v/u',
            'Power: P = 1/f (metre me), ikai dioptre (D)',
            'Refractive index: n = c/v = sin i / sin r',
            'Relative RI: n21 = n2/n1; 1/f = (n-1)(1/R1 - 1/R2)',
            'Critical angle: sin C = 1/n',
        ],
        'revision': [
            ['Plane mirror', 'image virtual, seedhi, same size, lateral inversion'],
            ['Concave mirror', 'converging - use: shaving, dentist, headlight'],
            ['Convex mirror', 'diverging - use: rear-view, security; hamesha virtual-chhoti image'],
            ['Mirror formula', '1/v + 1/u = 1/f'],
            ['Magnification', 'm = -v/u (mirror), m = v/u (lens)'],
            ['Refraction', 'light ka jhukna - ghanatva badalne par'],
            ['Refractive index', 'n = c/v; heera 2.42, kanch ~1.5, paani 1.33'],
            ['Convex lens', 'converging, P positive, camera/aankh me'],
            ['Concave lens', 'diverging, P negative, chashme me'],
            ['Lens formula', '1/v - 1/u = 1/f; m = v/u'],
            ['Power', 'P = 1/f (D); contact lens ka power add hota hai (P1 + P2)'],
        ],
        'pyq': [
            ('Ek concave mirror ki focal length 15 cm hai. Object 30 cm dur rakha hai. '
             'Image ki sthiti aur prakriti batao.',
             'u = -30, f = -15: 1/v = 1/f - 1/u = -1/15 + 1/30 = -1/30 -> v = -30 cm. '
             'm = -v/u = -1 - image same size, ulti, real, 30 cm par.', 3),
            ('Ek convex lens ki power +2.5 D hai. Iski focal length batao aur iska upyog likho.',
             'f = 1/P = 1/2.5 = 0.4 m = 40 cm (positive - converging). Use: chhota magnifier / reading lens.', 2),
            ('Siraj me total internal reflection kyun hota hai?',
             'Heere ka RI 2.4 hai isliye critical angle bahut chhota (~24 degree) hai - '
             'zyada tar kirnen andar hi reflect hoti hain aur chamak dikhti hai.', 2),
        ],
        'questions': {
            'mcq': [
                ('Vehicle ka rear-view mirror kaun sa hota hai?',
                 ['convex', 'concave', 'plane', 'cylindrical'], 0),
                ('Lens ki power ki ikai?',
                 ['dioptre', 'metre', 'newton', 'candela'], 0),
                ('Concave lens ki image hamesha?',
                 ['virtual aur chhoti', 'real aur badi', 'real aur chhoti', 'virtual aur badi'], 0),
                ('Heere ka RI lagbhag kitna hai?',
                 ['2.42', '1.33', '1.5', '1.0'], 0),
                ('1/v - 1/u = 1/f kiska sutra hai?',
                 ['lens', 'mirror', 'prism', 'power'], 0),
                ('Magnification negative ka matlab?',
                 ['image ulti', 'image seedhi', 'image chhoti', 'image virtual'], 0),
            ],
            'ar': [
                ('A: Convex lens ka upyog camera me hota hai.',
                 'R: Convex lens real aur inverted image bana sakta hai jab object 2F se dur ho.', 0,
                 'Dono sahi hain aur yehi vyakhya hai.'),
                ('A: Plane mirror ki image ka size object ke barabar hota hai.',
                 'R: Plane mirror me magnification 1 hota hai, par lateral inversion hota hai.', 0,
                 'Dono sahi hain - aksh (size) same rehta hai, sirf left-right badal jaata hai.'),
                ('A: Concave mirror hamesha chhoti image banata hai.',
                 'R: Object ki sthiti par image ka size nirbhar karta hai.', 3,
                 'Assertion galat hai - object focus ke paas ho to image badi hoti hai (shaving mirror).'),
            ],
            'vsa': [
                ('Focal length aur radius of curvature ka sambandh likho.',
                 'f = R/2 (spherical mirror ke liye).', 2),
                ('Aashut (refractive index) ki paribhasha likho.',
                 'n = c/v - vaayu me light ki gati aur medium me gati ka anupat.', 2),
                ('Ek lens ki power -1.5 D hai - ye kaun sa lens hai?',
                 'Concave (diverging) lens - power negative hai.', 2),
                ('Magnification 1 ka matlab kya hai?',
                 'Image ka size object ke barabar hai (plane mirror me aisa hi hota hai).', 2),
                ('Do upyog likho jinme convex mirror chuna jaata hai.',
                 'Van ka rear-view mirror aur dukaan me security mirror - bada field of view milta hai.', 2),
            ],
            'sa': [
                ('Concave mirror se real, ulti aur same size ki image kab banti hai? Ray diagram likho.',
                 'Jab object centre of curvature (2F) par ho - image bhi 2F par, same size, real aur '
                 'ulti banti hai.', 3),
                ('(a) Mirror aur lens formula likho. (b) Sign convention samjhao.',
                 '(a) 1/v + 1/u = 1/f (mirror), 1/v - 1/u = 1/f (lens). '
                 '(b) Object ki taraf se doori negative, light ki dishaa ki taraf positive; '
                 'concave mirror/concave lens ka f negative.', 3),
                ('Ek 20 cm focal length ka convex lens use karke 30 cm dur rakhi mombatti ki image '
                 'kahan banegi?',
                 'u = -30, f = +20: 1/v = 1/f + 1/u = 1/20 - 1/30 = 1/60 -> v = 60 cm. '
                 'Image 60 cm par, real, ulti (m = v/u = -2).', 3),
                ('Siraj aur prism me prakash ke apvartan (dispersion) ka upyog samjhao.',
                 'Prism safed light ko saat rangon me todta hai (VIBGYOR) - kyunki har rang ka '
                 'RI alag hota hai; siraj me total internal reflection se chamak.', 3),
                ('(a) Power kya hai? (b) Do lens 2 D aur 3 D ko jod diya gaya - kul power likho.',
                 '(a) P = 1/f (dioptre) - converging power ka map. (b) P = 2 + 3 = 5 D '
                 '(contact me rakhi lens ka power jodta hai).', 3),
            ],
            'la': [
                ('(a) Refraction ke niyam likho. (b) Kaun sa niyam refraction me nahi badalta? '
                 '(c) Ek udaharan ke saath samjhao.',
                 '(a) Aapatti kirna, apvartit kirna aur abhilamb ek hi tal me hote hain; '
                 'sin i / sin r = constant (Snell ka niyam). (b) Aapatti kirna aur apvartit kirna '
                 'ki sthiti ulti nahi hoti (aapatti kirna ki jagah badalne par apvartan bhi badalta hai). '
                 '(c) Paani me doobi pencil modi hui dikhti hai.', 5),
                ('(a) Concave mirror ke saare 6 sthitiyon me image ka varnan karo. '
                 '(b) Vyavharik do upyog likho.',
                 '(a) 1) Anant par: real, ulti, bahut chhoti. 2) C se dur (ya bahar): real, ulti, chhoti. '
                 '3) C par: real, ulti, same. 4) C aur F ke beech: real, ulti, badi. 5) F par: koi image nahi. '
                 '6) F aur P ke beech: virtual, seedhi, badi. (b) Shaving mirror aur dentist ka mirror.', 5),
                ('(a) Lens formula se ek numerical hal karo (object 15 cm, f = 10 cm convex). '
                 '(b) Image ki prakriti batao. (c) Magnification nikalo.',
                 '(a) u = -15, f = 10: 1/v = 1/10 - 1/15 = 1/30 -> v = 30 cm. '
                 '(b) v positive - real, ulti, badi image. (c) m = v/u = 30/(-15) = -2, isliye '
                 'image double (2 guna) badi aur ulti.', 5),
            ],
            'case': [
                ('Case: Chashme ka number',
                 'Ravi ko dur ki cheezein dhundhli dikhti hain (myopia). Doctor ne uske chashme ka '
                 'number -2.5 D likha. Uske papa ka number +1.5 D hai.',
                 [('(a) Ravi ko kaun sa lens chahiye?',
                   'Concave (diverging) lens - power negative hai.', 1),
                  ('(b) Uske lens ki focal length nikalo.',
                   'f = 1/P = 1/(-2.5) = -0.4 m = -40 cm.', 1),
                  ('(c) Papa ko kaun sa lens mila aur unki samasya kya hai?',
                   'Convex (converging) lens - power +1.5 D; unhe paas ki cheezein dhundhli dikhti hain '
                   '(hypermetropia).', 1),
                  ('(d) Ek line me likho ki number badhna kya batata hai.',
                   'Zyada |f| chhota (power zyada) - means kamzori zyada hai aur lens zyada kam karta hai.', 1)]),
            ],
        },
    },
    # ------------------------------------------------------------------ 10
    'ch10-human-eye': {
        'focus': {
            'unit': 'Unit 3 - Natural Phenomena: 12 marks ka bhaag',
            'marks': '1 MCQ/AR + 2 ya 3-ank ka sawaal (dosh aur upay)',
            'asked': 'Eye ke bhaag, power of accommodation, myopia/hypermetropia/presbyopia aur '
                     'unke lens, prism dispersion, atmosphere ka scattering, twilight',
            'tip': 'Dosh ka lens aur uski wajah likhna zaroori hai - "myopia = concave" bina '
                   'kaaran likhne se aadhe ank jaate hain.',
        },
        'intext': [
            {'at': 0.34, 'items': [
                ('Aankh ka lens apna focal length kaise badal jaata hai?',
                 'Ciliary muscles se - paas dekhne par lens mota (focal length kam) aur dur dekhne '
                 'par patla (focal length zyada) ho jaata hai.'),
                ('Retina par image ulti banti hai, phir bhi hum seedha kyun dekhte hain?',
                 'Image ulti retina par banti hai, par brain use samajhkar seedha bana deta hai - '
                 'yahi brain ka kaam hai.'),
            ]},
            {'at': 0.68, 'items': [
                ('Aakash (sky) neela kyun dikhta hai?',
                 'Blue colour ki wavelength chhoti hoti hai isliye woh vaayu ke kanon se zyada '
                 'bikir (scatter) hoti hai - isliye poori sky neeli dikhti hai.'),
                ('Suryodaya ke samay sooraj laal kyun dikhta hai?',
                 'Light ko bahut maatra me vaayu se guzarna padta hai; blue-chhota rang bikar ho jaata hai '
                 'aur laal-lamba rang seedha aankh tak pahunchta hai.'),
            ]},
        ],
        'mistakes': [
            'Myopia aur hypermetropia ka lens ulta likh dena: myopia - concave, hypermetropia - convex.',
            'Retina aur cornea ka kaam mila dena: cornea light ko andar pahunchata hai (max refraction), '
            'retina par image banti hai.',
            'Dispersion aur scattering ko ek maan lena - dispersion prism me hota hai, scattering '
            'vaayu ke kanon se.',
            'Presbyopia ko sirf "budhapa" likhna; iska kaaran ciliary muscle ki kamzori aur '
            'lens ki lachilta kam hona likhna chahiye.',
            'Twilight (sunset ke baad roshni) ka kaaran atmospheric refraction likhna bhool jaana.',
        ],
        'formula': [
            'Cornea (sabse zyada refraction) -> pupil (roshni control) -> lens -> retina (image)',
            'Power of accommodation: 25 cm se anant tak',
            'Myopia: dur ki cheezein dhundhli; lens = concave (negative power)',
            'Hypermetropia: paas ki cheezein dhundhli; lens = convex (positive power)',
            'Presbyopia: budhape me dono; bifocal lens',
            'Dispersion: safed light se 7 rang (VIBGYOR)',
            'Scattering: chhoti wavelength zyada scatter (Rayleigh)',
        ],
        'revision': [
            ['Cornea', 'sabse aage, light ka max refraction yahin'],
            ['Iris', 'aankh ka rang; pupil ka aakaar badalta hai'],
            ['Pupil', 'roshni ka dwar - kam roshni me failta hai'],
            ['Lens', 'ciliary muscle se focal length badalta hai'],
            ['Retina', 'image banta hai - rods (roshni) aur cones (rang)'],
            ['Optic nerve', 'image ka signal brain tak'],
            ['Myopia', 'dur ki cheez dhundhli - concave lens'],
            ['Hypermetropia', 'paas ki cheez dhundhli - convex lens'],
            ['Presbyopia', 'budhape me dono - bifocal'],
            ['Cataract', 'lens ka dhundhla hona - operation se theek'],
            ['Prism', 'safed light 7 rangon me - dispersion'],
            ['Sky neeli', 'blue ka scattering zyada'],
            ['Sunset laal', 'blue scatter, laal seedha aankh tak'],
            ['Twilight', 'atmospheric refraction se sooraj dikhta rehta hai'],
        ],
        'pyq': [
            ('(a) Myopia ka kaaran likho. (b) Iska sanshodhan kaun sa lens se hota hai? '
             '(c) Ek line me samjhao.',
             '(a) Lens ki converging power zyada (ya aksh (eyeball) lamba) - image retina se pehle ban jaati hai. '
             '(b) Concave lens. (c) Ye dur ki cheezein kamzor dikhata hai.', 3),
            ('Aakash neela aur sunset ke waqt sooraj laal dikhta hai - kyun?',
             'Chhoti wavelength (blue) zyada scatter hoti hai; shaam ko light ki doori zyada hone se '
             'blue-violet scatter ho jaate hain aur laal bachta hai.', 3),
            ('Presbyopia kya hai? Bifocal lens kyun istemal hota hai?',
             'Budhape me ciliary muscle kamzor aur lens lachilta kam - paas aur dur dono dhundhle. '
             'Bifocal lens me upar se dur (concave) aur niche se paas (convex) dekhne ka hissa hota hai.', 3),
        ],
        'questions': {
            'mcq': [
                ('Myopia ka sanshodhan kaun sa lens?',
                 ['concave', 'convex', 'bifocal', 'cylindrical'], 0),
                ('Aankh me sabse zyada refraction kahan hota hai?',
                 ['cornea', 'lens', 'retina', 'pupil'], 0),
                ('Aakash neela kyun hai?',
                 ['blue ka scattering zyada', 'blue ka absorption kam', 'sooraj neela hai',
                  'vaayu neeli hai'], 0),
                ('Safed light 7 rang me tootna kya kehlata hai?',
                 ['dispersion', 'reflection', 'scattering', 'tyndall effect'], 0),
                ('Retina par kaam karne wali cells jo rang pehchaan ti hain?',
                 ['cones', 'rods', 'neurons', 'platelets'], 0),
                ('Twilight (shaam ki roshni) ka kaaran?',
                 ['atmospheric refraction', 'scattering hi', 'dispersion', 'reflection'], 0),
            ],
            'ar': [
                ('A: Hypermetropia ka lens convex hota hai.',
                 'R: Ye paas ki cheezein dhundhli dikhata hai, isliye converging power badhani padti hai.', 0,
                 'Dono sahi hain aur sahi vyakhya hai.'),
                ('A: Retina par image ulti banti hai.',
                 'R: Brain usse seedha samajh leta hai.', 0,
                 'Dono sahi hain - yahi kram hai.'),
                ('A: Danger (khatre) ke samay pupil failta hai.',
                 'R: Iris pupil ka aakaar badalta hai, par sirf roshni ke aadhar par.', 3,
                 'Assertion galat nahi, par kaaran poori tarah sahi nahi - bhaav (emotion) bhi pupil ko '
                 'badal sakte hain, isliye "sirf" galat hai.'),
            ],
            'vsa': [
                ('Power of accommodation ka matlab likho.',
                 'Aankh ka lens khud ko adjust karke 25 cm se anant tak saaf dekhna.', 2),
                ('Cataract kya hai?',
                 'Lens ka dhundhla (milky) ho jaana - operation (IOL) se theek hota hai.', 2),
                ('Rods aur cones ka kaam likho.',
                 'Rods - kam roshni me dekhna; cones - rang pehchaan na.', 2),
                ('Prism me kaun sa rang sabse zyada jhukta hai?',
                 'Violet (sabse zyada RI) - kam se kam laal jhukta hai.', 2),
                ('Ek kaaran likho jisse aankh ko chashma lagta hai.',
                 'Lens ki kam ya zyada converging power kyunki aksh (eyeball) ki lambai badal jaati hai.', 2),
            ],
            'sa': [
                ('(a) Myopia aur hypermetropia me 3 antar likho. (b) Har ek ka lens likho.',
                 '(a) Myopia: dur ki cheez dhundhli, image retina se pehle; hypermetropia: paas ki dhundhli, '
                 'image retina ke peeche. (b) Concave / convex.', 3),
                ('Aankh ke bhaag aage se peeche tak samjhao (cornea, pupil, lens, retina).',
                 'Cornea light ka refraction karta hai, pupil badalta hai, lens focus badalta hai, '
                 'retina par image banta hai aur optic nerve signal le jaata hai.', 3),
                ('(a) Aakash neela kyun? (b) Shaam ke waqt laal kyun? Ek-ek kaaran likho.',
                 '(a) Blue ki wavelength chhoti hai isliye zyada scattering. (b) Shaam ko light ke path '
                 'ki lambai badh jaati hai - blue scatter ho jaata hai, laal bachta hai.', 3),
                ('Ek vyakti 1.5 m se paas nahi dekh sakta. (a) Kaun sa dosh? (b) Kaun sa lens? '
                 '(c) Uske lens ki power nikalo.',
                 '(a) Hypermetropia. (b) Convex. (c) 1/f = 1/v - 1/u with v = 1.5 m (near point) '
                 'aur u = 0.25 m - P = +3.33 D (approx).', 3),
                ('Dispersion aur scattering ka antar udaharan ke saath likho.',
                 'Dispersion: prism se safed light 7 rang me tootna; scattering: vaayu ke kanon se '
                 'light ka bikarna (sky neela, sunset laal).', 3),
            ],
            'la': [
                ('(a) Aankh ka chitra banakar bhaag likho. (b) Bhaag ka kaam likho. '
                 '(c) Aankh me image kaise banta hai aur brain kya karta hai?',
                 '(a) Cornea, iris, pupil, lens, retina, optic nerve. (b) Light ka refraction har '
                 'bhaag me hota hai aur aankh me focus hota hai. (c) Image ulta-bada retina par banta '
                 'hai - brain use seedha samajh leta hai.', 5),
                ('(a) Teen aankh ke dosh likho. (b) Har ek ka kaaran aur lens likho. '
                 '(c) Kaun sa chashma dono ke liye kaam aata hai?',
                 '(a) Myopia, hypermetropia, presbyopia. (b) Myopia (lens power zyada/aksh lamba) - '
                 'concave; hypermetropia (lens power kam) - convex; presbyopia (ciliary muscle kamzor) - '
                 'bifocal. (c) Bifocal (presbyopia ke liye).', 5),
                ('(a) Prism se safed light ka dispersion samjhao. '
                 '(b) VIBGYOR ka kram likho. (c) Iska ek rozmarra udaharan do.',
                 '(a) Har rang ki wavelength aur RI alag - isliye prism se nikalte waqt har rang '
                 'alag-alag jhukta hai. (b) Violet, Indigo, Blue, Green, Yellow, Orange, Red. '
                 '(c) Indradhanush (rainbow) - paani ki boondon me dispersion.', 5),
            ],
            'case': [
                ('Case: Chashme ka number badhta kyun hai',
                 'Nisha ne dekha ki 12 saal ki umar me uske padosi Renu ko dur ki cheezein dhundhli '
                 'dikhti thi. 5 saal baad Renu ka number -2.0 D se -3.5 D ho gaya.',
                 [('(a) Renu ko kaun sa dosh hai?',
                   'Myopia (nearsightedness) - dur ki cheezein dhundhli.', 1),
                  ('(b) Number badhne ka kya matlab hai?',
                   'Concave lens ki power zyada lagti hai - means aankh ki converging power aur badh gayi '
                   'ya aksh ki lambai badh gayi.', 1),
                  ('(c) Nisha ko kya salah doge?',
                   'Sahi roshni me padho, screen ka kam istemal, 20-20-20 niyam, aankh ki jaanch har saal.', 1),
                  ('(d) Ek line likho ki lasik/power ke bina kya nuksaan ho sakta hai.',
                   'Ankh par zyada zor padta hai, sir dard aur aankh me thakan badhti hai - sahi number '
                   'ke chashme se bachaav hota hai.', 1)]),
            ],
        },
    },
    # ------------------------------------------------------------------ 11
    'ch11-electricity': {
        'focus': {
            'unit': 'Unit 4 - Effects of Current: 13 marks ka bhaag',
            'marks': 'Sabse zyada numerical yahin se - 1 MCQ/AR + 3-ank ka numerical + 5-ank ka '
                     'combination (heat/power) aur case study',
            'asked': 'Ohm ka niyam, resistance, series aur parallel circuit, heating effect (H = I2Rt), '
                     'power (P = VI), fuse ka kaam',
            'tip': 'Numericals me pehle saare maan (values) likho, phir sutra, phir hal - '
                   'step-waise likhne se ank milte hain.',
        },
        'intext': [
            {'at': 0.3, 'items': [
                ('Kya bulb ke filament ka resistance bulb ke jalta waqt badalta hai?',
                 'Haan - garm hone par filament ka resistance badh jaata hai, isliye thande bulb ka '
                 'resistance kam hota hai (isi se pehla dhaaka zyada current hoti hai).'),
                ('Series me har bulb par voltage kam kyun ho jaata hai?',
                 'Poora voltage sab me bat jaata hai (V = V1 + V2 + ...); isliye ek zyada resistance '
                 'wala bulb kam roshni deta hai.'),
            ]},
            {'at': 0.64, 'items': [
                ('Ghar me appliances parallel me kyun jodte hain?',
                 'Har appliance ko poora voltage milta hai, ek ko on-off karne se doosre par asar nahi, '
                 'aur kul resistance kam hota hai.'),
                ('Fuse circuit me kahan lagta hai aur kis niyam par kaam karta hai?',
                 'Live wire me lagta hai; heating effect (H = I2Rt) par - zyada current aate hi '
                 'fuse wire tung jaati hai aur circuit toot jaata hai.'),
            ]},
        ],
        'mistakes': [
            'Ohm ka niyam likhne me "constant taapman" ki shart na likhna.',
            'Series aur parallel ka sutra ulta likh dena: series me R = R1 + R2, parallel me '
            '1/R = 1/R1 + 1/R2.',
            'Resistivity ki ikai (ohm-metre) na likhna aur uska taapman par asar bhoolna.',
            'Power ka sutra galat: P = VI = I2R = V2/R; units me watt bhi likhna.',
            'Heating effect ka formula H = I2Rt me "t" bhool jaana - time dene par I2Rt hi likhna hai.',
        ],
        'formula': [
            'I = Q/t   (ampere)',
            'V = W/Q   (volt = joule/coulomb)',
            'Ohm ka niyam: V = IR   (constant taapman par)',
            'Resistance: R = rho.l/A; series Rs = R1 + R2 + R3; parallel 1/Rp = 1/R1 + 1/R2',
            'Power: P = VI = I2R = V2/R (watt)',
            'Heating: H = I2Rt (joule)',
            'Energy: 1 unit = 1 kWh = 3.6 x 10^6 J',
            'Fuse: tung (melt) hone wala patla tar - current limit',
        ],
        'revision': [
            ['Current', 'charge ka bahav - ampere; ammeter series me'],
            ['Potential', 'ek unit charge ke liye kharch kaam - volt; voltmeter parallel me'],
            ['Ohm ka niyam', 'V = IR (taapman constant)'],
            ['Good conductor', 'kam resistivity - copper, silver, aluminium'],
            ['Insulator', 'bahut zyada resistivity - rubber, glass'],
            ['Series', 'current same, V bat jaata hai, R jodta hai'],
            ['Parallel', 'V same, I bat jaata hai, 1/R jodta hai'],
            ['Resistance badhta', 'lambai badhne par, area kam hone par, taapman badhne par'],
            ['Power', 'P = VI = I2R = V2/R'],
            ['Heating effect', 'H = I2Rt - bulb, iron, heater, fuse'],
            ['Fuse', 'live wire me, sasta - tungsten nahi (tin-lead)'],
            ['1 unit', '1 kWh = 3.6 x 10^6 J'],
        ],
        'pyq': [
            ('Do resistors 4 ohm aur 6 ohm (a) series (b) parallel me jodne par kul resistance nikalo.',
             '(a) Series: 10 ohm. (b) Parallel: 1/R = 1/4 + 1/6 = 5/12 -> R = 2.4 ohm.', 3),
            ('Ek bulb 220 V par 100 W ka hai. (a) Current nikalo. (b) Resistance nikalo. '
             '(c) 5 ghante chalane me kitni energy kharch hogi?',
             '(a) I = P/V = 100/220 = 0.45 A. (b) R = V2/P = 48400/100 = 484 ohm. '
             '(c) E = 0.1 kW x 5 h = 0.5 kWh (unit).', 3),
            ('Ghar me appliances parallel me kyun lagte hain - do kaaran likho.',
             'Har appliance ko poora 220 V milta hai; ek band karne se doosre par asar nahi padta '
             '(aur kisi bhi appliance ka resistance uske hisaab se kaam karta hai).', 2),
        ],
        'questions': {
            'mcq': [
                ('Ammeter circuit me kaise jodte hain?',
                 ['series', 'parallel', 'dono', 'kabhi nahi'], 0),
                ('Do 6 ohm resistors parallel me kul resistance?',
                 ['3 ohm', '12 ohm', '6 ohm', '1.5 ohm'], 0),
                ('Power ka sutra kaun sa hai?',
                 ['P = I2R', 'P = IR', 'P = V/R', 'P = I/R'], 0),
                ('Fuse kaun se taraf lagta hai?',
                 ['live wire', 'neutral', 'earth', 'kahin bhi'], 0),
                ('Resistance kam hota hai jab -',
                 ['kshetrafal (area) badhta hai', 'lambai badhti hai', 'taapman badhta hai',
                  'prakriti badalti hai'], 0),
                ('1 kWh kitne joule hote hain?',
                 ['3.6 x 10^6 J', '3.6 x 10^3 J', '1 J', '1000 J'], 0),
            ],
            'ar': [
                ('A: Parallel me kul resistance kam ho jaata hai.',
                 'R: Parallel me current ke liye kai raaste hote hain, isliye resistance kam ho jaata hai.', 0,
                 'Dono sahi hain aur yahi vyakhya hai.'),
                ('A: Ohm ka niyam har paristhiti me lagta hai.',
                 'R: Ohm ka niyam sirf constant taapman par vaidh hai.', 3,
                 'Assertion galat hai - taapman badalne par V aur I ka anupat nahi rehta.'),
                ('A: Tungsten bulb ke filament ka resistance thande samay kam hota hai.',
                 'R: Garm hone par metal ke atoms ki gati badhti hai isliye resistance badh jaata hai.', 0,
                 'Dono sahi hain aur sahi vyakhya hai.'),
            ],
            'vsa': [
                ('Current ki paribhasha likho.',
                 'Ek second me behte hue charge ki matra - I = Q/t (ampere).', 2),
                ('Ek good conductor aur ek insulator ka naam likho.',
                 'Conductor: copper/silver; insulator: rubber/glass.', 2),
                ('Kya 4 ohm aur 4 ohm series me 8 ohm deta hai? Samjhao.',
                 'Haan - series me resistance jodte hain: R = R1 + R2 = 8 ohm.', 2),
                ('Electric power ki paribhasha likho.',
                 'Energy kharch hone ki dar - P = W/t = VI (watt).', 2),
                ('Do upkaran likho jisme heating effect kaam aata hai.',
                 'Electric iron aur immersion rod (heater); fuse bhi.', 2),
            ],
            'sa': [
                ('(a) Series aur parallel circuit me 3 antar likho. (b) Ghar me kaun sa use hota hai?',
                 '(a) Series: current same, voltage bat jaata hai, ek kharab hone par sab band; '
                 'parallel: voltage same, current bat jaata hai, ek kharab hone par baaki chalte hain. '
                 '(b) Parallel.', 3),
                ('Ohm ka niyam likho aur ek graph se samjhao (V vs I).',
                 'V = IR (constant taapman). V-I graph seedhi line hoti hai jiska dhalan (slope) '
                 'resistance deta hai.', 3),
                ('(a) 2 ohm, 3 ohm aur 6 ohm ke teen resistors parallel me - kul resistance nikalo.',
                 '(a) 1/R = 1/2 + 1/3 + 1/6 = 1 -> R = 1 ohm.', 3),
                ('Electron ki drishti se resistance ka kaaran samjhao aur taapman ka asar likho.',
                 'Electron ions/atoms se takraate hain (relaxation time kam) - resistance badhta hai. '
                 'Taapman badhne par takraav zyada - resistance badhta hai (metal me).', 3),
                ('Ek 60 W aur ek 100 W bulb same voltage par - kaun sa zyada resistance rakhta hai? Kaaran likho.',
                 '60 W wala - kyunki P = V2/R, isliye kam power ke liye zyada resistance chahiye.', 3),
            ],
            'la': [
                ('(a) Ohm ka niyam likho. (b) Iska graph aur verify karne ki vidhi likho. '
                 '(c) Is niyam ki 2 seemayein likho.',
                 '(a) V = IR, constant taapman par. (b) Battery, rheostat, ammeter (series), voltmeter (parallel), '
                 'nichrome ki taar; V aur I ke readings lekar V-I graph banao - seedhi line milegi. '
                 '(c) Ye har padarth par lagta nahi (diode), aur taapman badalne par hisaab badal jaata hai.', 5),
                ('(a) Heating effect ka sutra likho aur samjhao. (b) Har roz ke teen upkaran likho '
                 'jisme ye kaam aata hai. (c) 5 A current 2 ohm ke tar me 10 min me kitni heat banegi?',
                 '(a) H = I2Rt - current ka heat. (b) Electric iron, heater, bulb, fuse. '
                 '(c) H = 5 x 5 x 2 x 600 = 30000 J = 30 kJ.', 5),
                ('(a) Circuit me fuse ka kya kaam hai? (b) Fuse ki do khaas baatein likho. '
                 '(c) Ghar ke liye 5 A fuse kitne watt tak theek hai (220 V par)?',
                 '(a) Zyada current aate hi tung ho kar circuit tod deta hai. '
                 '(b) Kam melting point (tin-lead) aur proper current rating. '
                 '(c) P = VI = 220 x 5 = 1100 W.', 5),
            ],
            'case': [
                ('Case: Ghar ki bijli ka bill',
                 'Sharma ji ke ghar me 4 bulb (har ek 60 W) 5 ghante, ek fridge (200 W) 24 ghante '
                 'aur ek TV (100 W) 4 ghante chalta hai. Ek unit ki keemat 6 rupaye hai.',
                 [('(a) Ek din ki kul energy kWh me nikalo.',
                   'Bulb: 4 x 60 x 5 = 1200 Wh; fridge: 200 x 24 = 4800 Wh; TV: 100 x 4 = 400 Wh. '
                   'Kul = 6400 Wh = 6.4 kWh.', 1),
                  ('(b) Ek din ka bill nikalo.',
                   '6.4 x 6 = 38.4 rupaye (lagbhag 38 rupaye).', 1),
                  ('(c) 30 din ka bill likho.',
                   '6.4 x 30 = 192 kWh -> 192 x 6 = 1152 rupaye.', 1),
                  ('(d) Bijli bachane ka ek upay likho jo vigyan se juda ho.',
                   'LED bulb (kam watt, same roshni) ya 5-star rating wale appliances - power kam '
                   'hoti hai to energy bachti hai.', 1)]),
            ],
        },
    },
    # ------------------------------------------------------------------ 12
    'ch12-magnetic-effects': {
        'focus': {
            'unit': 'Unit 4 - Effects of Current: 13 marks ka bhaag',
            'marks': '1-2 sawaal: 1 MCQ + 2 ya 3-ank (right-hand thumb rule, AC/DC, fuse, '
                     'electromagnetic induction) + case study',
            'asked': 'Magnetic field lines ke gun, right-hand thumb rule, Fleming ka left-hand rule, '
                     'solenoid/electromagnet, AC aur DC ka farak, domestic circuit',
            'tip': 'Diagram ke saath rule ka naam likho - rule ke naam ke bina jawab adhoora hota hai.',
        },
        'intext': [
            {'at': 0.3, 'items': [
                ('Magnetic field lines ek doosre ko kaat sakti hain?',
                 'Nahi - kyunki ek bindu par do dishayein nahi ho sakti. Field lines closed loop banati hain '
                 'aur north se nikal kar south me jaati hain (bahar).'),
                ('Ek seedhi taar ke chaaron taraf magnetic field kaise badalta hai?',
                 'Taar ke paas zyada strong (lines ghani) aur dur jaate-jaate kamzor hota jaata hai.'),
            ]},
            {'at': 0.64, 'items': [
                ('Electromagnet aur permanent magnet me kya farak hai?',
                 'Electromagnet ka magnet sirf jab tak current behti hai; permanent magnet hamesha magnet '
                 'rehta hai aur uski dhruv (poles) badli nahi ja sakti.'),
                ('Ghar me earth wire ka kya kaam hai?',
                 'Risav (leak) hone par current seedha zameen me chala jaata hai, isliye bijli ka jhatka '
                 'nahi lagta - ye suraksha ke liye zaroori hai.'),
            ]},
        ],
        'mistakes': [
            'Fleming ka left-hand rule (motor) aur right-hand rule (generator) ulta likh dena.',
            'Magnetic field ka SI ikai tesla likhna bhool jaana, aur field lines ko seedhi lines batana.',
            'AC aur DC ka farak: AC me dish badalti hai (50 Hz India me), DC ek hi disha.',
            'Domestic circuit me fuse, live, neutral aur earth ka kaam mila dena.',
            'Solenoid ke andar field ek jaisa (uniform) hota hai - ye point likhna bhool jaana.',
        ],
        'formula': [
            'Right-hand thumb rule: taar me current ki disha thumb, field lines ungliyon ki taraf',
            'Fleming ka left-hand rule: motor me (thumb = force, forefinger = field, middle = current)',
            'Fleming ka right-hand rule: generator me',
            'Magnetic field (taar): B = mu0.I / (2.pi.r)',
            'Solenoid ke andar: field uniform, chumbak jaisa',
            'India me AC: 220 V, 50 Hz',
            'Domestic circuit: live (laal), neutral (kaala), earth (hara)',
        ],
        'revision': [
            ['Magnet', 'freedom me uttar-dakshin rukh karta hai; dhruv (poles) alag nahi hote'],
            ['Field lines', 'closed loop, ghani lines = zyada field'],
            ['Taar me current', 'uske chaaron taraf magnetic field (Oersted)'],
            ['Right-hand thumb rule', 'current ki disha se field ki disha'],
            ['Solenoid', 'andar uniform field; bahar chumbak jaisa'],
            ['Electromagnet', 'soft iron + solenoid; current se magnet'],
            ['Force', 'current-carrying conductor par field me force (Fleming left-hand)'],
            ['Electric motor', 'bijli se gati (mechanical energy)'],
            ['Generator', 'gati se bijli (electromagnetic induction)'],
            ['AC', 'disha badalti hai - 50 Hz India'],
            ['DC', 'ek disha - battery, cell'],
            ['Domestic circuit', 'parallel; fuse live wire me; earth safety'],
            ['Short circuit', 'live aur neutral ka seedha mel - bahut zyada current'],
        ],
        'pyq': [
            ('(a) Electric motor aur generator me 2 antar likho. (b) Har ek me kaun sa rule lagta hai?',
             '(a) Motor bijli se gati deta hai; generator gati se bijli banata hai. '
             '(b) Motor - Fleming ka left-hand rule; generator - right-hand rule.', 3),
            ('Magnetic field lines ke do gun likho.',
             '1. Ye closed loop banati hain (bahar N se S). 2. Do field lines ek doosre ko nahi kaatti '
             '(zyada ghanatva = zyada field).', 2),
            ('(a) Short circuit kya hai? (b) Iske do kaaran likho.',
             '(a) Live aur neutral ka seedha sampark - resistance kam hone se current bahut zyada. '
             '(b) Insulation toot na, paani ka sampark, purane taar.', 2),
        ],
        'questions': {
            'mcq': [
                ('Solenoid ke andar magnetic field kaisa hota hai?',
                 ['ek jaisa (uniform)', 'zero', 'ghata-badhta', 'sirf bahar'], 0),
                ('India me AC ki aavriti (frequency)?',
                 ['50 Hz', '60 Hz', '100 Hz', '25 Hz'], 0),
                ('Electric motor me kaun sa rule lagta hai?',
                 ['Fleming ka left-hand', 'Fleming ka right-hand', "right-hand thumb",
                  "Ampere ka rule"], 0),
                ('Ghar ke circuit me earth wire ka rang?',
                 ['hara', 'laal', 'kaala', 'peela'], 0),
                ('Electromagnetic induction kisne khoja?',
                 ['Faraday', 'Newton', 'Ohm', 'Ampere'], 0),
                ('Fuse ghar me kahan jodta hai?',
                 ['live wire me', 'neutral me', 'earth me', 'dono me'], 0),
            ],
            'ar': [
                ('A: Solenoid ke andar magnetic field ek jaisa hota hai.',
                 'R: Solenoid ke andar field lines samaananter aur barabar doori par hoti hain.', 0,
                 'Dono sahi hain aur sahi vyakhya hai.'),
                ('A: Electric generator mechanical energy ko electrical energy me badalta hai.',
                 'R: Isme coil ko magnetic field me ghumaate hain - electromagnetic induction hota hai.', 0,
                 'Dono sahi hain - yehi induction ka siddhant hai.'),
                ('A: Magnetic field lines ek doosre ko kaat sakti hain.',
                 'R: Field lines uttar se dakshin ki taraf nikal kar jaati hain.', 3,
                 'Assertion galat hai - ek bindu par ek hi disha ho sakti hai, isliye field lines '
                 'kabhi nahi katti.'),
            ],
            'vsa': [
                ('Oersted ki khoj ek line me likho.',
                 'Current-carrying taar ke paas compass ki sui deflect hoti hai - taar ke chaaron taraf '
                 'magnetic field hota hai.', 2),
                ('AC aur DC me ek-ek udaharan do.',
                 'AC - ghar ki bijli (220 V, 50 Hz); DC - battery/cell, solar cell.', 2),
                ('Electromagnet aur permanent magnet me ek antar likho.',
                 'Electromagnet ka magnet hona current par nirbhar hai; permanent magnet hamesha magnet rehta hai.', 2),
                ('Right-hand thumb rule kab istemal hota hai?',
                 'Seedhi current-carrying taar ke chaaron taraf magnetic field ki disha jaan-ne ke liye.', 2),
                ('Short circuit se bachav ka ek upay likho.',
                 'Fuse/MCB lagana aur taaron ki insulation ki jaanch karte rehna.', 2),
            ],
            'sa': [
                ('(a) Magnetic field lines ke 3 gun likho. (b) Field lines ki ghanatva kya batati hai?',
                 '(a) Closed loop, N se S bahar, ek doosre ko nahi kaatti. '
                 '(b) Ghani lines = strong field.', 3),
                ('(a) Fleming ka left-hand rule likho. (b) Iska upyog ek udaharan se samjhao.',
                 '(a) Anguthe (thumb) = force, tarjani = field, madhyama = current. '
                 '(b) Electric motor me coil par lagne wale force ki disha jaan-ne ke liye.', 3),
                ('(a) Domestic circuit ka chitra/ varnan karo. (b) Fuse, live aur earth wire ka kaam likho.',
                 '(a) Parallel circuit, live-neutral-earth. (b) Fuse: zyada current par circuit todna; '
                 'live: bijli laana; earth: leak current ko zameen me bhej kar jhatke se bachana.', 3),
                ('(a) AC aur DC me 3 antar likho. (b) India me ghar ki bijli AC me kyun di jaati hai?',
                 '(a) Dish (direction), frequency, transmission. (b) AC ka voltage transformer se aasaani se '
                 'badal sakta hai - isliye lambi doori tak bhejna sasta padta hai.', 3),
                ('Electromagnetic induction kya hai? Ek udaharan do.',
                 'Jab coil aur magnetic field ke beech relative gati hoti hai to coil me current (EMF) '
                 'paida hota hai - generator isi par chalta hai.', 3),
            ],
            'la': [
                ('(a) Magnetic field kya hai? (b) Taar ke chaaron taraf field kaise nikalta hai? '
                 '(c) Right-hand thumb rule se samjhao. (d) Field lines ke 2 gun likho.',
                 '(a) Chumbakiya padarth ke aas-paas ka kshetra jahan force mehsoos hota hai. '
                 '(b) Taar ke chaaron or chakkar (circle) banata hai. (c) Anguthe se current aur '
                 'ungliyan field ki disha batati hain. (d) Closed loop, katti nahi.', 5),
                ('(a) Electric motor ka siddhant likho. (b) Uske bhaag likho. '
                 '(c) Motor aur generator me 2 antar likho.',
                 '(a) Current-carrying conductor par magnetic field me force lagta hai (Fleming left-hand). '
                 '(b) Armature, permanent magnet, brushes, split-ring (commutator), battery. '
                 '(c) Motor bijli se chalta hai; generator chalne se bijli banata hai.', 5),
                ('(a) Ghar ke vidyut paripath (domestic circuit) ka varnan karo. '
                 '(b) Fuse, MCB aur earthing ka kaam likho. (c) Short circuit aur overloading me farak likho.',
                 '(a) Live, neutral, earth ke saath parallel connections aur switch live me. '
                 '(b) Fuse/MCB: safety; earthing: leak current ko zameen me. '
                 '(c) Short circuit: live-neutral ka seedha mel; overloading: bahut se appliances se '
                 'zyada current.', 5),
            ],
            'case': [
                ('Case: Bijli ka khatra',
                 'Ek ghar me purani wiring thi. Ek din iron chalate waqt socket se chingari nikli aur '
                 'fuse ud gaya. Pita-ji ne bataya ki ye short circuit tha aur earth wire thik nahi thi.',
                 [('(a) Short circuit kya hota hai?',
                   'Live aur neutral ka seedha sampark - resistance bahut kam, current bahut zyada.', 1),
                  ('(b) Fuse ud kar kya bachaaya?',
                   'Aag aur appliance ko jalne se - circuit tootne par current ruk gayi.', 1),
                  ('(c) Earth wire ka kya kaam hota hai?',
                   'Risav current ko zameen me bhejta hai isliye dhate ke shari me jhatka nahi lagta.', 1),
                  ('(d) Ghar me ek aur suraksha ka upay likho.',
                   'MCB lagana, ISI-marked appliances, sookhe haath se plug na chhoona - insulation check '
                   'karte rehna.', 1)]),
            ],
        },
    },
    # ------------------------------------------------------------------ 13
    'ch13-our-environment': {
        'focus': {
            'unit': 'Unit 5 - Natural Resources: 5-6 marks ka bhaag',
            'marks': 'Aam taur par 1 MCQ + ek 2-3-ank ka sawaal (khadya shrinkhla, ozon ki parat)',
            'asked': 'Khadya shrankhla aur uske samanantar niveh, 10% niyam, biodegradable/non-biodegradable, '
                     'ozon ki parat aur uske chhed ka kaaran',
            'tip': 'Khadya shrankhla me energy ke 10% niyam ka zikr mat bhoolo - ye ek line ank dengi.',
        },
        'intext': [
            {'at': 0.4, 'items': [
                ('Ek khadya shrankhla ke kitne sadasya ho sakte hain - kyun?',
                 'Aam taur par 4-5 - kyunki har step par ~90% energy kharch ho jaati hai, isliye '
                 'aakhir me itni energy bachti nahi ki ek aur level chal sake.'),
                ('Biodegradable aur non-biodegradable me kya farak hai?',
                 'Biodegradable ko microorganisms tod dete hain (kagaz, sabzi ka chhilka); '
                 'non-biodegradable nahi tootte (plastic, DDT) - isliye pradushan badhata hai.'),
            ]},
        ],
        'mistakes': [
            'Khadya shrankhla me energy ke 10% niyam likhna bhool jaana.',
            'Samanantar (parallel) shrankhla ka matlab galat likhna: ye wahi producer hote hain jinke '
            'aage do ya zyada shrankhlayein chalti hain.',
            'Ozon ki parat ka chhed sun (CFC) se hota hai - "sabse bada karak CO2" likhna galat hai '
            '(wo greenhouse gas hai).',
            'Paryavaran (environment) ko sirf "ped-paudhe" likhna - isme jeevit aur nirjeev dono hote hain.',
            'Waste ke prakar likhne me ek hi udaharan do baar dena.',
        ],
        'formula': [
            'Khadya shrankhla: utpadak -> prathmik bhokta -> dvitiyak -> tritiyak',
            'Energy ka 10% niyam - har step par sirf 10% energy aage jaati hai',
            'Biodegradable: kagaz, khaady apashisht, kapas; Non-biodegradable: plastic, DDT, glass',
            'Ozon (O3) parat 15-35 km upar - UV kirano se bachaati hai',
            'CFC (refrigerator/aerosol) + UV -> ozon ka vibhajan',
            'Greenhouse gases: CO2, CH4, N2O, water vapour',
        ],
        'revision': [
            ['Ecosystem', 'jeevit (plants/animals) + nirjeev (hawa, paani) ka aapsi talluk'],
            ['Utpadak', 'hara paudha - khana banata hai'],
            ['Bhokta', 'khaane wala - herbivore/carnivore/omnivore'],
            ['Viyojk (decomposer)', 'bacteria, fungi - sade padarth ko mitti banate hain'],
            ['Khadya shrankhla', 'khana aur energy ka rasta - sada, samanantar bhi ho sakti hai'],
            ['Trophic level', 'har kadam me ~90% energy loss'],
            ['Biological magnification', 'pradushak ke jeevon me badhte concentration (DDT, Hg, pesticides)'],
            ['Ozon ki parat', 'O3, 15-35 km, UV ko rokti hai'],
            ['Ozon hole', 'CFC aur halogen se - Antarctica par sabse zyada'],
            ['Kachre ka prabandhan', '3R - Reduce, Reuse, Recycle'],
        ],
        'pyq': [
            ('(a) Khadya shrankhla kya hai? (b) Ghaas -> hirn -> sher ka energy flow tay karo.',
             '(a) Jeevon ki shrankhla jisme khana aur energy ek se doosre tak jaate hain. '
             '(b) Ghaas (utpadak) -> hirn (prathmik) -> sher (dvitiyak) - har step par ~10% energy.', 3),
            ('Ozon ki parat ka mahatva likho aur uska chhed ka do kaaran likho.',
             'UV kirano ko rokti hai (cancer, fasalon, aankh ko bachaati hai); kaaran: CFC release '
             '(fridge, AC, aerosol) aur halogenated compounds.', 3),
            ('Biodegradable aur non-biodegradable me 3 antar likho.',
             'Tootne ki kshamata, microorganism ka asar, pradushan me yogdan - kagaz vs plastic '
             'aur DDT ke udaharan se.', 3),
        ],
        'questions': {
            'mcq': [
                ('Khadya shrankhla ka pehla sadasya?',
                 ['utpadak (paudha)', 'shikari', 'viyojk', 'carnivore'], 0),
                ('Har trophic level me kitni energy aage jaati hai?',
                 ['10%', '50%', '90%', '100%'], 0),
                ('Ozon ki parat kaun si kirano ko rokti hai?',
                 ['UV', 'infrared', 'X-ray', 'radio'], 0),
                ('Ozon ka chhed kis gas se hota hai?',
                 ['CFC', 'CO2', 'O2', 'N2'], 0),
                ('Ye kaun non-biodegradable hai?',
                 ['plastic', 'kagaz', 'sabzi ka chhilka', 'kapas'], 0),
                ('Biological magnification kis me hoti hai?',
                 ['DDT/pesticide', 'paani', 'hawa', 'mitti'], 0),
            ],
            'ar': [
                ('A: Khadya shrankhla me 4 se zyada sadasya kam milte hain.',
                 'R: Har level par lagbhag 90% energy kharch ho jaati hai, isliye energy bachti nahi.', 0,
                 'Dono sahi hain aur sahi vyakhya hai.'),
                ('A: Ozon ki parat UV kirano se bachaati hai.',
                 'R: Ozon (O3) UV ko absorb kar leta hai aur O2 me toot jaata hai.', 0,
                 'Dono sahi hain aur yehi kaam hai.'),
                ('A: DDT ka concentration shrankhla me badhta jaata hai.',
                 'R: DDT non-biodegradable hai isliye ye sharir me jama hota rehta hai.', 0,
                 'Dono sahi hain - isi ko biological magnification kehte hain.'),
            ],
            'vsa': [
                ('Samanantar khadya shrankhla ka ek udaharan likho.',
                 'Ghaas -> gaay aur ghaas -> bakri - dono ek hi utpadak se.', 2),
                ('Ek biodegradable aur ek non-biodegradable padarth likho.',
                 'Biodegradable: kagaz; non-biodegradable: plastic.', 2),
                ('Viyojk (decomposer) ka ek kaam likho.',
                 'Sade-galey padarth ko tod kar mitti me poshan wapas karna.', 2),
                ('Ozon ki parat ki motai kitni hai?',
                 'Lagbhag 15-35 km upar (stratosphere me).', 2),
                ('Zameen par kachra kam karne ka ek upay likho.',
                 '3R ka palan - reduce, reuse, recycle; alag-alag dabba istemal karna.', 2),
            ],
            'sa': [
                ('(a) Khadya shrankhla ka chitra banayein. (b) Energy ke 10% niyam se samjhao ki '
                 'shikar ki sankhya kam kyun hoti hai.',
                 '(a) Utpadak -> prathmik -> dvitiyak -> tritiyak. (b) Har step par ~90% energy kharch '
                 'hoti hai, isliye top-level ke jeev (shikari) kam sankhya me hote hain - '
                 'warna khana kam pad jaayega.', 3),
                ('(a) Ozon ki parat kya hai? (b) Uska mahatva likho. (c) Uske khatre ka kaaran likho.',
                 '(a) 15-35 km upar O3 ki parat. (b) UV kirano ko rok kar log, fasalein aur samudri '
                 'jeevon ko bachaati hai. (c) CFC (refrigerator, AC, aerosol) - UV se toot kar chlorin '
                 'mukta karta hai.', 3),
                ('Pradushan (pollution) ke teen prakar likho aur har ek ka ek kaaran likho.',
                 'Vaayu (vehicles, factory), jal (sewage, industrial waste), mitti (plastic, pesticide), '
                 'sath hi dhwani pradushan.', 3),
                ('Waste management ke 3R samjhao ek-ek udaharan se.',
                 'Reduce - kam istemal (plastic bag ke bajay kapde ka thaila); Reuse - dobara istemal '
                 '(plastic ka dabba); Recycle - naya banane ke liye bhejna (kagaz, kanch, dhatu).', 3),
                ('Khadya shrankhla me manushya ka sthan kya hai aur iska kya asar hota hai?',
                 'Manushya omnivore hai - kai trophic level par aata hai (sabzi + gosht). Isliye '
                 'uska prabhav bahut zyada hai; agar manushya khatam ho jaaye to shrankhla bikhar jaayegi.', 3),
            ],
            'la': [
                ('(a) Ecosystem kya hai? (b) Iske jeevit aur nirjeev bhaag likho. '
                 '(c) Khadya shrankhla aur uske samanantar rup ka varnan karo.',
                 '(a) Jeevit aur nirjeev ka aapsi talluk ka kshetra. (b) Jeevit: paudhe, jaanvar, '
                 'microorganism; nirjeev: hawa, paani, mitti, suraj ki roshni. (c) Utpadak -> bhokta -> '
                 'viyojk; ek hi utpadak se kai shrankhlayein bhi ban sakti hain (samanantar).', 5),
                ('(a) Ozon ki parat ke khatre ka kaaran samjhao. (b) Uska prabhav likho. '
                 '(c) Bachav ke do upay likho.',
                 '(a) CFC aur halogen gas UV se toot kar ozon ko tod dete hain. (b) UV badhti hai - '
                 'twacha ka cancer, cataract, fasalon aur plankton par bura asar. (c) CFC-mukt fridge/'
                 'aerosol istemal karo, Montreal Protocol ka palan karo.', 5),
                ('(a) Kachre ke prabandhan ke 4 tarike likho. (b) Plastic ka kam istemal kyun zaroori hai? '
                 '(c) Ek vyakti kya kar sakta hai - teen bindu likho.',
                 '(a) 3R + compost/landfill/incineration. (b) Non-biodegradable hai, mitti aur jal '
                 'pradushan karta hai aur jaanvaron ko maar deta hai. (c) Kapde ka thaila, alag-alag '
                 'kachra, plastic ke bajay steel/kach kaistamal.', 5),
            ],
            'case': [
                ('Case: Talab aur gaon ka kachra',
                 'Ek gaon ke talab me log kachra daalne lage. Kuch saal baad machhliyan kam hone lagi '
                 'aur paani me gandh aane lagi. Gaon ke bachchon ne talab ke kinare plastic ki thailiyan '
                 'aur khaane ke chhilke dekhe.',
                 [('(a) Khaane ke chhilke kis prakar ka kachra hai?',
                   'Biodegradable - microorganisms tode dete hain aur mitti me poshan ban jaata hai.', 1),
                  ('(b) Plastic se machhliyan kyun kam hui?',
                   'Plastic non-biodegradable hai - paani me oxygen kam hoti hai aur machhliyan plastic '
                   'kha kar mar jaati hain; yahi biological magnification ka kaaran bhi hai.', 1),
                  ('(c) Paani ki gandh ka kya kaaran hai?',
                   'Sade kachre ke viyojan se gandhi gas (H2S) banti hai aur oxygen kam hoti hai.', 1),
                  ('(d) Gaon ko ek surakshit tarika batao.',
                   'Gedda (pit) compost banao aur jalao nahi; plastic ke liye alag sangrah aur recycling; '
                   'talab ke kinare shramdaan se safai.', 1)]),
            ],
        },
    },
}

#!/usr/bin/env python3
"""
deep_12_physics_2.py — Class 12 Physics: chapter 8-14 ka poora explanation.
"""

DEEP = {}

DEEP[(12, 'physics', 'ch08-em-waves')] = [
    ('h2', '1. Vidyut-chumbkiya tarang kaise banti hai'),
    ('p', 'Maxwell ne sabse pehle bataya ki badalta vidyut kshetra chumbkiya kshetra paida karta hai aur badalta chumbkiya kshetra '
          'vidyut kshetra paida karta hai. Jab koi aavesh tezi se aage-peeche (accelerated) hota hai to ye dono kshetra ek doosre '
          'ko sahara dete hue khali jagah me aage badh jaate hain - isi ko vidyut-chumbkiya tarang (electromagnetic wave) kehte hain.',
          'In tarangon ko kisi madhyam ki zarurat nahi hoti - ye nirvаt (vacuum) me bhi chalati hain. Yahi baat Maxwell ke samay '
          'nayi thi: sooraj ki roshni nirvаt se hokar hi prithvi tak pahunchti hai.',
          'Tarango me vidyut kshetra E aur chumbkiya kshetra B dono ek doosre ke lambwat hote hain aur dono tarang ke sanchar '
          'ki disha ke lambwat hote hain - isliye EM tarang anuprasth (transverse) hoti hai.'),
    ('h2', '2. Displacement dhara aur Maxwell ka tarka'),
    ('p', 'Ampere ka niyam ek samasyā deta tha: sanchayitrak (capacitor) ke khoखle sthan me koi chalak dhara nahi hoti, phir bhi '
          'chumbkiya kshetra banata hai. Maxwell ne samjhaaya ki badalta vidyut flux bhi ek dhara jaisa kaam karta hai - ise '
          'displacement dhara kehte hain: I_d = epsilon0 d phi_E/dt.',
          'Isliye poora niyam banta hai: band loop par B ka sanyojan = mu0 (I_chalak + I_d). Yahi "Ampere-Maxwell ka niyam" hai.'),
    ('h2', '3. EM spectrum'),
    ('p', 'Vidyut-chumbkiya tarangon ka poora parivaar ek lambaai aur baarambarta (frequency) ke anusaar lagta hai. Saari tarangon ki '
          'chaal nirvаt me same hoti hai: c = 3 x 10^8 m/s = nu x lambda. Baarambarta badhne par urja badhti hai (E = h nu) - '
          'isliye gamma kirаnon sabse khatarnaak hoti hain.',
          'Board me spectrum ka kram yaad rakho: radio > microwave > infra-red > drishya (visible) > parA-violet (UV) > X-ray > gamma.'),
    ('tbl', ['Tarang', 'Wavelength (lagbhag)', 'Upyog / note'],
     [['Radio', '> 0.1 m', 'Radio, TV prasaran'],
      ['Micro wave', '1 mm - 0.1 m', 'Radar, microwave oven (water ke anunaad se garam)'],
      ['Infra-red', '700 nm - 1 mm', 'Remote, thermal camera, ghar garam karna'],
      ['Visible', '400-700 nm', 'Aankh se dikhta hai; VIBGYOR'],
      ['UV', '10-400 nm', 'Sterilise karna; skin ke liye khatarnaak'],
      ['X-ray', '0.01-10 nm', 'Haddi ki photo, cancer therapy'],
      ['Gamma', '< 0.01 nm', 'Radioactive treatment, nabhik urja']],
     [140, 150, 183]),
    ('sol', 'Ek radio station 100 MHz par prasaran karta hai. Uski wavelength nikalo.',
            'c = nu lambda -> lambda = c/nu = (3 x 10^8)/(100 x 10^6) = 3 m.'),
    ('note', 'EM tarang ke gun: ye anuprasth, nirvаt me c ki chaal se chalti hain, inme dravya (mass) nahi hota, aur aavesh '
             'ke tvaran se paida hoti hain. Ye chaar bindu 3-mark ke answer me likho.'),
]

DEEP[(12, 'physics', 'ch09-ray-optics')] = [
    ('h2', '1. Paravartan aur darpаn'),
    ('p', 'Prakash jis madhyam me chal raha hota hai usi me wapas laut jaaye to paravartan (reflection) kehte hain. Paravartan ke '
          'do niyam hain: aapatn kon (i) = paravartan kon (r), aur aapatn rekha, paravartit rekha aur abhilamb ek hi tal me hote hain.',
          'Golakar darpаn (spherical mirror) ke liye 1/v + 1/u = 1/f aur aavardhan m = -v/u hota hai. Dhyan rakho: antar '
          '(concave) darpаn ki focal length rinatmak (chinh parampara se) hoti hai aur sangam (convex) ki dhanatmak - '
          'par exam me aksar dono ke sutra same rakhe jaate hain, sirf chinh me farak aata hai.',
          'Antar darpаn ka upyog: dentist ka darpаn, headlight, shaving mirror (paas me khada ho to bada pratibimb). '
          'Sangam darpаn ka upyog: gaadi ka rear-view darpаn (chhota par seedha aur zyada cheezein dikhti hain).'),
    ('h2', '2. Apvartan (refraction) aur lens'),
    ('p', 'Ek madhyam se doosre me jaate samay prakash ki chaal badalti hai, isliye kirаn abhilamb ki taraf ya usse door mud '
          'jaati hai - ise apvartan kehte hain. Snell ka niyam: mu1 sin i = mu2 sin r. Viraal (rarer) se sanghan (denser) '
          'madhyam me jaate samay kirаn abhilamb ki taraf murti hai aur roshni dheemi ho jaati hai.',
          'पurna antarik paravartan (total internal reflection) tab hota hai jab kirаn sanghan se viraal madhyam me jaate samay '
          'aapatn kon kritik kon (theta_c) se bada ho jaaye: sin theta_c = 1/mu. Yahi optik fibres, mirage, chamakte heere aur '
          'endoscope ka aadhaar hai.',
          'Lens ke liye 1/v - 1/u = 1/f aur lens maker ka sutra 1/f = (mu - 1)(1/R1 - 1/R2). Shakti (power) P = 1/f (m me), '
          'ikai dioptre (D) - chashme ke number yahi hote hain.'),
    ('tbl', ['Upakaran', 'Sutra', 'Aavardhan'],
     [['Golakar darpаn', '1/v + 1/u = 1/f', 'm = -v/u'],
      ['Lens', '1/v - 1/u = 1/f', 'm = v/u'],
      ['Lens ki shakti', 'P = 1/f (metre me)', 'Chashme ka number'],
      ['Kritik kon', 'sin theta_c = 1/mu', 'purna antarik paravartan']],
     [170, 200, 113]),
    ('h2', '3. Prism aur vikiran'),
    ('p', 'Prism se guzarne wale safed prakash ka saat rango me batna vikiran (dispersion) kehlata hai, kyunki har rang ka '
          'apvartanank thoda alag hota hai - laal ka sabse kam aur baingani ka sabse zyada. Isliye safed roshni spectrum '
          'bana deti hai - indradhanush isi ka prakritik udaharan hai.',
          'Prism me apvartan ke saath vichalan (deviation) bhi hota hai: delta = A (mu - 1) chhote kon ke liye. '
          'Yahi siddhant camera lens me rango ke dhabbe (chromatic aberration) paida karta hai - isliye achhe lens me alag-alag '
          'kaanch jod kar usse theek kiya jaata hai.'),
    ('h2', '4. Optik yantra'),
    ('p', 'Manav aankh ek prakritik lens system hai jisme lens ki focal length ciliary muscles se badalti hai - isliye hum paas '
          'aur door dono dekh lete hain (iski seema nikat bindu 25 cm hoti hai).',
          'Saral sookshm darshak (simple microscope) ek sangam lens hai jo paas ki chhoti cheez ki badi aabhasi image banata hai '
          '(M = 1 + D/f). Sanyukt sookshm darshak (compound microscope) me do lens hote hain (M = m_o x m_e) aur door bein '
          '(telescope) me vastu ka bada, ulta pratibimb banta hai (M = f_o/f_e).'),
    ('sol', 'Ek sangam lens ki focal length 20 cm hai aur vastu 30 cm door rakhi hai. Pratibimb kahan aur kaisa banega?',
            '(1) 1/v = 1/f + 1/u = 1/20 + 1/(-30) = (3-2)/60 -> v = 60 cm (positive, matlab doosri taraf). '
            '(2) m = v/u = 60/(-30) = -2 -> pratibimb asli, ulta aur 2 guna bada.'),
    ('warn', 'Appendix of chinh (sign convention): vastu hamesha -ve, asli pratibimb +ve hota hai; do lens jodne par '
             'shaktiyan jodi jaati hain (P = P1 + P2) - ye diode ki tarah nahi hoti.'),
]

DEEP[(12, 'physics', 'ch10-wave-optics')] = [
    ('h2', '1. Tarang prakash aur vyatikan'),
    ('p', 'Huygens ke siddhant ke anusaar prakash ek tarang hai jo ek talang (wavefront) ki tarah aage badhti hai; har bindu '
          'naya chhota tarang-srot (secondary wavelet) banata hai. Isi se paravartan aur apvartan ke niyam nikalte hain.',
          'Jab do praksh ki tarangein milti hain to unke shikhar aur geele hisse jodte ya kaatte hain - ise vyatikan '
          '(interference) kehte hain. Jahan shikhar-shikhar milte hain wahan chamak (bright fringe) aur shikhar-geela milte '
          'hain wahan andhkar (dark fringe) banta hai. Iske liye dono srot ko sadrish (coherent) hona chahiye - same '
          'baarambarta aur nishchit kaal antar.',
          'Young ke dvi-सleट prayog me fringe chaudai beta = lambda D / d hoti hai, jahan D slit aur screen ki doori aur '
          'd slit ke beech ki doori hai. Isliye laal roshni ke fringes zyada chaudе hote hain kyunki laal ka lambda bada hota hai.'),
    ('h2', '2. Vivartan (diffraction) aur dhruvण (polarisation)'),
    ('p', 'Jab prakash kisi chhote chhed ya kinare se guzarta hai to wo mudta hai aur fringes banti hain - ye vivartan '
          '(diffraction) hai. Yahi cheez batati hai ki prakash tarang hai (kanika siddhant se iski vyakhya nahi hoti).',
          'Dhruvण (polarisation) batati hai ki prakash ek anuprasth tarang hai. Sfatik (polaroid) se guzarna wala prakash ek '
          'hi tal me dolt raha hota hai. Do polaroid ko 90 degree par rakhne par prakash poori tarah rok jaata hai - isliye '
          'dhoop me "polaroid chashma" chamak kam kar deta hai aur camera me filter lagta hai.',
          'Brewster ka niyam: tan theta_p = mu - is kon par paravartit prakash poori tarah dhruvit ho jaata hai.'),
    ('h2', '3. Rango (colours) aur kiranon ke beeche ka matlab'),
    ('p', 'Vidyut-chumbkiya tarangon ke spectrum ka ek chhota hissa hi aankh ko dikhta hai. Roshni ke rang unki wavelength se '
          'tay hote hain: laal (700 nm) sabse lamba, baingani (400 nm) sabse chhota.',
          'Safed prakash ke do sroton se bane vyatikan me har rang ki apni fringe chaudai hoti hai - isliye beech me safed '
          '(white) aur kinare rangin fringes banti hain. Yahi sabun ke bulbule aur tel ki patli parat ke rangon ka kaaran hai '
          '(patli परt ka vyatikan).'),
    ('tbl', ['Ghatna', 'Sutra / niyam', 'Udaharan'],
     [['Vyatikan (Young)', 'beta = lambda D / d', 'Sabun ka bulbula, oil film'],
      ['Vivartan', 'Chhote chhed par mudna', 'CD ke rang, chhote chhed se roshni'],
      ['Dhruvण', 'Brewster: tan theta = mu', 'Polaroid chashma, LCD'],
      ['Huygens', 'Talang ka siddhant', 'Apvartan aur paravartan ki vyakhya']],
     [180, 190, 113]),
    ('sol', 'Young ke prayog me lambda = 600 nm, D = 1 m aur d = 0.5 mm hai. Fringe chaudai nikalo.',
            'beta = lambda D / d = (600 x 10^-9 x 1)/(0.5 x 10^-3) = 1.2 x 10^-3 m = 1.2 mm.'),
    ('note', 'Board me "vyatikan aur vivartan me farak" ka answer: vyatikan do sadrish srot se hota hai aur fringes barabar '
             'chaudai ke hote hain; vivartan ek hi talang ke kinaron se hota hai aur fringes ki teevrata ghatti jaati hai.'),
]

DEEP[(12, 'physics', 'ch11-dual-nature')] = [
    ('h2', '1. Prakash ka kanika svaroop aur prakash-vidyut prabhav'),
    ('p', 'Prakash kabhi tarang ki tarah vyavhar karta hai (vyatikan, vivartan) aur kabhi kanika (photon) ki tarah - isi ko '
          'prakash ka dvait prakriti kehte hain. Photon ki urja E = h nu = hc/lambda hoti hai, jahan h = 6.63 x 10^-34 J s '
          'Planck ka sthirank hai.',
          'Dhatu ki satah par roshni padne se electron nikalna prakash-vidyut prabhav (photoelectric effect) kehlata hai. '
          'Iske teen niyam yaad rakho: (i) dhara teevrata ke samanupati hoti hai, (ii) nikalne wale electron ki urja keval '
          'baarambarta (rang) par nirbhar karti hai, teevrata par nahi, (iii) har dhatu ke liye ek nirdisht deहली baarambarta hoti hai.',
          'Einstein ne ise samjhaya: ek photon, ek electron - h nu = phi0 + K_max, jahan phi0 karyafalan (work function) hai. '
          'Isi kaaran surkhab (red) roshni se kam karyafalan wali dhatu me electron nikal jaate hain, par hari roshni se zyada '
          'karyafalan wali me nahi nikalte - chahe roshni kitni tez ho.'),
    ('h2', '2. Kanika (particle) ka tarang svaroop'),
    ('p', 'De Broglie ne ulta sawaal poochha: agar tarang kanika ki tarah vyavhar kar sakti hai, to kanika bhi tarang ki tarah '
          'karti hogi. Uska sutra lambda = h/p = h/(mv) hai - ise de Broglie wavelength kehte hain. Chalne wali gend me bhi '
          'tarang hoti hai, par uska lambda bahut chhota hota hai (10^-34 ke aas-paas), isliye wo dikhta nahi.',
          'Electron microscope isi kaaran bana: electron ka lambda X-ray se bhi chhota hota hai, isliye bahut badi aavardhan '
          'aur spashtata milti hai - yahi virus aur chhoti cheezon ki photo leti hai.'),
    ('h3', 'Photocell aur uske upyog'),
    ('p', 'Dhara-napak photocell me ek photo-sensitiv satah (jaise caesium) hoti hai; roshni padne par dhara bahati hai. '
          'Iska upyog automatic door, TV remote, alarm, aur fire alarm me hota hai.'),
    ('tbl', ['Rashi', 'Sutra', 'Ikai / note'],
     [['Photon ki urja', 'E = h nu = hc/lambda', 'Joule ya eV me'],
      ['Karyaфalan', 'phi0 = h nu0', 'Har dhatu ka apna'],
      ['Einstein ka samikaran', 'h nu = phi0 + K_max', 'Electron ki max gati urja'],
      ['Nirvartan vibhav', 'e V0 = K_max', 'Experiment me naapa jaata hai'],
      ['de Broglie tarang', 'lambda = h/mv', 'Electron microscope']],
     [190, 190, 103]),
    ('sol', 'Ek dhatu ka karyafalan 2.0 eV hai. 3.0 eV ke photon se nikalne wale electron ki max gati urja aur nirvartan vibhav nikalo.',
            'K_max = 3.0 - 2.0 = 1.0 eV = 1.6 x 10^-19 J. Nirvartan vibhav V0 = K_max/e = 1.0 V. '
            'Chaaha jaaye to chaal v = root(2K/m) = 5.9 x 10^5 m/s.'),
    ('warn', 'eV ko J me badalna bhoolna sabse bada nuksaan karta hai - 1 eV = 1.6 x 10^-19 J. '
             'Aur "photon ki teevrata" se electron ki urja nahi badalti, ye board ka trap sawaal hai.'),
]

DEEP[(12, 'physics', 'ch12-atoms')] = [
    ('h2', '1. Rutherford ka alpha-kanika prayog'),
    ('p', 'Rutherford ne patli sona (gold) ki patti par alpha kanika (helium nucleus) daagi. Aashcharya ki baat: adhiktar kanika '
          'seedha nikal gayi, kuch thoda mud gayi aur bahut kam (lagbhag 1 in 20,000) wapas laut gayi. Iska matlab - atom ka '
          'poоra dhanatmak aavesh ek bahut chhote kendra (nucleus) me hai, jo atom ke aakaar se lagbhag 10^5 guna chhota hai.',
          'Isi se Rutherford ka nabhik model bana: electron nucleus ke chaaron or ghoomte hain, jaise sooraj ke chaaron taraf '
          'grah. Iski samasyā thi ki ghoomta hua electron urja chhodता rahega aur nucleus me gir jaayega - matlab atom '
          'sthir nahi hoga. Ye samasya Bohr ke model ne suljhai.'),
    ('h2', '2. Bohr ka model'),
    ('p', 'Bohr ne teen shartein rakhi: (i) electron sirf kuch nirdisht kakshaon (orbits) me hi ghoom sakta hai jinme uska '
          'aaghoorn (angular momentum) h/2 pi ka poorn gunak hota hai, (ii) in kakshaon me ghoomte samay wo urja nahi chhodta, '
          '(iii) jab electron ek kaksha se doosri me chhalang (jump) lagata hai to nirdisht urja ka photon nikalta ya sokha jaata hai.',
          'Hydrogen atom me nth kaksha ki trijya r_n = n^2 a0 aur urja E_n = -13.6/n^2 eV hoti hai. Isliye n = 1 ki urja '
          '-13.6 eV (aadharbhoot avastha), n = 2 par -3.4 eV, n = 3 par -1.51 eV. Jo urja kam (zyada rinatmak) hoti hai wo '
          'zyada bandhi hui avastha hai.',
          'Chhalang se nikalne wali roshni ki baarambarta nu = (E2 - E1)/h hoti hai. Isse spectrum me sirf kuch nirdisht '
          'rekhaayein banati hain - isliye hydrogen ka spectrum "rekha spectrum" kehlata hai, aur isi se Lyman, Balmer, '
          'Paschen series banti hain.'),
    ('tbl', ['Series', 'Chhalang kahan se', 'Kshetra'],
     [['Lyman', 'n = 2, 3... se n = 1', 'ParA-violet (UV)'],
      ['Balmer', 'n = 3, 4... se n = 2', 'Drishya (H-alpha laal)'],
      ['Paschen', 'n = 4, 5... se n = 3', 'Infra-red']],
     [150, 200, 133]),
    ('h2', '3. Hydrogen spectrum ka mahatva'),
    ('p', 'Hydrogen ka line spectrum atom ke andar urja ke nirdisht star (level) hone ka seedha pramaan hai. Isi se quantum '
          'siddhant (quantum theory) ka janm hua. Yahi baad me laser, LED aur atomic clock ki taraf le gaya.',
          'Board me aksar sawaal aata hai: "hydrogen atom ki aadharbhoot avastha me urja kyun rinatmak hai?" Iska answer: '
          'rinatmak chinh bandhan ko darshata hai - electron nucleus se bandha hua hai, aur use atom se alag karne ke liye '
          '13.6 eV urja deni padti hai.'),
    ('sol', 'Hydrogen atom me electron n = 3 se n = 2 par jaata hai. Photon ki urja aur baarambarta nikalo.',
            '(1) E3 = -13.6/9 = -1.51 eV, E2 = -13.6/4 = -3.4 eV. (2) deltaE = -1.51 - (-3.4) = 1.89 eV. '
            '(3) lambda = 1240/deltaE (eV nm) = 1240/1.89 = 656 nm (laal H-alpha rekha).'),
    ('note', 'Exam me "13.6 x (1/n1^2 - 1/n2^2)" ka sutra seedha lagao - eV nikalne ke baad 1240/deltaE se lambda '
             '(nm) mil jaata hai.'),
]

DEEP[(12, 'physics', 'ch13-nuclei')] = [
    ('h2', '1. Nucleus ka aakaar aur uske bhaag'),
    ('p', 'Nucleus me proton aur neutron (dono milkar nuklian kehte hain) hote hain. Iska vyas lagbhag 10^-15 m hota hai, '
          'aur nabhik trijya R = R0 A^(1/3) hoti hai, jahan A = mass sankhya (proton + neutron) aur R0 = 1.2 x 10^-15 m. '
          'Yani atom ki तरह nucleus ka aakaar bahut chhota hota hai.',
          'Nucleus ka ghanatva (density) lagbhag 2.3 x 10^17 kg/m^3 hota hai - ye paani se 10^14 guna zyada hai. Yahi kaaran '
          'hai ki neutron star ki ek chammach hi lakhs ton ki hoti hai.',
          'Nucleus me proton ek doosre ko dhakelte hain, phir bhi nucleus toota nahi - iska kaaran prabal nabhik bal '
          '(strong nuclear force) hai jo bahut kam doori tak lagta hai, par bahut prabal hota hai.'),
    ('h2', '2. Dravyaman kshati aur bandhan urja'),
    ('p', 'Nucleus ka asli dravyaman uske bhaag ke dravyaman ke yog se kam hota hai - ye antar delta m dravyaman kshati '
          '(mass defect) kehlata hai, aur urja ke rup me nikala hota hai: E = delta m c^2 (Einstein ka samikaran). Isi urja '
          'ko bandhan urja (binding energy) kehte hain.',
          'Per nuklian bandhan urja sabse zyada iron-56 (lagbhag 8.8 MeV per nuklian) me hoti hai. Isliye halke nucleus ko '
          'jodna (sanyojan) aur bhaari nucleus ko todna (vibhajan) dono se urja nikalta hai - yahi sooraj aur nuclear '
          'reactor dono ka raaz hai.'),
    ('h2', '3. Radio-aktivta (radioactivity)'),
    ('p', 'Jo nucleus sthir nahi hota wo apne aap urja chhodta hai - ise radio-aktivta kehte hain. Iske teen prakar hote hain:',
          'Alpha (alpha) kiran: 2 proton aur 2 neutron ka gunjaish (helium nucleus). Yah bahut bhaari hoti hai, kagaz se ruk '
          'jaati hai, par aavesh +2 hota hai. Z me 2 ki kami aur A me 4 ki kami hoti hai.',
          'Beta (beta) kiran: electron (ya positron). Kagaz se jaati hai par aluminium ki patti se ruk jaati hai. Isme '
          'neutron proton me badal jaata hai (ya ulta).',
          'Gamma (gamma) kiran: bina aavesh, bina dravyaman ka photon. Bahut bhedi hoti hai - lakdi, metal ki moti parat se rukti hai.'),
    ('p', 'Radio-aktiv kshati ka niyam: N = N0 e^(-lambda t). Aadha jeevan kal (half life) T = 0.693/lambda hota hai. '
          'Iska upyog: carbon dating (purani cheezon ki umar), cancer treatment (cobalt-60), aur bijli utpadan (uranium) me hota hai.',
          'Iyonic (ionising) kiran sharir ke DNA ko tod sakti hain - isliye X-ray ke samay lead apron pehnte hain aur '
          'radio-active padarth door se, sishе ke box me rakhe jaate hain.'),
    ('tbl', ['Vibhajan', 'Kya nikalta hai', 'Rukta hai', 'Fusion/Fission'],
     [['Alpha kshati', 'Helium nucleus (2p + 2n)', 'Kagaz', 'Bhaari nucleus'],
      ['Beta kshati', 'Electron ya positron', 'Aluminium patti', 'Nucleus me n/ p badlav'],
      ['Gamma vibhajan', 'High energy photon', 'Moti lead parat', 'Bhaari nucleus'],
      ['Sanyojan (fusion)', 'Halke nucleus milte hain', '-', 'Sooraj ki urja'],
      ['Vibhajan (fission)', 'Bhaari nucleus tootta hai', '-', 'Nuclear reactor']],
     [140, 180, 130, 123]),
    ('sol', 'Ek radio-active padarth ki half life 20 minute hai. 80 minute me kitna hissa bachega?',
            '80 minute = 4 half lives. N = N0 (1/2)^4 = N0/16 - matlab 1/16 hissa bachega (6.25%).'),
    ('warn', 'Alpha aur beta kiran ke aavesh/chinh yaad rakho: alpha +2, beta -1 (positron +1), gamma 0. '
             'Sankhya badalne ki galti yahin hoti hai - alpha me Z - 2, A - 4.'),
]

DEEP[(12, 'physics', 'ch14-semiconductors')] = [
    ('h2', '1. Chalak, vishistk aur ardchalak'),
    ('p', 'Chalak (conductor) me bahut saare mukta electron hote hain, isliye ye vidyut aasani se bahaate hain (copper, aluminium). '
          'Vishistk (insulator) me electron bandhe hue hote hain (kaanch, rabar).',
          'Ardchalak (semiconductor) ka pratirodh in dono ke beech hota hai - jaise silicon aur germanium. Iska khaas gun yah '
          'hai ki taapman badhne par iska pratirodh kam hota hai (metal ka ulta), aur doping se ye bahut control ho jaata hai. '
          'Isi gun ke kaaran aaj ka poora electronics, computer aur mobile bana hai.',
          'Silicon ki bahari kaksha me 4 electron hote hain. Crystal me har atom apne padosi se 4 bandh banata hai. '
          'Prabal bandhan ke kaaran kamre ke taapman par bahut kam electron swatantr hote hain - isliye shuddh silicon me '
          'dhara bahut kam hoti hai.'),
    ('h2', '2. Doping se p-n junction'),
    ('p', 'Shuddh (intrinsic) ardchalak me thodi ashuddhi milane ko doping kehte hain:',
          'n-prakar (n-type): paanch-valance wala atom (phosphorus, arsenic) milao - ek extra electron bahut dheela bandha hota '
          'hai, isliye electron bahav badhta hai. Yahan majority aavesh-vahak electron hain (aavesh carrier negative).',
          'p-prakar (p-type): teen-valance wala atom (boron, aluminium) milao - ek jagah khali bach jaati hai jise chhed '
          '(hole) kehte hain. Hole dhanatmak aavesh ki tarah kaam karta hai aur ye majority carrier ban jaata hai.',
          'Jab p aur n ko joda jaata hai to unke beech ek junction banta hai aur ek avrodhan (depletion region) banta hai '
          'jisme koi mukta aavesh nahi hota. Isi ke aar-paar ka vibhav bina dhara ke 0.7 V (silicon) hota hai - ise barrier '
          'potential kehte hain.'),
    ('h2', '3. Diode aur uske prayog'),
    ('p', 'Diode me dhara sirf ek hi disha me bah sakti hai: p se n. Forward bias me barrier kam ho jaata hai aur dhara tezi se '
          'badhti hai (exponential); reverse bias me barrier badhta hai aur bas chhoti si leakage dhara rehti hai.',
          'Reverse bias me bahut zyada voltage par dhara achanak badh jaati hai - ise bhangaavi (breakdown) kehte hain. Isi gun '
          'ka upyog Zener diode me hota hai, jo voltage ko sthir (regulate) rakhta hai - power supply aur charger me lagta hai.',
          'Diode ke prayog: rectify (AC ko DC banana - half wave aur full wave), LED (roshni), solar cell (roshni se bijli), '
          'aur photodiode (roshni naapna).'),
    ('h3', 'Rectifier aur LED'),
    ('p', 'Half-wave rectifier ek diode se ek aadha cycle guzarta hai - output pulsating DC hota hai. Full-wave rectifier me do ya '
          'chaar diode (bridge) saare cycle guzarte hain, isliye output behtar hota hai. Uske baad filter (capacitor) lagaya '
          'jaata hai jisse dhara chikni (smooth) ho jaati hai.',
          'LED me forward bias me electron aur hole milte hain aur urja photon ke roop me nikalta hai. Colour band gap par '
          'nirbhar karta hai: GaAs (infra-red), GaAsP (laal-peela), GaN (neela-safed) - isliye LED bulb ki rangai alag hoti hai.'),
    ('tbl', ['Upakaran', 'Bias / kaam', 'Upyog'],
     [['Diode', 'Forward: dhara, Reverse: ruk jaati hai', 'Rectifier, switch'],
      ['Zener diode', 'Reverse breakdown me sthir voltage', 'Voltage regulator'],
      ['LED', 'Forward bias me roshni', 'Bulb, indicator, display'],
      ['Solar cell', 'Roshni -> vidyut', 'Solar panel, calculator'],
      ['Transistor', 'Jaise switch ya amplifier', 'Computer chip, radio']],
     [130, 210, 133]),
    ('sol', 'Ek silicon diode ka barrier potential 0.7 V hai. 5 V ki supply aur 100 ohm pratirodh ke saath forward bias me dhara nikalo.',
            'Net voltage = 5 - 0.7 = 4.3 V. I = V/R = 4.3/100 = 43 mA.'),
    ('note', 'Board me "transistor amplifier ki tarah kaise kaam karta hai?" ka chhota answer: base me chhoti dhara badalne se '
             'collector ki badi dhara usi anupat me badalti hai - yahi vriddhi (amplification) hai.'),
]

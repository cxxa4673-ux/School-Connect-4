#!/usr/bin/env python3
"""
deepen/class12_physics.py — textbook-depth packs for Class 12 Physics.

Every pack carries the explanation a board student actually needs: the meaning
behind each formula, the derivation in steps, solved examples, and the points
examiners look for.  The chapter's own generated text stays; this content is
inserted right after it, before the end-of-chapter material.
"""

PACKS = {

    # ------------------------------------------------------------------ ch01
    'ch01-charges-fields': {
        'explain': [
            'Aavesh (charge) kisi vastu ka woh gun hai jo usse vidyut bal anubhav karata hai. '
            'Do aavesh ek doosre par bal lagate hain - ise vidyut bal kaha jaata hai. Aavesh '
            'vikarsh (repulsion) ke roop me sabse aasaani se pehchana jaata hai, kyunki vikarsh '
            'sirf samaan aaveshon me hota hai; aakarshan (attraction) samaan aavesh aur vipreet '
            'aavesh - dono me ho sakta hai.',

            'Aavesh ke mool gun: (i) Aavesh ke do hi prakar hain - dhanatmak aur rinatmak; '
            'samaan prakar ke aavesh vikarsh karte hain, vipreet prakar ke aakarshit karte hain. '
            '(ii) Aavesh sanyojya (additive) hai - kisi vastu ka kul aavesh uske sabhi aaveshon '
            'ka alag-beej yog (algebraic sum) hota hai. (iii) Aavesh sanrakshit (conserved) hai '
            '- kisi band sistam ka kul aavesh nahi badalta. (iv) Aavesh kwanit hai - q = ne, '
            'jahan e = 1.6 x 10^-19 C aur n ek poornaank hai. Isliye 10^-19 C se chhota aavesh '
            'kabhi nahi milta; 1 C aavesh me lagbhag 6.25 x 10^18 electron hote hain.',

            'Coulomb ka niyam batata hai ki do bindu aaveshon ke beech ka bal unke gunaafal ke '
            'samanupati aur unke beech ki doori ke varg ke vyutkram-anupati hota hai: '
            'F = (1/4*pi*epsilon0) * (q1 q2 / r^2). Yahan epsilon0 = 8.854 x 10^-12 C^2/N m^2 '
            'khali jagah ki vidyutshilta (permittivity) hai. Kisi anya madhyam me bal '
            'F_medium = F_vacuum / K ho jaata hai, jahan K us madhyam ka paravidyutank '
            '(dielectric constant) hai. Isi liye paani me aaveshon ke beech ka bal hawa ke '
            'mukable 80 guna kam ho jaata hai - isi kaaran ionic yaugik paani me tutkar '
            'aayan ban jaate hain.',

            'Bal ek saadish (vector) hai. Isliye Coulomb ke niyam ko saadish roop me likhkar '
            'disha ka dhyan rakhna zaroori hai: ek-jaise aaveshon me bal kendra-rekha ke anudish '
            'bahar ki taraf (vikarsh), vipreet aaveshon me andar ki taraf (aakarshan) hota hai. '
            'Agar do se zyada aavesh hon, to kisi ek aavesh par lagne wala kul bal baaki sabhi '
            'aaveshon se lagne wale balon ka saadish yog hota hai - ise adhyaropan ka siddhant '
            '(principle of superposition) kehte hain. Isi siddhant ki wajah se hum aaveshon ke '
            'bade samooh ka kshetr nikal paate hain.',

            'Kshetr (field) ka vichaar: aavesh chaaron taraf vidyut kshetr banata hai, aur isi '
            'kshetr ke kaaran koi doosra aavesh bal anubhav karta hai. Kshetr ki taakat ko '
            'vidyut kshetr ki teevrata E se vyakt karte hain: E = F/q0 (parikshan aavesh q0 par '
            'lagne wala bal bata kar). E ki ikai N/C ya V/m hoti hai. Bindu aavesh q ke liye '
            'E = k q / r^2; kshetr ki disha dhanatmak aavesh se bahar ki taraf hoti hai.',

            'Kshetr rekhaayein kshetr ko sabse aasani se dikhati hain. Inke niyam yaad rakho: '
            '(i) kshetr rekha dhanatmak aavesh se nikal kar rinatmak aavesh par khatam hoti hai '
            '(ya anant tak / anant se aati hai), (ii) do kshetr rekhaayein kabhi ek doosre ko '
            'nahi kaatti - warna ek hi bindu par kshetr ki do dishaayein ho jaayengi, jo asambhav '
            'hai, (iii) rekhaayein tanav (tension) ki tarah vyavahar karti hain - ek doosre ko '
            'samaanantar rakhti hain, (iv) jahan rekhaayein ghani hoti hain wahan kshetr tez '
            'hota hai.',

            'Do bindu aaveshon ke beech lagne wale bal ka asar unke beech rakhi kisi teesri '
            'vastu se nahi badalta (agar wo vastu khud aaveshit na ho). Isi liye ek aaveshit '
            'chhadi ko dhaatu ke bartan me rakhkar uske bahari pind se aavesh nikal jaata hai. '
            'Yeh vidyut parikshan (electrostatic shielding) ka mool hai - isi kaaran car ya '
            'hawai jahaz me chingari nahi banti aur ek dhaatu ke pinjre ke andar baithe vyakti '
            'bijli ke discharge se surakshit rehta hai.',

            'Dvi-dhruv (dipole) do barabar aur vipreet aaveshon ka yugm hai jo 2a doori par ho. '
            'Iska aavesh-kshan (dipole moment) p = q x 2a hota hai, disha rinatmak se dhanatmak '
            'aavesh ki taraf. Dvi-dhruv ke kaaran kshetr: akishiye rekha par E = 2kp/r^3 '
            '(bahar ki taraf), nabhilamb samdwi-bhaajak par E = kp/r^3. Dhyan do ki dono '
            'sthiti me E, r^2 ke nahi, r^3 ke vyutkram-anupati hai, aur r ke badhne par '
            'dvi-dhruv ka kshetr bindu aavesh ke kshetr se bahut tezi se kam hota hai.',

            'Ek samaan vidyut kshetr me rakhe dvi-dhruv par ek bal-yugm (torque) lagta hai: '
            'tau = p x E, jiska parimaan tau = pE sin theta. Isi kaaran dvi-dhruv kshetr ki '
            'disha me mud jaata hai. Dvi-dhruv ki sthitij urja U = -p . E = -pE cos theta hoti '
            'hai; theta = 0 par urja nyoontam (sthayi santulan) aur theta = 180 par urja '
            'adhikatam (asthayi santulan) hoti hai.',

            'Gauss ka niyam calculus ka shortcut hai: kisi band pusht (surface) se guzarne wala '
            'kul vidyut fluks us pusht ke andar band kul aavesh ka 1/epsilon0 guna hota hai, '
            'phi = oint E . dA = q_enclosed / epsilon0. Iska sabse bada laabh samamit '
            '(symmetry) wale prashnon me hai - lambe taar, anant chadar (sheet), gola (sphere) '
            'ke kshetr bina bhaari integral ke nikal aate hain. Gauss ka niyam Coulomb ke niyam '
            'se nikalta hai, isliye dono ek hi bhautiki batate hain.',

            'Gauss ke niyam ke teen maanak parinam yaad rakho: (i) anant lamba, ek samaan '
            'aaveshit taar (line charge density lambda) ke liye E = lambda / (2 pi epsilon0 r), '
            'taar se door ki disha me; (ii) anant aaveshit chadar (surface charge density sigma) '
            'ke liye E = sigma / (2 epsilon0), chadar ke dono taraf aur doori par nirbhar nahi; '
            '(iii) ek samaan aaveshit patli khol (spherical shell, aavesh q) ke liye khol ke '
            'bahar E = k q / r^2, khol ke andar E = 0. Yaani ek uniform aaveshit khol apne '
            'andar koi kshetr nahi banati - yahi dhaatu ke pinjre ka raaz hai.',
        ],

        'examples': [
            {
                'title': 'Hal kiya hua prashn 1 - bal ka parimaan',
                'q': 'Do bindu aavesh +2 microC aur -3 microC hawa me 30 cm door rakhe hain. '
                     'Unke beech lagne wale bal ka parimaan aur prakar likho. '
                     '(k = 9 x 10^9 N m^2/C^2)',
                'steps': [
                    ['Diya hai:', 'q1 = 2 x 10^-6 C, q2 = -3 x 10^-6 C, r = 0.30 m'],
                    ['Sutra:', 'F = k |q1 q2| / r^2'],
                    ['Rakhne par:', 'F = 9 x 10^9 x (2 x 10^-6 x 3 x 10^-6) / (0.30)^2'],
                    ['Hisab:', 'F = 9 x 10^9 x 6 x 10^-12 / 0.09 = 0.6 N'],
                ],
                'answer': 'F = 0.6 N, aakarshan (attraction) - kyunki aavesh vipreet hain.',
            },
            {
                'title': 'Hal kiya hua prashn 2 - kshetr ki teevrata',
                'q': '4 x 10^-7 C ka aavesh kisi bindu par 2 x 10^4 N/C kshetr banata hai. '
                     'Us bindu ki aavesh se doori nikaalo.',
                'steps': [
                    ['Sutra:', 'E = k q / r^2, isliye r = sqrt(k q / E)'],
                    ['Rakhne par:', 'r = sqrt(9 x 10^9 x 4 x 10^-7 / 2 x 10^4)'],
                    ['Hisab:', 'r = sqrt(1.8 x 10^-1) = 0.42 m'],
                ],
                'answer': 'r = 0.42 m (lagbhag 42 cm).',
            },
        ],

        'table': (
            ('Rashi', 'Sutra', 'Yaad rakhne ki baat'),
            [
                ['Coulomb bal', 'F = k q1 q2 / r^2', 'r^2 par nirbhar; disha kendra-rekha par'],
                ['Vidyut kshetr (bindu aavesh)', 'E = k q / r^2', 'Dhanatmak aavesh se bahar ki disha'],
                ['Dvi-dhruv kshan', 'p = q x 2a', 'Disha rinatmak se dhanatmak aavesh'],
                ['Dvi-dhruv par bal-yugm', 'tau = p E sin theta', 'theta = 0 par tau = 0'],
                ['Gauss ka niyam', 'phi = q / epsilon0', 'Sirf samamit sthiti me kaam aata hai'],
                ['Lamba taar ka kshetr', 'E = lambda / (2 pi epsilon0 r)', 'r ke vyutkram-anupati'],
                ['Aaveshit chadar', 'E = sigma / (2 epsilon0)', 'Doori par nirbhar nahi'],
            ]
        ),

        'bullets': ('Yahan galti hoti hai', [
            'Kwanitikaran (q = ne) ko bhoole kar aavesh ke da-samak (decimal) maan likh dena '
            '- board me 2 x 10^-6 C likhna sahi hai, par 2 x 10^-19 C likhna galat hai.',
            'Bal ka parimaan nikaalne me aaveshon ke chinh (sign) lagana - sutra me |q1 q2| '
            'lagta hai, chinh sirf bal ka prakar batane ke liye hai.',
            'Kshetr rekhaayein kaatti hui banana - do kshetr rekhaayein kabhi cross nahi karti.',
            'Gauss ka niyam wahan laga dena jahan samamit nahi hai; us sthiti me integral '
            'karna padta hai ya superposition ka istemaal hota hai.',
            'Dvi-dhruv ke kshetr me r^2 ke bajay r^3 likhna bhool jaana.',
            'Ikai (unit) na likhna - N/C aur N m^2/C^2 alag-alag cheezein hain.',
        ]),

        'activity': 'Ek baalon wala gubbaara lo, use oon (wool) ke kapde se ragdo aur deewar par '
                    'chipka do. Ab gubbaare ka kshetr deewar ke aavesh ke saath kaise vyavahar '
                    'karta hai? Ek kagaz ke tukde uske paas la jaao aur dekho ki gubbaara kabhi '
                    'aakarshit karta hai, kabhi vikarshit. Apne nirikshan likho aur samjhao ki '
                    'aakarshan aur vikarsh dono ek hi samay par kaise dikh sakte hain.',

        'board_tips': [
            'Board me Coulomb ke niyam ka saadish roop aur Gauss ke niyam ka kathan - dono '
            'yaad rakho; assertion-reason me inhi par prashn aate hain.',
            'Numerical me pehle sabhi raashiyon ko SI ikai me badlo (microC -> 10^-6 C, cm -> m). '
            'Aadhe ank isi baat ke milte hain.',
            'Gauss ke niyam ke teen maanak parinam (lamba taar, chadar, khol) likhkar unke '
            'aadhar par 3-5 ank ke prashn aate hain; diagram ke saath likho to aur achha.',
        ],
    },

    # ------------------------------------------------------------------ ch02
    'ch02-potential-capacitance': {
        'explain': [
            'Vidyut vibhav (potential) kshetr ka woh gun hai jo batata hai ki ek ikai dhanatmak '
            'aavesh ko kisi bindu tak laane me kitna kaam karna padega. Do bindu aaveshon ke '
            'beech vibhavantar V = W/q hota hai, aur vaidyut vibhavantar ki ikai volt (V) hai: '
            '1 volt = 1 joule/coulomb. Vibhav ek adish (scalar) raashi hai - isliye kaam karna '
            'bahut aasan ho jaata hai, sirf sankhya jodni hoti hai.',

            'Bindu aavesh q ke kaaran vibhav V = k q / r hota hai. Dhanatmak aavesh ke paas '
            'vibhav dhanatmak aur rinatmak aavesh ke paas rinatmak hota hai; anant par vibhav '
            'shoonya maan liya jaata hai. Aavesh ke samooh ke kaaran vibhav us sabhi aaveshon ke '
            'vibhavon ka alag-beej yog hota hai (superposition) - isi liye pehle vibhav nikaalo, '
            'phir usse kshetr nikalna zyada aasan padta hai.',

            'Kshetr aur vibhav ka rishta: E = -dV/dr. Yaani kshetr vibhav ke ghataane ki disha '
            'me hota hai, aur kshetr ki teevrata vibhav-prishth ke lambvat (perpendicular) hoti '
            'hai. Ek hi vibhav-prishth ke kisi bhi do bindu ke beech vibhavantar shoonya hota '
            'hai, isliye us prishth ke saath aavesh ghumane me koi kaam nahi hota. Kheenchne '
            'wala niyam bhi isi se nikalta hai: E = -dV/dr ka matlab hai - jahan vibhav sabse '
            'tezi se gira raha hai, wahan kshetr sabse tez hai.',

            'Sthitij urja (potential energy): do aaveshon ke ek yugm ki urja U = k q1 q2 / r '
            'hoti hai. Samaan aaveshon me ise dhanatmak milta hai (unhe paas laane me kaam '
            'karna padta hai), vipreet aaveshon me rinatmak. Kai aaveshon ke sistam ke liye '
            'sabhi yugmon ki urja jodni padti hai. Yehi urja aavesh ke sanrakshan ke vichaar se '
            'jud jaati hai.',

            'Chalak (conductor) ke andar vidyut kshetr shoonya hota hai - kyunki uske free '
            'electron apne aap ko aise jama kar lete hain ki andar kshetr khatam ho jaaye. Isi '
            'kaaran chalak ke andar har jagah vibhav samaan hota hai (chalak ek samvibhavi '
            'prishth hai), aur koi bhi alag aavesh chalak ki bahari saath (surface) par jama '
            'hota hai. Bahari saath ke paas E = sigma / epsilon0 hota hai aur saath ke theek '
            'bahar kshetr saath ke lambvat hota hai.',

            'Yadi ek alag chalak ke andar ek gofa (cavity) ho, to gofa ke andar kshetr shoonya '
            'rehta hai (isliye electric equipment ko dhaatu ke khol me rakhte hain). Bahari '
            'aavesh chahe kitna bhi bada ho, gofa ke andar ke upkaran surakshit rehte hain - '
            'ise hi vidyut parikshan kehte hain.',

            'Dhara-asankran (capacitance) batata hai ki koi sistam kitna aavesh sambhaal sakta '
            'hai: C = Q/V. Iski ikai farad (F) hai; vyavahar me microfarad (10^-6 F) aur '
            'picofarad (10^-12 F) chhote capacitor ke liye istemaal hote hain. Ek samtal '
            'samaanantar plate capacitor ke liye C = epsilon0 A / d (hawa/vacuum me) aur K '
            'paravidyutank wale madhyam me C = K epsilon0 A / d. Yaani plate ka kshetrafal '
            'badhao ya doori kam karo - dhara-asankran badh jaata hai.',

            'Dhara-asankran me dielectric (kuchalank) ki bhumika: dielectric ke andar aaveshit '
            'kan bahar kshetr ki disha me thoda khisak jaate hain aur poorvgrahan (polarisation) '
            'ban jaata hai. Isse andar ka kshetr kam ho jaata hai, isliye ek hi aavesh par '
            'vibhav antar kam lagta hai - yaani dhara-asankran K guna badh jaata hai. Isi '
            'kaaran capacitor me mica, kerosene ya kagaz ki parat dali jaati hai.',

            'Sanyojan (combination): sreni (series) me har capacitor par aavesh ek hi hota hai '
            'aur vibhav bant jaata hai - 1/C = 1/C1 + 1/C2 + ... ; samantar (parallel) me vibhav '
            'ek hi hota hai aur aavesh bant jaata hai - C = C1 + C2 + ... Sreni me saman '
            'dhara-asankran chhota ho jaata hai, samantar me bada. Ye niyam pratirodh ke theek '
            'ulta hai - yaad rakhne ka aasan tarika.',

            'Charged capacitor me bhandha urja U = (1/2) C V^2 = (1/2) QV = Q^2 / 2C hoti hai. '
            'Yeh urja plate ke beech ke kshetr me hi jama hoti hai. Kshetr ki prati ikai aayatan '
            'me bhandha urja ko urja ghanatva (energy density) kehte hain: u = (1/2) epsilon0 '
            'E^2. Yahi vichaar aage vidyut-chumbbakiya tarangon aur prakash ke vichaar me kaam '
            'aata hai.',
        ],

        'examples': [
            {
                'title': 'Hal kiya hua prashn 1 - sreni aur samantar',
                'q': '3 microF aur 6 microF ke do capacitor (a) sreni me aur (b) samantar me '
                     'jode gaye hain. Dono sthiti me tulaya dhara-asankran nikaalo.',
                'steps': [
                    ['Sreni:', '1/C = 1/3 + 1/6 = 1/2, isliye C = 2 microF'],
                    ['Samantar:', 'C = 3 + 6 = 9 microF'],
                ],
                'answer': 'Sreni me 2 microF, samantar me 9 microF.',
            },
            {
                'title': 'Hal kiya hua prashn 2 - plate capacitor',
                'q': 'Ek samtal capacitor ki plate ka kshetrafal 0.02 m^2 aur unke beech ki doori '
                     '1 mm hai. Khali jagah me iski dhara-asankran nikaalo.',
                'steps': [
                    ['Sutra:', 'C = epsilon0 A / d'],
                    ['Rakhne par:', 'C = 8.85 x 10^-12 x 0.02 / 0.001'],
                    ['Hisab:', 'C = 1.77 x 10^-10 F'],
                ],
                'answer': 'C ~ 177 pF.',
            },
        ],

        'table': (
            ('Rashi', 'Sutra', 'Dhyan rakhne ki baat'),
            [
                ['Bindu aavesh ka vibhav', 'V = k q / r', 'Adish raashi - chinh ke saath jodo'],
                ['Kshetr aur vibhav', 'E = -dV/dr', 'E vibhav-prishth ke lambvat hota hai'],
                ['Yugm ki urja', 'U = k q1 q2 / r', 'Samaan aaveshon me dhanatmak'],
                ['Plate capacitor', 'C = epsilon0 A / d', 'A kshetrafal, d doori'],
                ['Dielectric ke saath', 'C = K epsilon0 A / d', 'K paravidyutank'],
                ['Samantar sanyojan', 'C = C1 + C2 + ...', 'Vibhav ek hi rehta hai'],
                ['Sreni sanyojan', '1/C = 1/C1 + 1/C2 + ...', 'Aavesh ek hi rehta hai'],
                ['Bhandhi urja', 'U = (1/2) C V^2', 'Prashn me V ya Q - jo diya ho wahi lagao'],
            ]
        ),

        'bullets': ('Yahan galti hoti hai', [
            'Sreni aur samantar ke sutra ulte laga dena - yaad rakho, capacitor me sreni ka '
            'niyam pratirodh ke samantar jaisa hota hai.',
            'Vibhav ko saadish maan lena: vibhav adish hai, isliye do aaveshon ke beech ke '
            'bindu par dono vibhav sirf jodne hain (disha ka sawal nahi).',
            'Chalak ke andar kshetr shoonya hai, par vibhav shoonya nahi - yeh assertion-reason '
            'ka pyaara prashn hai.',
            'Urja ke sutra me V aur Q ko mila dena; pehle dekho ki prashn me kya diya hai.',
            'Dielectric lagane par aavesh wahi rehta hai par vibhav kam ho jaata hai - dono ko '
            'ek jaise badalna galat hai.',
        ]),

        'board_tips': [
            'Vibhavantar ki paribhasha likhte waqt "ikai dhanatmak aavesh ko anant se us bindu '
            'tak laane me kiya gaya kaam" likho - bas "kaam" likhne par aadha ank kat jaata hai.',
            'Capacitor ke sanyojan ka numerical aksar 3 ank ka hota hai: pehle sreni/samantar '
            'pahchano, phir aavesh ya vibhav nikaalo, ant me urja poochhi jaaye to U = Q^2/2C.',
            'Chalak ke gun (andar E = 0, vibhav samaan, aavesh bahari saath par) - teen points '
            'me likho; case study me inhi par aadharit prashn aate hain.',
        ],
    },
}

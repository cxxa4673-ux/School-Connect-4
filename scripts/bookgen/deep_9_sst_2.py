#!/usr/bin/env python3
"""
deep_9_sst_2.py - Class 9 Social Science, chapters 7-11.

Elections, The Problem of Choice, The Price Puzzle, Oceans and Life,
Life on Earth. Full textbook depth, Hinglish style.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 7: Elections
# --------------------------------------------------------------------------
DEEP[(9, 'sst', 'ch07-elections')] = [
    ('h2', '1. Chunav kya hai aur kitne tarah ke hote hain'),
    ('p', 'Chunav (election) woh vyavastha hai jisme janta apne pratinidhi chunti hai - yeh '
          'loktantra ka sabse bada hathiyaar hai. Bharat me chunav kai star par hote hain: Lok '
          'Sabha (sansad), Vidhan Sabha (rajya), aur Panchayat-Nagar-palika (sthanik). Lok '
          'Sabha, Vidhan Sabha aur Panchayat ke chunav pratyakch (direct) hote hain - yani '
          'janta seedha vote deti hai. Rajya Sabha aur Rashtrapati ka chunav apratyakch hota '
          'hai - yani chune hue pratinidhi (vidhayak/MP) milkar chunte hain. Chunav ka asli '
          'maksad sirf jeetna nahi hota - chunav se sarkar badalti hai, aur log apna '
          'asantosh bina hinsa ke batate hain; isliye kaha jaata hai ki chunav loktantra ka '
          '"shanti se badlav" ka tarika hai.'),
    ('tbl', ['Chunav', 'Kaun chunta hai', 'Kaun chune jaate hain', 'Kya hote hain'],
     [['Lok Sabha', 'Sabhi matdata', 'Sansad (MP)', 'Pratyakch (direct)'],
      ['Vidhan Sabha', 'Rajya ke matdata', 'Vidhayak (MLA)', 'Pratyakch'],
      ['Panchayat', 'Gaon ke matdata', 'Sarpanch aur sadasya', 'Pratyakch'],
      ['Rajya Sabha', 'Vidhayak', 'Sansad (MP)', 'Apratyakch'],
      ['Rashtrapati', 'Chune hue pratinidhi', 'Rashtrapati', 'Apratyakch']]),
    ('h2', '2. Nirvachan aayog aur chunav ke charan'),
    ('p', 'Bharat me chunav ka sanchalan Nirvachan aayog (Election Commission) karta hai - '
          'mukhya nirvachan aayukt ke netritva me; yeh ek swatantra sanstha hai jo kisi party '
          'ke niche nahi chalti. Chunav ka pura rasta chaar-chhah charnon me chalta hai: (1) '
          'matdata suchi banana aur voter card dena; (2) naamnkan (nomination) aur symboll alot; '
          '(3) prachar aur rallies; (4) matdan (18 saal se upar sab), EVM aur VVPAT se voting, '
          'counting aur nateeja elaan. Chunav ki ghoshna hone ke saath hi aachar sanhita (model '
          'code of conduct) lagu ho jaati hai - sarkar naye bade kaam ya khazane se faayde '
          'ka elaan nahi kar sakti, taaki jeetne wale ko fair play mile.'),
    ('tbl', ['Ilaaka', 'Matdan ka tarika', 'Khaas'],
     [['Nirwachan kshetra', 'Ek kshetra se ek pratinidhi', 'Delimitation se seema tay'],
      ['Matdan kendra', 'EVM se vote, VVPAT se jaanch', 'Gupt matdan (secret)'],
      ['Chunav ka saal', '18 saal ki umar', 'NOTA ka vikalp'],
      ['Nirvachan aayog', 'Sanchalan aur nigrani', 'Aachar sanhita lagu']]),
    ('h2', '3. Chunav ki chunautiyaan aur nagrik ka kaam'),
    ('p', 'Chunav ki bade challenge hain: paisa-shakti (mehnga prachar aur vote kharidna), '
          'jhuthe vaade (promises jo poore na ho sakein), jati-dharm ke naam par bhaajpa, aur '
          'galat suchna (fake news aur social media par jhuthi khabar). In sab par nigrani ka '
          'kaam sirf aayog ka nahi - nagrik, media aur vibhinn dalon ka bhi hai. Ek achhe '
          'nagrik ke liye: apna naam matdata suchi me check karo, theek se jaankari lo, khare '
          'umeedwaar ka kaam dekho, vote kho daalo, aur chune gaye pratinidhi se hisaab maango. '
          'Vote dena sirf haq nahi, zimmedari bhi hi hai - ek vote se sarkar, nayi niti aur '
          'poore desh ka bhavishya badal sakta hai.'),
    ('eg', 'Sawaal: Ek gaon me 2000 matdata hain; 1200 ne vote daala, 700 ne candidate A ko '
           'aur 500 ne B ko. Chunav ka nateeja batao aur "kya A jeeta"?',
     '(1) Kul matdata 2000, vote dala 1200 - matdan ka anupat = 1200/2000 = 60%. (2) A ko 700 '
     'vote, B ko 500. (3) Bahumat (majority) ka matlab aadhe se zyada - 1200/2 = 600; isliye A '
     '600 se zyada pa kar jeeta. (4) Nateeja: A 700 vote se vijayi, B 500 vote se haara. (5) '
     'Jaanch: 700 + 500 = 1200 - koi vote wapas nahi hua; 800 log ne vote nahi dala, isliye '
     'lagta hai ki "pura gaon A ke saath" nahi kaha ja sakta - 40% matdata chup rahe.'),
    ('sol', 'Sawaal: Ek school me kal ki "principal for a day" ka chunav hai. Chunav ke paanch '
            'kadam likho aur ek nagrik-niti banao.',
     '(1) Matdata suchi: sabhi classes ke bachche, ek vyakti ek vote. (2) Naamnkan: do din, '
     'kharch ki seema tay (poster sirf recycled kagaz par). (3) Prachar: ek din ka bhaashan aur '
     'sawaal-jawab, jhuthe vaade par ank katega. (4) Matdan: gupt ballot aur apne-apne class me '
     'booth; counting do teacher ke saamne. (5) Jawabdehi: chuna gaya bachcha mahine me ek '
     'baarta dega. Niti: jhuthe vaade, paisa ya haddi (influence) par rok - yahi aachar '
     'sanhita ka chhota roop hai.'),
    ('warn', 'Galti: "sirf vote dene wala din chunav hai" samajhna - matdata suchi, nomination '
             'aur prachar bhi chunav ka hissa hain. Aachar sanhita ko sirf "party wali baat" '
             'samajhna bhi galti hai - yeh sarkari kaam par rok lagata hai. Aur sabse badi '
             'galti: yeh maanna ki ek vote se kuch nahi hota - bahut chunav bahut kam antar se '
             'harte hain, isliye har vote mayne rakhta hai.'),
    ('note', 'Yaad rakho: pratyakch = janta khud vote kare (Lok Sabha, Vidhan Sabha, Panchayat); '
          'apratyakch = pratinidhi vote karein (Rajya Sabha, Rashtrapati). EVM = Electronic '
          'Voting Machine; VVPAT = vote parchi jo 7 second dikhti hai; NOTA = "in me se koi '
          'nahi" ka option.'),
    ('quiz', 'Rajya Sabha ka chunav pratyakch hai ya apratyakch?',
     'Apratyakch - vidhayak milkar chunte hain.'),
    ('quiz', 'Aachar sanhita kab lagu hoti hai?',
     'Chunav ki ghoshna hote hi - nateeja aane tak.'),
    ('try', 'Mera matdata card banane ka plan', 'Apne ghar ke ek bade vyakti ke saath matdata '
            'suchi check karne ka plan banao: kaun sa form (Form 6), kahan jama karna hai, '
            'aur online/offline kaun sa option aasan hai? Ek chhota "voter guide" banao jisme '
            '5 point likho - suchi, jaankari, vote ka din, EVM/VVPAT aur NOTA.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Chunav kya hai?',
         'Woh tarika jisse janta apne pratinidhi chunti hai - loktantra ka mukhya hathiyaar.'),
        ('Nirvachan aayog ka mukhya kaam kya hai?',
         'Chunav ka swatantra sanchalan, nigrani aur nateeja tay karna.'),
        ('Chunav ke char charan likho.',
         'Matdata suchi, naamnkan, prachar, matdan aur ginti-elaan.'),
        ('Matdan ki umar kitni hai? EVM aur VVPAT kya hai?',
         '18 saal; EVM machine se vote, VVPAT parchi se jaanch.'),
        ('NOTA ka matlab?',
         '"None of the above" - inme se koi nahi.'),
        ('Chunav ki do chunautiyaan likho.',
         'Paisa-shakti aur jhuthe vaade (ya jati-dharm ka istemal, fake news).'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Nirwachan kshetra aur delimitation kya hai?',
         'Chunav ka ilaaka; delimitation se uski seema tay hoti hai.'),
        ('Gupt matdan kyun zaroori hai?',
         'Taaki koi dar ya dabav ke bina apni marzi se vote de sake.'),
        ('Ek vote ke mahatva par do line likho.',
         'Kam antar se jeet-haar hoti hai; ek vote sarkar aur niti badal sakta hai.'),
        ('Pratyakch aur apratyakch chunav ka ek-ek udaharan.',
         'Pratyakch: Lok Sabha; apratyakch: Rashtrapati.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 8: The Problem of Choice
# --------------------------------------------------------------------------
DEEP[(9, 'sst', 'ch08-problem-of-choice')] = [
    ('h2', '1. Arthashastra aur simit sadhan (scarcity)'),
    ('p', 'Arthashastra (economics) wo vishay hai jo batata hai ki log simit sadhanon se apni '
          'asimit zarooratein kaise poori karte hain. Hamari zarooratein bahut hain - khana, '
          'kapda, ghar, shiksha, mobile, ghumna - par paisa, samay, zameen aur mehnat simit '
          'hain. Isi simitata (scarcity) ki wajah se chunav karna padta hai: agar sab kuchh '
          'muft aur be-ant ho, to arthashastra ki zaroorat hi na ho. Simit sadhanon ke do '
          'khaas roop: praakritik sadhan (zameen, paani, khanij, urja) aur manav sadhan '
          '(shram, hunar, samay, punji). Chunav karte waqt har vyakti - ghar, dukaan, sarkar - '
          'yeh poochhta hai: mere paas jitna hai, usme se sabse zaroori cheez kaun si hai?'),
    ('tbl', ['Zaroorat', 'Simit sadhan', 'Chunav ka sawaal'],
     [['Khana', 'Zameen, paani, samay', 'Kaun si fasal boyein?'],
      ['Padhaai', 'Paisa, school, samay', 'School fees ya kitab?'],
      ['Safar', 'Paisa, fuel, samay', 'Bus ya cycle?'],
      ['Swasthya', 'Dawa, doctor, paisa', 'Bachat ya ilaaj?'],
      ['Manoranjan', 'Samay, paisa', 'Film ya khana?']]),
    ('h2', '2. Avsar lagat aur teen bade sawaal'),
    ('p', 'Jab hum ek cheez chunte hain to doosri chhod dete hain - chhodi hui cheez ka jo '
          'mulya hota hai, use avsar lagat (opportunity cost) kehte hain. Jaise agar aap 100 '
          'rupee se pizza kharidte hain, to usi 100 se mil sakne wali doosri cheez (dost ke '
          'saath khana/pen) chhoot gayi - wahi aapki avsar lagat hai. Arthashastra ke teen '
          'mool sawaal har samaj ke saamne hote hain: (1) Kya utpadan karein? - kaun si '
          'cheezein zyada banayein (khana ya hathiyaar?). (2) Kaise utpadan karein? - kis '
          'takneek se (hath se ya machine se, zyada kaam karke ya zyada machine lagakar?). (3) '
          'Kiske liye utpadan karein? - banai hui cheez kaun paayega (sab, ya sirf kuchh log?). '
          'Yeh teen sawaal jharokhe ki tarah arthashastra ka poora ghar dikhate hain.'),
    ('h2', '3. Arthik vyavastha ke prakar aur Bharat'),
    ('p', 'Teen tarah ki arthik vyavastha hoti hai: (1) Bazaar (market) vyavastha - yahan '
          'kya, kaise aur kiske liye utpadan ho, yeh bazaar (sawaal-purrti) tay karta hai; '
          '(2) Samajwadi/kendriya niyojit (planned) vyavastha - yahan sarkar tay karti hai ki '
          'kya kitna banana hai; (3) Mishrit (mixed) vyavastha - jisme sarkar aur niji kshetra '
          'dono saath kaam karte hain. Bharat mishrit vyavastha chunta hai: sarkar sadak, '
          'rail, school aur hospital chalati hai aur niji log dukaan, factory, hotel aur '
          'startup. Parivar bhi chhota arthashastra chalata hai - mahine ki aay (budget) me se '
          'khaana, kiraya, padhaai aur bachat baant-ta hai. Sarkar kar (tax) leti hai aur us '
          'paisa se saddak, school, raksha aur garib-yojnaon par kharch karti hai; subsidy '
          'ghareebon ko sahi daam par cheez dilati hai - isse samajik nyay badhta hai.'),
    ('eg', 'Sawaal: Meera ke paas mahine ke 5000 rupee hain. Use school fees (2000), khana '
           '(2000), aur ek naya mobile cover (500) chahiye. Woh kya kare? Avsar lagat batao.',
     '(1) Zaroorat pehle: school fees aur khana = 2000 + 2000 = 4000 rupee - yeh tay karna hai. '
     '(2) Bacha 1000 rupee; mobile cover ke 500 ke baad 500 bachega. (3) Chunav: agar woh '
     'mobile cover (500) leti hai, to avan lagat = woh 500 jo bachat me jaa sakte the. (4) '
     'Behtar tarika: 500 bachat (bank) me dalna - aage kisi badi zaroorat (dawa/kitab) me kaam '
     'aayega. (5) Jaanch: budget ke hisaab se zaroorat (need) pehle, ichha (want) baad me - '
     'yahi "chunav ki samasya" ka vyavaharik hal hai.'),
    ('sol', 'Sawaal: "Sarkar kar kyun leti hai? Do faayde likho aur ek udaharan do."',
     '(1) Faayda ek: sarvajanik sevaon ke liye - sadak, pani, bijli, school, aspatal aur raksha '
     'bina kar ke nahi ban sakte. (2) Faayda-do: samajik nyay ke liye - garibon ki madat, '
     'scholarship aur subsidy. (3) Udaharan: GST aur aay-kar se milne wala paisa sadak aur '
     'yojnaon me jaata hai; kisan ko MSP aur urza (fertilizer) par subsidy milti hai. (4) '
     'Sandarbh: Arthashastra me isi ko "kiske liye utpadan karein" ka jawab kehte hain - '
     'sarkar kar ke through paisa ghareebon ki taraf bhejti hai. (5) Jaanch: kar dena sirf '
     'jabri nahi hai - woh samajik thekedari (social contract) hai: sab chandaa dete hain, '
     'sab ko suvidha milti hai.'),
    ('warn', 'Galti: simitata aur "zaroorat" ko milana. Simitata sadhanon ki kami hai; '
             'zaroorat insaan ki ichha. Aur avsar lagat ko sirf "chhoda hua paisa" samajhna - '
             'avsar lagat woh sabse achha vikalp hai jo chhoot gaya, chahe woh paisa, samay ya '
             'suvidha ho. Yeh maanna ki ek hi "sahi" vyavastha hai (market ya planned) bhi '
             'galti hai - Bharat ne mishrit rasta chuna hai, jisme dono ke gun liye gaye hain.'),
    ('note', 'Yaad rakho: scarcity (simitata) se chunav, chunav se avsar lagat, aur avsar '
          'lagat se teen mool sawaal nikalte hain - kya, kaise, kiske liye utpadan? Bharat = '
          'mishrit arthik vyavastha (sarkar + niji).'),
    ('quiz', 'Arthashastra ki jad kya hai?',
     'Simit sadhan (scarcity) - isliye chunav karna padta hai.'),
    ('quiz', 'Avsar lagat ka matlab?',
     'Ek cheez chunne par chhode gaye sabse achhe vikalp ka mulya.'),
    ('try', 'Mera ghar ka budget', 'Apne ghar ke ek mahine ka kharch likho: khaana, kiraya, '
            'bijli, padhaai, safar aur manoranjan. Har kharch ke aage "zaroorat" ya "ichha" '
            'likho. Ant me likho - kis ek kharch me 10% kam kar sakte hain aur woh bachat kahan '
            'jaayegi (ya kis kaam aayegi)?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Arthashastra kis baare me hai?',
         'Simit sadhanon se zarooratein poori karne ke adhyayan - kya, kaise, kiske liye utpadan.'),
        ('Simitata aur chunav ka rishta batao.',
         'Sadhan simit hain isliye sab kuchh nahi mil sakta - chunav karna padta hai.'),
        ('Avsar lagat ka ek udaharan do.',
         'Ek film dekhne ke do ghante me padhaai chhoot gayi - wahi avsar lagat.'),
        ('Arthik vyavastha ke teen prakar likho.',
         'Bazaar (market), kendriya niyojit (planned), mishrit (mixed).'),
        ('Bharat me kaun sa prakar hai?',
         'Mishrit - sarkar aur niji kshetra dono kaam karte hain.'),
        ('Kar aur subsidy me farak batao.',
         'Kar sarkar ko paisa deta hai; subsidy sarkar ki madat se kisi cheez ka daam ghatta hai.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Praakritik aur manav sadhan ke do-do udaharan.',
         'Praakritik: zameen, paani; manav: shram, hunar, samay, punji.'),
        ('Sarkar kar ke paise se kya-kya karti hai?',
         'Sadak, rail, bijli, school, aspatal, raksha aur ghareeb-yojnaayein.'),
        ('Parivar ka budget aur desh ka budget kaise milte hain?',
         'Dono aay ko khaarchon me baantte hain - zaroorat pehle, ichha baad me.'),
        ('Teen mool sawaal apne shabdon me likho.',
         'Kya banana hai? Kaise banana hai (takneek)? Kis ke liye banana hai (baantwara)?'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 9: The Price Puzzle
# --------------------------------------------------------------------------
DEEP[(9, 'sst', 'ch09-price-puzzle')] = [
    ('h2', '1. Manga (demand) aur purti (supply)'),
    ('p', 'Bazaar me kisi cheez ka daam (price) do taakat se tay hota hai - manga (demand) aur '
          'purti (supply). Manga ka matlab hai: log us daam par kitni matra kharidne ko tayaar '
          'hain; purti ka matlab hai: vyapari us daam par kit na bechne ko tayaar hai. Jab '
          'kisi cheez ki manga badhti hai par purti wahi rahti hai, to daam badh jaata hai (jaise '
          'tyohaar me phal ya barish ke baad tamatar). Jab purti badhti hai par manga wahi '
          'rahti hai, to daam gir jaata hai (jaise fasal achhi hone par anaj sasta). Yahi '
          '"daam ka puzzle" hai - daam upar-neeche hota rehta hai kisi ek vyakti ki marzi se '
          'nahi, balki kharidne wale aur bechne wale, dono ke faisle se.'),
    ('tbl', ['Halaat', 'Daam par asar', 'Udaharan'],
     [['Manga badhi, purti wahi', 'Daam badhta hai', 'Tyohaar me phal'],
      ['Purti badhi, manga wahi', 'Daam girta hai', 'Achhi fasal me anaj'],
      ['Manga aur purti dono badhe', 'Daam lagbhag wahi', 'Naya bazaar khulna'],
      ['Kharab mausam se purti kam', 'Daam tezi se badhta hai', 'Barish ke baad tamatar'],
      ['Sarkari subsidy', 'Lagat kam, daam kam', 'Khaad par subsidy']]),
    ('h2', '2. Santulan daam aur badlav ke kaarak'),
    ('p', 'Jis daam par kharidne wale ki matra aur bechne wale ki matra bilkul barabar ho jaati '
          'hai, use santulan daam (equilibrium price) kehte hain - wahan na kami hoti hai na '
          'zyada mayaab. Manga badalne ke kaaran: aay (income) ka badhna-ghatna, ruchi aur '
          'fashion, doosri cheez ka daam (chai sasta ho to cheeni ki manga badhti hai), mausam '
          'aur tyohaar, aage badhne ki ummeed (price expectation), aur janasankhya. Purti '
          'badalne ke kaaran: utpadan ki lagat (cost of production) - khaad, bijli, mazdoori, '
          'kiraya; takneek (technology), kar (tax) aur subsidy, mausam-fasal, aur market me '
          'vyapariyon ki ginti. Vyapari apni lagat se neeche daam par lambhe samay tak nahi '
          'bech sakta - isliye lagat daam ki sabse badi niche wali seema hai.'),
    ('h2', '3. Sarkar, mehngai aur upbhokta ke adhikaar'),
    ('p', 'Sarkar bazaar me zaroori cheezon par nazar rakhti hai: khaadya tel, chini, daal, '
          'aur anaj. Kisanon ko sahi daam dene ke liye MSP (Minimum Support Price) hoti hai - '
          'sarkar pehle se keemat batati hai aur fasal kharid leti hai; zaroorat se zyada '
          'mehngai hone par stock chhodkar ya import karke daam neeche laati hai. Mehngai '
          '(inflation) tab badhti hai jab bazaar me paisa zyada ho jaaye par cheezein wahi rahein '
          '- paisa ki keemat ghatti hai; isliye daam roz badhta lagta hai. Upbhokta (consumer) '
          'ke adhikaar: sahi daam, saaf jaankari (MRP, Hinglish/Lmbda weight), quality '
          '(ISI/Hallmark), chunav ki aazadi, aur shikayat ka mauka (consumer court, helpline '
          '1915). Jaagruk upbhokta hi bazaar ko sahi rakhta hai - milawat, ghata taul ya jhuthe '
          'vijnyapan par awaaz uthana uska haq hai.'),
    ('eg', 'Sawaal: Ek bazaar me tamatar 40 rupee/kg tha; barish ne fasal kharab kar di. Manga '
           'wahi rahi par purti aadhi ho gayi. Naya daam kaise tay hoga? Samjhao.',
     '(1) Purti aadhi hone se dukaanon me tamatar kam bacha - bechne wale zyada daam maang '
     'sakte hain. (2) Manga wahi rahi to kharidne wale zyada daam dene ko tayaar honge. (3) '
     'Isliye daam 40 se badh kar lagbhag 80 rupee/kg tak jaa sakta hai (matra aadhi, daam '
     'dugna - seedha anupat nahi, par rukh saaf hai). (4) Kuchh log tamatar chhod kar doosri '
     'sabzi le lenge - isliye daam har hafte badalta rehta hai. (5) Samadhan: sarkar zaroorat '
     'par stock ya import se daam kam karne ki koshish karti hai; kisan ke liye fasal bima '
     'madad karta hai.'),
    ('sol', 'Sawaal: "Sarkar ko zaroori cheezon ke daam par nazar rakhni chahiye" - do tark '
            'likho aur MSP ka ek faayda batao.',
     '(1) Paksha me tark ek: khaadya cheezein sabki zaroorat hain - mehngai se garib parivaron '
     'ka khaana-mitra kam ho jaata hai, isliye sarkar ka control zaroori hai. (2) Tark-do: '
     'bina nigrani, jamaakhori (hoarding) aur kali bazaar (black market) badhta hai. (3) MSP '
     'ka faayda: kisan ko pehle se pata hota hai ki fasal ka kam se kam daam milega, isliye '
     'woh agle saal beej dalne se darta nahi - anaj ki purti sthir rehti hai. (4) Saath hi '
     'sarkar ko yeh bhi dekhna hota hai ki MSP se bazaar me vikriti na aaye aur upbhokta ko '
     'bahut mehnga na mile. (5) Jaanch: sarkar ka lakshya - kisan ko sahi daam, upbhokta ko '
     'uchit daam, aur bazaar me paryapt purti.'),
    ('warn', 'Galti: manga-purti ke niyam ko "daam badha to manga badhi" samajhna - aam taur '
             'par daam badhne se manga ghatti hai (mahngai me log kam kharidte hain); yeh '
             'ulta-sambandh yaad rakho. Aur vyapariyon ko sirf "lalach" maan lena - lambhe '
             'samay tak lagat se neeche daam par koi nahi bech sakta, isliye lagat ko samajhna '
             'zaroori hai. Free market me bhi sarkar ki nigrani ke bina upbhokta ka nuksaan ho '
             'sakta hai.'),
    ('note', 'Yaad rakho: manga-purti ke niyam: manga upar = daam upar, purti upar = daam '
          'neeche. Santulan daam wahan jahan manga = purti. Upbhokta helpline 1915 aur MRP '
          'ki jaanch aapke adhikaar hain.'),
    ('quiz', 'Manga aur purti ka santulan kahan hota hai?',
     'Santulan daam par - jahan manga = purti.'),
    ('quiz', 'Khaad kisan ko sasti mile to purti par kya asar padega?',
     'Lagat kam hone se purti badhegi, daam kam hoga.'),
    ('try', 'Sabzi mandi ka survey', 'Ek hafta apne mohalle ki sabzi mandi me do cheezon ke '
            'daam roz likho - jaise tamatar aur aalu. Ant me keval nap-nakal (graph) banao aur '
            'likho: kis din daam zyada tha, aur kya us din manga-purti me koi khaas baat thi '
            '(tyohaar, barish, band)?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Daam kaise tay hota hai?',
         'Manga aur purti ke mel se - dono ke badlav se daam badalta hai.'),
        ('Santulan daam kya hai?',
         'Woh daam jahan kharidne aur bechne ki matra barabar ho jaati hai.'),
        ('Manga badalne ke do kaarak likho.',
         'Aay aur ruchi (ya doosri cheez ka daam, mausam, tyohaar).'),
        ('Purti badalne ke do kaarak likho.',
         'Utpadan ki lagat aur takneek (ya kar, subsidy, mausam).'),
        ('MSP kya hai?',
         'Minimum Support Price - kisan ko fasal ka kam se kam daam, sarkar kharid leti hai.'),
        ('Upbhokta ke do adhikaar likho.',
         'Sahi daam aur saaf jaankari (MRP, weight); shikayat ka mauka (1915, consumer court).'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Mehngai kya hai aur kyun badhti hai?',
         'Cheezon ke daam ka lagatar badhna; bazaar me paisa zyada par maal kam hone se.'),
        ('Vyapari lagat se neeche kyun nahi bech sakta?',
         'Lambhe samay tak nuksaan bardaasht nahi hota - lagat daam ki niche wali seema hai.'),
        ('Subsidy aur kar me farak?',
         'Subsidy se cheez sasti hoti hai; kar se mehngi.'),
        ('Chai sasta hone par cheeni ki manga kyun badhegi?',
         'Dono saath use hote hain - ek ki keemat kam hone se doosri ki manga badhti hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 10: Oceans and Life
# --------------------------------------------------------------------------
DEEP[(9, 'sst', 'ch10-oceans-and-life')] = [
    ('h2', '1. Mahasagar aur unki satah ka bantwara'),
    ('p', 'Prithvi ki lagbhag 71% satah paani se dhaki hui hai - isliye ise "nili grah" kehte '
          'hain. Paanch bade mahasagar hain: Pacific (sabse bada aur gehra), Atlantic, Indian, '
          'Arctic (sabse chhota) aur Southern (Antarctic ke aas-paas). Samudar ka tal patthari '
          'ho kar aasan nahi - usme relief hai: samudri shelf (kinare ka halka bhaag, yahan '
          'machhli aur khanij milte hain), dhalaan (slope), abyssal plain (gehra maidan), aur '
          'trench (sabse gehri khayi - jaise Mariana Trench). Samudar ka paani khara (salty) '
          'hai - lavaniya (salinity) alag-alag jagah alag hoti hai; dhaaru ke paas kam aur '
          'garam sookhe ilaakon me zyada. Taapman upar garam aur neeche thanda hota hai, aur '
          'hoti hai - dhaaru ke paas barf ki wajah se kam.'),
    ('tbl', ['Mahasagar', 'Khaas baat'],
     [['Pacific', 'Sabse bada aur gehra; Mariana Trench yahin'],
      ['Atlantic', 'Sabse vyast samudri rasta; Europe-America juda'],
      ['Indian', 'Bharat ke chaaron or; monsoon se juda'],
      ['Arctic', 'Sabse chhota aur thanda; barf ki chadar'],
      ['Southern', 'Antarctic ke aas-paas; 2000 me alag naam mila']]),
    ('h2', '2. Samudar se kya-kya milta hai'),
    ('p', 'Samudar sirf paani nahi - woh zindagi aur arthavyavastha ka bada bhandaar hai. '
          'Samudar se milta hai: machhli aur samudri bhojan (protein ka bada srot), namak, '
          'khanij (manganese nodul), petroleum aur gas (offshore), bandargah aur vyapar ke '
          'raste, aur oxygen. Sabse badi baat - samudar ke chhote paudhe (phytoplankton) '
          'photosynthesis se duniya ki bahut badi oxygen paida karte hain aur CO2 sokh lete '
          'hain; isliye samudar jalvayu ke santulan ka engine hai. Samudri dhaarayein (currents) '
          '- garam dhaara (Gulf Stream) aur thandi dhaara - mausam ko badalti hain; Gulf Stream '
          'Europe ko garam rakhta hai, aur Bengal ki garam dhaara monsoon se juda hai.'),
    ('h2', '3. Pradushan aur samudar ka sanrakshan'),
    ('p', 'Samudar par sabse bada khatra insaan se hai: plastic ka kachra (jo machhli aur '
          'kacchue kha lete hain), tel ka risav (oil spill), ganda paani sadkon se, tezabikaran '
          '(acidification - CO2 gholne se paani khatta hota hai jisse coral tut-ti hai), '
          'over-fishing (machhli ki matra kam ho jaati hai), aur garam hona (coral bleaching). '
          'Sanrakshan ke raste: plastic kam karo aur alag karo; samudri sanrakshit chetre '
          '(marine protected areas) banao; machhli pakadne ke niyam aur season maano; mangrove '
          'aur coral bachao (woh toofan se bachate hain); aur saaf urja apnao. Bharat ke 9 '
          'tatrajya hain - Gujarat, Maharashtra, Goa, Karnataka, Kerala, Tamil Nadu, Andhra '
          'Pradesh, Odisha aur West Bengal - inke liye samudar raksha, machhuaraon ki aay aur '
          'toofan suraksha ek saath sochni padti hai.'),
    ('eg', 'Sawaal: Ek machhuare ko samudar me plastic ke jaal aur kam machhli dikh rahi hai. '
           'Do kaaran aur do samadhan likho.',
     '(1) Kaaran ek: over-fishing aur plastic ka kachra - machhli ke ghar aur khaana kharab ho '
     'raha hai. (2) Kaaran-do: samudar ka garam hona aur tezabikaran - machhli ke jhunda '
     '(shoals) door chale jaate hain aur coral tut-ti hai. (3) Samadhan ek: sahi jali (net) '
     'jaise bade jaal aur mahine ke niyam (ban season) maanna - chhote maachhli pakad ke '
     'ginti badhane se aay aage badhegi. (4) Samadhan-do: samudri sanrakshit chetra aur '
     'mangrove bachana; sarkari madad se saaf plastic hatana, recycle aur plastic-free '
     'alternatives. (5) Jaanch: machhuare ki aay samudar ki sehat se judi hai - samudar jeevit '
     'to machhli, machhli to aay.'),
    ('sol', 'Sawaal: "Samudar jalvayu ka engine hai" - is kathan ko sabit karne ke do aadhar '
            'do.',
     '(1) Aadhar ek: samudar ka paani aur phytoplankton dhoop (solar urja) sokh kar CO2 lete '
     'hain aur oxygen chhodte hain - yani greenhouse gas ka bada bhandaar. (2) Aadhar-do: '
     'samudri dhaarayein garam-thandi hawa ko duniya bhar me phailati hain - Gulf Stream '
     'Europe ko garam rakhta hai, isliye Norway ke itne upar hone par bhi wahan mausam Kam '
     'thanda hai. (3) Teesra sandarbh: samudar ne 90% se zyada bacha urja (heat) sokh li '
     'hai, isliye prithvi itni garam nahi hui. (4) Nateeja: samudar kharab hone se mausam, '
     'baarish aur taapman sab badalte hain - samudar bachana = jalvayu bachana. (5) Isliye '
     'jalvayu sammelan (COP) me "blue carbon" aur samudra sanrakshan par charcha hoti hai.'),
    ('warn', 'Galti: samudar ko sirf "paani ka bada bhandaar" samajhna - yeh jeev, mausam '
             'aur zindagi ka system hai. Lavaniya aur taapman ko ek maan lena bhi galti hai: '
             'taapman se paani ka aayatan badalta hai (garam paani failta hai) aur lavaniya '
             'se paani ka ghanatv. Aur "samudar itna bada hai, kachhre ka kya hoga" sochna '
             'bahut badi bhool hai - plastic machhliyon tak pahunchta hai aur langar (food '
             'chain) se hamari thali tak aata hai.'),
    ('note', 'Yaad rakho: 71% prithvi samudar; paanch mahasagar - Pacific (sabse bada), '
          'Atlantic, Indian, Arctic, Southern. Shelf = machhli, trench = sabse gehra, '
          'phytoplankton = oxygen, dhaarayein = mausam. Mangrove toofan ki dhaal hote hain.'),
    ('quiz', 'Sabse bada aur gehra mahasagar kaun sa hai?',
     'Pacific - sabse bada aur gehra (Mariana Trench yahin).'),
    ('quiz', 'Samudar se oxygen kaise milta hai?',
     'Phytoplankton ke photosynthesis se - yeh samudar ke chhote paudhe hain.'),
    ('try', 'Samudar ka plastic diary', 'Ek hafta apne ghar ke kachhre me plastic ke tukde '
            'gino - bottle, polythene, straw. Har din ki ginti likho aur ant me batao: kaun sa '
            'ek plastic aap band kar sakte hain? Uske liye ek kaagaz ka alternative ya '
            'reusable bag ka plan likho.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Prithvi ki kitni satah samudar hai? Paanch mahasagar ke naam likho.',
         '71%; Pacific, Atlantic, Indian, Arctic, Southern.'),
        ('Samudar ke do relief bhaag likho (kinare se gehra).',
         'Samudri shelf, dhalaan, abyssal plain, trench.'),
        ('Samudar se milne wale do sadhan likho.',
         'Machhli, namak (ya khanij, oil, bandargah, oxygen).'),
        ('Samudri dhaarayein mausam ko kaise badalti hain?',
         'Garam dhaara kinare ko garam aur nami wala rakhta hai; thandi dhaara thand laata hai.'),
        ('Samudar pradushan ke do kaaran likho.',
         'Plastic kachra aur oil spill (ya tezabikaran, over-fishing, garam hona).'),
        ('Samudar sanrakshan ke do kadam batao.',
         'Plastic kam karna, sanrakshit chetre banana, machhli ke niyam maanna, mangrove bachana.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Samudri shelf kisan-machhuare ke liye kyun khaas hai?',
         'Halka aur dhoop wala bhaag - yahan machhli ka khaana (plankton) zyada, isliye machhli jyada.'),
        ('Mangrove toofan se kaise bachate hain?',
         'Jaren (roots) leherein todti hain aur zameen ko pakki rakhti hain - Sundarban dhaal hai.'),
        ('Bharat ke kitne tatrajya hain? Naam likho.',
         'Nau - Gujarat, Maharashtra, Goa, Karnataka, Kerala, Tamil Nadu, Andhra, Odisha, West Bengal.'),
        ('Tezabikaran samudar ke jeevon ko kaise nuksaan karta hai?',
         'Paani khatta hone se coral aur shell wale jeev gir jaate hain - khaana-langar tutti hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 11: Life on Earth
# --------------------------------------------------------------------------
DEEP[(9, 'sst', 'ch11-life-on-earth')] = [
    ('h2', '1. Biome aur jeev-vividhta'),
    ('p', 'Biome ek bada prakritik khetra hai jisme jalvayu, mitti aur paudhe-jaanvar ek jaise '
          'hote hain - jaise tropical rainforest, desert, grassland, taiga aur tundra. Biome '
          'ko dekh kar aap unki jaanvar aur paudhe ki tarah pahchaan sakte hain. Jeev-vividhta '
          '(biodiversity) ka matlab hai duniya me jeevon ki vibhinnata - kitne tarah ke paudhe, '
          'jaanvar, pakshi, keede, machhli aur suksham jeev hain. Biodiversity kyun zaroori '
          'hai? Har jeev langar (food chain) me juda hai; ek jeev gayab hone se doosre par '
          'asar padta hai - makkhi-machhar ke kam hone se pakshi kam, pakshi kam hone se fasal '
          'ke keede badhte hain. Isliye biodiversity hamare khaane, dawa, khaad aur swasthya '
          'ki suraksha hai.'),
    ('tbl', ['Biome', 'Jalvayu', 'Bharat me udaharan', 'Khaas jeev'],
     [['Tropical rainforest', 'Garam aur nami', 'Western Ghats, Northeast', 'Bandar, saanp, keede'],
      ['Mangrove', 'Samudi tat, khara paani', 'Sundarban', 'Royal Bengal Tiger, kachhua'],
      ['Desert', 'Sookha, kam barish', 'Thar', 'Oont, chhipkali, cactus'],
      ['Grassland', 'Aadha sookha', 'Deccan ke maidan', 'Ghoda, blackbuck, bhainsa'],
      ['Pahadi (mountain)', 'Thanda, unchai se badalta', 'Himalaya', 'Bhaloo, snow leopard']]),
    ('h2', '2. Bharat ke biome, sanrakshit chetre aur vanvasi'),
    ('p', 'Bharat me jalvayu ke badlav se kai biome hain - moor (rainforest), pahadi, shushk '
          '(desert), tat (coastal) aur mangrove. Sundarban duniya ka sabse bada mangrove '
          'jungle hai - Royal Bengal Tiger, magar (crocodile), aur mangrove ki jadon ka jhunda '
          'uski pehchaan hai; yeh toofan ki dhaal bhi hai. Jeev-raksha ke liye sarkar '
          'sanrakshit chetre banati hai: udyan (national park), jeev-ashray (wildlife '
          'sanctuary), jeev-mandal (biosphere reserve - jaise Nilgiri, Sundarban, Nanda Devi), '
          'aur tiger-elephant reserve. Jungle me rahne wale log (vanvasi/Adivasi) jungle se '
          'khaana, dawa, lakdi aur Rozgaar paate hain; unke gyaan se hi kaee jadi-bootiyan '
          'duniya ki dawa bani hain. Isliye van raksha ke saath vanvasiyon ke adhikaar ki '
          'raksha bhi zaroori hai - Van Adhikaar Kanoon (Forest Rights Act, 2006) unke zameen '
          'aur jungle ke adhikaar ko maan-ta hai.'),
    ('h2', '3. Ecotourism aur jungle bachane ke raste'),
    ('p', 'Ecotourism ka matlab hi hai - jungle ya prakriti ko dekho, par nuksaan na pahunchao. '
          'Niyam saral hain: kachhra apne saath wapas lao, jungle me tez awaaz ya music nahi, '
          'ped na todo, jeevon ko khaana na do, photo ke liye paas na jao, aur sthanik '
          'guide-panchayat ko saath rakho - taaki paisa bhi sthanik logon tak pahunche. Jungle '
          'bachane ke raste: ped lagana aur kataai rokna, aag se bachav (forest fire), plastic '
          'aur shikar par rok, jal-srot bachana, aur sthanik samuday ko van-raksha me saajhedar '
          'banana. Ek ped bhi kaam ka hai - 10 ped ek saal me lakhon litre paani bachate hain '
          'aur CO2 sokh lete hain; isliye jungle bachana jalvayu bachana bhi hai.'),
    ('eg', 'Sawaal: Sundarban me ek naya resort khulna hai. Do faayde aur do khatre likho, phir '
           'ek niyam banao.',
     '(1) Faayda ek: paryatan se sthanik logon ko Rozgaar - guide, boat, homestay, haath ka '
     'kaam. (2) Faayda-do: log jungle ki keemat samjhenge, isliye shikar aur kataai kam hoga. '
     '(3) Khatra ek: zyada tourist se kachhra, awaaz aur plastic - tiger ke raste aur ke ghar '
     'kharab. (4) Khatra-do: resort ke liye zameen aur paani par dabav - mangrove kaat sakte '
     'hain. (5) Niyam: har resort ke liye surakshit seema (buffer), kachhra wapas aur sthanik '
     'guide zaroori - yahi ecotourism hai: dekho, par bachao.'),
    ('sol', 'Sawaal: "Jeev-vividhta kyun bachani chahiye?" - teen tark apne shabdon me likho.',
     '(1) Tark ek: khaana-langar - har jeev doosre par nirbhar hai; ek gayab hua to poora '
     'silsila hil jaata hai. (2) Tark-do: dawa aur kheti - kaee dawaayein aur fasal ke '
     'keede-maar jadi-bootiyon se aate hain; unki jaanch ke liye jeev chahiye. (3) Tark-teen: '
     'aapda-suraksha aur jalvayu - mangrove toofan rokte hain, jungle barish laate hain aur '
     'CO2 sokhte hain. (4) Saath hi saanskritik kaaran: vanvasi samuday aur unki parampara '
     'jungle se judi hai - jungle bacha to unki pehchaan bachi. (5) Jaanch: 2022 me duniya ke '
     'kai jeev sankat me hain; ek-ek pradhat (species) ka bachna poore tantra ka bachna hai.'),
    ('warn', 'Galti: jeev-raksha ko sirf "tiger bachana" samajhna - tiger sabse upar hai, par '
             'usse neeche ke keede, paudhe aur machhli bhi utne hi zaroori hain. Vanvasiyon ko '
             '"jungle ke dushman" samajhna bilkul galat hai - wahi jungle ke sabse purane '
             'rakshak hain. Aur yeh maanna ki "ek jeev kam hone se kuch nahi hota" - langar me '
             'ek kadi tootne se poora silsila kamzor padta hai.'),
    ('note', 'Yaad rakho: biome = jalvayu + jeev ka bada khetra; biodiversity = jeevon ki '
          'vibhinnata. Sundarban duniya ka sabse bada mangrove hai; biosphere reserve ke '
          'udaharan - Nilgiri, Sundarban, Nanda Devi. Forest Rights Act 2006 vanvasiyon ke '
          'adhikaar ki raksha karta hai.'),
    ('quiz', 'Biome kya hai?',
     'Bada prakritik khetra jahan jalvayu aur jeev ek jaise hote hain (jaise desert, rainforest).'),
    ('quiz', 'Duniya ka sabse bada mangrove jungle kaunsa hai?',
     'Sundarban - West Bengal/Bangladesh me.'),
    ('try', 'Mere kshetra ka biome chart', 'Apne kshetra ka biome pehchano (moor, pahadi, '
            'shushk, tat ya mangrove). Chart par likho: mausam kaisa hai, do paudhe, do '
            'jaanvar, aur ek khatra (kataai, plastic, shikar). Ant me teen upay likho jo aap '
            'khud kar sakte hain.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Biome aur biodiversity me farak batao.',
         'Biome bada khetra (jalvayu + jeev); biodiversity jeevon ki vibhinnata.'),
        ('Bharat ke teen biome likho.',
         'Tropical rainforest (moor), desert (shushk), mangrove (ya pahadi, tat, grassland).'),
        ('Sundarban ki teen khaas baatein likho.',
         'Sabse bada mangrove, Royal Bengal Tiger, toofan ki dhaal/mangrove ki jadein.'),
        ('Biosphere reserve ke do naam likho.',
         'Nilgiri, Sundarban, Nanda Devi.'),
        ('Van Adhikaar Kanoon (2006) kya karta hai?',
         'Vanvasiyon ke jungle aur zameen ke adhikaar ko maan-ta hai aur rakhta hai.'),
        ('Ecotourism ke teen niyam likho.',
         'Kachhra wapas lao; awaaz/music nahi; jeevon ko pareshaan na karo; sthanik guide rakho.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Jungle jalvayu ke liye kaise madad karta hai?',
         'CO2 sokhta hai, barish laata hai, paani rokta hai aur mitti bachata hai.'),
        ('Mangrove toofan ke samay kaise kaam aate hain?',
         'Jadein leherein todti hain aur zameen pakki rakhti hain - jaan-maal bachte hain.'),
        ('Vanvasiyon ka gyaan dawa me kaise kaam aata hai?',
         'Jadi-bootiyon ki pahchaan aur unke gun ka gyaan unse hi milta hai - research ka aadhar.'),
        ('Ek kaam likho jo aapke school ka "green club" kar sakta hai.',
         'Podhe lagana, kachhra alag karna, plastic-bandh abhiyan, bird-house banana.'),
    ]),
]

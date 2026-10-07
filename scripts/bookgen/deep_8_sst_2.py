#!/usr/bin/env python3
"""
deep_8_sst_2.py - Class 8 Social Science, chapters 6-10.

Parliamentary system, factors of production, world geography,
road to independence, Indian architecture. Hinglish style.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 6: The Parliamentary System: Legislature and Executive
# --------------------------------------------------------------------------
DEEP[(8, 'sst', 'ch06-parliamentary-system')] = [
    ('h2', '1. Loktantra ke teen ang'),
    ('p', 'Loktantra ke teen ang hote hain: vidhayika (legislature) jo kanoon banati hai, karyapalika '
          '(executive) jo kanoon lagu karti hai, aur nyaypalika (judiciary) jo kanoon ki vyakhya '
          'karti hai aur insaf deti hai. Teeno alag-alag kaam karte hain par ek doosre par nazar '
          'bhi rakhte hain - isi ko "shaktiyon ka bantwara (separation of powers)" kehte hain. '
          'Bharat me teeno ang ek doosre se jude hain - isliye humein "sansadiya loktantra" kehte '
          'hain.'),
    ('tbl', ['Ang', 'Kaam', 'Bharat me kaun'],
     [['Vidhayika', 'Kanoon banana', 'Sansad (Lok Sabha + Rajya Sabha)'],
      ['Karyapalika', 'Kanoon lagu karna, raj chalana', 'PM + mantriparishad, rashtrapati'],
      ['Nyaypalika', 'Vyakhya aur insaf', 'Supreme Court se niche tak nyayalaya']]),
    ('h2', '2. Sansad - do sadan'),
    ('p', 'Bharat ki Sansad ke do sadan hain. Lok Sabha (lower house) - logon dwara seedha chuni '
          'jaati hai; iski sthaniye sankhya jansankhya ke aadhar par hai (abhi 543 seat). Lok Sabha '
          'ka kaam: kanoon banana, sarkar banane-hilane, paisa (budget) pass karna, prashn kaal me '
          'sawaal. Rajya Sabha (upper house) - rajya vidhan sabhaon ke chune pratinidhi aate hain '
          '(abhi 245 tak). Rajya Sabha sthayi sadan hai - ise bhanga nahi jaata; ek-tihai saadasya '
          'har do saal retire hote hain.'),
    ('tbl', ['Baat', 'Lok Sabha', 'Rajya Sabha'],
     [['Sadasya kaise chunein', 'Janta seedha vote se', 'Vidhayak (MLA) chunte hain'],
      ['Sankhya', '543 (jansankhya ke aadhar par)', '245 tak (rajya ke aadhar par)'],
      ['Kaarykal', '5 saal', 'Sthayi - 1/3 har 2 saal'],
      ['Vishesh shakti', 'Paisa-bill pe pehla haq', 'Rajya ke adhikar, videh na sauda'],
      ['Adhyaksh', 'Speaker', 'Sabhaapati (Vice President)']]),
    ('h2', '3. Kanoon kaise banta hai?'),
    ('p', 'Kanoon banane ka rasta: (1) koi bhi sadasya "vidheyak (bill)" pesh karta hai, (2) dono '
          'sadan me bhasana-hot Debate hota hai, (3) samiti me vivaran (clause) ki jaanch, (4) '
          'sanshodhan (amendment) aur vote, (5) dono sadan pass karein, (6) Rashtrapati ki svikriti '
          '(sign) - ab kanoon pakka. Paisa-bill sirf Lok Sabha me shuru ho sakta hai aur Rajya '
          'Sabha use 14 din me vapas karti hai. "Vartaman prashn (Question Hour)" me sarkar se '
          'jawab maanga jaata hai.'),
    ('sol', 'Sawaal: Sansad ke dono sadan me ek-ek antar likho aur batao kaunsa zyada "janata ka '
          'sadan" hai?',
     '(1) Antar 1: Lok Sabha ke sadasya janta seedha chunti hai; Rajya Sabha ke sadasya vidhayak '
     'chunte hain. (2) Antar 2: Lok Sabha 5 saal me bhang hoti hai; Rajya Sabha sthayi hai - ek '
     'tihai har 2 saal badalti hai. (3) Paisa-bill sirf Lok Sabha me - yahi sabse bada adhikar. '
     '(4) Lok Sabha vyavasthapika ke khilaav-vishwas (no-confidence) se sarkar gira sakti hai. (5) '
     'Isliye Lok Sabha "janata ka sadan" hai - wahi seedha logon ki awaaz hai.'),
    ('warn', 'Galti: Rashtrapati ko sirf "naam ka" samajhna. Rashtrapati kanoon par svikriti deti '
             'hai, aapatkaal (emergency) laga sakti hai aur sena ka sarvochh adhyaksh hoti hai - '
             'rajneetik haalato me bada adhikar banta hai.'),
    ('note', 'Yaad rakho: Bharat me "sansadiya karyapalika" hai - matlab mantriparishad Sansad ke '
          'prati jawabdeh hoti hai. PM Sansad ka sadasya hona zaroori nahi, par mantri banna hai to '
          '6 mahine me kisi sadan ka sadasya banna padta hai - yahi rajniti ka mool sidhanta.'),
    ('quiz', 'Kanoon banane wali sanstha ka naam?', 'Vidhayika - Bharat me Sansad.'),
    ('quiz', 'Lok Sabha ka kaarykal kitna?', '5 saal.'),
    ('try', 'Mere kshetra ke sansad', 'Apne lok sabha kshetra ke sadasya (MP) ka naam likho aur pata '
            'karo unhone kaunse kaam kiye. 3 line me likho.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Sansad ke dono sadan ke naam?', 'Lok Sabha aur Rajya Sabha.'),
        ('Paisa-bill kahan shuru hota hai?', 'Sirf Lok Sabha me.'),
        ('Rashtrapati ke kaam do likho.', 'Kanoon par svikriti; aapatkaal ki ghoshna - aur sena ke '
         'sarvochh adhyaksh.'),
        ('Vidhayika aur karyapalika me antar?', 'Vidhayika kanoon banati; karyapalika lagu karti - '
         'aur rajbhavan chalati.'),
        ('Rajya Sabha sthayi kyun?', 'Ise bhanga nahi jaata; ek tihai sadasya har 2 saal badalte '
         'hain.'),
        ('Question Hour kya hai?', 'Sansad me sarkar se sawaal poochne ka samay.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Lok Sabha ke adhyaksh kaun kehlate hain?', 'Speaker.'),
        ('Rajya Sabha ke adhyaksh kaun?', 'Up-rashtrapati (Vice President).'),
        ('Sansad ka ek khaas kaam likho.', 'Budget pass karna / kanoon banana / sarkar se sawaal.'),
        ('Ek line: loktantra ke teen ang ka faayda?', 'Ek ang akela na ho jaaye - dusre ang usse '
         'rokte bhi hain.'),
        ('MP aur MLA me antar?', 'MP Sansad me - kendra ke liye; MLA vidhan sabha me - rajya ke '
         'liye.'),
        ('No-confidence motion kya?', 'Lok Sabha me sarkar ke khilaf vote - isse sarkar gir sakti '
         'hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 7: Factors of Production
# --------------------------------------------------------------------------
DEEP[(8, 'sst', 'ch07-factors-of-production')] = [
    ('h2', '1. Utpadan ke chaar sadhan'),
    ('p', 'Kisi bhi vastu ke utpadan ke liye chaar sadhan chahiye: zameen (land), shram (labour), '
          'punji (capital) aur udyami (entrepreneur). Har sadhan ka apna "inaam" hota hai - zameen '
          'ka lagaan/kirya, shram ka vetan-majduri, punji ka byaaj (interest) aur udyami ka labh '
          '(profit). Inhe "chaar utpadan ke kharche" bhi kehte hain - kyunki kharche ke bina kuch '
          'banta nahi.'),
    ('tbl', ['Sadhan', 'Matlab', 'Inaam'],
     [['Zameen', 'Mitti, paani, khanij, jungle', 'Kirya (rent) / lagaan'],
      ['Shram', 'Karmchari-mazdoor ka kaam', 'Vetan (wages) / majduri'],
      ['Punji', 'Machine, auzaar, paisa, bhawan', 'Byaaj (interest)'],
      ['Udyami', 'Sabko jod kar kaam shuru karne wala', 'Labh (profit)']]),
    ('h2', '2. Shram ka vibhaajan'),
    ('p', 'Shram do tarah ka: sharirak shram (packing, kudai, chana bharna - shaareerik kaam) aur '
          'sahchik shram (teacher, doctor, engineer - dimaag ka kaam). Kaam ke aadhar par: '
          'swachh-shram (jaise clerk) aur ashuddh shram (safai). Uchch-shikshit shram zyada '
          'kamai karti hai, par "shaareerik shram" kam nahi - banner ke bina dhaan nahi pakta. '
          'Kanoon ke aadhar par: shram ka poora vyavastha - 8 ghante kaam, halka-majduri kanoon '
          'aur bachchon se kaam nahi (14 saal se kam).'),
    ('tbl', ['Vibhaajan', 'Udaharan'],
     [['Shaareerik shram', 'Kisan, mazdoor, driver, mistri'],
      ['Daimik shram', 'Adhyapak, chikitsak, abhiyanta'],
      ['Swachh shram', 'Lekhak, manager, shikshak'],
      ['Ashuddh shram', 'Safai karmchari, coolie, bhathi wala']]),
    ('h2', '3. Punji, udyami aur nirmiti ka chakra'),
    ('p', 'Punji do tarah ki: sthaayi punji (machine, bhawan - ek baar lagti hai, baar-baar '
          'kaam aati) aur karak punji (kaccha maal, paisa, bijli - roz khatam hoti hai). Udyami '
          'ka kaam: mauka pehchanna, paisa zama karna, khatra uthana aur sabko jod kar kaam '
          'shuru karna - use kamyaabi-par-virodh ka labh milta hai. Ise "nirmiti ka aaya-chakra '
          '(circular flow)" kehte hain: ghar-pariwar shram deta hai, udyog vetan deta hai, aur '
          'ghar-pariwar wapas vastu kharidta hai - paisa ghoomta rehta hai.'),
    ('tbl', ['Punji', 'Udaharan', 'Khaas baat'],
     [['Sthaayi punji', 'Machine, bhawan, sadak', 'Baar-baar kaam - ghisati dheere'],
      ['Karak punji', 'Kaccha maal, bijli, paisa', 'Ek baar - turant khatam'],
      ['Manav punji', 'Shiksha, kaushal, svaasthya', 'Nivesh se baanta - sabse kimti']]),
    ('sol', 'Sawaal: Ek bakery (bread ki dukaan) me utpadan ke chaar sadhan kaise dikhte hain?',
     '(1) Zameen/bhawan: dukaan ki jagah - uske liye kirya di jaati hai. (2) Shram: baker aur '
     'helper ka kaam - unhe vetan milta hai. (3) Punji: oven, mixi, ata, chini - kharche ke saath. '
     '(4) Udyami: dukaan ka maalik - jokhim uthata hai aur labh kamata hai. (5) Aakhir me likho: '
     'chaaron mil kar hi bread banta hai - ek bhi kami ho to kaam nahi chalta.'),
    ('warn', 'Galti: "shram ka matlab sirf mazdoori" samajhna. Teacher, doctor aur engineer ka '
             'kaam bhi shram hi hai - bas woh "daimik shram" hai. Shram ki keemat gyaan me badhne '
             'se badhti hai.'),
    ('note', 'Yaad rakho: "manav punji (human capital)" sabse badi daulat hai - kyunki shikshit-'
          'svasth insaan zyada utpadak hota hai. Isliye sarkar school, hospital aur kaushal '
          'training me paisa lagati hai - yeh "kharch" nahi, "nivesh" hai.'),
    ('quiz', 'Utpadan ke chaar sadhan ke naam?', 'Zameen, shram, punji, udyami.'),
    ('quiz', 'Udyami ko kya milta hai?', 'Labh (profit) - jokhim uthane ka inaam.'),
    ('try', 'Mera gharelu utpadan', 'Ghar me koi ek cheez chuniye (aam ka achar ya roti). Uske '
            'chaar sadhan likho - kahan-kahan se aaye.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Zameen ka inaam kya?', 'Kirya (rent) / lagaan.'),
        ('Karak punji ke do udaharan?', 'Kaccha maal (ata) aur paisa/bijli.'),
        ('Shram ke char vibhaajan likho.', 'Shaareerik, daimik, swachh, ashuddh.'),
        ('Labh kise milta hai aur kyun?', 'Udyami ko - kyunki woh jokhim uthata hai aur sabko '
         'jodta hai.'),
        ('Bachchon se kaam kyun nahi karana chahiye?', 'Kanoon (14 saal se kam), shiksha ka '
         'adhikar, aur swasthya par asar.'),
        ('Nirmiti ka aaya-chakra kya?', 'Ghar-pariwar shram, udyog vetan aur vastu-paisa ka '
         'ghoomna.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Machine kis punji me aati hai?', 'Sthaayi punji.'),
        ('Manav punji ka matlab?', 'Shiksha-kaushal-svaasthya me nivesh.'),
        ('Kisan kis shram me aata hai?', 'Shaareerik shram.'),
        ('Kaam ke ghante ka kanoon kya kehta hai?', '8 ghante kaam aur halka-majduri niyam.'),
        ('Ek line: chaar sadhan ka sabse zaroori?', 'Chaaron zaroori - par kaushal wala shram '
         'sabse bada engine hai.'),
        ('Ek line: punji ka matlab?', 'Kaam ka "pichhla paisa" - jo aage utpadan badhata hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 8: World Geography: Some Glimpses
# --------------------------------------------------------------------------
DEEP[(8, 'sst', 'ch08-world-geography')] = [
    ('h2', '1. Mahadeep aur mahasagar'),
    ('p', 'Duniya me 7 mahadeep hain: Asia (sabse bada - 30% zameen), Africa (doosra bada), North '
          'America, South America, Antarctica (bina sthaayi vaasi - sirf research station), Europe '
          'aur Australia (sabse chhota). 5 mahasagar: Pacific (sabse bada aur gahra - 36% paani), '
          'Atlantic, Indian (Teen mahadeep se ghira - isliye iska naam "Bharat"), Arctic aur '
          'Southern Ocean. Bhugol me "strait (samudra-jodne wala sankra marg)", "isthmus (do '
          'thalthali ko jodne wala patri rasta)" aur "khand (plateau)" ke naam yaad rakhna zaroori '
          'hai.'),
    ('tbl', ['Mahadeep', 'Khaas baat'],
     [['Asia', 'Sabse bada - Himalaya, Ganga-Brahmaputra, sabse zyada jansankhya'],
      ['Africa', 'Beech se Equator - Sahara (sabse bada registan)'],
      ['North America', 'USA-Canada-Mexico - Rocky, Greenland'],
      ['South America', 'Amazon nadi aur rainforest - Andes'],
      ['Antarctica', 'Bina vaasi - bahut thanda, research station'],
      ['Europe', 'Chhota par ghana - Alps, vyapar-purana'],
      ['Australia', 'Sabse chhota - kangaroo, Great Barrier Reef']]),
    ('h2', '2. Grid - akhshaansh-deshaantar'),
    ('p', 'Prithvi par jagah batane ke liye grid kaam aata hai: akhshaansh (latitude) - Equator '
          '(0) se dakshin-uttar; deshaantar (longitude) - Prime Meridian (0) se purva-paschim. '
          'Equator ke paas garam - isliye "torrid zone"; donon ke beech "temperate zone"; dhaurvon '
          'par thanda - "frigid zone". Deshaantar se samay: har 15 deshaantar = 1 ghanta; Bharat '
          '82.5 purva (85 se adhiktar) me - isliye IST GMT se 5 ghante 30 minute aage. Isi grid se '
          'map par har jagah ka pata milta hai.'),
    ('tbl', ['Rekha', 'Matlab'],
     [['Equator (0 akhshaansh)', 'Prithvi ko do hisson me baantti hai'],
      ['Kark rekha / Makar rekha', '23.5 uttar / 23.5 dakshin'],
      ['Prime Meridian (0 deshaantar)', 'Greenwich, London - samay ka base'],
      ['IST (82.5 E)', 'Bharat ka manak samay - GMT + 5:30']]),
    ('h2', '3. Duniya ke khaas aakar-landforms'),
    ('p', 'Landforms: parvat (mountain), pathar (plateau), maidan (plain) aur registan (desert). '
          'Nadi, jheel, talab - jal-forms. Khaas: Sahara (Africa - sabse bada garam registan), '
          'Amazon (South America - sabse bada rainforest aur nadi), Himalaya (Asia - sabse uncha '
          'parvath), Andes (South America - sabse lamba parvath-shreni, Africa me Kilimanjaro), '
          'Great Barrier Reef (Australia - samudri jeev), Nile (Africa - duniya ki sabse lambi nadi '
          'me se). Inhe samajhne ka tarika: map par pehle mahadeep, phir landform, phir jeev.'),
    ('sol', 'Sawaal: Bharat ka samay London se 5 ghante 30 minute aage kyun hai?',
     '(1) Samay deshaantar (longitude) se tay hota hai - 15 deshaantar = 1 ghanta. (2) London '
     'Greenwich (0) par hai; Bharat 82.5 purva par. (3) 82.5 ÷ 15 = 5.5 ghante matlab 5 ghante 30 '
     'minute. (4) Purva (left side) ka samay aage hota hai - isliye IST = GMT + 5:30. (5) Jaanch: '
     'jab London me subah 7 bajte hain to Delhi me 12:30 - sahi. Isliye yeh antar hai.'),
    ('warn', 'Galti: akhshaansh (latitude) aur deshaantar (longitude) ko ulte laga dena. Akhshaansh '
             'se "tap" (garam-thanda) pata chalta hai; deshaantar se "samay" aur jagah - yaad rakho: '
             'aksh-chaudar (upar-neeche)=tap, desh-lamba (left-right)=samay.'),
    ('note', 'Yaad rakho: Bharat ka ek adhikarik ek "manak samay (IST)" hai - isliye purva me surya '
          'pehle ugta hai par ghadi sabki ek jaisi. Isi tarah duniya me 24 samay-khand (time '
          'zones) hain - yahi grid ka kamaal hai.'),
    ('quiz', 'Sabse bada mahadeep kaun?', 'Asia.'),
    ('quiz', 'Sabse bada aur gahra mahasagar?', 'Pacific Ocean.'),
    ('try', 'Mera samay', 'Neeche diye deshon ke samay nikalo: jab IST 4 baje hai to Tokyo (9 ghante '
            'aage), London (5:30 peeche) aur New York (9:30 peeche) me kitna hoga?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('7 mahadeep ke naam likho.', 'Asia, Africa, North America, South America, Antarctica, '
         'Europe, Australia.'),
        ('5 mahasagar ke naam likho.', 'Pacific, Atlantic, Indian, Arctic, Southern.'),
        ('Equator kya hai?', '0 akhshaansh - prithvi ko do hisson me baantta hai.'),
        ('Time zone kitne deshaantar ka?', '15 deshaantar = 1 ghanta.'),
        ('Sahara kahan aur kaisa?', 'Africa me - sabse bada garam registan.'),
        ('IST ka poora naam?', 'Indian Standard Time (82.5 E).'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Kilimanjaro kahan hai?', 'Africa - sabse uncha shikhar vahaan ka.'),
        ('Amazon kahan hai?', 'South America - rainforest aur nadi.'),
        ('Antarctica par koi sthaayi vaasi kyun nahi?', 'Bahut thanda - sirf research station.'),
        ('Strait kya hota hai?', 'Do samudron ko jodne wala sankra jal-marg.'),
        ('Bharat ka deshaantar?', '82.5 purva.'),
        ('Ek line: grid ka faayda?', 'Map par har jagah ka pata aur samay - ek hi zariye se.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 9: India's Long Road to Independence
# --------------------------------------------------------------------------
DEEP[(8, 'sst', 'ch09-road-to-independence')] = [
    ('h2', '1. Congress ka janm aur moderate daur'),
    ('p', '1857 ke baad desh-bhakti bhadhi. 1885 me Indian National Congress (INC) bana - A.O. Hume '
          'aur bharatiya netaon ki pahal se. Shuru me "moderate daur" (1885-1905): neta Dadabhai '
          'Naoroji, Surendranath Banerjee, Gopal Krishna Gokhale - tarika yachika, appeal, sansad '
          'me sawaal. Unhone British ko "bharosa" dilaya ki hum loyal hain, par adhikar chahte '
          'hain - isliye unhe "moderate (naram)" kehte hain.'),
    ('tbl', ['Daur', 'Neta', 'Tarika'],
     [['Moderate (1885-1905)', 'Naoroji, Gokhale, Banerjee', 'Yachika, sansad me sawaal'],
      ['Garam dal (1905 ke baad)', 'Lokmanya Tilak, Lala Lajpat Rai, Bipin Chandra Pal', 'Boycott, '
       'swadeshi, andolan'],
      ['Gandhi daur (1919 ke baad)', 'Mahatma Gandhi', 'Ahimsa, satyagraha, asahyog'],
      ['Krantikari', 'Bhagat Singh, Chandrashekhar Azad', 'Ghatiya, sainik sangharsh']]),
    ('h2', '2. Swadeshi, satyagraha aur badi andolan'),
    ('p', '1905 me Bengal ka vichaajan hua to "swadeshi aur boycott andolan" chala - "Vande Mataram" '
          'naara, desi kapda apnaya. 1919 me Jallianwala Bagh ka hatyakand hua - uske baad Gandhi '
          'ji ne asahyog andolan (1920-22) shuru kiya: angreji school-adalat-mal ka bahishkar. '
          '1930 me Dandi Yatra - namak par kanoon tod kar "kanoon bhang" kiya. 1942 me "Bharat '
          'Chhodo" andolan - "Karo ya Maro" ka naara. Bhagat Singh, Rajguru, Sukhdev (1929 '
          'Assembly), Chandrashekhar Azad - krantikari dhara bhi chalti rahi.'),
    ('tbl', ['Andolan', 'Saal', 'Khaas'],
     [['Swadeshi', '1905', 'Bengal vichaajan ke khilaf - boycott'],
      ['Asahyog', '1920-22', 'Angreji sansthaon-bahishkar, Chauri Chaura (1922) se rauk'],
      ['Dandi Yatra', '1930', 'Namak kanoon tod - 12 March, Sabarmati se Dandi'],
      ['Bharat Chhodo', '1942', 'Karo ya Maro - jan-andolan'],
      ['Quit India ke baad', '1947', '15 August - swatantrata (bantwara ke saath)']]),
    ('h2', '3. 1947 tak ke safar ke sabak'),
    ('p', 'Safar ka natija: (1) 1947 me swatantrata mili - par desh ka bantwara hua (Bharat-Pakistan) '
          '- lakhon log visthapit; (2) 15 August 1947 - Pandrah August ki raat ko Nehru ki "Tryst '
          'with Destiny" wali taqreer; (3) sivik adhikar mila, samvidhan bana (26 January 1950 - '
          'loku) aur loktantra shuru hua. Sabse bada sabak: ekta, ahimsa aur lok-bhaagidari se badi '
          'salanat bhi jhukti hai. Isi tarah "satyagraha" ka tarika aage South Africa, America ke '
          'civil rights andolan me bhi istemal hua.'),
    ('sol', 'Sawaal: Moderate aur Garam dal me antar likho (teen baatein).',
     '(1) Tarika: Moderate yachika-appeal se maang karte; Garam dal boycott, swadeshi aur andolan '
     'se. (2) Maang: Moderate "adhikar badhao" kehte; Garam dal "swaraj" (apna raj) ki baat karte. '
     '(3) Log: Moderate zyada padhe-likhe shehri neta; Garam dal janta ke andolan ko aage badhaye. '
     '(4) Isi tarah Tilak ne kaha "Swaraj mera janm-siddh adhikar hai". (5) Aakhir me likho: dono '
     'dhara alag thi par sabka lakshya ek - swatantrata.'),
    ('warn', 'Galti: sirf ek neta ko swatantrata ka "hero" manana. Yeh poore desh ka, saikdon '
             'andolanon ka, kisan-mazdoor-mahila-student sabka sangharsh tha - isliye ise '
             '"jan-andolan" kehte hain.'),
    ('note', 'Yaad rakho: Gandhi ji ne "satya-ahimsa" ko hathiyaar banaya - isliye unhe "Rashtrapita" '
          'kaha gaya. Aur "Vande Mataram" (Bankim Chandra) aur "Jana Gana Mana" (Tagore) ne andolan '
          'me jaan daal di.'),
    ('quiz', 'Congress kab bana?', '1885 me - A.O. Hume aur bharatiya netaon ki pahal se.'),
    ('quiz', 'Dandi Yatra ka vishay?', 'Namak kanoon ka virodh - 1930.'),
    ('try', 'Ek andolan ki timeline', 'Koi ek andolan chuno (Dandi/Bharat Chhodo) aur 5 point ki '
            'timeline banao - kab shuru, kaun khaas, kya natija.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Moderate daur ke neta kaun?', 'Naoroji, Gokhale, Surendranath Banerjee.'),
        ('Swadeshi andolan kab aur kyun?', '1905 - Bengal vichaajan ke khilaf.'),
        ('Jallianwala Bagh kab?', '1919 - Amritsar, hatyakand ke baad asahyog andolan.'),
        ('Bhagat Singh ne kya kiya?', '1929 me Central Assembly me bomb (bhaag ke) - angreji raj ke '
         'khilaf.'),
        ('"Karo ya Maro" ka naara kis andolan?', 'Bharat Chhodo (1942).'),
        ('Swatantrata kab mili?', '15 August 1947 - bantwara ke saath.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Satyagraha ka matlab?', 'Satya ke bal par adhikar ki ladai - ahimsa se.'),
        ('Chauri Chaura kyun yaad rakhha?', '1922 - hinsa ke baad Gandhi ji ne andolan rok diya.'),
        ('Ek krantikari neta ka naam likho.', 'Bhagat Singh / Chandrashekhar Azad / Rajguru / '
         'Sukhdev.'),
        ('Samvidhan kab lagu hua?', '26 January 1950.'),
        ('Swaraj ka matlab?', 'Apna raj - apne desh ka apna shasan.'),
        ('Ek line: is daur ka sabse bada sabak?', 'Ekta aur jan-bhaagidari se badi taakat ko bhi '
         'jhukaya ja sakta hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 10: A Journey Through Indian Architecture
# --------------------------------------------------------------------------
DEEP[(8, 'sst', 'ch10-indian-architecture')] = [
    ('h2', '1. Prachin sthapatya'),
    ('p', 'Bharatiya architecture me itihaas chhupa hai - prachin (Sindhu, Maurya, Gupta), madhyakaali '
          '(mandir, masjid, kila) aur adhunik (colonial, naya Bharat). Prachin nirman: Mohenjodaro '
          'ka snanagar (Great Bath), Harappa ka gudam, Sanchi ka stup, Mahabalipuram ke rath mandir '
          '(patthar ka naksha), Ellora-Ajanta ki len-gufaayein, aur "stambh" (Ashok stambh) - '
          'chakra-pashan ka behtareen naksha.'),
    ('tbl', ['Nirman', 'Kaal', 'Khaas baat'],
     [['Mohenjodaro snanagar', 'Sindhu sabhyata', 'Nagar-yojana, nal-pani'],
      ['Sanchi stup', 'Maurya ke baad', 'Buddha ke avshesh - adha gol chhatra'],
      ['Ellora/Ajanta', 'Gupta ke baad', 'Patthar kati gufaayein, chitra'],
      ['Mahabalipuram', 'Pallav', 'Patthar ke rath - ek hi chattan se kate'],
      ['Ashok stambh', 'Maurya', 'Sinh-shirsh, dhamma-lipi']]),
    ('h2', '2. Mandir shaili - nagara, dravida, vesara'),
    ('p', 'Mandir ke teen bade shaili: (1) Nagara (uttar Bharat) - shikhra upar-oncha, garbhagriha '
          'me murti, Khajuraho, Konark, Sun Mandir; (2) Dravida (dakshin Bharat) - gopuram bada '
          'dwar, viman upar, Brihadeshwara (Thanjavur), Meenakshi (Madurai); (3) Vesara (beech ka '
          'ilaaka - Deccan) - dono ka mel, jaise Belur-Halebidu ke mandir. Mandir ka naksha: '
          'pravesh dwar, mandap, antaral, garbhagriha, shikhra - aur bahar pravartan path.'),
    ('tbl', ['Shaili', 'Kshetra', 'Khaas'],
     [['Nagara', 'Uttar Bharat', 'Shikhra uncha - Khajuraho, Konark'],
      ['Dravida', 'Dakshin Bharat', 'Gopuram dwar - Brihadeshwara, Madurai'],
      ['Vesara', 'Deccan', 'Dono ka mel - Belur, Halebidu, Somnathpur']]),
    ('h2', '3. Islami-kala aur colonial sthapatya'),
    ('p', 'Madhyakaali Islami sthapatya: gumbad (dome), mehrab (arch), minar, charbagh (bagicha) aur '
          'sangemarmar par naksh - jaise Qutub Minar, Alai Darwaza, Fatehpur Sikri, Taj Mahal, Red '
          'Fort, Jama Masjid. Colonial daur me: (1) Indo-Saracenic - gothic (Victoria Terminus, '
          'Bombay), (2) neoclassical - columns aur gumbad (Raj Bhavan), (3) naye shahar - Lutyens '
          'ki Delhi (India Gate, Parliament House). Azadi ke baad: Chandigarh (Le Corbusier), '
          'modern - lekin nirmaan me patthar ki purani kala phir se.'),
    ('sol', 'Sawaal: Mandir ke naksha ke mukhya bhaag likho (pravesh se garbhagriha tak).',
     '(1) Pravesh dwar aur gopuram/shikhra - bahar se dikhne wala bhaag. (2) Mandap - sabha-bhavan '
     'jahan log baithte hain. (3) Antaral - mandap aur garbhagriha ke beech ka rasta. (4) '
     'Garbhagriha - murti wala pavitr sthaan. (5) Upar shikhra/viman aur bahar pravartan path. '
     'Aakhir me likho: yahi "vastu-purush-mandal" par bana - ek naksha par poora mandir.'),
    ('warn', 'Galti: Nagara aur Dravida ko sirf "taraf" se pehchaanna. Antar hai shikhra aur '
             'gopuram me - uttar me uncha shikhra upar, dakshin me bada gopuram dwar ke upar.'),
    ('note', 'Yaad rakho: "sthapati" aur "shilpi" ke naam bhi itihaas me hain - jaise Mandan, '
          'Vishwakarma ke vanshaj, aur Chola ka Raja Raja Chola ne Brihadeshwara mandir banwaya. '
          'Stambh, gumbad, mehrab aur nakkaash - Bharatiya kala ka judta hua dhaara hai.'),
    ('quiz', 'Nagara aur Dravida me ek-ek udaharan?', 'Nagara - Khajuraho/Konark; Dravida - '
            'Brihadeshwara/Madurai.'),
    ('quiz', 'Indo-Saracenic kya hai?', 'Gothic + Islami kala ka mel - jaise Victoria Terminus, '
            'Bombay.'),
    ('try', 'Mera nirman chitra', 'Apne shahar ka koi purana nirman chuno (mandir/masjid/church/'
            'haweli). Uske gumbad/mehrab/shikhra ki 5 line me likho aur chitra banao.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Nagar-yojana ka sabse purana udaharan?', 'Mohenjodaro-Harappa (Sindhu sabhyata).'),
        ('Sanchi stup kya hai?', 'Buddha ka smarak-stup - adha gol, pradakshina path.'),
        ('Mandir ke teen shaili likho.', 'Nagara, Dravida, Vesara.'),
        ('Gumbad-mehrab kis kala ke?', 'Islami-Persian sthapatya.'),
        ('Taj Mahal kab bana?', 'Shah Jahan ne - 17ve sadi me, sangemarmar.'),
        ('Lutyens ki Delhi kya?', 'Colonial New Delhi - India Gate, Parliament House, wide roads.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Konark mandir kahan?', 'Odisha me - Surya mandir, patthar ke rath.'),
        ('Brihadeshwara mandir kisne banwaya?', 'Raja Raja Chola ne - Thanjavur.'),
        ('Ellora-Ajanta kya hain?', 'Patthar me kati gufaayein aur chitra - Maharashtra.'),
        ('Charbagh kya?', 'Char-hisse wala bagicha - taj ke saamne.'),
        ('Colonial shahar ke ek udaharan?', 'Bombay/Madras/Calcutta - gothic nirman.'),
        ('Ek line: sthapatya se kya pata chalta?', 'Logon ki shraddha, kala aur samay - patthar me '
         'likha itihaas.'),
    ]),
]

#!/usr/bin/env python3
"""
deep_8_school_extra_2.py - Class 8 school-extra units 8-14 (ch08-ch14).

Programming, agriculture and industries, disaster management, consumer
rights, human rights, environment, drawing/rendering. Hinglish depth.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 8: Introduction to Programming
# --------------------------------------------------------------------------
DEEP[(8, 'school-extra', 'ch08-introduction-programming')] = [
    ('h2', '1. Programming kya hai?'),
    ('p', 'Programming matlab computer ko kadam-ba-kadam batana ki kaam kaise karna hai - jaise '
          'kisi ko chai banane ki vidhi batate ho. Computer khud soch nahi sakta; woh sirf '
          'aadesh (instructions) maanta hai. Aise tay kram me likhe aadeshon ko "program" '
          'kehte hain aur likhne ki bhasha ko "programming language" - jaise Python, Scratch, '
          'Java. Program likhne wale ko "programmer" kehte hain.'),
    ('tbl', ['Shabd', 'Matlab', 'Udaharan'],
     [['Program', 'Aadeshon ka kram', 'Chai banane ke steps'],
      ['Algorithm', 'Kaam karne ki vidhi - chitra/charn', '1. Paani garam karo 2. chai patti...'],
      ['Code', 'Program likhna', 'print("Namaste")'],
      ['Bug', 'Galti - galat chalan', 'Jod ke badle ghatav'],
      ['Debug', 'Galti dhoondh kar thik karna', 'Test karke sudhar']]),
    ('h2', '2. Pehla program aur uske khaas shabd'),
    ('p', 'Python me pehla program: print("Namaste Duniya!") - yahan print() ek "function" hai '
          'jo screen par dikhata hai. Program ke khaas hisse: (1) char (variable) - yaad rakhne '
          'ka dabba, jaise naam = "Aman" (2) input - user se poochhna (3) output - screen par '
          'dikhana (4) shart (if-else) - "agar marks 40 se zyada to pass" (5) chakra (loop) - '
          'ek hi kaam baar-baar karana. In paanch cheezon se hi bade program bante hain.'),
    ('tbl', ['Hissa', 'Kaam', 'Python me'],
     [['Variable', 'Data yaad rakhna', 'age = 13'],
      ['Input', 'User se lena', 'input("Naam? ")'],
      ['If-else', 'Shart par faisla', 'if marks > 40:'],
      ['Loop', 'Kaam dohrana', 'for i in range(5):'],
      ['Function', 'Kaam ko naam dena', 'print(), input()']]),
    ('sol', 'Sawaal: "Do sankhyaon ka jod" ka algorithm aur program banao.',
     '(1) Algorithm likho: pehli sankhya lo, doosri sankhya lo, dono ko jodo, jod dikhao, band '
     'karo. (2) Program me pehla kadam: a = input("Pehli sankhya? ") - user se lena. (3) '
     'Doosra: b = input("Doosri sankhya? "). (4) Dhyan do: input() text deta hai, isliye '
     'int(a) + int(b) karna padta hai - warna "2" aur "3" se "23" aayega! (5) Aakhir: '
     'print("Jod:", int(a) + int(b)) - ab jawab 5 aayega.'),
    ('warn', 'Galti: bug se darna. Program ka pehla roop galat hota hai - usi ko test karke '
             'theek karna hi "debugging" hai. Bade programmer bhi 10 baar likhte hain, isliye '
             'galti par rusva nahi hota - seekhne wala chalte rehta hai.'),
    ('note', 'Yaad rakho: "algorithm" naam Fazari (Persian) ganitgya al-Khwarizmi se aaya hai. '
          'Algorithm ka matlab hai "charn-baddh vidhi" - isliye pehle kaagaz par steps likho, '
          'phir code karo: "soch pehle, code baad me".'),
    ('quiz', 'Programming kya hai?', 'Computer ko kadam-ba-kadam aadesh dena.'),
    ('quiz', 'Bug aur debug me antar?', 'Bug galti hai; debug us galti ko dhoondh kar thik karna.'),
    ('try', 'Mera algorithm', 'Roz ke kisi kaam (brush karna, bicycle chalana) ka algorithm 5 '
            'steps me likho. Phir class me suna kar dekho - koi kadam chhoot gaya to pakda jayega.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Algorithm ka matlab?', 'Kaam karne ki charn-baddh vidhi.'),
        ('Pehla program kaunsa likhte hain?', 'print("Namaste Duniya!")'),
        ('If-else kis liye?', 'Shart par faisla lena - pass ya fail.'),
        ('Loop ka faayda?', 'Ek hi kaam baar-baar - code chhota rehta hai.'),
        ('Variable kya hai?', 'Yaad rakhne ka dabba - jaise age = 13.'),
        ('int() kyun lagate hain?', 'Text ko number me badalne ke liye.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 9: India - Agriculture and Industries
# --------------------------------------------------------------------------
DEEP[(8, 'school-extra', 'ch09-agriculture-industries')] = [
    ('h2', '1. Kheti - Bharat ki reedh'),
    ('p', 'Kheti (agriculture) Bharat ka mukhya vyavsay hai - aadhe se zyada log kheti aur usse '
          'jude kaam me lagte hain, isliye kheti ko "desh ki reedh (backbone)" kehte hain. '
          'Fasal teen mausam me hoti hai: kharif (barish - dhaan, makka, kapas), rabi (sardi - '
          'gehun, sarson, chana) aur zaid (garmi - tarbooz, kakdi, moong). Kheti ka kaam mitti, '
          'paani, mausam aur mehnat - chaaron par nirbhar hai'),
    ('tbl', ['Fasal-mausam', 'Samay', 'Faslein'],
     [['Kharif', 'June-Oct (barish)', 'Dhaan, makka, jowar, kapas'],
      ['Rabi', 'Oct-March (sardi)', 'Gehun, sarson, chana, matar'],
      ['Zaid', 'April-June (garmi)', 'Tarbooz, kakdi, kheera, moong']]),
    ('h2', '2. Sinchai aur aadhunik kheti'),
    ('p', 'Sinchai (irrigation) ke saadhan: nahar, kuaan-boring, talab aur "drip/trickle" - jisme '
          'paani seedha jad me pahunchta hai (70% tak bachat). Aadhunik kheti: unnat beej, khaad, '
          'keetnashak, tractor aur mandi me sahi daam ki jaankari. Saath hi jaivik kheti '
          '(organic farming) ka mahatva badh raha hai - bina rasayan ke, gaaye ke gobar aur '
          'jaivik khaad se'),
    ('tbl', ['Sudhar', 'Faayda'],
     [['Unnat beej', 'Zyada paidavar - rog kam'],
      ['Drip sinchai', 'Paani aur khaad dono bachti hai'],
      ['Jaivik khaad', 'Mitti ki sehhat - shuddh anaaj'],
      ['Mandi/IT jaankari', 'Kisan ko poora daam - bichauliya kam'],
      ['Fasal bima', 'Sookha-barish me nuksaan ki bharpaayi']]),
    ('h2', '3. Udyog - kachche se pakke'),
    ('p', 'Udyog (industry) kachche maal (raw material) ko badal kar tayyar maal banate hain. '
          'Prakar: (1) kachche maal wale udyog - kheti ke paas (chini, soot, aata chakki), (2) '
          'bhaari udyog - loha-ispat, machine, cement, (3) halke udyog - kapda, chappal, khilone, '
          '(4) IT-udyog - software, call-centre, solar-panel. Kheti aur udyog dono milkar desh ki '
          'arthvyavastha chalate hain - kheti anaaj deti hai, udyog auzaar-bijli-machine'),
    ('sol', 'Sawaal: Kheti aur udyog me rishta kaise samjhao - udaharan ke saath',
     '(1) Kheti udyog ko kachcha maal deti hai - kapas se soot aur phir kapda, ganna se chini, '
     'dhaan se chawal-pohe (2) Udyog kheti ko auzaar dete hain - tractor, paani ka pump, '
     'khaad, sinchai ka pipe, bijli (3) Udyog gaon ke logon ko rozgaar dete hain - kaam milta '
     'hai, paisa aata hai, kheti me sudhar hote hain (4) Dono ek saikil ke do pahiye hain - ek '
     'ruk jaye to doosri bhi rukti hai (jaise 2020 me lockdown me udyog band to kheti ko '
     'kharch bhi mushkil hua) (5) Isliye sarkar dono ki madad karti hai - sinchai, bijli, '
     'loan aur bazaar'),
    ('warn', 'Galti: "udyog sirf shehron me hote hain" samajhna. Gaon ke paas bhi udyog hote hain '
             '- chini mill, aata chakki, dairy, haldi-aur papad banane wali chhoti bhi "udyog" '
             'hai. Yehi gramodyog (cottage industry) gaon ki jaan hain'),
    ('note', 'Yaad rakho: Bharat duniya me doodh ka sabse bada, gehun ka doosra aur chawal ka '
          'doosra sabse bada utpadak hai. Aur "Green Revolution" se kheti me anaj badha; '
          '"White Revolution" se doodh. Hariyali ke saath "jal" ka dhyan - drip + rainwater '
          'harvesting - ab sabse zaroori hai'),
    ('quiz', 'Fasal ke teen mausam kaun-kaun?', 'Kharif, rabi, zaid'),
    ('quiz', 'Drip sinchai ka faayda?', 'Paani seedha jad me - 70% tak bachat'),
    ('try', 'Meri mausam diary', 'Ek hafte tak mausam aur kheti ka kaam dekho (barish, dhoop, '
            'buwai, katai) - 6 panktiyon me likho ki mausam ka kheti par kya asar hua'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Kharif fasal ke do udaharan?', 'Dhaan aur makka'),
        ('Rabi ki fasal kab hoti hai?', 'Sardi me - Oct se March (gehun, sarson)'),
        ('Kheti ko desh ki reedh kyun?', 'Aadhe se zyada log kheti me lage hain - anaaj deti hai'),
        ('Chini kis udyog me banta hai?', 'Kheti-par-aadharit udyog me - ganne se'),
        ('Jaivik kheti kya hai?', 'Bina rasayan ki kheti - gobar/jai-vik khaad'),
        ('Udyog kheti ko kya dete hain?', 'Tractor, pump, khaad, bijli - auzaar aur saadhan'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 10: Disaster Management
# --------------------------------------------------------------------------
DEEP[(8, 'school-extra', 'ch10-disaster-management')] = [
    ('h2', '1. Aapda kya hai?'),
    ('p', 'Aapda (disaster) wo chhoti ya badi ghatna hai jo achanak aanewali ho aur jaan-maan-'
          'dhan ka bada nuksaan kare. Do prakar: prakritik aapda - bhukamp (earthquake), baadh, '
          'sookha, toofan, tsunami, bhooskharan; aur manav-krit aapda - aag, rail-durghatna, '
          'rasayan-gas leak, sadein ka bhidbhad. Aapda se pehle ki taiyari ko "aapda prabandhan" '
          'kehte hain - ise teen hisson me baantte hain: pehle (taiyari), dauran (bachav) aur '
          'baad me (punarvasa aur madad)'),
    ('tbl', ['Aapda', 'Pehchaan', 'Kya karein'],
     [['Bhukamp', 'Zameen ka hilna', 'Mazboot mez ke neeche; lift se na chadhein'],
      ['Baadh', 'Nadi-talab ka bhar dena', 'Oonchi jagah jaayein; bijli chhuein nahi'],
      ['Aag', 'Dhuaan aur lau', 'Ruk kar, lipte kapde se dhak kar niklein; 101'],
      ['Toofan', 'Aandhi-tufaan', 'Ghar ke andar - khidki door; radio sunein'],
      ['Sookha', 'Baarish na hona', 'Paani bachao; fasal bima; drip']]),
    ('h2', '2. Aapda ke dauran ke saat niyam'),
    ('p', 'Aapda ke dauran: (1) ghabrana nahi - shaant raho, suraj saans lo (2) pehle apni '
          'suraksha, phir doosron ki - warna dono fans jaate hain (3) bijli aur gas band karo '
          '(4) bade ki baat maano - school ki drill yaad karo (5) afwaah na phailao - sirf '
          'sarkari khabar par bharosa (6) emergency number yaad rakho - 112, 101 (fire), 108 '
          '(ambulance), 1078 (disaster) (7) doosron ki madad karo - paani, kamble, khoon.'),
    ('tbl', ['Number', 'Kaam'],
     [['112', 'Sabhi aapda - ek number'],
      ['101', 'Fire brigade - aag'],
      ['108 / 102', 'Ambulance - ilaaj'],
      ['1078', 'Aapda prabandhan - baadh-bhukamp'],
      ['1098 / 1090', 'Bachcha / Mahila helpline']]),
    ('h2', '3. Aapda ke baad aur taiyari'),
    ('p', 'Aapda ke baad: ghaayalon ki madad, paani ka intezam, jagah ki safai, aur "punarnirman '
          '(reconstruction)" Taiyari ke tarike: school me drill - "bhukamp me bachav", ghar me '
          'pehli madad (first-aid) ka dabba, khaana-paani ka reserve, torche-battery, zaroori '
          'dastavez ki copy aur paanch sadasya ke "family plan" - kahan milna hai, kaun kya '
          'laayega. Taiyari se bachav - yeh hi asli formula hai: "Taiyari = 90% bachav"'),
    ('sol', 'Sawaal: Bhukamp ke waqt school me hone wale chaar zaroori kadam likho',
     '(1) Zameen hile to turant "ruk kar, jhuk kar, pakad kar" - mazboot bench/mez ke neeche '
     'jaao (2) Khidki-shishe aur almari se door raho - doosri thok (aftershock) ke liye tayaar '
     'raho (3) Hilti band hone par school ke khule maidan me jaao - building se door (4) '
     'Bhaag-daud mat karo, lift ka istemal bilkul nahi - seedhiyan use karo (5) Baad me '
     'teacher ke anusaar haazari-do, madad karo aur afwaah na phailao - dhiraj hi bachaata '
     'hai'),
    ('warn', 'Galti: bhukamp me bhaag kar seedhiyan/lift par jaana ya khidki par jhukna. Lift me '
             'phans jaana sabse khatarnak hai. Aur afwaahi khabar (jaise "kaal teen baje bhukamp '
             'aayega") sirf dar failati hai - aisi khabar ko kisi ko na bhejo'),
    ('note', 'Yaad rakho: "aapda" ka doosra naam "achanakparn (suddenness)" hai - isliye jawab '
          'bhi achanak aur tayyar chahiye. Bharat me "NDMA (National Disaster Management '
          'Authority)". Aapda par kaam karti hai aur "Aapatkaleen (emergency)" me sena-NDRF '
          'madad ko pahunchti hai - NDRF ko "rescue ke hero" kehte hain'),
    ('quiz', 'Aapda ke teen daur?', 'Pehle (taiyari), dauran (bachav), baad (punarnirman)'),
    ('quiz', 'Aag ke liye emergency number?', '101 (aur 112 sabhi aapda ke liye)'),
    ('try', 'Family plan', 'Apne ghar ka aapda-plan banao: nikalne ka rasta, milne ki jagah, '
            'emergency numbers, first-aid box aur ek torche 8 panktiyon me likho'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Prakritik aur manav-krit aapda ke do-do udaharan?', 'Prakritik - bhukamp, baadh; manav '
         'krit - aag, gas leak'),
        ('Aapda me sabse pehle kya karna?', 'Ghabrana nahi - shaant reh kar suraj saans aur apni '
         'suraksha'),
        ('NDRF ka kaam kya hai?', 'Aapda me logon ko bachana - rescue aur relief'),
        ('Taiyari me kya-kya rakhein?', 'First-aid box, paani-khaana, torche, dastavez ki copy, '
         'emergency number'),
        ('Afwaah kyun khatarnak?', 'Log galat faisla karte hain - bheed aur bhaag-daud se nuksaan '
         'badhta hai'),
        ('School drill ka faayda?', 'Sahi abhyas - aapda me kya karna hai, yeh yaad rah jaata '
         'hai'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 11: Consumer Rights and Awareness
# --------------------------------------------------------------------------
DEEP[(8, 'school-extra', 'ch11-consumer-rights')] = [
    ('h2', '1. Upbhokta (consumer) kaun?'),
    ('p', 'Upbhokta wo hai jo cheez ya seva kharidta hai - dukaan se chawal, gas, ilaaj, ya '
          'bus ka ticket. Upbhokta ke paas chhah adhikaar hote hain - "Consumer Protection Act" '
          'se: (1) suraksha ka adhikaar (2) jaankari ka adhikaar (3) chunav ka adhikaar (4) '
          'sunwai ka adhikaar (5) kshatipurti (muavza) ka adhikaar aur (6) upbhokta shiksha ka '
          'adhikaar. Kharidne se pehle hisaab-maangna hamara haq hai'),
    ('tbl', ['Adhikaar', 'Matlab', 'Udaharan'],
     [['Suraksha', 'Nuksaan wali cheez se bachav', 'Expired khaana na bechein'],
      ['Jaankari', 'Sahi baat pata ho', 'Tareekh, MRP, saamagri'],
      ['Chunav', 'Bahut me se chuno', 'Do brand me se ek'],
      ['Sunwai', 'Shikayat suni jaaye', 'Council me complaint'],
      ['Kshatipurti', 'Nuksaan ka muavza', 'Paise wapas / badle'],
      ['Shiksha', 'Adhikaar ki jaankari', 'School me consumer day']]),
    ('h2', '2. Shikayat kaise karein?'),
    ('p', 'Shikayat ka rasta: (1) pehle bill/parchi sambhal kar rakho - sabse bada saboot (2) '
          'Dukaandaar se seedha shikayat - shaant raho, galti batao (3) na maane to "upbhokta '
          'suraksha manch (consumer court)" me complaint - zila/rajya/rashtriya star par (4) '
          'jaankari ke liye toll-free "1800-11-4000" ya "consumerhelpline.gov.in" (5) online '
          'kharidari me "return/replace" ka niyam use karo. Yaad rakho: complaint likhit me aur '
          'bill ke saath - tab hi kaam banta hai'),
    ('tbl', ['Sthiti', 'Kya karein'],
     [['Nakli ya kharab maal', 'Bill ke saath badalne ko keho - na maane to shikayat'],
      ['MRP se zyada daam', 'MRP dikha kar poocho - raseed lo'],
      ['Expiry date par', 'Turant badlo - khaana swasthya ka sawaal'],
      ['Online order galat', 'Return/Refund - screenshot rakho'],
      ['Seva kharab (bus/doctor)', 'Likhit shikayat - bill/ticket ke saath']]),
    ('h2', '3. Jaagruk upbhokta ki aadatein'),
    ('p', 'Jaagruk upbhokta ki aadatein: bill/hisaab maango, MRP aur tareekh dekho, "isi kharidne '
          'par majboori nahi" - tulna karo, bhesh badal ke bechne wale (magician) se bacho, aur '
          'jhoothi reklam par bharosa nahi. Aur ek zaroori baat: "cheez sasti hai" yeh soch kar '
          'kharidna chhodo - zaroorat dekho. Online me "cash on delivery" aur "return policy" '
          'dekho. Jaagruk upbhokta se hi vyapari sudharte hain'),
    ('sol', 'Sawaal: Ek dukaan ne tumhe expired biscuit de diya - kya karoge? Chaar kadam likho',
     '(1) Pehla kadam: biscuit ka packet aur bill sambhal kar rakho - yeh saboot hai (2) '
     'Doosra: shaant bhaav se dukaandaar ko dikhao - "tareekh nikal gayi hai, badal dijiye" (3) '
     'na maane to likhit shikayat likho aur "upbhokta suraksha manch" me jaao - ya consumer '
     'helpline "1800-11-4000" par call/online complaint (4) Saath me yeh bhi kaho ki "nukla '
     'hotspot" - khaana kharab hone se swasthya ka khatra hai, isliye shikayat sirf paise ke '
     'liye nahi (5) Aakhir me: mul (muavza) lo aur dukaan se sabk - aage se tareekh dekh '
     'kar hi kharido'),
    ('warn', 'Galti: bina bill kharidna aur "chhoti baat hai" keh kar chhod dena. Bina bill '
             'shikayat kamzor hoti hai - aur chhodi hui galti dobara hoti hai. Saath hi shikayat '
             'me gaali-dhamki na ho - shikayat "saboot + niyam" se jeeti jaati hai'),
    ('note', 'Yaad rakho: "Jago Grahak Jago" sarkar ka prasiddh program hai - 24 December ko '
          '"National Consumer Day" manaya jaata hai kyunki 1986 me isi din Consumer Protection '
          'Act bana tha. Aur 2019 ke naye kanoon me "e-commerce" (online) upbhokta bhi shaamil '
          'hai - online dhokhe par bhi shikayat ho sakti hai'),
    ('quiz', 'Upbhokta ke chhah adhikaar batao', 'Suraksha, jaankari, chunav, sunwai, '
            'kshatipurti, shiksha'),
    ('quiz', 'Shikayat ke liye sabse bada saboot?', 'Bill / raseed'),
    ('try', 'Bill ki jaanch', 'Ghar ki ek kharidin (khaana, school bag ya bijli ka bill) chuno '
            'aur dekho: MRP, tareekh, bill hai ya nahi 6 panktiyon me likho'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Consumer Protection Act kis saal aaya?', '1986 - 24 December (National Consumer Day)'),
        ('MRP ka poora naam?', 'Maximum Retail Price - adhikatam khudra mulya'),
        ('Expired cheez bechna kis adhikaar ka ullanghan?', 'Suraksha ka adhikaar'),
        ('Shikayat kahan ki jaati hai?', 'Upbhokta suraksha manch / consumer court / helpline '
         '1800-11-4000'),
        ('Online kharidari me kya dekhein?', 'Return/refund policy, seller ki jaankari aur '
         'review'),
        ('Jaagruk upbhokta ki ek aadat', 'Bill lena aur tareekh-MRP dekhna'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 12: Human Rights and Duties
# --------------------------------------------------------------------------
DEEP[(8, 'school-extra', 'ch12-human-rights')] = [
    ('h2', '1. Manav adhikaar kya hain?'),
    ('p', 'Manav adhikaar (human rights) wo adhikaar hain jo har insaan ko sirf insaan hone ke '
          'naate milte hain - janm se hi, bina kisi bhedbhaav ke. Inme shaamil hai: jeevan ka '
          'adhikaar, shiksha ka adhikaar, svaasthya, samanata, swatantrata, kaam aur samman '
          '"Universal Declaration of Human Rights (UDHR)" 10 December 1948 me United Nations ne '
          'banaya - isiliye 10 December ko "Manav Adhikaar Divas" manate hain'),
    ('tbl', ['Adhikaar', 'Matlab', 'Bharat me'],
     [['Jeevan ka adhikaar', 'Jaan ki suraksha', 'Article 21 - mool adhikaar'],
      ['Samanata', 'Bhedbhaav nahi', 'Article 14-18'],
      ['Shiksha', 'Muft aur anivarya shiksha', 'Article 21A, RTE 2009'],
      ['Swatantrata', 'Bolna-ghumnaa-kam karne ki azadi', 'Article 19'],
      ['Shoshan ke viruddh', 'Begar-bal-majduri nahi', 'Article 23-24'],
      ['Bhaasha-sanskriti', 'Apni bhaasha-dharm ki raksha', 'Article 29-30']]),
    ('h2', '2. Adhikaar aur kartavya ka jodha'),
    ('p', 'Adhikaar ke saath kartavya bhi juda hai - ek sikka do pehlu. Mool kartavya (Article '
          '51A) me 11 kartavya hain: samvidhaan ka aadar, rashtriya dhwaj-gaan, ekta, prakruti-'
          'vaatavaran ki raksha, shiksha, manav adhikaar ka samman. Kartavya ke bina adhikaar '
          '"shor" ban jaate hain - jaise bolne ki azadi ke saath "jhooth aur nafrat na failane" '
          'ki zimmedari. Isi tarah doosron ke adhikaar ka aadar karna apna kartavya banta hai'),
    ('tbl', ['Adhikaar', 'Saath ka kartavya'],
     [['Bolne ki azadi', 'Jhooth-nafrat se bachna'],
      ['Shiksha ka adhikaar', 'Padhna aur doosron ko padhana'],
      ['Safai-svaasthya', 'Khud safai rakhna - kachra alag'],
      ['Vote ka adhikaar', 'Matdan karna, sahi chunna'],
      ['Vaatavaran', 'Paani-bijli bachana, paudhe lagana']]),
    ('h2', '3. Adhikaron ki raksha kaun karta hai?'),
    ('p', 'Adhikaron ki raksha: (1) samvidhan aur mool adhikaar (bhaag 3) (2) adalat - Article 32 '
          'se sidha Supreme Court jaana (3) "National Human Rights Commission (NHRC)" - shikayat '
          'sun kar sarkar ko sujhaav deti hai (4) police aur prashasan - kanoon lagu karte hain '
          '(5) aam log aur media - jaagrukta se anyay par aawaaz uthti hai. Aur bachchon ke liye '
          'khaas: "Bachchon ka Adhikaar (Child Rights) - shiksha, suraksha, khel, poashan aur '
          'bhedbhaav se mukt jeevan.'),
    ('sol', 'Sawaal: "Adhikaar aur kartavya ek sikka ke do pehlu hain" - udaharan se samjhao',
     '(1) Adhikaar hamein milta hai; kartavya hamein nibhana padta hai - dono ek doosre se jude '
     'hain (2) Udaharan 1: mujhe shiksha ka adhikaar hai, aur mera kartavya hai ki main '
     'padhun aur imtihaan me mehnat karun (3) Udaharan 2: mujhe bolne ki azadi hai, par '
     'jhooth ya kisi ke khilaf nafrat failane ka kartavya nahi (4) Udaharan 3: mujhe safai ka '
     'adhikaar hai, par kachra sadak par phenkna mera kartavya nahi - safai rakhna hai (5) '
     'Isliye jo sirf adhikaar maangta hai aur kartavya bhoolta hai, woh doosron ke adhikaar '
     'cheen leta hai - santulan hi loktantra chalata hai'),
    ('warn', 'Galti: "adhikaar ka matlab manmaani" samajhna. Adhikaar ki bhi seema hai - public '
             'order, morality aur doosron ke adhikaar. Azadi ka galat istemal karna apne adhikaar '
             'ko hi kamzor karta hai'),
    ('note', 'Yaad rakho: UDHR (1948) ke 30 anuchhed hain aur usme "sabhi insaan azad aur samman '
          'aur adhikaaron me barabar paida hote hain" likha hai. Bharat ne ise apnay Samarpan '
          '(sacred pledge) me shamil kiya. Aur "manav adhikaar divas" 10 December ko manate '
          'hain'),
    ('quiz', 'Manav adhikaar divas kab manate hain?', '10 December - UDHR 1948 ki yaad me'),
    ('quiz', 'Mool kartavya kahan likhe hain?', 'Samvidhan ke bhaag 4A me - Article 51A (11 '
            'kartavya)'),
    ('try', 'Adhikaar-kartavya chart', 'Ek chart banao - ek taraf tumhare 5 adhikaar aur doosri '
            'taraf unse jude 5 kartavya. Class me laga kar dikhao'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Manav adhikaar kise kehte hain?', 'Janm se milne wale adhikaar - jeevan, shiksha, '
         'samanata'),
        ('UDHR kab bana?', '1948 me - United Nations ne banaya'),
        ('Article 21 kya kehta hai?', 'Jeevan aur vyaktigat swatantrata ka adhikaar'),
        ('NHRC kya hai?', 'National Human Rights Commission - adhikaar ki raksha ki sanstha'),
        ('Bachchon ke do adhikaar likho', 'Shiksha aur suraksha - khel aur poashan bhi'),
        ('Adhikaar ke saath kya zaroori?', 'Kartavya aur doosron ke adhikaar ka aadar'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 13: Environmental Conservation
# --------------------------------------------------------------------------
DEEP[(8, 'school-extra', 'ch13-environment-conservation')] = [
    ('h2', '1. Paryavaran ke teen hisse'),
    ('p', 'Paryavaran ke teen bade hisse hain: vaayu (hawa), jal (paani) aur bhoomi (mitti) - '
          'aur inme rahne wale jeev. Inhe "prakriti ke teen stambh" kehte hain. Pradushan '
          '(pollution) in teenon ko kharab karta hai: hawa me dhuaan-dhool, paani me ganda '
          'nivas (sewage) aur plastic, mitti me rasayan aur kachra. Chunki sab jeev inhi par '
          'nirbhar hain, pradushan ka matlab - apna hi ghar ganda karna'),
    ('tbl', ['Pradushan', 'Kaaran', 'Bachav'],
     [['Vaayu (hawa)', 'Gadi-dhuaan, factory, parachin', 'Public transport, ped, solar'],
      ['Jal (paani)', 'Ganda paani, plastic, karkhane', 'Recycle, rain water, saaf karo'],
      ['Bhoomi (mitti)', 'Kachra, rasayan, plastic', 'Compost, plastic band'],
      ['Dhwani', 'Horn, recorder, machine', 'Silence zone, kam shor'],
      ['Plastic', 'Polybag, wrapper', 'Kapde ka thaila, 5R']]),
    ('h2', '2. Bachav ke paanch mantra - 5R'),
    ('p', 'Bachav ke paanch mantra: Refuse (mana karo - polybag nahi), Reduce (kam karo - kagaz-'
          'bijli-paani), Reuse (doobara use karo - botal, thaile), Recycle (naya banao - kagaz-'
          'plastic-dhatu), Rot (compost - geela kachra khaad). Iske saath: paudhe lagao - ek ped '
          'sal bhar me saikdon kilo oxygen deta hai, 20% dhool rokta hai. Paani bachao - '
          'rainwater harvesting aur drip sinchai. Aur safai me bhaag lo - school-ghar-mohalle '
          'me kachra alag karo'),
    ('tbl', ['5R', 'Matlab', 'Udaharan'],
     [['Refuse', 'Mana karo', 'Polybag nahi - kapde ka thaila'],
      ['Reduce', 'Kam karo', 'Kagaz-bijli paani ki bachat'],
      ['Reuse', 'Doobara use', 'Botal me paani, dibbe me kalemdan'],
      ['Recycle', 'Naya banao', 'Kagaz se recycle kaagaz'],
      ['Rot', 'Compost', 'Geele kachre se khaad']]),
    ('h2', '3. Bade kadam aur jaagrukta'),
    ('p', 'Bade kadam: solar-pawan urja, CNG-electric bus, "Swachh Bharat" abhiyaan, plastic '
          'par rok, "Van Mahotsav" me ped lagana aur "jal shakti" abhiyaan. Jaagrukta ke chhote '
          'kadmon ka bada asar hota hai - ek classroom me "kagaz ka dabba, plastic ka dabba, '
          'geela kachra" - teen dabbe rakhne se hi safai ka paath ban jaata hai. Aur yaad '
          'rakho: paryavaran ki raksha sirf sarkar ka kaam nahi - har nagrik ka kartavya hai, '
          'aur "aadat" hi asli sudhar hai'),
    ('sol', 'Sawaal: Apne school me paryavaran bachane ke paanch kadam sujhaao',
     '(1) Teen kachra-dabbe - geela (compost), sookha (recycle), aur plastic - har corridor me '
     '(2) Paani ki bachat - tap band karna, leak thik karna aur baarish ka paani gaddhe/'
     'harvesting me (3) Bijli ki bachat - din me light band, fan ki speed sahi, LED bulb (4) '
     'Khel ka kona (garden) - har class ek paudha, "Van Mahotsav" me ped lagana (5) Jaagrukta '
     '- poster, nukkad natak aur "eco-club" - aur mahine me ek safai abhiyaan. Isse school '
     'saaf bhi hoga aur aadat bhi'),
    ('warn', 'Galti: pradushan ko sirf "bade shehron ka problem" samajhna. Gaon me bhi plastic, '
             'jal-pradushan aur mitti ki kharabi ho rahi hai - aur hawa-paani ki gandagi '
             'sehad-sehad me nahi rukti, woh sabko pahunchti hai'),
    ('note', 'Yaad rakho: ek ped ek saal me lagbhag 20-25 kg carbondioxide leta hai aur '
          'aokshijan deta hai - isliye "ped lagao" sirf nara nahi, sabse sasta suraksha-kavach '
          'hai. Aur "World Environment Day" 5 June ko manate hain - is din apne ilaake me ek '
          'ped zaroor lagao'),
    ('quiz', 'Paryavaran ke teen stambh?', 'Vaayu, jal, bhoomi'),
    ('quiz', '5R ke paanch shabd?', 'Refuse, Reduce, Reuse, Recycle, Rot'),
    ('try', 'Mera 5R plan', 'Ek hafte tak apne ghar ka kachra dekho aur likho: kaunsa kachra '
            'kam ho sakta hai, kaunsa reuse aur kaunsa compost 8 panktiyon me plan likho'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Vaayu pradushan ke do kaaran', 'Gaadi-dhuaan, factory/parachin ka dhuaan'),
        ('Jal pradushan se kya hani?', 'Paani peene layak nahi - bimari aur jeev-mrityu'),
        ('Compost kya hai?', 'Geele kachre se bana khaad - Rot'),
        ('Ek ped ke do laabh', 'Aokshijan aur dhool-rokn'),
        ('Swachh Bharat abhiyaan kya hai?', 'Safai aur kachra-prabandhan ka rashtriya abhiyaan'),
        ('World Environment Day kab?', '5 June'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 14: Drawing and Rendering Techniques
# --------------------------------------------------------------------------
DEEP[(8, 'school-extra', 'ch14-rendering-techniques')] = [
    ('h2', '1. Rendering kya hai?'),
    ('p', 'Rendering matlab chitr me gehrai (depth) aur 3D prabhav lana - jaise gola (sphere) '
          'ko kaagaz par "thos" dikhana. Iske teen bade saadhan: roshni (light), chhaya '
          '(shadow) aur tone (gehra-halka rang). Rendering ke bina chitr "flat" lagta hai - jaise '
          'chart par bana ghar surya ki taraf se hi dikhta hai. Isliye pehle tai karo ki roshni '
          'kahan se aa rahi hai - uske hisaab se har cheez par "light side" aur "shadow side" '
          'banegi'),
    ('tbl', ['Shabd', 'Matlab'],
     [['Rendering', 'Chitr me 3D prabhav - gehrai lana'],
      ['Light source', 'Roshni ki disha - sooraj/bulb'],
      ['Highlight', 'Sabse roshni wala hissa'],
      ['Shadow', 'Chhaya - jahan roshni nahi pahunchti'],
      ['Tone', 'Ek hi rang ke gehra-halka roop']]),
    ('h2', '2. Techniques - kaam karne ke tarike'),
    ('p', 'Techniques: (1) Hatching - paas-paas seedhi rekhaon se gehraai (2) Cross-hatching - '
          'rekhaon ko cross karke zyada gehraai (3) Stippling - chhote binduyon (dots) se '
          'shading (4) Blending - pencil/kaagaz se mulayam (smooth) naam (5) Smudging - '
          'ragad kar phailana (6) Scribbling - tedhi-medhi rekhaon se texture. Aur "tonal '
          'value" - safed se kaale tak ek ladder, jisse pata chale kaunsi jagah kitni gehari '
          'hogi'),
    ('tbl', ['Technique', 'Kaise', 'Kahan achha lage'],
     [['Hatching', 'Paas-paas lines', 'Patte, kapda, chhat'],
      ['Cross-hatching', 'Lines ko cross', 'Gehra chhaya - ped, deewar'],
      ['Stippling', 'Bindu se shading', 'Aasman, chehra'],
      ['Blending', 'Mulayam ragad', 'Gola, phal, gaal'],
      ['Smudging', 'Ungli/kaagaz se phailana', 'Dhuaan, badal']]),
    ('h2', '3. Prakriti se seekho - practice'),
    ('p', 'Prakriti sabse bada guru hai: seb ka gola, kelaa ka curve, patta ki naas - har cheez '
          'me light-shadow ka khel hai. Practice ke paanch step: (1) pehle halka outline banao '
          '(HB pencil), (2) light ki disha maano, (3) ek hi jagah se shading shuru - sabse gehra '
          'hissa pehle, (4) tone ladder banao (safed, halka, madhyam, gehra, kaala), (5) aakhir '
          'me highlight chhodo - roshni ka bindu kabhi mat bharna. Roz 15 minute ka abhyas '
          'saikdon trick se behtar hai'),
    ('sol', 'Sawaal: Ek gola (sphere) ka rendering kaise karoge - paanch kadam likho',
     '(1) Pehla kadam: halke haath se gola banao aur light source ki disha tay karo (jaise '
     'upar-dahine se) (2) Doosra: jis taraf roshni hai wahan halka chhodo aur thoda '
     'urooj (high) - "highlight" chhodo (3) Teesra: ulti taraf (neeche-baayein) me dheere-'
     'dheere cross-hatching se shading karo - sabse gehra kinare par (4) Chautha: gola ke '
     'neeche "chhaya (cast shadow)" banao - yahi zameen par tikaata dikhata hai (5) Paanchva: '
     'safed pencil/unghi se kinare mulayam karo (blend) - bas, gola ubhar aaya'),
    ('warn', 'Galti: pehle hi kaali pencil (6B) se shuru karna aur highlight bhi bhar dena. '
             'Hamesha 2H-2B se shuru karo aur "kaala" sabse aakhir me - warna chitr ganda '
             'aur flat lagta hai. Highlight ka chhoote rehna hi chitr me jaan daalta hai'),
    ('note', 'Yaad rakho: "pencil grade" - H (hard, halka), B (black, gehra), HB beech ka. '
          'Rendering me 2H outline ke liye, 2B shading ke liye aur 6B sabse gehra hisse ke liye - '
          'aur blending ke liye kaagaz ki "stump" ya ungli'),
    ('quiz', 'Rendering ka matlab?', 'Chitr me 3D prabhav - gehrai aur chhaya lana'),
    ('quiz', 'Hatching aur stippling me antar?', 'Hatching rekhaon se; stippling binduyon se'),
    ('try', 'Tone ladder', 'Ek halki pencil se 5 dabbe banao: safed, halka, madhyam, gehra, kaala '
            'Phir ek seb (ya gola) banao - isi ladder ke hisaab se shading karo'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Highlight kya hai?', 'Sabse roshni wala hissa - sabse pehle chhoda jaata hai'),
        ('Chhaya (shadow) kyun zaroori?', 'Isse vastu zameen par tiki aur thos dikhti hai'),
        ('Kaunsi pencil outline ke liye?', '2H (hard, halki)'),
        ('Blending ka faayda?', 'Shading mulayam - tokhe (smooth) roop'),
        ('Tone ladder kya hai?', 'Safed se kaale tak gehraai ka kram'),
        ('Rendering me sabse aakhri kaam?', 'Sabse gehra hissa aur ant me jaanch - highlight '
         'chhoda rahe'),
    ]),
]

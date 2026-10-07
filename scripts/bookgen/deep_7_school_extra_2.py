#!/usr/bin/env python3
"""
deep_7_school_extra_2.py - Class 7 School Subjects, units 9-16.

GK: climate-vegetation, resources, democracy-local govt, science-tech,
mental health. Art: principles of design, watercolour, miniature painting.
Roman school-Hinglish.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Unit 9: India - Climate, Natural Vegetation and Wildlife
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch09-climate-vegetation')] = [
    ('h2', '1. Mausam aur jalvayu (climate)'),
    ('p', 'Mausam (weather) roz badalta hai - aaj dhoop, kal barish. Climate kai saalon ka ausat '
          'mausam hota hai - "Bharat garam-gilaa mulk hai" yeh climate ki baat hai. Bharat ka climate '
          'monsoon se chalta hai - garmi me zameen garam hoti hai, samudra se hawa paani lekar aati '
          'hai aur barish hoti hai. Himalaya hawa ko rokta hai, isliye mausam me farak aata hai - '
          'Rajasthan me kam, Meghalaya me sabse zyada barish.'),
    ('tbl', ['Ritu', 'Samay', 'Khaas baat'],
     [['Garmi', 'March-May', 'Garam hawa, loo, sabse zyada tap'],
      ['Monsoon', 'June-September', 'Dakshin-paschim monsoon se barish'],
      ['Retreating monsoon', 'October-November', 'Barish kam, cyclone ka khatra'],
      ['Sardi', 'December-February', 'Thanda, kuchh jagah barish-shirti']]),
    ('h2', '2. Prakritik vanaspati (natural vegetation)'),
    ('p', 'Jahan barish zyada, wahan ghane sada-bahar hare (evergreen) jungle - jinke patte saal-bhar '
          'hare rehte hain (sandalwood, rosewood). Jahan barish kam, wahan patjhadi (deciduous) jungle '
          '- jaise saal, sagwan - jo sardi me patte jhaad dete hain. Bahut kam barish wale ilaake me '
          'kantile paudhe (cactus) aur jhaadiyan hoti hain. Pahadi ilaake me unchai ke saath badlav - '
          'sabse neeche patjhadi, upar cheed-deodar (coniferous), phir alpine ghaas.'),
    ('tbl', ['Vanaspati', 'Barish', 'Udaharan'],
     [['Sada-bahar hare', '200 cm se zyada', 'Sandal, rosewood, rubber'],
      ['Patjhadi', '70-200 cm', 'Saal, sagwan, aam, peepal'],
      ['Kantile/jhaadi', '70 cm se kam', 'Cactus, khejri, babool'],
      ['Mangrove', 'Samudri kinara', 'Sundari (Sunderban)'],
      ['Alpine', 'Pahad ki unchai', 'Cheed, deodar, ghaas']]),
    ('h2', '3. Vanyajeev aur unki suraksha'),
    ('p', 'Bharat me sher, bagh, hathi, gaur, rhino, nilgai aur kai pakshi-paude milte hain. Jungle '
          'katne se jaanwaro ke ghar kam ho rahe hain - isliye suraksha zaroori hai: rashtriya udyan '
          '(national park) jaise Jim Corbett, ran-bhoomi (sanctuary), aur Project Tiger/Project '
          'Elephant jaise kaaryakram. Bharatiya samvidhan me Article 48A aur 51A(g) se jungle aur '
          'vanyajeev ki raksha ka farz sabhi nagarikon ka hai.'),
    ('sol', 'Sawaal: Bharat ke climate par monsoon ka kya asar padta hai? Chaar baat likho.',
     '(1) Monsoon se hi zyadatar barish aati hai - kheti isi par nirbhar hai. (2) Barish se nadiyan, '
     'talaab aur bhu-jal bharte hain. (3) Barish ke hisaab se jungle - ghane ya patjhadi - bante '
     'hain. (4) Monsoon ruk jaaye to sookha, zyada aaye to baadh - dono ka khatra. (5) Aakhir me '
     'likho: isliye Bharat ki arthvyavastha ko "monsoon ka jua" kaha jaata hai.'),
    ('warn', 'Galti: mausam aur climate ko mila dena. Mausam aaj-kal ka hai (kal barish), climate '
             'saalon ka ausat (Bharat garam-gila). Sawaal me "climate" likha ho to 30 saal ka pattern '
             'likho.'),
    ('note', 'Yaad rakho: Mawsynram-Cherrapunji (Meghalaya) duniya me sabse zyada barish wale ilaake '
             'me aata hai; Rajasthan ke Jaisalmer me sabse kam. "Sundarbans" mangrove jungle hai - '
             'Royal Bengal tiger aur Sundari ped ke liye mashhoor; yeh UNESCO site bhi hai.'),
    ('quiz', 'Bharat me barish ka sabse bada kaaran kya hai?', 'Monsoon hawayein - khaas kar '
            'dakshin-paschim monsoon.'),
    ('quiz', 'Patjhadi jungle ki pahchaan kya hai?', 'Ped sardi me patte jhaad dete hain - jaise saal, '
            'sagwan.'),
    ('try', 'Mera mausam chart', 'Ek hafta roz mausam likho - tap, badal, barish. Phir bolo: yeh '
            '"mausam" tha ya "climate" ka hissa? Neeche apne ilaake ka ek line ka climate likho.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Mausam aur climate me antar likho.', 'Mausam roz badalta hai; climate saalon ka ausat.'),
        ('Bharat me kitni ritu maani jaati hain?', 'Chaar main - garmi, monsoon, retreating monsoon, '
         'sardi.'),
        ('Sada-bahar hare jungle kahan milte hain?', 'Zyada barish wale ilaake - paschim ghats, '
         'uttar-poorv.'),
        ('National park ka ek udaharan do.', 'Jim Corbett (Uttarakhand), Kaziranga (Assam).'),
        ('Project Tiger ka maksad kya hai?', 'Bagh ki sankhya aur unke ghar (jungle) bachana.'),
        ('Mangrove jungle ka mashhoor udaharan?', 'Sundarbans - Sundari ped aur Royal Bengal tiger.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Alpine vanaspati kahan hoti hai?', 'Pahadon ki zyada unchai par - cheed, deodar, ghaas.'),
        ('Vanyajeev kam kyun ho rahe hain?', 'Jungle katne, shikaar aur pradushan se.'),
        ('Samvidhan me jungle ki raksha ka article?', 'Article 48A aur 51A(g).'),
        ('Ek pakshi ka naam jo Bharat me milta hai.', 'Mor (rashtriya pakshi), hornbill, saras.'),
        ('Kantile paudhe kam barish kahan hote hain?', 'Rajasthan, Kachchh aur Deccan ke sookhe ilaake.'),
        ('Ek line: monsoon ruk jaaye to?', 'Sookha (drought) - fasal sookh jaaye, paani ki kami.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 10: Resources and Their Conservation
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch10-resources-conservation')] = [
    ('h2', '1. Sansaadhan (resources) kya hain?'),
    ('p', 'Jo cheezein humare kaam aati hain aur jinke bina zindagi mushkil hoti hai, unhe "sansaadhan" '
          'kehte hain - mitti, paani, hawa, jungle, khanij (minerals), dhoop aur insaan ki mehnat. '
          'Kuchh sansaadhan aise hain jo khatam ho sakte hain (coal, petrol) aur kuchh aise jo '
          'baar-baar milte hain (dhoop, hawa, paani ka chakra). Isliye sansaadhan ka soch-samajh kar '
          'istemal hi "conservation" hai.'),
    ('tbl', ['Sansaadhan', 'Prakar', 'Udaharan'],
     [['Naveen-karaniya (renewable)', 'Khatam nahi hote', 'Dhoop, hawa, paani, biomass'],
      ['Anaveen-karaniya (non-renewable)', 'Khatam ho jaate hain', 'Coal, petrol, gas, khanij'],
      ['Jeevit (biotic)', 'Jeev se milte hain', 'Jungle, machhli, pashu, fasal'],
      ['Nirjeev (abiotic)', 'Bina jeev', 'Mitti, hawa, paani, dhaatu']]),
    ('h2', '2. Mitti, paani aur jungle - teen bade khazane'),
    ('p', 'Mitti upjau (fertile) rehni chahiye - iske liye fasal-badal (crop rotation), khaad aur '
          'kheti ke tarike sahi hone chahiye. Paani bachane ke liye barish ka paani (rainwater '
          'harvesting), talaab aur drip-sinchai kaam aate hain. Jungle sirf lakdi nahi deta - barish '
          'laata hai, mitti ko baandhta hai, hawa saaf karta hai aur jaanwaro ko ghar deta hai. Inme '
          'se ek bhi bigda to doosre par asar padta hai.'),
    ('tbl', ['Sansaadhan', 'Khatra', 'Bachav'],
     [['Mitti', 'Katav, rasayan se banjar', 'Fasal-badal, jai-vik khaad, contour jute'],
      ['Paani', 'Bhu-jal girna, pradushan', 'Rainwater harvesting, drip, talaab'],
      ['Jungle', 'Katav, aag', 'Paudhe lagana, aag rokna, niyam'],
      ['Khanij', 'Khatam, khadaan se pradushan', 'Recycle, kam istemal, naye tarike']]),
    ('h2', '3. 3R - Reduce, Reuse, Recycle'),
    ('p', 'Bachane ka sabse aasan mantra hai 3R: (1) Reduce - kam use karo (plastic kg ka, kam '
          'kachra). (2) Reuse - dobara use karo (bottle, bag, kagaz ka doosri taraf). (3) Recycle - '
          'purani cheez ko naye roop me badlo (kagaz, kaanch, dhaatu). Iske alawa paudhe lagana, '
          'bijli-paani bachana aur plastic ki jagah kapde-thaila use karna - yeh chhote kadam bade '
          'badlav laate hain. Sansaadhan sabka hai, isliye ISI bachana sabka kaam hai.'),
    ('sol', 'Sawaal: Naveen-karaniya aur anaveen-karaniya sansaadhan me antar udaharan sahit likho.',
     '(1) Naveen-karaniya sansaadhan baar-baar milte hain ya aasani se bante hain; anaveen-karaniya '
     'ek baar khatam ho jaayein to nahi bante. (2) Naveen-karaniya: dhoop, hawa, paani, biomass. '
     '(3) Anaveen-karaniya: coal, petrol, gas, loha-tamba jaisi dhaatu. (4) Coal-petrol lakho saal me '
     'bante hain, isliye unka istemal soch kar karna chahiye. (5) Aakhir me likho: aaj solar aur '
     'pawan-urja isliye zaroori hain - yeh khatam nahi hote.'),
    ('warn', 'Galti: "renewable" ka matlab "jaldi milega" samajhna. Dhoop-hawa to milega, par paani '
             'aur jungle bhi sahi tarike se use karo - warna paani sookh jaaye to renewable hone se '
             'faayda nahi.'),
    ('note', 'Yaad rakho: "5 June" ko Vishwa Paryavaran Diwas (World Environment Day) manaya jaata '
             'hai, aur "22 April" ko Prithvi Diwas (Earth Day). 3R ke saath chauthe R - "Refuse" '
             '(mana karna) bhi joda jaata hai - jaise polythene ka thaila lene se mana kar dena.'),
    ('quiz', 'Renewable sansaadhan ke do udaharan likho.', 'Dhoop, hawa.'),
    ('quiz', '3R ka poora matlab kya hai?', 'Reduce (kam karo), Reuse (dobara use), Recycle (naya '
            'banao).'),
    ('try', 'Ghar ka kachra audit', 'Ek din ek thaila bhar apne ghar ka kachra dekho aur gino - kitna '
            'kagaz, kitna plastic, kitna khana. Neeche likho: kya-kya "Reuse" ya "Recycle" ho sakta '
            'tha?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Sansaadhan kise kehte hain?', 'Jo cheezein zaroori hain aur jinke bina kaam nahi chalta - '
         'mitti, paani, jungle, khanij.'),
        ('Coal kis prakar ka sansaadhan hai?', 'Anaveen-karaniya - ek din khatam ho jaayega.'),
        ('Jungle barish laane me kaise madad karta hai?', 'Ped paani ko bhaap (vapour) ke roop me '
         'hawa me chhodte hain - badal-barsaat me madad.'),
        ('Rainwater harvesting kaise karte hain?', 'Chhat ya aangan ka paani talaab/kuye me pahunchana '
         '- zameen me utarna.'),
        ('Khaad aur rasayan ka mitti par asar?', 'Zyada rasayan se mitti banjar; jai-vik khaad se '
         'upjau.'),
        ('Sansaadhan bachane me tumhara ek kaam?', 'Plastic-thaila kam lena, bijli-paani ke nal band '
         'karna, paudhe lagana.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Abiotic sansaadhan ke do udaharan?', 'Mitti aur hawa.'),
        ('Crop rotation kya hai?', 'Ek hi khet me har saal alag fasal - mitti ki upjau shakti bani '
         'rehti hai.'),
        ('Drip sinchai kya hai?', 'Boom-boom se paani seedha jad me - paani bachta hai.'),
        ('Khanij ke do udaharan likho.', 'Loha, bauxite, tamba, coal.'),
        ('Paryavaran Diwas kab manaya jaata hai?', '5 June.'),
        ('Ek line: sansaadhan kiska hai?', 'Sabka - aaj ke aur aane wale samay ke logon ka.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 11: Democracy and Local Government
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch11-democracy-local-govt')] = [
    ('h2', '1. Loktantra (democracy) kya hai?'),
    ('p', 'Loktantra me desh ka shasan janta ke haath me hota hai - janta apne pratinidhi (leader) '
          'chunti hai aur woh kanoon banate hain. Bharat duniya ka sabse bada loktantra hai. '
          'Loktantra ke kuchh zaroori hisse hain: har vyakti ka vote barabar, kanoon ke saamne sab '
          'barabar, bolne aur sochne ki swatantrata, aur samay-samay par chunav. Iska sabse chhota '
          'aur sabse kareebi roop hai "sthaaniya swashasan" - panchayat aur nagar-palika.'),
    ('tbl', ['Shabd', 'Matlab'],
     [['Loktantra', 'Janta ka shasan'],
      ['Chunav', 'Vote se pratinidhi chunna'],
      ['Pratinidhi', 'Janta ki taraf se chuna gaya vyakti'],
      ['Swashasan', 'Khud apne ilaake ka shasan'],
      ['Gram Sabha', 'Gaon ke sabhi voteron ki sabha'],
      ['Nagar Palika', 'Shahar ki sarkar']]),
    ('h2', '2. Panchayati Raj - gaon ki sarkar'),
    ('p', 'Gaon ki sarkar teen star me chalti hai: (1) Gram Panchayat - sabse neeche, gaon ka chunav '
          'sarpanch aur ward-members ka; kaam - paani, safai, street light, chhoti sadak, school ki '
          'dekhbhal. (2) Panchayat Samiti (Block) - kai gaonon ka jod; kaam - block ke school, '
          'hospital, kheti ki salah. (3) Zila Parishad - poore zile ka plan aur paisa. Gram Sabha me '
          'gaon ke sabhi voters aate hain - wahi panchayat par nazar rakhti hai aur budget pass '
          'karti hai.'),
    ('tbl', ['Star', 'Kya hai', 'Kaam'],
     [['Gram Sabha', 'Gaon ke sabhi voters', 'Budget pass, sevaon par najar'],
      ['Gram Panchayat', 'Sarpanch + ward member', 'Paani, safai, light, chhoti sadak'],
      ['Panchayat Samiti', 'Block ka star', 'School, hospital, kheti ka sahayata'],
      ['Zila Parishad', 'Zile ka star', 'Bada plan, paisa aur samanvay']]),
    ('h2', '3. Shahar ki sarkar aur tumhara role'),
    ('p', 'Shahar me teen tarah ki sarkarein hoti hain: Nagar Panchayat (chhota kasba), Nagar Palika '
          '(shehar) aur Nagar Nigam (bada shehar) - mukhiya "Mayor" aur "Commissioner". Yeh sadak, '
          'paani, safai, street-light aur park dekhti hain. Tumhara role: vote ke saath, safai aur '
          'talaab ki dekhbhal me, shikayat likhne me, aur apne area ki samasya bado ke saath '
          'sarkar tak pahunchane me. Achha nagarik woh hai jo sirf haq nahi, farz bhi yaad rakhta '
          'hai.'),
    ('sol', 'Sawaal: Panchayati Raj ke teen star aur unke kaam likho.',
     '(1) Gram Panchayat - gaon me paani, safai, light aur chhote kaam. (2) Panchayat Samiti (Block) '
     '- kai gaonon ke school, hospital aur kheti ke kaam. (3) Zila Parishad - poore zile ka plan, '
     'paisa aur samanvay. (4) In sab par Gram Sabha (gaon ke voters) nazar rakhti hai aur budget '
     'pass karti hai. (5) Aakhir me likho: 73rd Samvidhan Sanshodhan (1992) se panchayaton ko '
     'samvaidhanik darja mila.'),
    ('warn', 'Galti: Gram Sabha aur Gram Panchayat ko ek samajhna. Gram Sabha me saare voters hain (wo '
             'faIsla karti hai), Gram Panchayat chuna hua chhota group hai (wo kaam karta hai).'),
    ('note', 'Yaad rakho: 73rd aur 74th Samvidhan Sanshodhan (1992-93) se panchayat aur nagar-palika '
             'ko samvaidhanik darja mila. Isme mahilaon aur SC/ST ke liye seat reserved hain - aur '
             'sabse badi baat, 18 saal ka har nagarik vote de sakta hai.'),
    ('quiz', 'Gram Sabha me kaun-kaun hote hain?', 'Gaon ke sabhi voters.'),
    ('quiz', 'Nagar Nigam kis tarah ke ilaake me hoti hai?', 'Bade shehar me - sadak, paani, safai ke '
            'liye.'),
    ('try', 'Meri panchayat ka plan', 'Socho tum sarpanch ho. Apne gaon/mohalle ki panch samasyaein '
            'likho aur har ek ka ek sasta-sahi hal likho. Neeche likho: sabse pehle kya karoge aur '
            'kyun.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Loktantra ke do gun likho.', 'Har vote barabar; kanoon ke saamne sab barabar.'),
        ('Gram Panchayat ka mukhiya kaun hota hai?', 'Sarpanch.'),
        ('Panchayat Samiti ka kshetra kya hai?', 'Block - kai gaonon ka jod.'),
        ('Zila Parishad ka kaam batao.', 'Poore zile ka plan, paisa aur samanvay.'),
        ('Nagar Nigam ka mukhiya kaun kehlata hai?', 'Mayor (aur prashasak Commissioner).'),
        ('73rd Sanshodhan kiske baare me hai?', 'Panchayati Raj - gaon ki sarkar ko samvaidhanik '
         'darja.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Vote dene ki umar kitni hai?', '18 saal.'),
        ('Shahar ki teen sarkarein likho.', 'Nagar Panchayat, Nagar Palika, Nagar Nigam.'),
        ('Gram Sabha ka ek kaam batao.', 'Panchayat ka budget pass karna aur kaam par najar rakhna.'),
        ('Mahilaon ke liye reservation kyun?', 'Taaki faIsla lene me aadhi aabadi ki bhi aawaz rahe.'),
        ('Ek nagarik ka ek farz likho.', 'Safai, kanoon manna, vote dena, school bhejna.'),
        ('Ek line: loktantra ka sabse bada hathiyar?', 'Vote - janta ka faisla.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 12: Science and Technology in Daily Life
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch12-science-technology')] = [
    ('h2', '1. Vigyan aur praudyogiki me antar'),
    ('p', 'Vigyan (science) prakriti ko samajhne ka tarika hai - "yeh kaise hota hai?" Praudyogiki '
          '(technology) us gyaan ko kaam me lagane ka tarika hai - "iska fayda kaise le?" Jaise '
          'vigyan batata hai ki bijli aur chumbak ka rishta kya hai, aur technology usi se pankha, '
          'bulb aur motor banati hai. Ghar, school, aspatal, kheti, transport - har jagah in dono ka '
          'jod dikhta hai.'),
    ('tbl', ['Kshetra', 'Vigyan ka gyaan', 'Technology ka saadhan'],
     [['Ghar', 'Bijli, tap, dhaatu', 'Bulb, pankha, fridge, mixer'],
      ['Kheti', 'Mausam, mitti, beej', 'Tractor, drip, HYV beej'],
      ['Swasthya', 'Sharir, rog, dawa', 'X-ray, vaccine, thermometer'],
      ['Sanchar', 'Tarang, signal', 'Mobile, TV, internet'],
      ['Transport', 'Bal, gati, engine', 'Cycle, rail, hawai jahaz']]),
    ('h2', '2. Rozana ke aavishkar aur unke peeche ka vigyan'),
    ('p', 'Rozana ki kuchh cheezein aur unka vigyan: thermometer me pAra (mercury) failta-sikudta '
          'hai - tap naapne ke liye. Bijli ke bulb me taar garam hokar roshni deta hai. Pressure '
          'cooker me bhaap ke dabav se khana jaldi pakta hai. Fridge me gas ban kar thanda '
          'karta hai (thanda karke khana kharab nahi hota). Ganga-Sagar ka "solar cell" dhoop ko '
          'bijli me badalta hai. Yeh sab vigyan ke niyam par chalta hai - sirf jaadu nahi.'),
    ('tbl', ['Saadhan', 'Vigyan ka niyam'],
     [['Thermometer', 'Garam hone par pAra failta hai'],
      ['Bulb', 'Bijli se taar garam - roshni'],
      ['Pressure cooker', 'Bhaap ka dabav - paak jaldi'],
      ['Fridge', 'Gas failte hi thanda karta hai'],
      ['Solar panel', 'Dhoop se bijli - photo-voltaic'],
      ['Cycle brake', 'Ragad (friction) se rokta hai']]),
    ('h2', '3. Vigyan ke faayde aur savdhaniyan'),
    ('p', 'Vigyan ne jeevan aasan kiya - dawa ne chechak-polio jaise rog kam kiye, anaaj badha, safar '
          'tez hua, sanchar turant hua. Par har cheez ke do pehlu hote hain: plastic ne kachra '
          'badhaya, mobile ne nazar-neend bigaadi, karkhane hawa-paani ganda karte hain. Isliye '
          'samajhdari se use karna zaroori hai - 3R, safai, seemit screen time aur pradushan kam '
          'karna. Vigyan ka sahi istemal hi sabse bada vigyan hai.'),
    ('sol', 'Sawaal: Rozana ke jeevan me vigyan ke paanch upyog likho aur har ek me kaam wala niyam '
          'batao.',
     '(1) Bijli ka bulb - taar garam hokar roshni deta hai. (2) Pressure cooker - bhaap ka dabav khana '
     'jaldi pakata hai. (3) Fridge - gas ka failav thanda karta hai, khana kharab nahi hota. '
     '(4) Mobile/internet - radio tarangon se baat-cheet. (5) Solar panel - dhoop se bijli. '
     '(6) Aakhir me likho: har saadhan me vigyan ka niyam kaam kar raha hai - jaadu nahi.'),
    ('warn', 'Galti: technology ko vigyan se alag bilkul samajhna. Technology vigyan ke gyaan se hi '
             'banti hai - jaise engine ke peeche gati-bala ke niyam. Dono ko jodkar likho.'),
    ('note', 'Yaad rakho: "Bharat Ratna" wale vaigyanik - CV Raman (Raman Effect), Homi Bhabha '
             '(pramanik urja), Vikram Sarabhai (space). ISRO ne Chandrayaan-3 (2023) se Chandra ke '
             'dakshin dhuw par safal landing ki - ye duniya ka pehla desh hai.'),
    ('quiz', 'Vigyan aur praudyogiki me antar likho.', 'Vigyan samajhta hai "kaise hota hai"; '
            'praudyogiki use karti hai "fayda kaise le".'),
    ('quiz', 'Solar panel kis se bijli banata hai?', 'Dhoop (solar urja) se - photo-voltaic effect.'),
    ('try', 'Ghar ke saadhan', 'Ghar me paanch vigyan wale saadhan chuno (mixer, bulb, cooker...) aur '
            'har ek ke saamne likho: woh kaunsa kaam aasan karta hai aur kaunsa niyam kaam karta '
            'hai.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Thermometer kis niyam par chalta hai?', 'Garam hone par pAra failta hai - isliye tap naap '
         'sakte hain.'),
        ('Pressure cooker me khana jaldi kyun pakta hai?', 'Bhaap ke dabav se paani ka ubaal-bindu '
         'badhta hai - jaldi pakta hai.'),
        ('Fridge khana kharab hone se kaise bachata hai?', 'Thanda karke (bacteria dheeme chalte '
         'hain) - khana lambe samay tak theek.'),
        ('Cycle ka brake kaam kaise karta hai?', 'Ragad (friction) se pahiya rokta hai.'),
        ('Vigyan se jeevan me ek bada faayda likho.', 'Dawa-vaccine se rog kam; anaaj badha - khana '
         'aur swasthya.'),
        ('Technology ka ek nuksan likho.', 'Pradushan - plastic kachra, hawa-paani ganda.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Mobile me kaunsi tarangein kaam karti hain?', 'Radio tarangein (electromagnetic).'),
        ('ISRO ka ek mission ka naam likho.', 'Chandrayaan (chand par), Mangalyaan (Mangal par).'),
        ('Bijli ka ek surakshit upyog likho.', 'Switch se band karna, geele haath se plug na chhuna.'),
        ('X-ray ka kya kaam?', 'Hadii-phupphus ke andar ki tasveer - ilaaj me madad.'),
        ('Vaccine kya karti hai?', 'Sharir me rog se ladne ki shakti banati hai.'),
        ('Ek line: vigyan ka sahi istemal kaisy?', 'Sahi jagah, sahi matra aur sabki bhalai ke liye.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 13: Mental Health and Stress Management
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch13-mental-health')] = [
    ('h2', '1. Mansik swasthya kya hai?'),
    ('p', 'Jaise sharir swasth rehna zaroori hai, waise hi mann ka swasth rehna bhi. Mansik swasthya '
          'ka matlab hai - apni bhavnaon (emotions) ko samajhna, unhe sahi tarike se jatana, '
          'doston-parivar se jude rehna aur mushkil se nipat paana. Udaas hona, gussa aana ya dar '
          'lagna bura nahi hai - yeh sab swabhavik hai. Bura tab hota hai jab yeh bhavnaayein lambe '
          'samay tak ghere rahein aur kaam-padhai band kar dein.'),
    ('tbl', ['Bhavna', 'Kab swabhavik', 'Kab dhyan dena'],
     [['Udaas', 'Pariksha me kam number par', 'Hafte bhar se udaas - kuchh achha na lage'],
      ['Gussa', 'Kuchh galat hone par', 'Baar-baar ladai - koi baat maan na'],
      ['Dar', 'Naya kaam/pariksha', 'Raat me neend na aaye - dar har waqt'],
      ['Thakan', 'Padhai ke baad', 'Har waqt thaka - kaam me mann na lage']]),
    ('h2', '2. Stress ke sanket aur kaaran'),
    ('p', 'Stress ka matlab hai - dimaag par zyada dabav. Iske sanket: sar dard, pet dard, neend na '
          'aana, chidhchna, dhyan bhatakna, khane me badlav. Kaaran aksar - pariksha ka dar, '
          'friendship ki dikkat, ghar ki baat, mobile/social media ka pressure, ya khud se bahut '
          'zyada ummeed. Stress kam karne ke aasan tarike: gehri saans (deep breathing), vyayam-khel, '
          'kaam ka time-table, achhi neend, aur mann ki baat kisi apne se kehna.'),
    ('tbl', ['Stress ka sanket', 'Aasan upay'],
     [['Neend na aaye', 'Raat me screen band, fixed samay par sona'],
      ['Dhyan bhatke', '25 minute padho, 5 minute break (Pomodoro)'],
      ['Chidhchinta', 'Gehri saans - 4 sec saans, 6 sec chhodo'],
      ['Padhai ka bojh', 'Kaam chhote hisson me baanto, likho aur tick karo'],
      ['Mann bhaari', 'Kisi apne se batao - maa-papa, teacher, dost']]),
    ('h2', '3. Madad lena kamzori nahi'),
    ('p', 'Agar udaasi ya dar do hafte se zyada rahe ya padhai-kaam bandh ho jaaye, to madad lena '
          'zaroori hai - yahi samajhdari hai. Ghar me bado ko batao, teacher/counsellor se baat karo; '
          'zaroorat par doctor se. Aur yaad rakho: kisi ko "paagal" kehna ya unka mazaak udana '
          'galat hai - mann ka bimaar hona bhi sharir jaisa hi hai, ilaaj hota hai. Doosron ki '
          'bhawna ka aadar karo aur zaroorat par madad do.'),
    ('sol', 'Sawaal: Pariksha se pehle stress kam karne ke paanch tarike likho.',
     '(1) Time-table banao - har subject ka hissa baanto, ek din pehle sab kuchh nahi. (2) 25-5 ka '
     'niyam - 25 minute padhai, 5 minute aaram. (3) Gehri saans aur halka vyayam - dimaag ko '
     'aaram. (4) 7-8 ghante ki neend - yaad rakhne ka sabse bada hathiyar. (5) Mann ki baat kisi '
     'apne se kaho aur khud se narmi (compassion) rakho. Aakhir me likho: mehnat karo, natija '
     'sab kuchh nahi - swasth rehna pehla.'),
    ('warn', 'Galti: stress ko "kamzori" ya "naatak" samajhna - apne ya doosron ke. Aur badi galti: '
             'udaasi me mobile me dubte rehna. Screen zyada stress badhata hai, kam nahi karta.'),
    ('note', 'Yaad rakho: Yoga aur pranayama (anulom-vilom, bhramari) mann ko shaant karte hain. '
             '"Gratitude journal" - roz raat 3 achhi baatein likhna - khush rahne ki aadat daalta '
             'hai. Aur agar koi "jeena nahi chahta" jaisi baat kahe to turant bado/teacher ko batao - '
             'yeh bahut zaroori hai.'),
    ('quiz', 'Stress ke do sanket likho.', 'Neend na aana, sar-pet dard, chidhchna, dhyan bhatakna.'),
    ('quiz', 'Mann ki baat kisse karni chahiye?', 'Kisi apne se - maa-papa, teacher, counsellor, '
            'bharosemand dost.'),
    ('try', 'Mera de-stress plan', 'Apne liye 5 minute ka "shaant plan" likho - gehri saans, paani '
            'peena, aankh band karke apni pasand ki jagah yaad karna. Ek hafta roz karo aur likho: '
            'kaisa laga.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Mansik swasthya ka matlab kya hai?', 'Bhavnaon ko samajhna-jatana, rishte jodna aur '
         'mushkil se nipatna.'),
        ('Stress ke teen kaaran likho.', 'Pariksha ka dar, dosti-ghar ki dikkat, mobile/screen ka '
         'pressure.'),
        ('Gehri saans kaise karte hain?', '4 second lagakar saans lo, 6 second me chhodo - 5 baar.'),
        ('Neend kitne ghante chahiye?', '7-8 ghante - kam umar me thoda zyada.'),
        ('Madad maangna kamzori kyun nahi?', 'Kyunki mann ka rog bhi ilaaj wala hai - bataa dene se '
         'halat sudhrti hai.'),
        ('Kisi udaas dost ki madad kaise karoge?', 'Usse baat karo, suno, mazaak na udao, bado ko '
         'batao agar baat gambhir ho.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Udaas hona kab samasya ban jaata hai?', 'Jab do hafte se zyada rahe ya padhai-kaam ruk '
         'jaaye.'),
        ('Screen time aur neend ka rishta?', 'Raat me screen se neend bigadti hai - dimaag so nahi '
         'paata.'),
        ('Pomodoro kaise karte hain?', '25 minute padho, 5 minute aaram - 4 baar phir lamba break.'),
        ('Apne ek achhe dost ka naam likho aur ek uski achhi baat likho.', 'Uttar apne anusar.'),
        ('Doosron ki bhavna ka aadar kaise karoge?', 'Sunna, mazaak na banana, madad dena.'),
        ('Ek line: sachcha swasth kya hai?', 'Sharir aur mann dono ka swasth - dono ek saath.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 14: Principles of Design
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch14-principles-design')] = [
    ('h2', '1. Banao (design) ke saat siddhant'),
    ('p', 'Design banana sirf sundar cheez banane ka naam nahi - usme soch hoti hai ki aankh kahan '
          'jaaye, kya pehle dikhe, kya aaram-dene wala lage. Is soch ko saat siddhant me baantte '
          'hain: santulan (balance), tal (rhythm), antar (contrast), jor (emphasis), ekta (unity), '
          'anupat (proportion) aur gati (movement). Artist aur designer inhi siddhanton ke sahare '
          'tasveer, rang-oli, poster aur silai sab banate hain.'),
    ('tbl', ['Siddhant', 'Matlab'],
     [['Santulan (Balance)', 'Do traf barabar bhaari - ya jaanbujhkar ek traf zyada (asymmetric)'],
      ['Tal (Rhythm)', 'Baar-baar koi cheez - jaise panno par chhote phool'],
      ['Antar (Contrast)', 'Rang/roop ka farak - kaala par safed'],
      ['Jor (Emphasis)', 'Ek hissa ujagara - "yahan dekho"'],
      ['Ekta (Unity)', 'Sab hisse mile hue ek lag rahe hain'],
      ['Anupat (Proportion)', 'Chhote-bade ka sahi naap'],
      ['Gati (Movement)', 'Aankh ka safar - left se right, patthar par'],
     ]),
    ('h2', '2. Rang, rekha aur space ke buniyadi sansaar'),
    ('p', 'Rang ke teen gun hote hain - hue (rang ka prakar - laal-nila), value (halka-gadha) aur '
          'saturation (chamak-bhara). Rekha (line) se cheezein banti hain - seedhi line sthirta, '
          'tirchhi line chal, gol line komalta. Space bharne ke liye "positive space" me cheez hoti '
          'hai aur "negative space" khaali rehta hai - dono mil kar chitra ko saans dete hain. 3-2-1 '
          'ke niyam se dhanwan design banta hai.'),
    ('tbl', ['Rekha', 'Asar'],
     [['Seedhi', 'Shaant aur mazboot - jaise imli (tree) ka tana'],
      ['Tirchhi', 'Chal aur sab chalta hua'],
      ['Gol', 'Naram aur jaandaar'],
      ['Zig-zag', 'Tez aur utaar-chadhaav'],
      ['Patli', 'Nazuk aur door'],
      ['Moti', 'Paas, bhari aur balwaan']]),
    ('h2', '3. Design ka rozana jeevan me istemal'),
    ('p', 'Tumhare school ka taiyar-ho raha noticeboard, timetables, notebook cover, rangoli aur '
          'kapde ke panno - sab me yahi siddhant lagte hain. Jaise timetable me same size boxes = '
          'ekta; heading ka bada akshar = jor; kuchh line rangin = antar. Achha design kaam aasan '
          'karta hai - pehchano, pasand karo aur likho.'),
    ('sol', 'Sawaal: Ek sundar poster ke liye design ke siddhanton ka istemal kaise karoge?',
     '(1) Pehle jor tai karo - main cheez/chitra bada aur beech me. (2) Uske aas-paas balance rakho - '
     'dono traf barabar bhari. (3) Ant  ar ke liye gehre base par halka akshar. (4) Tal ke liye '
     'saman dhaan chaal wale panno ka pattern. (5) Ekta ke liye sab me ek hi 2-3 rang aur ek hi '
     'picture style. Aakhir me likho: jo poster pehli nazar me samajh aa jaaye, woh sahi design hai.'),
    ('warn', 'Galti: ek hi poster me saat prakar ke rang, teen font aur aath chitra - aankh ka satyanaash. '
             '2-3 rang aur 2 font hi rakho - kam se kam hi sundar hota hai.'),
    ('note', 'Yaad rakho: "1+1=2" ke bajaye design me 1+1=3 hota hai - matlab do cheezein mil kar '
             'teesra naya asar paida karti hain (jaise laal aur peela paas aayein to "garam" asar '
             'banta hai).'),
    ('quiz', 'Santulan ka matlab kya hai?', 'Design me do traf ka bhaari barabar lagna.'),
    ('quiz', 'Jor (emphasis) kab lagate hain?', 'Jab kisi ek hisse par dhyan khinchana ho.'),
    ('try', 'Design notebook', 'Ek page me 4 chhote chitra banao - sirf rang le ke: (1) balance (2) '
            'contrast (3) rhythm (4) unity. Har chitra ke neeche ek line likho: kyun aisa laga.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Design ke saat siddhant likho.', 'Balance, rhythm, contrast, emphasis, unity, proportion, '
         'movement.'),
        ('Positive aur negative space me antar?', 'Positive me cheez hoti hai; negative khaali rehkar '
         'us cheez ko ujagara deta hai.'),
        ('Rang ke teen gun likho.', 'Hue (rang), value (halka-gadha), saturation (chamak).'),
        ('Seedhi aur tirchhi rekha ka asar?', 'Seedhi - shaanti aur mazbooti; tirchhi - chal aur '
         'harkat.'),
        ('Ek jaisa pattern bar-bar kyun lagate hain?', 'Tal (rhythm) banane ke liye - aankh ko aaram '
         'milta hai.'),
        ('Ek udaharan: ghar me design ka ek istemal?', 'Rangoli, kapde ke panno, kamre ka rang, '
         'notebook cover.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Kaunsa siddhant khaali jagah se juda?', 'Negative space - santulan aur ekta me madad.'),
        ('Warm rang ke do naam likho.', 'Laal, peela/naarangi.'),
        ('Thanda rang ke do naam likho.', 'Nila, hara/bangani.'),
        ('Anupat ka ek udaharan likho.', 'Insaan ke sharir me sir ka naap - poore sharir se tulna.'),
        ('Movement kaise laate hain?', 'Repeat lines/chitra, chhote-se-bade aakaar aur tirchhi rekhaon '
         'se.'),
        ('Ek line: achha design kya hai?', 'Jo kaam aasan kare aur dekhne me sukoon de.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 15: Watercolour and Poster Colour
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch15-watercolour')] = [
    ('h2', '1. Rang ka saaz-o-samaan'),
    ('p', 'Watercolour aur poster colour - dono paani me ghulne wale rang hain, par unka swabhav alag '
          'hai. Watercolour paani jaisa "paardarshi" (transparent) hota hai - halka lagaya to '
          'kagaz dikhta hai aur parat (layer) badhane par gehrai aati hai. Poster colour "opaque" '
          '(safed nahi dikhta) hota hai - gehri parat me chhapa jaata hai. Dono ke liye chitrakar '
          '(brush), paani ka pyala, rangdan (palette) aur mota-patla kagaz chahiye.'),
    ('tbl', ['Saadhan', 'Kaam'],
     [['Chitrakar (brush)', 'Rang lagana - moti se patli tak'],
      ['Git (palette)', 'Rang milane ki jagah'],
      ['Paani ka pyala', 'Rang patla karna, brush saaf'],
      ['Kagaz', 'Moti quality - rang zyada na sookhe'],
      ['Kagaz tape/board', 'Kagaz kada rakhne ke liye'],
      ['Rag/cloth', 'Brush saaf aur haath saaf']]),
    ('h2', '2. Watercolour ki saat takneek'),
    ('p', 'Watercolour ke kuchh aasan tarike - (1) Wet-on-wet: kagaz geela, rang daala - phailta '
          'hai, naram badal aasman ke liye behtareen. (2) Wet-on-dry: kagaz sookha - saaf kinare '
          'wale patte-banate hain. (3) Wash: halka rang ek hi disha me phero - barabar. (4) Dry '
          'brush: sookhe brush se dhaari - ghaas-ghas ke liye. (5) Lifting: geele rang ko kapde se '
          'uthao - halka hissa banane ke liye. (6) Salt/bubble trick se texture. (7) Masking tape '
          'se safed jagah bachao.'),
    ('tbl', ['Takneek', 'Kab use'],
     [['Wet-on-wet', 'Aasman, badal, samundar - narm kinare'],
      ['Wet-on-dry', 'Patte, ghar, saaf kinare'],
      ['Wash', 'Badi jagah barabar rang - aasman'],
      ['Dry brush', 'Ghaas, chattan, khaali dhaari'],
      ['Lifting', 'Roshni/safed hissa nikalna'],
      ['Masking tape', 'Seedhi lines aur safed border']]),
    ('h2', '3. Rang ka pahiya aur poster colour'),
    ('p', 'Rang ka pahiya (colour wheel) batata hai - primary (laal, peela, nila), secondary '
          '(santari, hara, baingani - do primary mila kar) aur tertiary (issse aage ghul kar). Jo '
          'rang pahiye me aamne-saamne hote hain, woh ek doosre ko "chamka" dete hain (complementary '
          'contrast); paas wale milte-julte hote hain. Poster colour me kaam ke liye: gehri parat '
          'do, rang milane ke liye safed ka intezaam, aur sapata (flat) rang bharne ke liye pehle '
          'kinare ka dhyaan - rang kyunkar-nahi kinare ke bahar na chale.'),
    ('sol', 'Sawaal: Ek "subah ka drishya" watercolour me kaise banoge? Kadam likho.',
     '(1) Kagaz tape se board par chipkao. (2) Halke gehun rang (wash) se aasman banao - jahan-jahan '
     'gehri chahiye wahan rangeen layer. (3) Doosri parat me suraj ki jagah chhodo ya lifting se '
     'ujagara. (4) Badal wet-on-wet me - narm behhta asar. (5) Zameen-hills wash/kuchh halki line '
     'me; patte sookhe kagaz par wet-on-dry. (6) Sab sookhne ke baad tape hatana - kinare saaf. '
     'Aakhir me likho: watercolour me "kam rang, sahi panni" hi sabse sundar hota hai.'),
    ('warn', 'Galti: safed (white) rang se safed banane ki koshish - watercolour me safed nahi hota; '
             'safed ke liye kagaz ko khaali chhodo ya lifting karo. Doori: poster colour me safed '
             'milta hai, watercolour me nahi.'),
    ('note', 'Yaad rakho: watercolour me rang "aage se peeche" nahi, "halke se gehre" jaata hai - '
             'matlab pehle halke rang, phir gehre. Aur ek hi jagah par baar-baar brush pherne se '
             'kagaz bigadta hai - isliye soch kar lagao.'),
    ('quiz', 'Wet-on-wet takneek kab use karte hain?', 'Narm kinaron wali cheez ke liye - aasman, '
            'badal, samundar.'),
    ('quiz', 'Watercolour me safed kaise laate hain?', 'Rang nahi lagao (kagaz safed) ya lifting '
            'karo - safed rang se nahi.'),
    ('try', 'Rang ka pahiya banao', 'Ek page par rang ka pahiya banao - 3 primary, 3 secondary, 6 '
            'tertiary. Phir aamne-saamne wale jode (complementary) ko dhyan se dekho aur likho: '
            'kaunsa joda sabse zyada chamakta hai.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Primary rang kaun-kaun hain?', 'Laal, peela, nila.'),
        ('Secondary rang kaise bante hain?', 'Do primary mila kar - santari, hara, baingani.'),
        ('Watercolour aur poster colour me ek antar likho.', 'Watercolour transparent; poster colour '
         'opaque (gehri parat).'),
        ('Wash takneek kya hai?', 'Halka rang ek hi disha me barabar jama karna.'),
        ('Lifting kya hai?', 'Gele rang ko kapde se uthana - halka hissa banao.'),
        ('Rang ka pahiya kis kaam aata hai?', 'Rang milane aur contrast (jodi) samajhne ke liye.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Dry brush kab use karte hain?', 'Sookhe brush se dhaari - ghaas, chattan, khaali jagah.'),
        ('Kagaz geela kyun nahi rakhna chahiye hamesha?', 'Bahut gehla rehne se rang kharab aur kagaz '
         'phat sakta hai - kinare sookhe rakho.'),
        ('Complementary jodi ka ek udaharan?', 'Nila-peela ya laal-hara - ek doosre ko ujagara dete '
         'hain.'),
        ('Brush kaise saaf karte hain?', 'Paani me dho kar kapde par - sab roz.'),
        ('Roshni/suraj dikhane ka aasan tarika?', 'Jagah khaali chhodo ya lifting se - safed rang se '
         'nahi.'),
        ('Ek line: chitra me rang kitne?', 'Kam - 3-4 basic rang, unse hi kai shade banao.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 16: Indian Art - Mughal and Rajput Miniature
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch16-miniature-art')] = [
    ('h2', '1. Miniature chitrakala kya hai?'),
    ('p', 'Miniature ka matlab "bahut chhota chitra" hai - aise chhote-o-mota chitra jo kagaz par '
          'baareek brush se banaate the aur unme poori kahani, darbar, shikaar aur mausam chhupa '
          'hota tha. Ye kala Bharat me Mughal daur me phooli, par iski jagah (root) pehle se thi - '
          'Pala kaal ke pothi chitra aur Jain pothi chitra. Miniature me chehre chhote-chhote, rang '
          'khaas (mineral se bane), aur detail behad baareek hoti thi.'),
    ('tbl', ['Khaas baat', 'Vivaran'],
     [['Aakar', 'Chhota - haath ki hatheli jitna'],
      ['Rang', 'Khanij (mineral) aur paudhon se - gehre o chamakdar'],
      ['Brush', 'Gile ki ek-do baal wale baareek brush'],
      ['Vishay', 'Darbar, yudh, shikaar, ritu, prem, Ragamala'],
      ['Kagaz', 'Kagaz par likh kar sunahri border']]),
    ('h2', '2. Mughal kala aur uski khaas baatein'),
    ('p', 'Mughal kaal (16th-17th shatabdi) me chitrakala darbar me badi shaan se phooli. Akbar ke '
          'daur me "Hamzanama" jaise bade project hue - isme kai kalaakar saal-bhar kaam karte the. '
          'Jahangir ke daur me chitra zyada asliyah (natural) bane - pakshi, phool aur badaulat ke '
          'chehre (portrait) badi safai se. Shah Jahan ke daur me shaan-shavkat aur sunehri rang '
          'zyada; Aurangzeb ke daur me kala kam ho gayi. Mughal chitra me darbar ke scene, shikaar '
          'aur kahaniyan saaf dikhti hain.'),
    ('tbl', ['Raja', 'Kala me yogdan'],
     [['Akbar', 'Hamzanama - kai kalaakar, shuruati bada project'],
      ['Jahangir', 'Naturalism - chehre-pakshi-paudhe asli jaise'],
      ['Shah Jahan', 'Shan-shawk at, sunehri rang, bade darbar scene'],
      ['Aurangzeb', 'Kala kam, kalaakar rajyashray se door']]),
    ('h2', '3. Rajput aur Pahadi chitra-shaili'),
    ('p', 'Rajasthan ki Rajput shaili (Mewar, Marwar, Bikaner, Bundi, Kota) me rang chamakdar aur '
          'bhavna pradhan the - Krishn-lila, Ragamala, Barahmasa aur shikaar ke chitra. Pahadi '
          'shaili (Basohli, Kangra, Guler) Himalaya ke kinare phooli - Kangra me narm, madhur rang '
          'aur Radha-Krishna ke chitra; Basohli me chamakdar (bright) rang aur badi aankhein. Rajput '
          'chitra me Mughal se alag - chehre bhaav bhare, aankhein badi aur drishya kahani jaisa '
          'lagta hai.'),
    ('sol', 'Sawaal: Mughal aur Rajput miniature me kya antar hai? Chaar baat likho.',
     '(1) Mughal chitra darbar aur history par zyada - Rajput chitra bhakti-krishna-katha par zyada. '
     '(2) Mughal me asliyah (natural) chehre aur safai; Rajput me bhavna aur chamakdar rang. '
     '(3) Mughal me sunehri border o khula raasta; Rajput me rang bhare aur aankhein badi. (4) '
     'Mughal darbar me raja ke saath; Rajput riyasaton me aur Hindu dharm-katha se jude. (5) Aakhir '
     'me likho: dono me hi baareek kaam aur rang ki gehrai common hai.'),
    ('warn', 'Galti: miniature ko "chhota poster" samajhna. Miniature me baareek detail, apna rang '
             '(mineral se), border aur ek hi drishya me poori kahani hoti hai - yeh alag kala hai.'),
    ('note', 'Yaad rakho: Nihal Chand (Kangra/Basohli se jude), ustad Mansur (Jahangir ke darbar me '
             'pakshi-phool ke chitrkar), Abul Hasan aur Bishandas (Jahangir ke darbar me portrait) - '
             'yeh Mughal chitra ke mashhoor naam hain. Aur "Ragamala" chitron me har raag ke saath '
             'ek chitra hota tha.'),
    ('quiz', 'Miniature ka matlab kya hai?', 'Bahut chhota, baareek detail wala chitra.'),
    ('quiz', 'Rajput chitra me zyada kya dikhta hai?', 'Krishn-lila, Ragamala, Barahmasa - bhakti aur '
            'rituo ki kahaniyan.'),
    ('try', 'Miniature style ka ek chhota chitra', 'Ek chhote kagaz par Rajput-sty le chitra banao - '
            'ek ped, ek aasman, ek aankhi jodi. Baareek brush/likh se kinare banao aur sunehri ya '
            'kale border se sajao.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Miniature me rang kahan se aate the?', 'Khanij (mineral) aur paudhon se - gehre aur '
         'chamakdar.'),
        ('Akbar ke daur ka mashhoor project kaunsa tha?', 'Hamzanama - kahani ka bada chitra-project.'),
        ('Jahangir ki kala me kya khaas tha?', 'Asliyah (naturalism) - pakshi-phool aur chehre asli '
         'jaise.'),
        ('Kangra shaili kahan phooli?', 'Himachal ke pahadi ilaake me (Pahadi shaili).'),
        ('Rajput shaili ke rang kaise the?', 'Chamakdar aur bhavna bhare.'),
        ('Miniature me border ka kya kaam?', 'Chitra ko ghere rakhna aur sundar banana - sunehri/kale '
         'border.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Pahadi shaili ke do kendra likho.', 'Basohli aur Kangra (Guler bhi).'),
        ('Ek chitrkar ka naam likho.', 'Ustad Mansur, Nihal Chand, Abul Hasan.'),
        ('Mughal chitra ka vishay kaun-kaun se?', 'Darbar, shikaar, yudh, portrait.'),
        ('Born kala aur bade aakar ka kya matlab?', 'Kala ka chhota naap - hatheli jitna chitra.'),
        ('Ragamala kya hai?', 'Sangit ke raagon par bane chitra - har raag ka apna chitra.'),
        ('Ek line: miniature kala aaj kahan dekhi jaa sakti hai?', 'Sangrahalay (museum) aur purani '
         'kitabon me - aur uski seekh aaj ke design me.'),
    ]),
]

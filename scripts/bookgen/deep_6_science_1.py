#!/usr/bin/env python3
"""
deep_6_science_1.py - Class 6 Science (Curiosity), chapter 1-6 ka poora explanation.

Har chapter NCERT ke saare topic cover karta hai: definition, udaharan, table,
solved example, activity, galti ka warning aur extra abhyas (jawab ke saath).
Content school-roman me hai (Hindi/Sanskrit books jaisa hi system): asli
Devanagari chhapai ke waqt deva_books.py banata hai.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Chapter 1
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch01-wonderful-world-of-science')] = [
    ('h2', '1. Vigyan kya hai?'),
    ('p', 'Vigyan (science) koi jaadu nahi, ek tarika hai duniya ko samajhne ka. Iska pehla eendhan hai jigyaasa - '
          '"ye kyun hota hai?", "agar aisa karein to kya hoga?" Bachche sawaal poochhte hain, vaigyanik bhi wahi karte hain; '
          'farak sirf itna hai ki vaigyanik sawaal ka jawaab andaze se nahi, jaanch (test) se nikalte hain.',
          'Jab hum aam (mango) kaat kar dekhte hain ki beej kahan hai, ya paani me cheeni gholte hain, to hum bhi vigyan '
          'kar rahe hote hain - kyunki hum dekh rahe hain, badal rahe hain aur nateeja note kar rahe hain. Vigyan ke teen '
          'kadam hamesha yaad rakho: (1) dhyan se dekho, (2) sawaal poochho, (3) jaanch kar jawaab dhoondo.'),
    ('p', 'Vigyan ka matlab sirf "khoj" nahi, "saabit karna" bhi hai. Ek baar ka nateeja kaafi nahi hota; wahi prayog '
          'baar-baar same natija de to hum us par bharosa karte hain. Isi soch ko vaigyanik vidhi (scientific method) '
          'kehte hain, jo aage samjhayi gayi hai.'),
    ('h2', '2. Vaigyanik vidhi (scientific method) ke kadam'),
    ('p', 'Vaigyanik vidhi ek seedhi seedhi raah hai jisse sawaal se jawaab tak pahunchte hain. Iske mukhya kadam hain: '
          'nirikshan (observation) -> sawaal -> parikalpana (hypothesis) -> prayog (experiment) -> data ikattha karna -> '
          'nishkarsh (conclusion) -> doosron se jaanch (peer review).'),
    ('p', 'Nirikshan ka matlab hai apni aankh, kaan, naak, jeevha aur sparsh se jaankari lena - par dhyan rahe, "dekhna" '
          'aur "maan lena" ek nahi hai. Agar tumhe lage ki thanda paani garam paani se bhaari hota hai, to ye ek andaza '
          '(hypothesis) hai; ise tarazu par tol kar hi sabit ya galat kaha ja sakta hai.'),
    ('p', 'Ek achhe prayog me sirf ek cheez badalti hai, baaki sab same rakhi jaati hai. Isse pata chalta hai ki badlav '
          'kis kaaran se hua. Jaise agar tum poochho "paudha dhoop me tez badhta hai ya chhaya me", to dono paudhon ko '
          'same mitti, same paani aur same gamla dena padega - sirf dhoop ka farak rahega. Ise "ek samay par ek badlav" '
          '(fair test) kehte hain.'),
    ('tbl', ['Kadam', 'Kya karte hain', 'Udaharan'],
     [['Nirikshan', 'Dhyan se dekhna aur note karna', 'Chai ki patti garam paani me ghulti hai'],
      ['Sawaal', 'Ek saaf sawaal banana', 'Garam paani me jaldi ghulti hai kyun?'],
      ['Parikalpana', 'Ek test karne layak andaza', 'Garam paani me kan ghulti gati tez hoti hai'],
      ['Prayog', 'Ek cheez badal kar test karna', 'Thande aur garam paani me samay naapna'],
      ['Data aur nishkarsh', 'Aankde mila kar jawaab likhna', 'Garam paani me 20 s, thande me 60 s']]),
    ('warn', 'Hypothesis galat bhi ho sakta hai - aur ye koi asafalta nahi hai. Vigyan me "saabit karna" ka matlab hota '
             'hai "sabut ke saath kehna", "maine maan liya" nahi. Bade-bade se bade vaigyanik ke vichaar bhi naye '
             'prayog se badal jaate hain; isi liye vigyan roz aage badhta hai.'),
    ('h2', '3. Vigyan ki shakhaayein'),
    ('p', 'Vigyan bahut bada hai, isliye samajhne ke liye ise shakhaon me baanta gaya hai. Bhautiki (Physics) me gati, bal, '
          'urja, prakaash aur dhwani ka adhyayan hota hai. Rasayan (Chemistry) me padarth, unke gun aur unke baadlav - '
          'jaise loha zang kyun lagta hai - dekhe jaate hain. Jeev-vigyan (Biology) me paudhe, jaanwar aur insaan shareer '
          'ke baare me padha jaata hai. Khagol-vigyan (Astronomy) aakash ki cheezon - taare, grah, chand - ko dekhta hai, '
          'aur paryavaran-vigyan (Environmental science) hawa, paani, mitti aur unke sanrakshan par kaam karta hai.'),
    ('tbl', ['Shakha', 'Kya padhti hai', 'Roz ka udaharan'],
     [['Bhautiki', 'Gati, bal, urja, prakaash, dhwani', 'Cricket ball ka udna, aawaz ka goonjna'],
      ['Rasayan', 'Padarth, unke gun aur badlav', 'Doodh se dahi banna, loha zang lagana'],
      ['Jeev-vigyan', 'Saajeev prani aur paudhe', 'Beej se paudha, shareer me pachna'],
      ['Khagol-vigyan', 'Grah, taare, brahmand', 'Chand ki kalayein, suraj grahan'],
      ['Paryavaran-vigyan', 'Prakriti aur sanrakshan', 'Baarish, pradushan, van sanrakshan']]),
    ('p', 'In shakhaon ke beech ek deewar nahi hoti. Jaise bijli (electricity) bhautiki ka vishay hai, par battery banane '
          'me rasayan lagti hai, aur jal-pradushan samajhne ke liye jeev-vigyan bhi chahiye. Isi liye aaj ke vaigyanik '
          'mil kar kaam karte hain - jaise ISRO me engineers, physicists, computer scientists aur doctors ek saath hote hain.'),
    ('h2', '4. Vigyan hamare roz ke jeevan me'),
    ('p', 'Subah uthne se raat sone tak hum vigyan se ghiraa hain. Pressure cooker ka valve bhautik tathyon par chalta hai, '
          'fridge khane ko thanda rakhta hai, sabun paani ke saath mil kaar gandagi hataata hai, aur mobile me radio '
          'waves ki chamatkar kaam karti hai. Kagaz, kapda, dawa, neel (vaccine) - sab vigyan ki den hai.',
          'Sirf cheezein hi nahi, vigyan hume soch bhi sikhaata hai: kisi baat ko sunte hi sach maan lena nahi, apne '
          'sawaal poochhna aur sabut dekhna. Isi soch se hum afwah (rumour) aur vigyan me farak kar sakte hain.'),
    ('h2', '5. Bharat ke vaigyanik aur unke yogdan'),
    ('p', 'Bharat ki vigyan parampara bahut purani hai. Aryabhatta ne paanchve sadi me btaya ki chand ka apna prakaash '
          'nahi hai aur usne soorya grahan ka ganit diya; usne pi (pi) ka bahut sahi maan bhi nikala. Charak aur Sushruta '
          'ne chikitsa-shastra ke aadhaar likhe. Aage chal kar C.V. Raman ne Raman prabhav ki khoj ki (aur India ko '
          'science ka Nobel mila), Homi Bhabha ne parmanu urja ki neev rakhi, Janaki Ammal ne paudhon ki vividhta par '
          'kaam kiya, aur A.P.J. Abdul Kalam ne raket aur missile ke kshetra me desh ko aage badhaya.'),
    ('p', 'Aaj ISRO ke Chandrayaan (chand ki khoj) aur Mangalyaan (Mangal grah ki khoj) ne duniya ko dikha diya ki '
          'khoj-sawaal chhote gaon aur chhote shehron se bhi poochhe ja sakte hain - ho sakta hai agla bada vaigyanik '
          'tum khud ho.'),
    ('h2', '6. Vigyan ka safar: kaise aage badhein'),
    ('p', 'Vigyan me safal hone ke liye teen aadatein kaam aati hain: (1) sabr - kuch khokhla jaldi nahi hota, prayog '
          'baar-baar karna padta hai, (2) imaandaari - nateeja jo aaya wahi likhna, "jo chahiye tha" wo nahi, (3) '
          'suraksha - prayog karte samay vaigyanik jaise dhyan rakhte hain, waise hi hamein bhi: bina poochhe rasayan '
          'na chhoona, dhoop me lens se aag na banana, bijli ke taaron se door rehna.'),
    ('try', 'Sawaal ki diary banao', 'Ek chhoti copy me agle saato din roz ek sawaal likho jo tumhe chaunkta hai '
            '(jaise "chai upar se garam kyun lagti hai?"). Har sawaal ke aage likho ki usko kaise test karoge - '
            'kya dekho, kya naapo. Saatva din dekhni ki tumne kitne sawaal apne aap hal kiye.'),
    ('note', 'Vigyan ke teen sunehre niyam: dhyan se dekho, saaf sawaal poochho, aur jawaab ko jaanch kar maano. '
             'Jo cheez test nahi ki ja sakti, wo vigyan nahi - vishwas hai.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Vigyan ka pehla kadam kya hai aur kyun?', 'Nirikshan - kyunki bina dhyan se dekhe sawaal hi nahi banega aur '
         'galat sawaal ka galat jawaab milega.'),
        ('Ek samay par ek badlav wala niyam kya hai?', 'Prayog me sirf ek cheez badalna aur baaki sab kuch same rakhna, '
         'taaki pata chale ki asar kis kaaran se hua.'),
        ('Hypothesis galat nikla to kya karte hain?', 'Naya hypothesis banate hain aur naye prayog se test karte hain; '
         'galat nateeja bhi ek jaankari hai.'),
        ('Physics aur Chemistry me ek-ek udaharan se farak samjhao.', 'Physics: ball ka girna (gati aur bal). '
         'Chemistry: doodh ka phatna (padarth ka badlav).'),
        ('Aryabhatta ka ek yogdan likho.', 'Usne bataya ki chand ka apna prakaash nahi hai aur grahan ka ganit diya; '
         'pi ka sahi maan bhi nikala.'),
        ('Vigyan aur afwah me farak kaise pata karenge?', 'Vigyan ke paas sabut (data aur test) hota hai; afwah sirf '
         'suni-sunai baat hoti hai jise test nahi kiya gaya.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 2
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch02-diversity-living-world')] = [
    ('h2', '1. Jeev-jagat ki vividhta (biodiversity)'),
    ('p', 'Hamare aas-paas hazaaron tarah ke jeev hain - chhote-chhote kit se lekar badi-badi imli ke ped tak, aur '
          'chinti se lekar haathi tak. Isi anekta ko jeev-vividhta ya biodiversity kehte hain. Vaigyanikon ne abhi '
          'tak duniya ke lagbhag 15 lakh (15 million) jeevon ke naam likh chuke hain, par andaza hai ki inki ginti '
          'kayee guni zyada hai - bahut se kit aur samundar ke jeev abhi bhi anjaan hain.',
          'Bharat is maamle me dhanee hai: hamare desh me duniya ki sirf 2.4% zameen hai, par jeev-vividhta ka '
          'lagbhag 8% hissa yahin paaya jaata hai. Isliye Bharat ko "mega-diverse" desh kaha jaata hai.'),
    ('h2', '2. Aavaas (habitat): jeev kahan rehte hain'),
    ('p', 'Jis jagah ko jeev apne rehne ke liye chunta hai, use aavaas (habitat) kehte hain. Aavaas mukhya roop se do '
          'tarah ka hota hai: sthal (land) wala aur jaliya (water) wala. Jungle, ghaas ke maidan, registan, pahad aur '
          'polar kshetra sthal aavaas hain; talab, nadi, jheel aur samudra jaliya aavaas hain.',
          'Har jeev ka shareer uske aavaas ke hisaab se dhaala gaya hai. Ise anukulan (adaptation) kehte hain: '
          'unt ke paas paani bachaane ke liye kubad aur mote hoth hote hain, machhli ke paas gills aur fin, aur '
          'ped (desert ke paas kam patte ya kaantte).'),
    ('tbl', ['Aavaas', 'Udaharan', 'Shareer ki khaas baat (anukulan)'],
     [['Registan', 'Unt, chhipkali, cactus', 'Kam paani me rehna; kaantte/ khaals'],
      ['Jungle', 'Bandar, baagh, araiya', 'Ped par chadhna; khaufnak hisse'],
      ['Jaliya (talab)', 'Machhli, mendhak, kamal', 'Gills se saans; fins se tairna'],
      ['Samudra', 'Mirgin (shark), whale', 'Namak sambhalna; bada shareer'],
      ['Pahad', 'Bharal, yak, deodar', 'Garam rakhta reval; mote baaal']]),
    ('h2', '3. Paudhon me vividhta'),
    ('p', 'Paudhe aakaar me alag-alag hote hain aur isi aadhaar par unhe baantte hain: herba (Herbs) - mash, palak, '
          'tulsi jaisi chhoti, narm paudhe; shrub (Ayurvedic jaisa) - gudhal, mehandi jaisi hard, jhaadi; tree '
          '(Vriksh) - neem, aam, banyan jaisi badi, lakdi wali; climber (Bel) - jisse kisi sahare par chadhna ho, '
          'jaise mirch; creeper (Conch) - jo zameen par sarti hai, jaise kaddu.',
          'Patte ki shakal, kinara, nasein (venation) aur rang bhi alag hote hain. Kuch paudhon me phool aate hain '
          'aur beej bante hain, kuch me nahi (jaise ferns aur moss) - ve beejakon (spores) se badhte hain.'),
    ('tbl', ['Paudh ka prakar', 'Pehchaan', 'Udaharan'],
     [['Herb', 'Narm, hara, chhota', 'Palak, tulsi, mash'],
      ['Shrub', 'Hard, jhaadi wala', 'Gudhal, mehandi'],
      ['Tree', 'Moti lakdi, lamba', 'Neem, aam, peepal'],
      ['Climber', 'Sahare par chadhta', 'Mirch, lauki'],
      ['Creeper', 'Zameen par sarta', 'Kaddu, turmaia']]),
    ('h2', '4. Jaanwaron me vividhta'),
    ('p', 'Jaanwaron ko hum do bade hisson me baantte hain: jinke shareer me reedh ki haddi (vertebrates) hoti hai, '
          'jaise machhli, mendhak, sarisrap, pakshi aur stanpaayi; aur jinke shareer me reedh ki haddi nahi hoti '
          '(invertebrates), jaise kit, chinte, makadi, ghanghi aur samudri tara.',
          'Stanpaayi (mammals) bachhon ko doodh pilate hain aur unka shareer baaalon se dhaka hota hai - insaan, '
          'gaay, kutta, whale. Pakshiyon ke paas pankh aur chonch hote hain. Sarisrap (reptiles) jaise saamp aur '
          'chhipkali apne shareer ki garmi apne aap sambhal nahi pate, isliye dhoop me baithe rehte hain. Mendhak '
          'dono jagah reh sakta hai - paani me bhi aur zameen par bhi.'),
    ('tbl', ['Varg', 'Pehchaan', 'Udaharan'],
     [['Stanpaayi', 'Doodh pilate hain, baaal', 'Insaan, whale, chammagadar'],
      ['Pakshi', 'Pankh aur chonch', 'Mor, kabootar, penguin'],
      ['Sarisrap', 'Sookhi shalk, aande', 'Saamp, magarmachh, kachhua'],
      ['Ubhaychar (amphibian)', 'Paani me aande, jal-sthal', 'Mendhak, tadpole'],
      ['Machhli', 'Gills, fins', 'Rohu, mirgin'],
      ['Kit (insects)', '6 pair tang, 3 hisse', 'Chiti, titli, madhumakhi']]),
    ('h2', '5. Vargeekaran (classification): naam aur kram'),
    ('p', 'Itne jeevon ko samajhne ke liye unhe saman gun ke aadhaar par samooh me baantna padta hai - ise '
          'vargeekaran kehte hain. Vaigyanik har jeev ko do naam wala naam dete hain: pehla "vansh" (genus) aur '
          'doosra "jaati" (species). Isse poori duniya me ek hi jeev ka ek hi naam hota hai, chahe kisi bhi bhasha '
          'me baat ho.'),
    ('p', 'Jaise aam ka vaigyanik naam Mangifera indica hai, baagh ka Panthera tigris, aur insaan ka Homo sapiens. '
          'Dhyan do: pehla akshar bada, dono shabd tirche (italic) likhe jaate hain. Vargeekaran me hum pehle '
          'bade samooh (jaise Paudhe aur Jaanwar), phir chhote samooh, phir parivaar aur aage species tak jaate '
          'hain.'),
    ('note', 'Vargeekaran ke asaan sach: (1) saman gun wale jeev ek samooh me, (2) naam do hote hain - genus aur '
             'species, (3) naam latin me hote hain taaki duniya bhar me ek hi rahe.'),
    ('h2', '6. Vividhta ka mahatva aur sanrakshan'),
    ('p', 'Har jeev kisi doosre se juda hai. Ped khana banate hain, kit aur titli phoolon ka parag (pollen) ek ped se '
          'doosre ped le jaate hain, aur pakshi kit khaate hain - isi silsile ko khadyan jalak (food chain) kehte '
          'hain. Agar ek kadi toot jaaye to poora silsila hil jaata hai.',
          'Insaan ko bhi vividhta chahiye: anaj (wheat, rice ki kayee jaatiyan), dawa banane wale paudhe, aur saaf '
          'hawa-paani sab isi vividhta se milte hain. Isliye hum jeevon aur unke aavaas ko bachaate hain. Isi kaam '
          'ke liye sanrakshit kshetra banaye gaye hain - rashtriya udyan (national park), abhyaranya (wildlife '
          'sanctuary) aur biosphere reserve. Baagh, haathi aur bharat ke doosre jeevon ko bachane ke liye '
          '"Project Tiger" jaise karyakram chalte hain.'),
    ('p', 'Hamare paas jo bhi jeev hai, wo humari virasat hai - agar ek species hamesha ke liye chali gayi, to '
          'wo kabhi wapas nahi aayegi. Isliye "dono haath se mat pakdo" se lekar "plastic kam karo" tak, chhoti '
          'chhoti aadat se hum sanrakshan me hissa de sakte hain.'),
    ('sol', 'Ek bagiche me 5 paudhe hain: tulsi, gudhal, neem, mirch aur kaddu. Inhe vargeekaran ke hisaab se '
            'baanto.', '(1) Tulsi - Kshupa (kuch jagah herb), narm tana. (2) Gudhal - Shrub, hard jhaadi. '
            '(3) Neem - Tree, lamba aur lakdi wala. (4) Mirch - Climber, sahare par chadhta hai. '
            '(5) Kaddu - Creeper, zameen par sarta hai.'),
    ('try', 'Sahbhagi vividhta khata', 'Apne ghar ke aam se 100 kadam ke dayare me jo bhi jeev dikhein - 5 paudhe, '
            '5 jaanwar aur 2 kite - unke naam likho. Har ek ke aage likho: sthal (zameen) par rehta hai ya jaliya '
            '(paani) me, aur uske shareer me kya khaas hai.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Biodiversity ka matlab kya hai?', 'Duniya me paaye jaane wale alag-alag jeevon ki anekta (vividhta) - '
         'paudhe, jaanwar, kit aur sookshm jeev sab isme aate hain.'),
        ('Anukulan kya hai? Do udaharan do.', 'Aavaas ke hisaab se shareer me aayi khaas baat. Unt: paani bachane '
         'ke liye kubad; machhli: saans ke liye gills.'),
        ('Climber aur creeper me farak likho.', 'Climber kisi sahare (stick ya ped) par chadh jaata hai, jaise '
         'mirch; creeper zameen par sarta hai, jaise kaddu.'),
        ('Jin jaanwaron me reedh ki haddi nahi hoti, unko kya kehte hain? Ek udaharan do.', 'Invertebrates (abandi '
         'prani) - jaise chinti ya ghanghi.'),
        ('Vaigyanik naam me kya khaas dhyan rakha jaata hai?', 'Pehla akshar bada, poora naam italic me, aur '
         'poore vishw me ek hi naam - jaise Homo sapiens.'),
        ('Vividhta bachane ke liye do tarike batao.', 'Rashtriya udyan/abhyaranya banana aur ped kaatna kam karna; '
         'plastic aur pradushan kam karna; jeevon ko tang na karna.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 3
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch03-mindful-eating')] = [
    ('h2', '1. Khana kyun zaroori hai?'),
    ('p', 'Khana sirf bhookh ke liye nahi hai - wo shareer ka eendhan (fuel) hai. Khane se hamein urja milti hai '
          'chaine ke liye, badhne ke liye, ghaav bharne ke liye aur beemaari se ladne ke liye. Jab tak shareer ko '
          'sahi poshan (nutrition) milta hai, tab tak ye sahi tarike se kaam karta hai.',
          'Isiliye kehte hain "sahi khana khaao" aur "dheere-dheere khaao". Mindful eating ka matlab hai khane par '
          'dhyan dena - kya kha rahe ho, kitna kha rahe ho, aur bhookh kitni hai. TV dekhte-dekhte ya jaldi-jaldi '
          'khana aksar zyada khane me badal jaata hai.'),
    ('h2', '2. Poshan tatv (nutrients): khane ke khaas hisse'),
    ('p', 'Khane me kuch khaas tatv hote hain jinhe poshan tatv kehte hain. Carbohydrate (jaise chawal, gehu, aalu) '
          'shareer ko turant urja deta hai. Protein (dal, doodh, ande, soya) shareer banane aur theek karne me '
          'madad karta hai. Vasa (fat, ghee, tel, mungfali) urja ka bada bhandaar hai aur shareer ko thanda hone '
          'se bachaata hai. Vitamin aur khaniz (minerals) shareer ki suraksha aur kaam chalan waale hain - inki '
          'zaroorat chhoti hoti hai, par inke bina beemaari pakad leti hai. Roughage (resha, jaise salad aur '
          'chhilke wali sabzi) pachan sahi rakhta hai, aur paani shareer ko thanda rakhta hai aur gandagi bahar '
          'karta hai.'),
    ('tbl', ['Poshan tatv', 'Kahan milta hai', 'Kaam', 'Kami se beemaari'],
     [['Carbohydrate', 'Chawal, gehu, aalu, meetha', 'Turant urja', 'Kamzori, patla lagna'],
      ['Protein', 'Dal, doodh, ande, soya, maans', 'Badhna aur theek karna', 'Bachhon me kadha (stunted) badhna'],
      ['Fat', 'Ghee, tel, mungfali, makkhan', 'Urja ka bhandaar', 'Sookhi twacha, thand lagna'],
      ['Vitamin A', 'Gajar, papita, doodh, hari sabzi', 'Aankh aur twacha', 'Raat me kam dikhna'],
      ['Vitamin C', 'Aamla, santara, neebu', 'Beemaari se bachaav', 'Skurvi (scurvy) - masoodhe'],
      ['Vitamin D', 'Dhoop, doodh, ande', 'Haddi mazboot', 'Rickets - haddi mudna'],
      ['Loh (iron)', 'Hari patti, gud, chana', 'Khoon me oxygen le jaana', 'Anaemia - kamzori, peela rang'],
      ['Iodine', 'Namak (iodised), samudri khana', 'Thyroid kaam', 'Ghaigha (goitre)']]),
    ('h2', '3. Santulit aahaar (balanced diet)'),
    ('p', 'Santulit aahaar ka matlab hai wo khana jisme saare poshan tatv sahi matra me hon - zyada nahi, kam nahi. '
          'Ek asaan tarika hai "thali model": aadhi thali sabzi aur phal, chauthai hissa anaj (roti, chawal) aur '
          'chauthai hissa dal, dahi ya doodh wali cheez. Iske saath ek muthi bhar mewa (nuts) aur do-teen litre '
          'paani bhi.'),
    ('p', 'Bachchon ke liye khaas baat: tumhara shareer badh raha hai, isliye protein, kailshiyam (calcium) aur loh '
          'wali cheezein roz-a-roz chahiye. Nashta chhodna bura tarika hai - khali pet school jaane se dhyan bhatakta '
          'hai aur chakkar aane ka khatra rehta hai.'),
    ('p', 'Junk food (chips, cola, toffee) me urja to bahut hoti hai, par poshan bahut kam. Ise "khali urja" '
          '(empty calories) kehte hain. Kabhi-kabhi khana theek hai, par roz khane se motapa, daant kharab aur '
          'dhyan kam lagna shuru hota hai.'),
    ('h2', '4. Poshan tatv ki jaanch (tests)'),
    ('p', 'Khane me kya hai, ye hum bina dekh kar bhi jaan sakte hain. Ye teen asaan test yaad rakho: (1) Starch '
          'ke liye iodine ki do boond - agar khana blue-black ho jaaye to starch hai (jaise aalu ya chawal); '
          '(2) Protein ke liye khane me copper sulphate ki kuch boond aur caustic soda - violet rang aane par '
          'protein hai (jaise dal); (3) Vasa (fat) ke liye khaane ko kagaz par ragdo - kagaz par paara (translucent) '
          'daag chhod de to vasa hai (jaise mungfali ya ghee).'),
    ('eg', 'Ek bachche ne nashte me chawal, dal aur ek santara khaya. Kaunse poshan tatv mile?',
     '(1) Chawal = carbohydrate (starch) - iodine test se pakka hota hai. (2) Dal = protein aur kuch vasa. '
     '(3) Santara = vitamin C, fibre aur paani. (4) Ye teenon milkar santulit nashta banate hain - par thoda '
     'doodh ya dahi mila dein to calcium bhi mil jaaye.'),
    ('h2', '5. Khana pakana, bachaana aur bina barbaad karna'),
    ('p', 'Khana pakate samay kuch poshan tatv nasht ho jaate hain, isliye tarike ka dhyan rakhna chahiye: sabzi '
          'zyada der tak na ubaalo, dhak kar pakao, aur chhilke wali sabzi ko chhilne ke bajaye achhe se dho kar '
          'hi pakao. Ankurit (sprouted) anaj jaise moong aur chana pehle se zyada poshak ho jaate hain. Dahi, idli '
          'aur dosa me khamir (fermentation) se vitamin B badh jaate hain.',
          'Bache khane ko bachaane ke liye: sookh kar (dhoop me), namak/vinegar ke saath (achaar), cheeni ke '
          'sharbat me (murabba), thanda rakh kar (fridge) aur dhak kar. Khana khula chhodne se makkhi, dhool aur '
          'kofta (bacteria) lag jaate hain, aur khana kharab ho jaata hai.',
          'Ek teesri baat: khana barbaad na karo. Thali me utna hi lo jitna kha sakte ho - "jitna chahiye utna hi.'),
    ('warn', 'Do galtiyan aam hain: (1) sirf chips-colas ko khana aur paani kam peena - isse nashte ki jagah khali '
             'urja bhar jaati hai; (2) pakaya hua khana ghanton tak bahar khula chhod dena - isme bacteria tezi se '
             'badhte hain aur pet kharab ho jaata hai.'),
    ('try', 'Apni thali ka naksha banao', 'Ek din ke teenon khaane likho aur har khaane ke saamne haan/na likho: '
            'anaj tha? dal/protein tha? sabzi/phal thi? doodh/dahi tha? paani piya? Jo teen din me sabse zyada "na" '
            'aaye, usko agle hafte sudharne ki koshish karo.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Santulit aahaar kya hota hai?', 'Wo khana jisme carbohydrate, protein, vasa, vitamin, khaniz, '
         'roughage aur paani sab sahi matra me hon; zyada ya kam kuch bhi na ho.'),
        ('Vitamin C ki kami se kaunsi beemaari hoti hai?', 'Skurvi (scurvy) - isme masoodhe se khoon aata hai aur '
         'ghaav jaldi nahi bharte. Neebu, aamla, santara se theek hota hai.'),
        ('Starch ka test kaise karte hain?', 'Khane par iodine ki kuch boond daalo; blue-black rang aaya to '
         'starch hai (jaise aalu, chawal).'),
        ('Roughage (resha) ka kya kaam hai?', 'Pachan sahi rakhta hai aur kabz (constipation) se bachaata hai; '
         'chhilke wali sabzi, salad aur sabut anaj se milta hai.'),
        ('Junk food ko "khali urja" kyun kehte hain?', 'Kyunki unmein urja (calorie) bahut hoti hai par vitamin, '
         'protein aur khaniz bahut kam - shareer bharta hai, poshan nahi deta.'),
        ('Paani peena kyun zaroori hai?', 'Paani shareer ka taapman sahi rakhta hai, poshan ko har hisse tak '
         'le jaata hai aur bekaar padarth peshaab-pakhana ke raaste bahar nikalta hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 4
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch04-exploring-magnets')] = [
    ('h2', '1. Chumbak kya hai?'),
    ('p', 'Chumbak (magnet) wo cheez hai jo loha, nickel aur cobalt ko apni taraf kheench leta hai. Bahut purane '
          'kathao me likha hai ki Magnesia naam ke ilaake me ek aisi chattan mili thi jo loha ko kheench leti thi; '
          'isi paathar ko lodestone ya magnetite kehte hain. Ye ek prakritik (natural) chumbak hai. Aaj hum '
          'karamchari (artificial) chumbak banate hain - jaise sooi (needle), daakiya chumbak, ya fridge ke darwaze '
          'me laga chumbak ki patti.'),
    ('p', 'Chumbak ke do sira hote hain jinhe dhruv (poles) kehte hain: uttari dhruv (N) aur dakshini dhruv (S). '
          'Chumbak ko dhaage se latka kar svatantr chhod do to wo hamesha uttar-dakshin disha me rukta hai - yahi '
          'gun compass me kaam aata hai.'),
    ('h2', '2. Chumbakiya aur achumbakiya padarth'),
    ('p', 'Har padarth chumbak se chipakta nahi. Jo padarth chumbak ki taraf khinche jaate hain, unhe chumbakiya '
          '(magnetic) kehte hain - loha, nickel, cobalt aur steel. Jo nahi khinche, unhe achumbakiya (non-magnetic) '
          'kehte hain - lakdi, kagaz, plastic, kaanch, taamba, aluminium, chaandi aur sona.'),
    ('p', 'Yaad rakho: chumbak loha ko kheenchta hai, par taamba (copper) aur aluminium ko nahi - isliye bijli ke '
          'taare taambe ke bante hain aur chumbak unhe nahi pakadta. Ek aur baat: chumbak ki shakti dono dhruvon '
          'ke paas sabse zyada hoti hai, beech me sabse kam. Aaye hue lohe ke buradon (iron filings) ko chumbak ke '
          'paas le jaakar dekho - sira sabse zyada burad uthaata hai.'),
    ('tbl', ['Padarth', 'Chumbakiya?', 'Kyun / kahan'],
     [['Loha (iron)', 'Haan', 'Chumbak ise pakadta hai'],
      ['Nickel aur cobalt', 'Haan', 'Chumbakiya dhatu'],
      ['Steel', 'Haan (kam)', 'Loha mila hua'],
      ['Taamba', 'Nahi', 'Isliye bijli ke taare me'],
      ['Aluminium', 'Nahi', 'Halka bartan'],
      ['Plastic, lakdi, kaanch', 'Nahi', 'Ghar ke saamaan']]),
    ('h2', '3. Aakarshan aur apkarshan (attraction aur repulsion)'),
    ('p', 'Do chumbak ke beech kya hota hai? Vipreet dhruv ek doosre ko kheenchte hain (N-S aakarshan) aur samaan '
          'dhruv ek doosre ko dhakelte hain (N-N ya S-S apkarshan). Ye apkarshan (repulsion) hi pakka sabut hai ki '
          'dono cheezein chumbak hain - kyunki sirf aakarshan se ye pata nahi chalta (ek loha ka tukda bhi '
          'kheenchta ja sakta hai).'),
    ('p', 'Ek chhota prayog: ek chumbak ko dhaage se latkao, uske uttari dhruv ko doosre chumbak ke uttari dhruv '
          'ke paas lao - wo peeche hat jaayega. Ab dakshini dhruv lao - wo paas aa jaayega. Compass ki sooi bhi isi '
          'niyam par ghoomti hai aur uttar ki taraf rukti hai.'),
    ('sol', 'Ek sooi ko chumbak ki taraf laane par wo chipak gayi. Kya sooi chumbak ban gayi?',
     '(1) Chipakne se sirf aakarshan pata chalta hai - ye sabut nahi ki sooi chumbak hai. (2) Sooi ko dhaage se '
     'latka kar dekho: agar wo dono dhruvon ki taraf ek hi tarah kheenchi jaaye, to wo sirf loha hai. (3) Agar '
     'chumbak ka uttari dhruv sooi ke ek sira ko dhakel de, to sooi chumbak ban gayi hai.'),
    ('h2', '4. Chumbakiya kshetra (magnetic field)'),
    ('p', 'Chumbak ke chaaron taraf ek na dikhne wala asar hota hai jisme loha jaise padarth khinch jaate hain - '
          'ise chumbakiya kshetra kehte hain. Ise dekhne ke liye kagaz ke neeche chumbak rakh do aur upar se lohe '
          'ka burada (iron filings) halka-halka chhidko; burada kuchh sundar lakeeron jaisa jam jaayega. Ye '
          'lakeerein chumbakiya kshetra ki disha batati hain, aur ye dhruvon ke paas sabse ghan (dense) hoti hain.'),
    ('p', 'Chumbakiya kshetra ki disha hamesha uttari se bahar aur dakshini me pravesh karti hai (bahar se andar). '
          'Isi liye chumbak ke dono dhruv ek doosre se alag nahi kiye ja sakte - chumbak ko kitna bhi todo, har '
          'tukde ke apne do dhruv paida ho jaate hain.'),
    ('h2', '5. Chumbak banana aur unhe bachaana'),
    ('p', 'Loha ki sooi ko chumbak bana sakte ho: ek chumbak ke ek dhruv ko sooi par rakho aur ek hi disha me '
          'ek-tarfa (ek hi or) 30-40 baar ragdo. Sooi chumbak ban jaayegi. Doosra tarika: sooi ko chumbak ke '
          'paas rakh kar mota taar (coil) me se ek-disha dhara bahao - electromagnet banta hai.'),
    ('p', 'Chumbak ki shakti kam ho jaati hai agar use garam kiya jaaye, zameen par patka jaaye ya hila-ghuma kar '
          'rakha jaaye. Isliye chumbak ko dhak kar, saath me lohe ki patti (keeper) laga kar rakha jaata hai, taaki '
          'uska kshetra bekaar me kharch na ho.'),
    ('warn', 'Teen galtiyan se bacho: (1) chumbak ko garam na karo - shakti chali jaayegi; (2) chumbak ke paas '
             'ghadi, mobile, TV ya ATM card na rakho - unka data aur kaam kharab ho sakta hai; (3) chumbak ko '
             'zameen par patak kar na giraao.'),
    ('h2', '6. Prithvi: ek bada chumbak'),
    ('p', 'Hamari prithvi bhi ek bada dhruv (magnetic) ki tarah kaam karti hai. Isi liye compass ki sooi hamesha '
          'uttar ki taraf mud jaati hai - sooi ka uttari dhruv prithvi ke chumbakiya dakshin ki taraf khinchta hai. '
          'Samudra-yatra aur pahadi safar me ye khoj zindagi bachaane wali rahi hai; aaj bhi jahaaz aur hawai '
          'jahaaz compass ke bina nahi chalte.'),
    ('p', 'Prithvi ka chumbakiya kshetra hamein sooraj se aane wale khatarnaak aveshit kanon (charged particles) se '
          'bachaata hai. In kanon ke prithvi ke vayumandal se takrane se kon-Dhvaj (aurora) jaise sundar prakaash '
          'polar kshetra me dikhte hain.'),
    ('h2', '7. Chumbak ke upyog'),
    ('p', 'Chumbak hamare kaam ko aasan banate hain: fridge ka darwaza band rakhna, computer ki hard disk me data '
          'likhna, speaker aur earphone me awaaz paida karna, crane se lohe ka kabaad uthana, aur doctor ke MHC '
          'scan (MRI) me shareer ke andar dekhna - sab chumbak ki den hai. Pin-box me se pin chunne jaise chhote '
          'kaam me bhi ye kaam aata hai.'),
    ('try', 'Apna compass banao', 'Ek loha ki sooi ko chumbak se ragdo. Use halka sa kagaz ke tukde par rakh kar '
            'paani ki thali me tairao. Dekho sooi kis disha me rukti hai - wahi uttar hai. Ab thoda ghumao aur '
            'phir chhod do; dekho wo phir usi disha me rukti hai.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Chumbak ke dhruv kaise kaam karte hain?', 'Vipreet dhruv aakarshit hote hain (N-S) aur samaan dhruv '
         'apkarshit (N-N ya S-S) - yahi chumbak ka pahla niyam hai.'),
        ('Chumbakiya aur achumbakiya padarth me do udaharan se farak likho.', 'Chumbakiya: loha, nickel (chumbak '
         'khinchta hai). Achumbakiya: taamba, plastic (chumbak nahi khinchta).'),
        ('Sirf aakarshan se ye kyun nahi keh sakte ki sooi chumbak hai?', 'Kyunki loha bhi chumbak se kheenchta '
         'hai; pakka sabut apkarshan hai - samaan dhruv ek doosre ko dhakelte hain.'),
        ('Chumbak ki shakti kam kaise hoti hai?', 'Garam karne, patakne ya hila-ghumake rakhne se; dhak kar '
         'keeper ke saath rakhne se chumbak bacha rehta hai.'),
        ('Prithvi ko chumbak kyun kehte hain?', 'Kyunki iske chumbakiya kshetra ke kaaran compass ki sooi '
         'uttar-dakshin disha me rukti hai.'),
        ('Chumbak ke teen upyog likho.', 'Fridge ka darwaza band rakhna, crane se kabaad uthana, aur compass '
         'se disha pata karna (MRI aur speaker bhi).'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 5
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch05-measurement-length-motion')] = [
    ('h2', '1. Maap aur maapak (measurement)'),
    ('p', 'Maap ke bina koi kaam pakka nahi hota - darzi kapde ki naap leta hai, raajmistri deewar ki, aur daktar '
          'bukhar ki. Maapne ka matlab hai kisi rashi ki tulna ek tay maap se karna. Jaise "kamre ki lambai 4 '
          'kadam" - yahan kadam maap hai. Par har vyakti ka kadam alag hota hai, isliye bazaar me "mera kadam" '
          'nahi chalega.'),
    ('p', 'Isi liye duniya ne mil-jul kar ek hi maap tay kiye - inhe SI maapak (standard units) kehte hain. '
          'Lambai ka SI maapak metre (m) hai. Iske chhote-bade roop: 1 kilometre = 1000 metre, 1 metre = 100 '
          'centimetre, 1 centimetre = 10 millimetre. (Class me chhote maap ke liye mm, ghar-dukaan ke liye m/km.)'),
    ('tbl', ['Maapak', 'Kitna hai', 'Kahan use hota hai'],
     [['Millimetre (mm)', '1/10 cm', 'Kagaz ki motai, chhote parde'],
      ['Centimetre (cm)', '1/100 m', 'Pencil, copy, kad'],
      ['Metre (m)', '100 cm', 'Kamra, kapda, doori'],
      ['Kilometre (km)', '1000 m', 'Shehar ki doori, sadak']]),
    ('h2', '2. Lambai naapne ke sahi tarike'),
    ('p', 'School me hum scale (foot/patari) se naapte hain. Ek scale par chhote-chhote nishaan hote hain; sabse '
          'chhota nishaan 1 millimetre (mm) ka hota hai. Isi ko scale ka "least count" kehte hain - matlab itna '
          'chhota farak hum dekh sakte hain.'),
    ('p', 'Naapte samay ye baatein dhyan rakho: (1) scale ka 0 ka nishaan vastu ke ek sira par rakho (scale ka '
          'toota hua sira istemal na karo), (2) scale vastu ke bilkul paas rakho, tirchha na rakho, (3) aankh '
          'vaise hi seedhi rakho - tirchhi aankh se padhne par padhne me farak aa jaata hai (ise parallax error '
          'kehte hain), (4) naap likhte samay maapak zaroor likho: 14 cm, sirf "14" nahi.'),
    ('p', 'Kuch cheezein seedhi nahi hoti. Tirchi ya gol cheez (jaise dhage ya neta) naapne ke liye ek soot '
          '(thread) lo, usko cheez par chipka do, phir soot ko seedha karke scale se naapo. Bahut patli cheez ki '
          'motai naapne ke liye 20 sikke ek saath rakho, poori dher ki motai naapo aur 20 se bhaag do.'),
    ('eg', 'Ek pencil 12.4 cm ki hai aur ek pen 98 mm ka. Dono mila kar kitne cm honge?',
     '(1) Pehle dono ko same maapak me lao: 98 mm = 9.8 cm. (2) Ab jodo: 12.4 cm + 9.8 cm = 22.2 cm. '
     '(3) Yaad rakho: judne se pehle maapak same karna zaroori hai - warna jawaab galat aayega.'),
    ('h2', '3. Gati aur vishram (motion aur rest)'),
    ('p', 'Jab koi cheez apni jagah nahi badalti, to wo vishram (rest) me hai; jab wo apni jagah badalti hai to '
          'gati (motion) me hai. Ye dono "kiske hisaab se" dekha ja raha hai, is par nirbhar karte hain - bus ke '
          'andar baithe bachche ke liye bus vishram me hai, par sadak par khade dost ke liye bus chal rahi hai.'),
    ('p', 'Gati ke kaee prakar hote hain: seedhi line me chalna (rectilinear) - kahe to seedha jaana; gol chakkar '
          '(circular) - jaise pankhe ki taraf ya merry-go-round; ghoomna (rotational) - jaise spinning top, apni '
          'jagah par; aur door (periodic) - jaise jhoola, pendulum ya dil ki dhadkan. Kai cheezein ek saath do '
          'gatiyan bhi kar leti hain - jaise sutali ki gaadi chalti bhi hai aur pahiye ghoomte bhi hain.'),
    ('tbl', ['Gati ka prakar', 'Kya hota hai', 'Udaharan'],
     [['Seedhi (rectilinear)', 'Seedhi ek disha me chalna', 'Saans, chalna, train'],
      ['Gol (circular)', 'Gol raasta', 'Merry-go-round, pankha'],
      ['Ghoomna (rotational)', 'Apni dhuri par ghoomna', 'Lato, spinning top'],
      ['Door (periodic)', 'Ek hi samay me dohrana', 'Jhoola, pendulum, dhadkan'],
      ['Mila (combination)', 'Ek se zyada gatiyaan saath', 'Pahiye wali gaadi']]),
    ('h2', '4. Doori, samay aur chaal (speed)'),
    ('p', 'Do jagah ke beech ki doori ko hum lambai ke maapak me likhte hain (m ya km), aur samay ko ghante, '
          'minute ya second me. Jab hum doori aur samay dono jaante hain, to hum chaal (speed) nikal sakte hain: '
          'chaal = doori / samay. Iska maapak metre per second (m/s) ya kilometre per hour (km/h) hota hai.'),
    ('p', '1 km/h ko m/s me badalne ke liye 5/18 se guna karte hain; 1 m/s = 18/5 km/h. Jaise 36 km/h = 36 x 5/18 '
          '= 10 m/s. Yahi sabse zyada galti wali jagah hai, isliye badalne se pehle likh lo.'),
    ('eg', 'Ek cyclist 12 km ki doori 30 minute me tay karta hai. Uska chaal kitna hai?',
     '(1) Samay ko ghante me lao: 30 minute = 0.5 ghanta. (2) Chaal = doori / samay = 12 / 0.5 = 24 km/h. '
     '(3) m/s me chahiye to 24 x 5/18 = 6.67 m/s (lagbhag). (4) Check: aadhe ghante me 12 km, poore ghante me '
     '24 km - sahi hai.'),
    ('warn', 'Numerical me maapak mila kar likhna sabse badi galti hai: 5 km aur 300 m ko judne se pehle ek hi '
             'maapak me lao (5.3 km ya 5300 m). Aur chaal ke jawaab me maapak kabhi na bhoolo.'),
    ('try', 'Apni chaal naapo', 'School ke maidan me 20 m ki doori naapo (ya seedhiyon se naapo). Ek dost '
            'stopwatch chalaaye. Tum apni saadharan chaal se daudo aur samay note karo. Chaal = 20/samay nikaalo. '
            'Phir tez daudo aur dono chaal tulna karo.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Maapak tay kyun karna padta hai?', 'Kyunki har vyakti ka "kadam" ya "hath" alag hota hai; ek hi tay '
         'maapak hone se poori duniya me naap ek jaisi rehti hai.'),
        ('1 m me kitne mm hote hain?', '1000 mm (1 m = 100 cm, 1 cm = 10 mm).'),
        ('Scale se naapte samay do saavdhaniyan likho.', '(1) Scale ka 0 ka nishaan vastu ke sira par rakho, '
         '(2) aankh seedhi rakh kar padho taaki parallax error na ho.'),
        ('Gol cheez ki lambai kaise naapenge?', 'Soot (thread) ko us par chipka kar, phir soot ko seedha kar '
         'scale se naapenge.'),
        ('Rest aur motion me farak udaharan se likho.', 'Bus me baitha bachcha bus ke hisaab se rest me hai, par '
         'sadak par khade dost ke hisaab se motion me - dono sahi hain.'),
        ('72 km/h ko m/s me badlo.', '72 x 5/18 = 20 m/s.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 6
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch06-materials-around-us')] = [
    ('h2', '1. Aas-paas ke padarth (materials)'),
    ('p', 'Hamare aas-paas jo bhi cheezein hain - kursi, kapda, botal, kaanta, kitab - wo sab kisi padarth se bani '
          'hain. Lohe se kaanta, lakdi se mez, kaanch se khidki, mitti se ghada, aur kapas se kapda banta hai. '
          'Har padarth ke apne gun (properties) hote hain, aur inhi gunon ko dekh kar hum tay karte hain ki kis '
          'kaam ke liye kaunsa padarth theek rahega.'),
    ('h2', '2. Padarth ke gun: tulna karne ke aadhaar'),
    ('p', 'Padarthon ki tulna karne ke liye hum ye baatein dekhte hain: (1) Roop aur chamak (appearance aur '
          'lustre) - loha chamakdar hai, lakdi nahi; (2) Kathorta (hardness) - loha kata nahi jaata, chalk aasaani '
          'se toot jaati hai; (3) Paardarsheeta (transparency) - kaanch saaf dikhaata hai, lakdi nahi; (4) Ghol '
          'hona (solubility) - cheeni paani me ghulti hai, ret nahi; (5) Ushma-chaalakta (conduction of heat) - '
          'loye ka chamcha garam ho jaata hai, lakdi ka nahi; (6) Vidyut-chaalakta - loha-taamba bijli chalate '
          'hain, plastic nahi; (7) Chumbakiyata (magnetism) - loha, nickel, cobalt chumbak se chipakte hain, '
          'taamba nahi.'),
    ('p', 'In gunon ke aadhaar par kuch padarthon ko hum "dhaatu" (metal) kehte hain aur kuch ko "adhaatu" '
          '(non-metal). Dhaatu aksar chamakdar, kathor, tap aur bijli ke achhe chaalak aur chumbakiya hote hain '
          '(chhoti-chhoti apawad bhi hain, jaise loha chumbak se chipakta hai par taamba nahi).'),
    ('tbl', ['Padarth', 'Chamak', 'Kathorta', 'Paardarsheeta', 'Paani me ghulta?', 'Bijli chalata hai?'],
     [['Loha', 'Haan', 'Bahut kathor', 'Nahi', 'Nahi', 'Haan'],
      ['Taamba', 'Haan', 'Kathor', 'Nahi', 'Nahi', 'Haan'],
      ['Lakdi', 'Nahi', 'Kam', 'Nahi', 'Nahi', 'Nahi'],
      ['Kaanch', 'Haan', 'Kathor (bhangur)', 'Haan', 'Nahi', 'Nahi'],
      ['Namak', 'Nahi', 'Narm', 'Nahi (dana)', 'Haan', 'Ghol me haan'],
      ['Cheeni', 'Haan', 'Narm', 'Nahi', 'Haan', 'Ghol me nahi'],
      ['Plastic', 'Kuch', 'Narm', 'Kuch haan', 'Nahi', 'Nahi']]),
    ('h2', '3. Padarth ka chunav: kaam dekh kar saamaan'),
    ('p', 'Koi padarth apne aap me "achha" ya "bura" nahi hota - kaam tay karta hai. Bijli ke taare ke liye taamba '
          'ya aluminium chahiye kyunki wo bijli ke achhe chaalak hain aur sasta bhi. Pakane ke bartan ke liye '
          'aluminium ya steel, kyunki wo tap ke chaalak hain. Bartan ka hath pakadne wala hissa agar dhaatu ka ho '
          'to haath jal jaaye - isliye wahan lakdi ya plastic lagti hai, jo tap ka ku-chaalak hai.'),
    ('p', 'Khidki ke liye kaanch chahiye taaki bahar dikhe; taala aur darwaza lakdi/loha ka banta hai kyunki '
          'mazbooti chahiye. Bijli ke switch aur plak (plug) plastic ke banaate hain, kyunki plastic vidyut ka '
          'ku-chaalak hai - isse jhatka nahi lagta. Ye hai padarth ka chunav: gun dekho, kaam samjho, phir '
          'chuno.'),
    ('sol', 'Bijli ke taare ke liye taamba chunte hain, par switch ke dhaanche ke liye plastic - kyun?',
     '(1) Taamba vidyut ka achha chaalak hai, isliye dhara (current) bina rukaavat beh jaati hai - isse urja '
     'barbaad nahi hoti. (2) Plastic vidyut ka ku-chaalak hai, isliye usse chhoone par dhara humare shareer me '
     'nahi aati. (3) Har padarth ka chunav uske gun aur kaam se hota hai - na ki "mehnga sasta" se.'),
    ('h2', '4. Kapde (fibres): prakrutik aur karamchari'),
    ('p', 'Kapda soot (fibre) se banta hai. Prakrutik soot paudhon ya jaanwaron se milte hain - kapas (cotton) aur '
          'jute paudhon se, aur oon (wool) aur resham (silk) jaanwaron se. Karamchari soot (synthetic) factory me '
          'banate hain - jaise polyester, nylon aur rayon. Nylon majboot aur paani se bachaane wala hota hai '
          'isliye barish ke kapde aur rassi me kaam aata hai; cotton hawa aane deta hai isliye garmi me aaram '
          'deti hai.'),
    ('tbl', ['Soot', 'Kahaan se', 'Khaas gun', 'Kahan use'],
     [['Kapas (cotton)', 'Kapas ke paudhe se', 'Hawa-jaan, paseena sokhta', 'Garmi ke kapde'],
      ['Oon (wool)', 'Bhed, bakri ke baal se', 'Garam rakhta hai', 'Sardi ke kapde, shaal'],
      ['Resham (silk)', 'Resham ke kit se', 'Chamakdar, halka', 'Saree, dupatta'],
      ['Jute', 'Jute ke paudhe se', 'Mazboot, sasta', 'Bora, rassi'],
      ['Nylon', 'Factory (synthetic)', 'Mazboot, paani-ruk', 'Raincoat, rassi, net'],
      ['Polyester', 'Factory (synthetic)', 'Jaldi sookh', 'Kameez, uniform']]),
    ('h2', '5. Safai aur recycling: kachra kam karo'),
    ('p', 'Kuch cheezein mitti me mil kar sad jaati hain - unhe jeev-viyojya (biodegradable) kehte hain, jaise '
          'chhilka, patta, kagaz, kapas ka kapda. Kuch cheezein nahi sadti - unhe a-viyojya (non-biodegradable) '
          'kehte hain, jaise plastic, polythene, kaanch aur dhaatu. Plastic ki thaili zameen me sau-sau saal tak '
          'padi rehti hai, kheti ki mitti kharab karti hai, naliyan block karti hai aur jaanwar use khaakar mar '
          'jaate hain.'),
    ('p', 'Isliye teen aadat apnao: kachra alag-alag daalo (geela-sookha), plastic ki thaili ke bajaye kapde ka '
          'thaila use karo, aur cheezein dobara/kam se kam istemal karo - reuse, reduce, recycle. Kagaz, kaanch, '
          'dhaatu aur kuch plastic ko dobara kaam me laane se na sirf kachra kam hota hai, balki urja aur paani '
          'bhi bachta hai.'),
    ('warn', 'Plastic ko kabhi na jalaao - usse zehreeli gas nikalti hai jo phuphus aur aankh ko nuksan karti '
             'hai. Aur khaane ki cheez plastic me lambi der tak na rakho - khaas kar garam khana.'),
    ('try', 'Do minute ka saamaan check', 'Apne bag se 10 cheezein nikalo aur talika banao: naam, kiska padarth, '
            'aur kya wo paani me ghulta hai. Phir school ke bazaar me sabse zyada kachra kis padarth ka dikha - '
            'aur kyun? Charcha karo ki uske do vikalp kya ho sakte hain.'),
    ('note', 'Padarth ka chunav hamesha kaam se hota hai: bijli ke liye chaalak (taamba), haath pakadne ke liye '
             'ku-chaalak (plastik/lakdi), khidki ke liye paardarshi (kaanch), aur pani rokne ke liye apaardarshi '
             '(loha/plastic).'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Kathorta ka matlab kya hai? Do udaharan do.', 'Padarth ko kharoch ya dabav sehne ki shakti; loha '
         'kathor hai, chalk narm-dhaar.'),
        ('Paardarshi aur apaardarshi me farak likho.', 'Paardarshi (kaanch) se saaf dikhta hai; apaardarshi '
         '(lakdi, loha) se nahi.'),
        ('Khane ka taap-kuchaalak padarth kyun chunte hain?', 'Taaki haath na jale; lakdi aur plastic tap ke '
         'ku-chaalak ya kharab chaalak hain.'),
        ('Synthetic soot ke do udaharan aur unka ek gun likho.', 'Nylon aur polyester - mazboot aur jaldi sookhne '
         'wale.'),
        ('Biodegradable kya hai? Ek udaharan do.', 'Wo kachra jo mitti me sad jaata hai (jaise chhilka, kagaz) - '
         'use geela kachra kaha jaata hai.'),
        ('Bijli ke taare taambe ke kyun hote hain?', 'Kyunki taamba vidyut ka achha chaalak hai aur sasta bhi - '
         'isse dhara bina rukaavat behti hai.'),
    ]),
]

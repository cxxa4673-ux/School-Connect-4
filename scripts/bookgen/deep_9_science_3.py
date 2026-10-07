#!/usr/bin/env python3
"""
deep_9_science_3.py - Class 9 Science, chapters 10-13.

Sound, reproduction (plants and humans), diversity and classification,
and the earth system. Full textbook depth, Hinglish style.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 10: Sound
# --------------------------------------------------------------------------
DEEP[(9, 'science', 'ch10-sound')] = [
    ('h2', '1. Dhwani kaise banti hai aur chalti hai'),
    ('p', 'Dhwani (sound) eak yantrik tarang (mechanical wave) hai jo madhyam ke kanon ke '
          'kampan se banti aur chalti hai - kan hile to dhwani, kan ruken to chup. Dhwani ke '
          'chalti ke liye madhyam (thos, drav ya gas) zaroori hai; chookhi jagah (nirvaat) me '
          'dhwani nahi chalti - isliye ghan (bell) ko glass ke neeche rakh kar hawa nikalne par '
          'usi ki ghanti dikhti hai par sunai nahi deti. Dhwani anudhaiv (longitudinal) tarang '
          'hai - hawa me sankohan (compression) aur virahan (rarefaction) ke roop me aage badhti '
          'hai. Dhwani ki chalti thos me sabse tez, drav me usse kam aur gas me sabse kam hoti '
          'hai; hawa me aam taapman par dhwani ki chalti lagbhag 343 m/s hai (phone ka "speed of '
          'sound" yaad rakho: 330-344 m/s).'),
    ('tbl', ['Madhyam', 'Chalti (lagbhag)', 'Kaaran'],
     [['Thos (loha, lakdi)', '5000 m/s se zyada', 'Kan kas kar jude - kampan jaldi aage'],
      ['Drav (paani)', '1500 m/s', 'Kan thos se dhil par gas se kas'],
      ['Gas (hawa)', '343 m/s (20 C par)', 'Kan bahut door - kampan dheere pahunchta hai'],
      ['Nirvaat (chookhi jagah)', '0 - chalta nahi', 'Kampan karne wale kan hi nahi']]),
    ('h2', '2. Aavriti, taarun aur swar ke gun'),
    ('p', 'Aavriti (frequency) batati hai ek second me kitne kampan hue; iska unit hertz (Hz) '
          'hai. Maanav kaan 20 Hz se 20000 Hz (20 kHz) tak sunta hai - isse kam infrasonic aur '
          'isse zyada ultrasonic kehlati hai. Ultrasonic dhwani (20 kHz se zyada) chamgadar, '
          'dolphin use karte hain aur insaan sonar, sonography aur sapphai me. Amplitude se '
          'dhwani ki taarun (loudness) tay hoti hai - zyada amplitude, zyada taarun (decibel, '
          'dB me naapte hain). Aavriti se swar ki pitch tay hoti hai - patli (high) aawaz ki '
          'aavriti zyada, bhaari (low) aawaz ki kam. Aur gunvatta (quality/timbre) se hum '
          'pehchaante hain ki yeh sitar hai ya been - ek hi pitch par do saaz alag sunte hain.'),
    ('tbl', ['Gun', 'Kis par nirbhar', 'Udaharan'],
     [['Taarun (loudness)', 'Amplitude', 'Dhol zor se - amplitude zyada'],
      ['Pitch (swar)', 'Aavriti', 'Mahila ki aawaz patli - aavriti zyada'],
      ['Gunvatta (quality)', 'Tarangen ka roop', 'Been aur sitar ek swar par alag']]),
    ('h2', '3. Dhwani ka pravartan aur upyog'),
    ('p', 'Dhwani chikni satah se pravrttit (reflect) hoti hai; pravartan ke wahi niyam hain '
          'jo prakaash ke hain - aapatan kon = pravartan kon. Ek se zyada baar pravartan se '
          'pratidhwani (echo) banti hai; chhoti jagah par baar-baar pravartan se goonj '
          '(reverberation) hoti hai, isliye chaabal aur hall me dhwani ki pattiyan lagti hain. '
          'Dhwani ki chalti ke saath samay ka hisaab laga kar gahrai naapne me sonar (SOund '
          'NAvigation And Ranging) kaam aata hai - jahaz se ultrasonic tarangen bhej kar samudra '
          'ki gahrai aur machhliyon ki toliyan dhoondhi jaati hain. Ultrasound ka upyog '
          'sonography, saaf-safai aur dhatu ki jaanch me hota hai. Kaan teen hisson se bana hai '
          ': bahari kaan (patti aur nal), madhyam kaan (kaan ki pardi, teen haddiyan) aur '
          'antrik kaan (kakhtya jaisa bhaag jo kampan ko signal me badalta hai).'),
    ('tbl', ['Parighaat', 'Matlab', 'Udaharan'],
     [['Pratidhwani (echo)', 'Dhwani wapas sunai de', 'Pahad ke paas sabaash dena'],
      ['Goonj (reverberation)', 'Kai pravartan milkar lambi dhwani', 'Khaali hall, chaabal'],
      ['Sonar', 'Ultrasonic se doori/gahrai', 'Samudra ki gahrai, machhli ki toli'],
      ['Ultrasound', '20 kHz se zyada', 'Sonography, safai, dhatu jaanch'],
      ['Dhwani rodhak', 'Dhwani soakne wala', 'Chaabal ki deewar, recording studio']]),
    ('sol', 'Sawaal: Ek ladka pahad ke saamne 2 second baad apni aawaz ki pratidhwani sunta hai. '
            'Dhwani ki chalti 340 m/s hai. Pahad kitni door hai?',
     '(1) Diya hua: samay = 2 s, chalti = 340 m/s. (2) Dhwani ne jaane-aane ka kul rasta tay '
     'kiya, isliye doori = chalti x samay / 2. (3) Doori = 340 x 2 / 2 = 340 m. (4) Agar '
     'pratidhwani 1.5 s me sunai de to doori = 340 x 1.5 / 2 = 255 m. (5) Yahi tareeka sonar '
     'me lagta hai - samay naapo, 2 se baanto, chalti se guna karo.'),
    ('warn', 'Galti: dhwani ko nirvaat me bhi "chalne" wala maan lena. Dhwani ko madhyam '
             'chahiye - chaand par (jahan hawa nahi) dhwani nahi chalti. Aur samay ko 2 se '
             'baanto bhoolna pratidhwani ke sawaalon me sabse aam galti hai, kyunki dhwani wapas '
             'bhi aati hai.'),
    ('note', 'Yaad rakho: dhwani ki chalti thos me sabse zyada aur gas me sabse kam; 20 Hz se '
             '20000 Hz ke beech ki dhwani hi manushya sun sakta hai; dB me 80 dB se upar ki '
             'dhwani shor pradushan hai. Kakhtya (pinna) dhwani ko ikattha karta hai aur kaan '
             'ki pardi kampan ko andar bhejti hai - isliye kaan me ungli karna dhuaan-dhuaan '
             'me nuksaandeh hai.'),
    ('quiz', 'Dhwani kis prakar ki tarang hai?', 'Anudhaiv (longitudinal) yantrik tarang.'),
    ('quiz', 'Manushya kis aavriti ki dhwani sunta hai?', '20 Hz se 20000 Hz tak.'),
    ('try', 'Mera dhwani prayog', 'Do glass lo - ek me paani bhara, doosre me kam. Ek chammach '
            'se dono par halke se thoko. Kis glass ki aawaz patli (high) thi aur kyun? Apna '
            'jawab likho. Ab rubber band ko khinch kar chhedo - jab zyada khincha to aawaz '
            'patli aayi ya bhaari?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Dhwani kaise paida hoti hai?', 'Vastu ke kampan (vibration) se - kan hile to dhwani.'),
        ('Dhwani ko madhyam kyun chahiye?', 'Kan mil kar kampan aage badhate hain; nirvaat me kan nahi, isliye dhwani nahi.'),
        ('Aavriti ka unit aur paribhasha?', 'hertz (Hz) - ek second me kitne kampan.'),
        ('Amplitude se kya tay hota hai?', 'Taarun (loudness) - zyada amplitude, zyada aawaz.'),
        ('Pratidhwani ke liye kam se kam doori?', 'Kam se kam 17 m (0.1 s me dhwani jaane-aane ke liye).'),
        ('Sonar ka poora naam aur upyog?', 'SOund Navigation And Ranging - samudra ki gahrai aur machhli dhoondhna.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('20 kHz se upar ki dhwani?', 'Ultrasonic - chamgadar aur dolphin sunte hain.'),
        ('Kaan ke teen hisse likho.', 'Bahari kaan, madhyam kaan (pardi + haddiyan), antrik kaan (kakhtya).'),
        ('Chaabal me dhwani ki pattiyan kyun?', 'Goonj (reverberation) kam karne ke liye - pravartan soak jaata hai.'),
        ('Shor pradushan ke do upaay?', 'Silencer, ghan/upkaran ki sahi dekh-rekh, ped lagana, samay ka niyam.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 11: Reproduction
# --------------------------------------------------------------------------
DEEP[(9, 'science', 'ch11-reproduction')] = [
    ('h2', '1. Prajanan kya hai aur alaingik (asexual) prajanan'),
    ('p', 'Prajanan (reproduction) se jeev apni santaan banate hain - isse peedhi aage badhti '
          'hai aur prajatiyan zinda rehti hain. Prajanan do prakar ka hota hai: alaingik '
          '(asexual) me ek hi jeev se santaan banti hai aur santaan maa-baap ki barkh '
          '(clone) hoti hai; laingik (sexual) me nar aur maada ke yugmak (gamete) milte hain, '
          'isliye santaan me dono ke gun milte hain. Alaingik prajanan ke tarike: dvikhndn '
          '(binary fission) - amoeba, bacteria; budding - yeast, hydra; khandan (fragmentation) '
          '- spirogyra; bindu nirman (spore formation) - rhizopus; punarjanan (regeneration) - '
          'planaria; aur paudhon me kayanik prajanan (vegetative propagation) - aalu ka aankh, '
          'gudhal ki katai (cutting), layering aur grafting; tissue culture se bhi naye paudhe '
          'banate hain.'),
    ('tbl', ['Tarika', 'Kaise', 'Udaharan'],
     [['Dvikhndn', 'Ek cell do me bant jaata hai', 'Amoeba, bacteria, leishmania'],
      ['Budding', 'Chhota ubhaar alag ho jaata hai', 'Yeast, hydra'],
      ['Khandan', 'Dhaage tukdon me toot kar badhte hain', 'Spirogyra'],
      ['Bindu nirman', 'Bindu se naya jeev', 'Rhizopus (khaali roti)'],
      ['Punarjanan', 'Kata hua hissa poor bana leta hai', 'Planaria, hydra'],
      ['Kayanik prajanan', 'Paudha ke hisse se naya paudha', 'Aalu, ganna, gudhal']]),
    ('h2', '2. Laingik prajanan - phool aur paudhon me'),
    ('p', 'Phool paudha ka prajanan ang hai. Iske nar hisse ko pumkesar (stamen) kehte hain '
          'jinme parag-kosh (anther) se parag-kan (pollen) banta hai; maada hisse ko '
          'strikesar (pistil/carpel) kehte hain jinme andashay (ovary) ke andkosh (ovule) me '
          'maada yugmak hota hai. Paragankan (pollination) hawa, paani, keede ya pakshiyon se '
          'hota hai; parag-kan andashay tak pahunchta hai aur nishchit (fertilisation) hota hai '
          '- isse yugmak (zygote) banta hai jo beej (seed) aur fal me badalta hai. Andashay '
          'fal ban jaata hai. Beej ko hawa-paani ke saath door tak jane ke liye fal aur beej ke '
          'baal ya patte-kapas madad karte hain.'),
    ('tbl', ['Bhaag', 'Nar/maada', 'Kaam'],
     [['Pumkesar (stamen)', 'Nar', 'Parag-kan banana'],
      ['Strikesar (pistil)', 'Maada', 'Maada yugmak aur beej banana'],
      ['Paragankan', '-', 'Parag-kan ko strikesar tak pahunchana'],
      ['Nishchit', '-', 'Nar + maada yugmak milna'],
      ['Fal (fruit)', '-', 'Beej ki raksha aur failav']]),
    ('h2', '3. Manushya me prajanan aur swasthya'),
    ('p', 'Manushya me prajanan ang laingik hote hain. Purush ke prajanan ang: shukra granthi '
          '(testes) - shukranu (sperm) aur hormone testosterone banate hain; shukra-vahika '
          '(vas deferens) aur shishn (penis). Mahila ke prajanan ang: andashay (ovary) - andu '
          '(egg) aur hormone oestrogen; garbhashay (uterus) jahan bachcha palta hai; andvahika '
          '(fallopian tube) jahan nishchit hota hai. Kishoravastha (puberty) me yeh ang sakriya '
          'hote hain aur sharir me badlav aate hain - ladkon me aawaz bhaari, moochh-dadi; '
          'ladkiyon me stanon ka ubhaar aur maasik chakra (menstrual cycle) shuru hota hai '
          '(pehli baar use menarche kehte hain, 10-15 saal ke beech). Ling nirdharan XX/XY '
          'se hota hai - XX ladki, XY ladka; pita hi ling nirdharit karta hai. Swasth rahne ke '
          'liye safai, sahi khaana aur sahi jaankari zaroori hai; HIV/AIDS jaisi bimariyan '
          'asan bhagidari aur ek hi saathi se bachti hain - kisi bhi darr se chhupana nahi, '
          'sahi salah lena chahiye.'),
    ('tbl', ['Ang', 'Nar/Maada', 'Kaam'],
     [['Shukra granthi', 'Nar', 'Shukranu aur testosterone'],
      ['Andashay (ovary)', 'Maada', 'Andu aur oestrogen'],
      ['Andvahika', 'Maada', 'Nishchit ka sthan - garbhashay tak'],
      ['Garbhashay', 'Maada', 'Bachche ka vikas'],
      ['Sthayi daant/haddi', '-', 'Puberty me badlav ka udaharan']]),
    ('sol', 'Sawaal: Phool ke pumkesar aur strikesar ke kaam aur nishchit ke baad kya hota hai? '
            'Paanch bindu likho.',
     '(1) Pumkesar (stamen) me parag-kosh hota hai jo parag-kan (pollen) banata hai - yahi nar '
     'yugmak rakhta hai. (2) Strikesar me andashay aur andkosh (ovule) hote hain - yahi maada '
     'yugmak. (3) Paragankan ke baad parag-kan andashay tak pahunchta hai aur nishchit hota '
     'hai. (4) Nishchit se yugmak banta hai jo beej ban jaata hai. (5) Andashay badal kar fal '
     'ban jaata hai jo beej ki raksha karta hai aur failav me madad karta hai.'),
    ('warn', 'Galti: samajhna ki laingik prajanan me santaan maa-baap ki barkh hoti hai. '
             'Alaingik prajanan me santaan barkh (clone) hoti hai; laingik me dono ke gun milte '
             'hain, isliye santaan me antar dikhta hai. Aur kishoravastha ke badlaav ko '
             '"bimari" samajhna - yeh saamanya vikas hai, is par hasi nahi, sahi jaankari '
             'chahiye.'),
    ('note', 'Yaad rakho: andashay (ovary) sirf maada me hota hai aur fal banana iska kaam hai; '
             'purush me koi andashay nahi hota. Menstrual cycle lagbhag 28 din ka hota hai - '
             'pehla 10-15 saal ki umra me; swachhta, sahi khaana aur aaram is samay zaroori '
             'hota hai.'),
    ('quiz', 'Alaingik prajanan ka ek udaharan?', 'Amoeba me dvikhndn (ya yeast me budding).'),
    ('quiz', 'Fal kis ang se banta hai?', 'Andashay (ovary) se - nishchit ke baad.'),
    ('try', 'Beej ka vikas', 'Ek urad ya chana ke beej ko bhigo kar 2-3 din geela rakho. '
            'Roz apne chitr banao - beej ka phoolna, chhoti jad (radicle) nikalna aur phir '
            'patli patti (plumule). Ant me likho: beej ko ugane ke liye kya-kya chahiye '
            '(paani, hawa, taapman)?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Prajanan ke do prakar likho.', 'Alaingik (ek jeev se, barkh) aur laingik (do yugmak se, dono ke gun).'),
        ('Kayanik prajanan ke do udaharan?', 'Aalu ki aankh se naya paudha; gudhal ki katai se.'),
        ('Paragankan kya hai?', 'Parag-kan ka parag-kosh se strikesar ke vardhak (stigma) tak pahunchana.'),
        ('Nishchit se kya banta hai?', 'Yugmak (zygote) - jo beej me badalta hai.'),
        ('Puberty me ladkon me do badlav?', 'Aawaz bhaari hona, moochh-dadi aana.'),
        ('Ling (sex) kaise tay hota hai?', 'Pita ke gudashaay se - XX ladki, XY ladka.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Menarche kya hai?', 'Ladkiyon me pehli baar maasik chakra shuru hona (10-15 saal me).'),
        ('Testosterone kahan banta hai?', 'Purush ki shukra granthi (testes) me.'),
        ('Beej ko fal kyun chahiye?', 'Raksha aur failav (dispersal) ke liye.'),
        ('Swasth rahne ke liye kishor ko kya dhyan rakhna chahiye?', 'Safai, santulit khaana, neend aur sahi jaankari.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 12: Diversity and Classification
# --------------------------------------------------------------------------
DEEP[(9, 'science', 'ch12-diversity-classification')] = [
    ('h2', '1. Jeev vividhta aur vargikaran ki zaroorat'),
    ('p', 'Duniya me karoron prakar ke jeev hain - isi ko jeev vividhta (biodiversity) kehte '
          'hain. Itne jeevon ko padhna aasan karne ke liye unhe unke gun ke hisaab se samuhon '
          'me baantte hain - isi ko vargikaran (classification) kehte hain. Vargikaran se '
          'aadhaar gun ke saath-saath ve gun bhi pakde jaate hain jo dikhte nahi (jaise '
          'khoon ka rang, haddi ka dhancha, bachcha paida karna). Ek hi jaisi prajatiyan milkar '
          'varg (genus) banati hain, varg milkar kutumb (family), phir gana (order), phir '
          'varg (class), phir sangh (phylum/division) aur sabse upar rajya (kingdom). Jeev ko '
          'naam dene ka do-naami (binomial) tarika Carolus Linnaeus ne diya - jaise Homo sapiens '
          '(manushya), Panthera leo (sher); pehla shabd varg (genus, capital se) aur doosra '
          'prajati (species, chhote se).'),
    ('tbl', ['Pad', 'Matlab', 'Udaharan (manushya)'],
     [['Rajya (kingdom)', 'Sabse bada samuh', 'Animalia'],
      ['Sangh (phylum)', 'Sharir ki banaavat', 'Chordata'],
      ['Varg (class)', 'Badhiya gun', 'Mammalia'],
      ['Gana (order)', 'Aage ke gun', 'Primates'],
      ['Kutumb (family)', 'Najdiki samuh', 'Hominidae'],
      ['Varg (genus) + prajati', 'Binomial naam', 'Homo sapiens']]),
    ('h2', '2. Paanch rajya aur paudhon ka vargikaran'),
    ('p', 'R. H. Whittaker ne jeevon ko paanch rajya me baanta: Monera (nucleus nahi - bacteria, '
          'blue-green algae), Protista (ek cell, nucleus hai - amoeba, paramecium, euglena), '
          'Fungi (kavak - yeast, mushroom; khana khud nahi banate, sadin khate hain), Plantae '
          '(paudhe - khana banate hain) aur Animalia (jantu - khana khate hain, chalte hain). '
          'Paudhon ko paanch bhaag me baantte hain: shaiwal (algae - paani me, simple), '
          'bryophyta (moss - paani ke kinare, nami me), pteridophyta (fern - ek hi naali tissue, '
          'beej nahi bindu), anavritabeeji (gymnosperms - naye beej jaise deodar, cycas; beej '
          'fal ke andar nahi) aur aavritabeeji (angiosperms - phool aur fal wale; beej fal ke '
          'andar). Aavritabeeji do prakar ke: ekbeeji (monocot - ek patti, jaise gehun) aur '
          'dveebeeji (dicot - do patti, jaise chana).'),
    ('tbl', ['Rajya', 'Nucleus', 'Khana', 'Udaharan'],
     [['Monera', 'Nahi', 'Kai tarike', 'Bacteria, cyanobacteria'],
      ['Protista', 'Haan', 'Kai tarike', 'Amoeba, paramecium'],
      ['Fungi', 'Haan', 'Sadin (ghule padarth)', 'Yeast, mushroom, mold'],
      ['Plantae', 'Haan', 'Khud banate (photosynthesis)', 'Moss, fern, ped'],
      ['Animalia', 'Haan', 'Khate hain', 'Keede se manushya tak']]),
    ('h2', '3. Jantuyon ka vargikaran - rajdandhi se stanpayi tak'),
    ('p', 'Jantuyon me rajdandhi (vertebrates - jinke rajdand hoti hai) do bada samuh hai. '
          'Nirdandhi (invertebrates): sponj (Porifera - chhidron wale, jaise bath sponge), '
          'hijdhara (Coelenterata - hydra, jellyfish), chapte keede (Platyhelminthes - planaria, '
          'liver fluke), beln (Nematoda - giraya ke keede), valay (Annelida - earthworm, '
          'leech), sanghipadi (Arthropoda - sabse bada samuh: keede, makhi, jhinga), '
          'molusk (Mollusca - ghongha, squid) aur kantak-twach (Echinodermata - starfish, '
          'samudra urchen). Rajdandhi paanch: machhli (Pisces - paani me, gill se saans), '
          'ubhaychar (Amphibia - paani aur zameen dono, jaise mendhak), sarisrip (Reptilia - '
          'sushk twacha, ande, jaise saap, chipkali), pakshi (Aves - pankh, ande, garam-khoon) '
          'aur stanpayi (Mammalia - doodh pilate hain, baal, jaise manushya, gaay, whale).'),
    ('tbl', ['Samuh', 'Khaas gun', 'Udaharan'],
     [['Porifera', 'Sharir me chhed, sadin chhanta', 'Sponj'],
      ['Coelenterata', 'Ek chhed, dang (sting) ki koshikayein', 'Hydra, jellyfish'],
      ['Annelida', 'Valaydar bant gaya sharir', 'Earthworm, leech'],
      ['Arthropoda', 'Jode hue pair, bahari kavach', 'Keede, makhi, jhinga, makdi'],
      ['Mollusca', 'Mulayam sharir, kathor kavach', 'Ghongha, squid'],
      ['Pisces', 'Gill, pankh ke bina', 'Rohu, shark'],
      ['Aves', 'Pankh, chanchu, ande', 'Kabutar, mor, murga'],
      ['Mammalia', 'Doodh, baal, garam-khoon', 'Manushya, gaay, whale']]),
    ('sol', 'Sawaal: Mendhak ko ubhaychar (amphibian) kyun kehte hain? Chaar bindu likho.',
     '(1) Mendhak zindagi ke do hisso me paani aur zameen dono par rehta hai - pehle jalchar '
     'tadpole ki tarah paani me, phir adult bankar zameen par. (2) Bade mendhak gill ki jagah '
     'phephde aur twacha se saans lete hain, par ande paani me dete hain. (3) Iski twacha '
     'nami rehti hai, isliye woh poora sookha sthan nahi reh sakta. (4) In teenon karan se '
     'yeh Pisces (machhli) aur Reptilia (sarisrip) ke beech ka jeev hai - isliye "ubhaychar" '
     'naam mila. (5) Udaharan: mendhak, toad, salamander.'),
    ('warn', 'Galti: vargikaran ko sirf dikhne wale gun (rang, aakar) par tay karna. Whale '
             'paani me rehti hai par machhli nahi - woh stanpayi hai kyunki doodh pilati hai '
             'aur phephde se saans leti hai. Isi karan vargikaran me andar ke gun (doodh, '
             'khoon, dhancha) zyada bharosemand hote hain.'),
    ('note', 'Yaad rakho: do-naami naam ke pehle shabd ka pehla akshar capital aur poora naam '
             'tirchha (italic) likha jaata hai; Fungi ko pehle paudha maana jaata tha, par '
             'khana khud nahi banate isliye alag rajya diya gaya. Sabse bada jantu samuh '
             'sanghipadi (Arthropoda) hai - sab jeevon ka 80% se zyada.'),
    ('quiz', 'Do-naami naamkaran ke pita kaun?', 'Carolus Linnaeus - genus + species.'),
    ('quiz', 'Sanghipadi samuh ka ek udaharan?', 'Jhinga, makdi, titli ya makhi - koi bhi ek.'),
    ('try', 'Mera jeev-gun chart', 'Apne aas-paas ke 8 jeev chuno - gaay, kabutar, keera, '
            'mendhak, paudha, mushroom, machhli, manushya. Ek table me likho: naam, rajdandhi '
            'ya nirdandhi, khoon thanda ya garam, khana, paidaish (ande/doodh/beej). Ant me '
            'batao - kis samuh me sabse zyada jeev aaye?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Vargikaran ki zaroorat kyun?', 'Karoron jeevon ko naam, samuh aur padhne me aasani ke liye.'),
        ('Paanch rajya ke naam likho.', 'Monera, Protista, Fungi, Plantae, Animalia.'),
        ('Aavritabeeji aur anavritabeeji me farak?', 'Aavritabeeji me phool-fal, beej fal ke andar; anavritabeeji me beej khule (deodar).'),
        ('Sanghipadi (Arthropoda) ka do udaharan?', 'Jhinga aur makdi (keede, makhi bhi).'),
        ('Stanpayi ke teen gun likho.', 'Doodh pilana, baal, garam khoon + phephde se saans.'),
        ('Monera me nucleus hota hai?', 'Nahi - prokaryotic hai (bacteria, cyanobacteria).'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Whale machhli kyun nahi?', 'Doodh pilati hai, phephde se saans leti hai - stanpayi hai.'),
        ('Bryophyta ka udaharan aur jagah?', 'Moss - nami wale sthan, paani ke kinare.'),
        ('Pteridophyta me beej hota hai?', 'Nahi - bindu (spore) se failta hai; fern udaharan.'),
        ('Ekbeeji aur dveebeeji me farak?', 'Ekbeeji me beej ki ek patti (gehun); dveebeeji me do patti (chana).'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 13: The Earth System
# --------------------------------------------------------------------------
DEEP[(9, 'science', 'ch13-earth-system')] = [
    ('h2', '1. Prithvi ke chaar mandal (spheres)'),
    ('p', 'Prithvi ek tantra (system) hai jisme chaar bade mandal ek doosre se jude hain: '
          'vayumandal (atmosphere - hawa ka aavaran), jalmandal (hydrosphere - paani), '
          'bhoomandal (lithosphere - patthar aur mitti ki bahari parat) aur jeevmandal '
          '(biosphere - jahan jeevan hai). Ye chaar mandal mil kar ek doosre ko chalate hain - '
          'paani bhaap ban kar hawa me jaata hai, hawa se baarish hoti hai, mitti paani soakti '
          'hai aur paudhe-pashu usi par jeete hain. Sooraj is poori system ki oorja ka mool '
          'hai; isi se mausam, hawa ke jhonke aur samudra ki dhaarayen banti hain.'),
    ('tbl', ['Mandal', 'Kya hai', 'Roz ka udaharan'],
     [['Vayumandal', 'Hawa ka aavaran (gases)', 'Saans lena, baadal, hawa'],
      ['Jalmandal', 'Samudra, nadi, talab, bhoojal', 'Baarish, nadi, kuan'],
      ['Bhoomandal', 'Patthar, mitti, parvat', 'Mitti, khet, khanij'],
      ['Jeevmandal', 'Jeevan wala patla bhaag', 'Ped, pashu, insaan']]),
    ('h2', '2. Vayumandal ki parat aur paani ka chakra'),
    ('p', 'Vayumandal kai parat me bata hua hai: kshobhmandal (troposphere - yahan mausam banta '
          'hai, lagbhag 13 km tak), samtal (stratosphere - 50 km tak, isme ozon parat sooraj ki '
          'hani-karak kirnon se bachati hai), madhyamandal (mesosphere), tapanmandal '
          '(thermosphere - yahan raktabindu aur gas ke kan milte hain) aur bahirmandal '
          '(exosphere). Hawa me lagbhag 78% nitrogen, 21% oxygen aur 1% anya gases (carbon '
          'dioxide, argon, bhaap) hain. Paani ka chakra (water cycle) poore jalmandal ko chalata '
          'hai: samudra se vapnan (evaporation) se bhaap banti hai, bhaap ghanibhoot (condense) '
          'ho kar baadal banti hai, baarish hoti hai, paani nadiyon me laut kar samudra me chala '
          'jaata hai. Isi chakra se pathri (barish, mitti) paani taza rehta hai.'),
    ('tbl', ['Parat', 'Unchai (lagbhag)', 'Khaas baat'],
     [['Kshobhmandal (Troposphere)', '0 - 13 km', 'Mausam, baadal, hawa - yahan rehte hain'],
      ['Sammtal (Stratosphere)', '13 - 50 km', 'Ozon parat se hani-karak kirnein rokti hai'],
      ['Madhyamandal (Mesosphere)', '50 - 85 km', 'Ulkaayen (meteors) yahan jalkar nasht hoti hain'],
      ['Tapanmandal (Thermosphere)', '85 - 600 km', 'Bada taapman, raktabindu (aurora)'],
      ['Bahirmandal (Exosphere)', '600 km se upar', 'Antarish (space) me milta hai']]),
    ('h2', '3. Sansadhan, pradushan aur suraksha'),
    ('p', 'Prithvi hamme hawa, paani, mitti, khanij, khana aur oorja deti hai - inhe natural '
          'sansadhan kehte hain. Kuchh punah-prapt (renewable) hain (sooraj, hawa, paani, '
          'paudhe) aur kuchh simit ya anavkarni (non-renewable) - koyla, petrol, gas, khanij. '
          'Pradushan ke prakar: vayu pradushan (gaadi-dhuaan, factory), jal pradushan (sewage, '
          'rasayan, plastic), bhoomi pradushan (kachra, keetnashak) aur dhwani pradushan. '
          'Carbon dioxide aur methane badhne se hari-ghar prabhav (greenhouse effect) badhta '
          'hai, isliye global taapman badh raha hai aur jal-satah uth rahi hai; ozon parat '
          'ke chhidra se hani-karak prabhav badhta hai. Samadhan: 3R (Reduce-Reuse-Recycle), '
          'paani-bijli ki bachat, ped lagana, saaf oorja (solar, hawa), plastic kam karna aur '
          'samvahalit vikas (sustainable development) - yani aaj ki zaroorat aise poori karo '
          'ki aane wali peedhi ka hissa na kate.'),
    ('tbl', ['Sansadhan', 'Prakar', 'Bachat ka upaay'],
     [['Sooraj ki oorja', 'Punah-prapt', 'Solar panel, sooraj me sukhana'],
      ['Paani', 'Punah-prapt (par seemit)', 'Baarish ka sangrah, leak theek, drip sinchai'],
      ['Koyla-petrol', 'Anavkarni', 'Kam upyog, public transport, bijli bachao'],
      ['Ped aur jeev', 'Punah-prapt', 'Van lagao, shikar-band, kachra alag'],
      ['Khanij', 'Anavkarni', 'Recycle, kam upyog, naye tarike']]),
    ('sol', 'Sawaal: "Prithvi ek bandh tantra nahi, par uska santulan nazuk hai" - udaharan ke '
            'saath samjhao (char bindu).',
     '(1) Prithvi ke mandal ek chhote par bandh ghar jaisa bhi nahi hain, kyunki uspar sooraj '
     'se oorja aati rehti hai aur thodi bahar bhi jaati hai; isliye garmi badalne se hawa aur '
     'paani ka poora chakra hilti hai. (2) Koyla-petrol jalane se diyun mein carbon dioxide '
     'badhta hai jo garmi rokta hai aur global taapman badhata hai. (3) Ped katne se tapti '
     'hawa ka carbon soakne wala aur chhaya dene wala kam ho jaata hai. (4) Isliye chhote '
     'kadmon ka bada asar hota hai - bijli bachana, ped lagana, plastic kam karna aur paani '
     'sambhal kar use karna. Yahi "sustainable development" hai.'),
    ('warn', 'Galti: sochna ki paani aur hawa "infinite" hain. Paani ka 97% samudra me khara '
             'hai aur taza paani bahut kam - wo bhi pradushan se ganda ho raha hai. Aur ozon '
             'parat ko paudhon ki patti se jodna - ozon parat aur badal alag cheezein hain; '
             'ozon sooraj ki hani-karak parayi kirnon ko rokti hai.'),
    ('note', 'Yaad rakho: hawa me 78% nitrogen aur 21% oxygen hoti hai; paani ka chakra sooraj '
             'ki oorja se chalta hai; "global warming" ka bada kaaran carbon dioxide aur '
             'methane; plastik mitti me sadne me 450+ saal lagte hain - isliye 3R apnao.'),
    ('quiz', 'Vayumandal ki kaunsi parat me mausam banta hai?', 'Kshobhmandal (troposphere).'),
    ('quiz', 'Paani ka chakra kis oorja se chalta hai?', 'Sooraj ki oorja (garmi) se.'),
    ('try', 'Mera jal-chakra chitr', 'Ek A4 page par jal-chakra ka chitr banao aur usme paanch '
            'cheezein likho: samudra, vapnan, baadal, baarish aur nadi. Neeche likho - tumhare '
            'ghar me ek din me kitna paani bach sakta hai? Teen upaay likho.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Prithvi ke chaar mandal ke naam likho.', 'Vayumandal, jalmandal, bhoomandal, jeevmandal.'),
        ('Hawa me nitrogen aur oxygen ka kitna hissa?', 'Nitrogen lagbhag 78%, oxygen lagbhag 21%.'),
        ('Ozon parat kahan hai aur kya karti hai?', 'Sammtal (stratosphere) me - hani-karak parayi kirne rokti hai.'),
        ('Punah-prapt aur anavkarni sansadhan me farak?', 'Punah-prapt (sooraj, paani) dobara milte hain; anavkarni (koyla, petrol) ek din khatam.'),
        ('Paani ka chakra chaar bindu me likho.', 'Vapnan, ghanibhavan, baarish, nadiyon se wapas samudra.'),
        ('Global warming ka bada kaaran?', 'Carbon dioxide aur methane jaise hari-ghar gas badhna.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Sustainable development ka matlab?', 'Aaj ki zaroorat poori karo par aane wali peedhi ka hissa na kato.'),
        ('Teen prakar ke pradushan likho.', 'Vayu, jal aur bhoomi pradushan (dhwani bhi).'),
        ('Baarish ka paani sangrah kyun zaroori?', 'Bhoojal badhta hai, paani bachta hai aur baadh kam hoti hai.'),
        ('3R ka poora matlab?', 'Reduce, Reuse, Recycle - kachra kam karne ka kram.'),
    ]),
]

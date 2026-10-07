#!/usr/bin/env python3
"""
deep_10_science_6.py - Class 10 Science, chapter 6: Control aur Coordination.

Ye class 10 Science ka aakhri bacha hua chapter tha - is pack ke saath science 13/13
poora ho jaata hai. Nervous system, reflex action, brain ke hisse, hormones,
feedback loop aur paudhon me coordination - full textbook depth, Hinglish style.
"""

DEEP = {}

DEEP[(10, 'science', 'ch06-control-coordination')] = [
    ('h2', '1. Control aur coordination - do system, ek kaam'),
    ('p', 'Ek jacket pehnna, kaan me sangeet sunna, bhookh lagne par paani uthana - in sab me '
          'shareer ke andar kuch na kuch tay hota rehta hai. Isi ko control aur coordination '
          'kehte hain: control ka matlab hai ek cheez ki shuruat ya rukna tay karna, aur '
          'coordination ka matlab hai kai hisson ka aapas me mila-jula kaam. Jaise cricket '
          'me bowler ka haath, aankh aur pair sab ek saath kaam karte hain - wahi coordination '
          'hai.'),
    ('p', 'Shareer me ye dono kaam do system karte hain: tantrika tantra (nervous system) '
          'barabar patle taaron aur bijli jaise signal se kaam karta hai - bahut tez, '
          'chhoti avadhi tak; aur antahsraavi tantra (endocrine system) khaas ras - hormone - '
          'khoon me daalta hai - dheema, lekin asar lamba aur poore shareer par. Dono milkar '
          'sab kuch sambhalte hain.'),
    ('tbl', ['Bindu', 'Tantrika tantra', 'Antahsraavi tantra'],
     [['Signal', 'Nerve impulse (bijli jaisa)', 'Hormone (ras, khoon me)'],
      ['Gaadi dhak', 'Neuron se neuron tak', 'Ganthi se khoon me'],
      ['Raftaar', 'Bahut tez (millisecond)', 'Dheema (second se ghante)'],
      ['Asar', 'Chhota auramwa (target)', 'Poora shareer / lamba samay'],
      ['Udaharan', 'Chubhne par haath hatana', 'Insulin se sugar qabu me']]),
    ('h2', '2. Neuron - signal ki gadi'),
    ('p', 'Nervous system ki sabse chhoti ikai neuron hai. Iske teen hisse: dendrite (chhoti '
          'shaakhein - signal lete hain), koshikaa-pind (cell body - signal ko aage bhejne ke '
          'liye taiyar karta hai) aur axon (lamba hissa - signal door pahunchata hai) jiske '
          'chhor par nerve ending hoti hai. Axon par myelin ka chhilkha (cover) hota hai, jo '
          'signal ko tez aur surakshit banata hai.'),
    ('p', 'Signal ka safar ek taraf se hi hota hai: dendrite se cell body, phir axon, phir '
          'nerve ending, aur wahan se do nerve ke beech ki chhoti jagah (synapse) me '
          'rasaayanik padarth chhodkar agla neuron shuru ho jaata hai. Isi liye nervous '
          'system ki khabar kabhi ulti nahi chalti.'),
    ('tbl', ['Hissa', 'Kaam', 'Aasan yaad'],
     [['Dendrite', 'Signal lena aur cell body tak pahunchana', 'Antenna'],
      ['Cell body', 'Signal ko aage bhejne layak banana', 'Station'],
      ['Axon', 'Signal door pahunchana', 'Long wire'],
      ['Myelin sheath', 'Axon ki raksha aur speed', 'Insulated cover'],
      ['Nerve ending', 'Signal doosre cell ko dena', 'Aakhri stop'],
      ['Synapse', 'Do neuron ke beech jod', 'Chhota gap']]),
    ('h2', '3. Reflex action - bina soche bachav'),
    ('p', 'Agar haath kisi garam bartan ko chhu le to haath turant hat jaata hai - soche bina. '
          'Ise reflex action kehte hain, aur iska raasta reflex arc hai. Isme signal spinal '
          'cord tak jaata hai aur wahin se turant jawab wapas aata hai; dimaag tak jaane ka '
          'intezaar nahi hota, isliye samay bachta hai aur chot se bach jate hain. Dard ka '
          'ehsaas dimaag tak baad me pahunchta hai - isi liye chubhne ke baad hi dard mehsoos '
          'hota hai.'),
    ('p', 'Reflex arc ke paanch hisse yaad rakho: receptor (twacha me - signal pakadta hai), '
          'sensory neuron (spinal cord tak), spinal cord (relay kendra), motor neuron '
          '(aage se muscle tak), aur effector (muscle - hat jaana).'),
    ('tbl', ['Kadam', 'Kaam', 'Udaharan'],
     [['Receptor', 'Uucchi (stimulus) pakadna', 'Twacha ke uper garam ehsaas'],
      ['Sensory neuron', 'Signal spinal cord tak', 'Haath se kandha tak'],
      ['Spinal cord', 'Jawab tay karna', 'Turant nirdesh bhejna'],
      ['Motor neuron', 'Signal muscle tak', 'Bahuvahak nerve'],
      ['Effector', 'Kaam karna', 'Muscle sikudkar haath hata de']]),
    ('sol', 'Sawaal: Koi bachcha chalta-chalta kamre ke andhere me achanak ladkhada jaata hai '
            'aur turant seedha khada ho jaata hai. Uska reflex arc likho aur batao ye bachav '
            'me kaise kaam aaya.', '(1) Kaan ke andar ka santulan kendra (inner ear) '
            'ladkhadane ka uucchi pakadta hai - receptor. (2) Sensory neuron signal spinal '
            'cord aur dimaag ke santulan bhaag tak bhejta hai. (3) Spinal cord aur cerebellum '
            'turant jawab tay karte hain - haath aage, pair aage. (4) Motor neuron se signal '
            'pair aur peeth ki muscle tak jaata hai. (5) Muscle turant sikudkar shareer ko '
            'seedha karti hai - effector. (6) Poora chakra 1 second se kam me chalta hai, '
            'isliye girne se bachav ho jaata hai. Yahi reflex action ki taakat hai - sochne '
            'se pehle jawab.'),
    ('h2', '4. Manav mastishk ke hisse'),
    ('p', 'Dimaag (mastishk) teen badi hisson me baant sakte hain: agra-mastishk (cerebrum) - '
          'sabse bada hissa, sochna, yaad rakhna, bolna, sunna aur himmat. Madhya-mastishk '
          '(cerebellum) - shareer ka santulan aur chalne-firne ka control. Aksha-mastishk '
          '(medulla) - saans, dil ki dhadkan aur bhookh jaisa niyantran; ye kaam hamesha '
          'chalte rehte hain chahe hum so jaayein.'),
    ('p', 'Dimaag ke bheetar aur spinal cord ke aas-paas taran-dravya (cerebrospinal fluid) '
          'hota hai, jo sujan aur chot se bachata hai. Aur dimaag me bahut saare gyru aur '
          'salka (folds) hote hain - inhi se chhoti jagah me bahut badi satah ka kaam ho '
          'paata hai.'),
    ('tbl', ['Hissa', 'Kaam', 'Yaad rakhne ka tarika'],
     [['Cerebrum', 'Sochna, yaad, bolna, sunna', 'Dimaag ka "saheb"'],
      ['Cerebellum', 'Santulan aur body control', 'Chalne-firne ka "driver"'],
      ['Medulla', 'Saans, dhadkan, bhookh', 'Apne aap chalu "machine room"'],
      ['Spinal cord', 'Reflex aur signal ki highway', 'Dimaag tak ki sadak']]),
    ('h2', '5. Hormones - dheema lekin lamba asar'),
    ('p', 'Hormone woh rasaayanik sandesh hain jo antahsraavi ganthiyan (endocrine glands) '
          'khoon me daalti hain. Inka asar dheere shuru hota hai, lekin lamba chalta hai - '
          'jaise insulin khane ke baad sugar ko qabu me rakhta hai, growth hormone bachpan me '
          'lambai badhata hai, aur thyroxine poore body ki metabolism ki raftaar set karta '
          'hai. Iodine ki kami se thyroid ganthi fail jaati hai - ise ghagher (goitre) '
          'kehte hain; isliye namak me iodine milaya jaata hai.'),
    ('tbl', ['Ganthi', 'Hormone', 'Kaam', 'Kami/zyada se'],
     [['Pituitary', 'Growth hormone', 'Lambai aur growth', 'Kam: bauna; zyada: visalkay'],
      ['Thyroid', 'Thyroxine', 'Metabolism ki raftaar', 'Iodine kam: ghagher'],
      ['Pancreas', 'Insulin', 'Khoon ki sugar qabu me', 'Kam: diabetes'],
      ['Adrenal', 'Adrenaline', 'Emergency me taiyari', 'Dar/ghabrahat, dhadkan tez'],
      ['Testis/Ovary', 'Sex hormones', 'Prajnan aur sharirik badlav', 'Puberty me badlav']]),
    ('h2', '6. Feedback - shareer ka apna thermostat'),
    ('p', 'Shareer me har cheez santulan me rehti hai; isi ko homeostasis kehte hain. Iska '
          'raaz feedback hai. Jaise: khoon me sugar badhi, pancreas ne insulin chhoda, sugar '
          'kam hui, insulin banana band - ye "negative feedback" hai (ulta takkar), aur yahi '
          'sabse aam hai. Isi tarah garmi me pasina aata hai aur kapde chhote lagte hain; '
          'thand me kaanpta hai aur khoon ki naliyan sikudti hain - dono se taapmaan tay '
          'rehta hai. Isi tarah paani kam hone par gurda paani rokta hai aur pyaas lagti '
          'hai.'),
    ('tbl', ['Sthiti', 'Shareer ki pratikriya', 'Nateeja'],
     [['Rakt-shugar badhi', 'Insulin chhoda', 'Sugar ghati aur qabu me aayi'],
      ['Garmi', 'Pasina aur raktnadiyan faili', 'Thandak mili'],
      ['Thand', 'Kaanp aur nadiyan sikudi', 'Garam bachaya'],
      ['Paani kam', 'Gurda paani rokta, pyaas lagi', 'Paani bacha']]),
    ('h2', '7. Paudhon me coordination - hormones aur tropism'),
    ('p', 'Paudhon me nervous system nahi hota, lekin hormones hote hain - inhe phytohormone '
          'kehte hain. Roshni ki taraf tirchha badhna phototropism hai (ishaar: photo = '
          'roshni); jadein zameen ke andar aur gehraai me jaati hain - geotropism. Iske peechhe '
          'auxin hormone ka kaam hai: auxin tane ke chhaye wale hisse me zyada banta hai aur '
          'koonp ko khinchkar badhata hai, isliye tana roshni ki taraf mud jaata hai.'),
    ('p', 'Cytokinin koshikaa vibhaajan badhata hai, gibberellin tane ki lambai, aur '
          'absisik acid (ABA) paani kam hone par stomata band karta hai. Paudhe me paani ka '
          'movement (xylem) aur khana banana (photosynthesis) bhi isi tarah set hota hai - '
          'isliye ek hi paudhe me kai hormones milkar coordination karte hain.'),
    ('tbl', ['Hormone', 'Kaam', 'Asar'],
     [['Auxin', 'Koonp ke paas koshikaa badhana', 'Tana roshni ki taraf mudta hai'],
      ['Cytokinin', 'Koshikaa vibhaajan', 'Patte tez aur naye ankur'],
      ['Gibberellin', 'Tane ki lambai', 'Lamba dana-kaand'],
      ['Absisik acid (ABA)', 'Stomata band karna', 'Sukhe me paani bachana']]),
    ('sol', 'Sawaal: Pani se bhare katore me rakhi mung ki daal ke 5 din baad jadein neeche '
            'jaati hain. Kaaran aur hormone likho.', '(1) Daal ne geotropism dikhaya - jadein '
            'zameen ki or, kyunki paani aur khanij neeche hote hain aur jadein wahan pakka '
            'sahara paati hain. (2) Iska peechhe auxin hormone hai, jo jade ke joRne wale '
            'hisse me ikattha hota hai aur wahin jade ki vruddhi ko sambhalta hai. (3) Tana '
            'ulta roshni ki or - phototropism. (4) Paudhe ke liye ye dono faisle zindgi ka '
            'hisaab hai: jadein paani dhoondhti hain, tana roshni. (5) Do din ke anter me '
            'katori ghumaakar rakho - tana phir bhi roshni ki or mudega; yeh prayog hormone '
            'ka saaf pramaan hai.'),
    ('warn', 'Galti: reflex action ko "dimaag ka kaam" samajhna - reflex spinal cord se chalta '
             'hai, isliye bahut tez hota hai. Doosri galti: hormone aur nerve ko ek hi maan '
             'lena - hormone khoon me chalta hai aur dheere asar karta hai. Teesri galti: '
             'thyroid me iodine ki kami ko halka samajhna - isse ghagher hota hai, isliye '
             'iodine wala namak use karo.'),
    ('note', 'Yaad rakho: reflex arc = receptor - sensory neuron - spinal cord - motor neuron - '
             'effector. Brain ke hisse: cerebrum (sochna), cerebellum (santulan), medulla '
             '(saans-dhadkan). Hormone hormone dheere par lambe; glucose jyada to insulin. '
             'Paudhon me: auxin se phototropism, ABA se stomata band.'),
    ('quiz', 'Neuron ka kaun sa hissa signal leta hai?', 'Dendrite.'),
    ('quiz', 'Ghagher kis ki kami se hota hai aur kaun si ganthi?', 'Iodine ki kami se, '
             'thyroid ganthi.'),
    ('try', 'Reflex test', 'Dost ki khuli hatheli par 30 cm ka scale bina bataye girao aur '
            'jab tak woh pakde uske cm padho - 3 baar karke average nikaalo. Ye tumhare '
            'reflex time ka andaza hai; alag-alag doston ka compare karo.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Control aur coordination ka matlab batao.', 'Control = shuruat/rukna tay karna; '
         'coordination = kai hisson ka mila-jula kaam.'),
        ('Nervous aur endocrine system me do antar likho.', 'Nerve impulse bijli jaisa aur '
         'tez; hormone khoon me aur dheema par lamba asar.'),
        ('Neuron ke hisse likho aur kaam batao.', 'Dendrite signal leta, axon bhejta, synapse '
         'gap par rasayanik sandesh.'),
        ('Reflex action kya hai? Ek udaharan do.', 'Bina soche turant jawab - chubhne par haath '
         'hatana.'),
        ('Reflex arc ke paanch hisse likho.', 'Receptor, sensory neuron, spinal cord, motor '
         'neuron, effector.'),
        ('Dimaag ke teen hisse likho.', 'Cerebrum, cerebellum, medulla.'),
        ('Insulin ka kaam kya hai?', 'Khoon me sugar kam karna; kam hone par diabetes.'),
        ('Growth hormone kis ganthi se nikalta hai aur kaam?', 'Pituitary se - lambai aur '
         'shareer ki vruddhi.'),
        ('Feedback loop ka ek udaharan likho.', 'Sugar badhna - insulin chhodna - sugar kam '
         'hona - insulin kam.'),
        ('Phototropism aur geotropism me farak batao.', 'Tana roshni ki or (photo), jadein '
         'zameen ki or (geo).'),
        ('Auxin hormone kaam kaise karta hai?', 'Chhaye wale hisse me zyada banta hai; koonp '
         'badhkar tana roshni ki or mudta hai.'),
        ('Paudhon me paani ka coordination kaun karta hai?', 'ABA (sukhe me stomata band) aur '
         'jade ki vruddhi - sab milkar paani bachate hain.'),
    ]),
]

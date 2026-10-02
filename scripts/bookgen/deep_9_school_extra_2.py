#!/usr/bin/env python3
"""
deep_9_school_extra_2.py - Class 9 school-extra units 7-12 (ch07-ch12).

Employability skills (communication, self-management), cyber security,
art education (drawing from observation, painting techniques, art heritage).
Hinglish depth style.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 7: Employability Skills - Communication
# --------------------------------------------------------------------------
DEEP[(9, 'school-extra', 'ch07-employability-communication')] = [
    ('h2', '1. Communication kya hai - bhejna aur samajhna'),
    ('p', 'Communication sirf bol dena nahi hai. Poora chakra aisa hai: bhejne wala (sender) '
          'vichaar ko sandesh (message) me badalta hai, usko sahi madhyam (channel) se bhejta '
          'hai, sunne wala usko samajhta hai, aur phir feedback deta hai. Jis pal feedback milta '
          'hai, tab pata chalta hai ki samajh sahi hui ya nahi. Isliye communication ka aadha '
          'kaam bolna aur aadha sunna hai.'),
    ('p', 'Teen prakar ke communication roz kaam aate hain: bhaashik (verbal) - bolna ya likhna; '
          'abhaashik (non-verbal) - chehra, aankhen, haath aur khade hone ka tarika; aur likhit '
          '(written) - email, notice, report. Interview me 7 percent shabd, 38 percent awaaz ka '
          'lehra aur 55 percent shareer ki bhasha ka asar maana jaata hai - isliye seedha khade '
          'hona aur aankh milaakar baat karna itna zaroori hai.'),
    ('tbl', ['Prakaar', 'Udaharan', 'Dhyan rakho'],
     [['Bhaashik (verbal)', 'Baat karna, phone, presentation', 'Saaf, dheere aur sahi shabd'],
      ['Abhaashik', 'Muskan, aankh, haath, mudra', 'Shareer ka sandesh shabdon se na takraye'],
      ['Likhit', 'Email, notice, report, resume', 'Sahi bhasha, spelling, vishay line'],
      ['Sunna (listening)', 'Dhyan se sunna aur dohrna', 'Beech me tokna nahi, note banana']]),
    ('h2', '2. Active listening aur feedback'),
    ('p', 'Active listening ka matlab hai poora dhyan dena - sunte waqt phone door rakho, sir '
          'hilakar haan kaho, aur aakhir me dohraakar confirm karo: "Aap keh rahe hain ki kal '
          '5 baje milna hai, sahi?" Isse galtfehmi ka khatra khatam ho jaata hai. Feedback do '
          'tarah ka hota hai: sakaratmak (jo achha laga) aur sudhaar wala (kya behtar ho sakta '
          'hai). Feedback dete waqt kaam ki baat karo, vyakti par hamla nahi.'),
    ('sol', 'Sawaal: Naye student ko class ke saamne parichay dena hai. 2 minute ka bhaashan '
            'kaise tayyar karega aur kya galtiyan bachega?', '(1) Pehle dhancha likho: '
            'Namaste + naam + gaon/school + shauk + aage ka lakshya. (2) Har mudde ke liye ek '
            'line - zyada lamba na karo. (3) Aaina dekhkar ya phone me record karke abhyas karo; '
            'speed aur awaaz jaancho. (4) Bolte waqt seedha khade raho, haath hilao, sabki taraf '
            'dekho. (5) Aakhir me "dhanyavaad" kaho aur muskurao. (6) Galtiyan: ek hi baat '
            'dohrana, bahut jaldi bolna, kaagaz me muh daal kar padhna, aur galti hone par '
            'ghabrakar ruk jaana.'),
    ('warn', 'Galti: bolte waqt doosre ki baat kaatna - isse sandesh toota jaata hai aur saamne '
             'wala bolna band kar deta hai. Doosri galti: feedback ko "aalochna" samajhkar '
             'naraz ho jaana; feedback seekhne ka mauka hai. Teesri galti: email me bina vishay '
             '(subject) line ke likhna - aise mail aksar anadekhe reh jaate hain.'),
    ('note', 'Yaad rakho: 7-38-55 ka niyam - shabd 7%, awaaz 38%, shareer ki bhasha 55%. Achhe '
             'sambhashak ki teen nishaniyan: dhyan se sunna, saaf bolna, aur samay par sahi '
             'feedback dena.'),
    ('quiz', 'Communication chakra ke chaar hisse?', 'Sender, message, receiver, feedback.'),
    ('quiz', 'Non-verbal communication ke do udaharan do.', 'Muskaan aur aankh milaakar baat '
             'karna.'),
    ('try', 'Parichay aur feedback', 'Do dost jodi banao. Ek minute me apna parichay do; doosra '
            'sirf sunkar dohraaye ki kya samjha, phir ek achhi baat aur ek sudhaar bataaye.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Communication ka poora chakra likho.', 'Sender - message - channel - receiver - '
         'feedback.'),
        ('Verbal aur non-verbal me farak batao.', 'Verbal shabdon se (bolna/likhna); non-verbal '
         'shareer, chehre aur awaaz ke leh se.'),
        ('Active listening ka ek tarika likho.', 'Sunne ke baad dohraakar confirm karna.'),
        ('Feedback ke do prakar likho.', 'Sakaratmak (achhi baat) aur sudhaar wala (kya behtar '
         'ho sakta hai).'),
        ('Email me subject line kyun zaroori hai?', 'Isse padhne wale ko pata chalta hai mail '
         'kis bare me hai - jaldi jawab milta hai.'),
        ('Interview me sabse zyada asar kis cheez ka hota hai?', 'Shareer ki bhasha (55%).'),
        ('Sunne wale ki galti likho.', 'Beech me tokna, dhyan bhatakna, pehle se nishkarsh '
         'nikalna.'),
        ('Communication sudharne ke do tarike likho.', 'Record karke sunna aur aaine ke saamne '
         'abhyas karna.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 8: Employability Skills - Self-management and Entrepreneurship
# --------------------------------------------------------------------------
DEEP[(9, 'school-extra', 'ch08-self-management')] = [
    ('h2', '1. Atma-prabandhan - apne aap ko chalana'),
    ('p', 'Self-management ka matlab hai apne samay, kaam aur bhaavnaon ko khud chalaana - koi '
          'upar wala dekh raha ho ya na ho, phir bhi sahi kaam karna. Iske teen stambh hain: '
          'samay-prabandhan (time management), lakshya (goal) aur anushasan (discipline). Ek '
          'student jo roz 10 minute pehle baithkar padhai shuru karta hai, woh exam ke din '
          'doosron se aage nikal jaata hai - kyunki usne har din thoda-thoda joda.'),
    ('p', 'Lakshya likhne ka tarika SMART hai: Specific (saaf), Measurable (naapne layak), '
          'Achievable (kar sakne layak), Relevant (kaam ka) aur Time-bound (samay se bandha). '
          '"Mujhe maths me achha hona hai" SMART nahi hai; "Main 30 November tak maths me 10 '
          'sawal roz hal karunga aur next test me 75+ marks laaunga" SMART hai.'),
    ('tbl', ['Shabd', 'Matlab', 'Kamzor lakshya', 'SMART lakshya'],
     [['S', 'Specific - saaf', 'Padhai karni hai', 'Maths me 10 sawal roz'],
      ['M', 'Measurable - naapne layak', 'Achha karna hai', 'Test me 75+ marks'],
      ['A', 'Achievable - mumkin', 'Poore saal me topper banna', 'Har hafte 70 sawal'],
      ['R', 'Relevant - kaam ka', 'Sab kuch karunga', 'Board wale 4 chapter pehle'],
      ['T', 'Time-bound - samay se', 'Jaldi karunga', '30 November tak']]),
    ('h2', '2. Udyamita - naya kaam shuru karna'),
    ('p', 'Entrepreneur woh hota hai jo mauka dekhkar naya kaam shuru karta hai aur uska risk '
          'khud uthaata hai. Udyamita ke chaar kadam: zaroorat pehchaano, vichaar chuno, chhote '
          'paayle par aazmaao, aur seekh kar aage badho. Jaise ghar ki aachar-badi banakar '
          'mohalle me bechna ek chhota business hai; pehle 10 customer se shuru hota hai, phir '
          'order badhne par kachcha maal aur packing sudhri jaati hai.'),
    ('p', 'Ek achha entrepreneur in kaam me aage hota hai: jaanch (market research) karna, '
          'hisaab-likhakh rakhna, customer ki baat sunna aur nuksaan se ghabrakar kaam band na '
          'karna. Kaushal (skill) + vichaar = rozgar - isiliye pehle koi ek kaushal '
          'saaf (dohraao) karke seekho: silaai, computer, mithai banana, ya mobile '
          'repair.'),
    ('sol', 'Sawaal: Ek student ko school ke baad computer seekhkar garmi ki chhutti me mobile '
            'repair ka kaam shuru karna hai. Uska plan banao.', '(1) Abhi se ek kaushal pakka '
            'karo - 3 mahine me screen aur battery badalna seekho (SMART: 90 din, 20 abhyas set). '
            '(2) Kachcha saaman ek jagah kharido aur hisaab ki diary shuru karo. (3) Mohalle me '
            '10 ghar ke 5 kaam sasta rate le kar karo - naam bane. (4) Har kaam ke baad 2 line '
            'ka feedback maango: kahan dikkat aayi. (5) Jitna kamaao, uska aadha aage ke '
            'saaman me lagao. (6) Ghar ke badon ko hisaab har hafte dikhao - bharosa banta '
            'hai.'),
    ('warn', 'Galti: lakshya bahut bada rakhna aur pehle hafte hi thak kar chhod dena - chhote '
             'kadam zyada tikte hain. Doosri galti: hisaab na rakhna; income dikhti hai, kharach '
             'chhupa rehta hai. Teesri galti: bina jaanch ke udhaar lekar bada saaman kharid '
             'lena.'),
    ('note', 'Yaad rakho: self-management = samay + lakshya + anushasan. SMART lakshya yaad rakho, '
             'aur ek kaam par poori taakat lagao - "bahaana chhodo, kaam karo". Roz ki 10 minute '
             'ki aadat saal bhar me saikdon ghante ban jaati hai.'),
    ('quiz', 'SMART ka poora naam?', 'Specific, Measurable, Achievable, Relevant, Time-bound.'),
    ('quiz', 'Entrepreneur ka ek zaroori gun?', 'Risk uthana aur haar se seekh kar aage badhna.'),
    ('try', 'Mera SMART plan', 'Apna ek SMART lakshya likho - kis mahine tak, kitna, kaise. Phir '
            '7 din ka chhota calendar banao jisme roz ka 20 minute ka kaam likha ho.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Self-management ke teen stambh likho.', 'Samay-prabandhan, lakshya aur anushasan.'),
        ('SMART ke paanch shabd likho.', 'Specific, Measurable, Achievable, Relevant, '
         'Time-bound.'),
        ('Ek SMART lakshya ka udaharan do.', 'Main 30 November tak 300 maths sawal karunga.'),
        ('Entrepreneur aur naukri me farak batao.', 'Entrepreneur apna kaam aur risk leta hai; '
         'naukri me kaam kisi aur ka hota hai.'),
        ('Udyamita ke chaar kadam likho.', 'Zaroorat pehchaano, vichaar chuno, chhote paayle '
         'par aazmaao, seekho.'),
        ('Business me hisaab-likhakh kyun zaroori hai?', 'Kharach aur munafa pata chalta hai; '
         'nuksaan samay par rukta hai.'),
        ('Time-table ka ek faayda likho.', 'Kaam ka waqt saaf ho jaata hai - padhai aur khel '
         'dono milte hain.'),
        ('Bahaana aur samay-prabandhan me kya rishta hai?', 'Bahaana samay khaata hai; isliye '
         'kaam ki shuruaat chhote, pakke kadam se karo.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 9: Cyber Security and Digital Wellbeing
# --------------------------------------------------------------------------
DEEP[(9, 'school-extra', 'ch09-cyber-security')] = [
    ('h2', '1. Digital khatre - malware se phishing tak'),
    ('p', 'Internet par suvidha ke saath khatra bhi hai. Malware (malicious software) kisi '
          'bhi file, pen drive ya link ke saath computer me ghus sakta hai: virus file ko '
          'bigadta hai, worm apne aap phailta hai, trojan apna kaam dikhaakar andar ghusaata '
          'hai, spyware tumhari typing chura leta hai, aur ransomware tumhari file ko taala '
          'lagakar paisa maangta hai.'),
    ('p', 'Phishing sabse chalaak khatra hai - email ya message me koi asli bank/company ki '
          'tarah dikhta hai aur kehta hai "yeh link kholo, OTP daalo". Asli company kabhi '
          'message se password ya OTP nahi maangti. Isi tarah "free recharge" ya abhi inaam jeet '
          'liya wale link lotto jaise jaal hote hain.'),
    ('tbl', ['Khatra', 'Karta kya hai', 'Bachav'],
     [['Virus', 'File ko kharab karta hai', 'Antivirus + scan'],
      ['Worm', 'Network me apne aap phailta hai', 'Firewall + update'],
      ['Trojan', 'Asli program bankar andar ghusaata hai', 'Sirf trusted site se software'],
      ['Spyware', 'Typing/password chura leta hai', 'Suspicious app turant delete'],
      ['Ransomware', 'File bandhak rakhkar paisa maangta hai', 'Alag backup rakho'],
      ['Phishing', 'Nakli link/mail se jaal', 'Link par kabhi OTP/password nahi']]),
    ('h2', '2. Password, 2FA aur digital wellbeing'),
    ('p', 'Mazboot password ka matlab: 8 se zyada akshar, bade-chhote akshar, ank aur chinh - '
          'aur har account ka alag. Naam, tithi ya 123456 sabse pehle tootne wale password hain. '
          'Two-Factor Authentication (2FA) me password ke saath doosri jaanch (OTP ya app) lagti '
          'hai - ek jaal bhi nahi kaam karta, kyunki chor ke paas OTP nahi hota. Antivirus aur '
          'regular update zaroori hain: purane software me aise darwaaze khule rehte hain jinme '
          'hacker sidha ghus jaata hai.'),
    ('p', 'Digital wellbeing ka matlab hai screen ko sahi matra me use karna. Roz 1-2 ghante '
          'ki gair-zaroori scrolling neend, aankhon aur padhai par asar daalti hai. Isliye: '
          'screen time ka nishaan dekho, raat ko sone se 1 ghanta pehle phone door rakho, aur '
          'hafte me ek din "digital detox" karo. Cyber crime ho jaaye to turant report karo - '
          'cybercrime.gov.in ya helpline 1930, aur school ke teacher ko batao.'),
    ('sol', 'Sawaal: Ek class 9 student ko "aapka Instagram band ho jayega, turant is link par '
            'password daalo" message aata hai. Woh kya kare?', '(1) Ghabrao mat aur link bilkul '
            'na kholo - yeh phishing ka jaal hai. (2) Message ko delete karo aur us sender ko '
            'block karo. (3) Apna password aaj hi badlo, agar kabhi kisi se share hua ho. (4) '
            'Account me 2FA on karo - aage se OTP ke bina koi login nahi kar payega. (5) Ghar ke '
            'badon ya teacher ko batao; sharm nahi karni. (6) Paisa ya dhamki jaisa kuch ho to '
            'cybercrime.gov.in par report karo ya 1930 par call karo.'),
    ('warn', 'Galti: public Wi-Fi par bank kaam karna - wahi network par baithe chorkaam ka dat'
             'a padh sakte hain. Doosri galti: har site par ek hi password rakhna - ek site se '
             'leak hua to sab account khul jaate hain. Teesri galti: OTP kisi ko batana, chahe '
             'woh khud ko bank karmchari bataye.'),
    ('note', 'Yaad rakho: teen aasan niyam - (1) OTP/password kisi ko nahi, (2) link par '
             'click karne se pehle socho, (3) zaroori file ka backup alag rakho. Cyber helpline '
             '1930 aur site cybercrime.gov.in yaad rakho.'),
    ('quiz', 'Phishing me chor kya maangta hai?', 'OTP ya password - nakli link/mail ke zariye.'),
    ('quiz', '2FA password se zyada surakshit kyun hai?', 'Doosri jaanch (OTP) bhi chahiye, jo '
             'chor ke paas nahi hoti.'),
    ('try', 'Security check', 'Apne phone me jaakar 5 setting dekho - screen lock, 2FA, '
            'antivirus, app permission aur update - aur ek suchi banao ki kya badalna hai.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Malware ke chaar prakar likho.', 'Virus, worm, trojan, spyware (ransomware bhi).'),
        ('Phishing pehchaanne ka ek tarika batao.', 'Achanak OTP/password maangne wala link ya '
         'message - asli company aisa nahi karti.'),
        ('Ransomware se bachav kya hai?', 'Alag jagah (external drive/cloud) regular backup.'),
        ('Mazboot password ke do gun likho.', 'Lamba (8+), bade-chhote akshar + ank + chinh, '
         'har account ka alag.'),
        ('2FA ka poora naam aur faayda likho.', 'Two-Factor Authentication - password bhi chori '
         'ho to account safe.'),
        ('Antivirus update kyun zaroori hai?', 'Naye virus ke liye naya update chahiye - purana '
         'antivirus naye khatre nahi pehchaan paata.'),
        ('Digital detox ka matlab kya hai?', 'Thoda samay screen se door - neend aur dhyan '
         'sudharta hai.'),
        ('Cyber crime ki report kahan karte hain?', 'cybercrime.gov.in ya helpline 1930.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 10: Art - Drawing from Observation
# --------------------------------------------------------------------------
DEEP[(9, 'school-extra', 'ch10-drawing-observation')] = [
    ('h2', '1. Dekhkar banana - observation ka hunar'),
    ('p', 'Drawing do tarah ki hoti hai: yaad se (imagination) aur dekhkar (observation). '
          'Dekhkar banane me aankh pehli pencil hi hoti hai - pehle 2 minute sirf dekho: ang '
          'ka jhukav, kaun sa hissa chhota-bada, roshni kahan se aa rahi hai. Phir pencil '
          'uthao. Jo bachcha "jo dikhta hai wahi banata hai, jo yaad hai woh nahi" - uski '
          'drawing vaastavik dikhti hai.'),
    ('p', 'Shuruaat hamesha halki lines se karo: pehle poora aakar (outline) hawa me, phir '
          'bade hisse, phir chhoti detail. Ek hi baar me gehra nahi karna - dark lines baad me '
          'aati hain, kyunki galti sudhaarne ke liye halki line zaroori hai.'),
    ('tbl', ['Abhyas', 'Samay', 'Kya seekhate hain'],
     [['Gesture drawing', '30 second se 2 minute', 'Chalne-daudne ki chaal (movement)'],
      ['Blind contour', '5 minute', 'Bina kaagaz dekhe sirf kinara dekhna'],
      ['Proportion study', '10-15 minute', 'Kis hisse ka kitna naap'],
      ['Shading study', '20 minute', 'Roshni aur parchhaayi'],
      ['Still life', '30 minute', 'Ek jagah rakhi cheezon ka poora banao']]),
    ('h2', '2. Negative space, anupat aur roshni'),
    ('p', 'Negative space woh khaali jagah hai jo cheez ke aas-paas bachti hai - jaise kursi ke '
          'pairon ke beech ka khaali hissa. Naubadiyan drawing me aksar hum cheez par dhyan '
          'dete hain, aur wahi khaali jagah ka ghalat naap poori tasveer bigaad deta hai. '
          'Isliye ek accha tarika hai: khaali jagah ko dekho aur banao, cheez khud apne aap '
          'ban jaayegi.'),
    ('p', 'Anupat (proportion) naapne ka aasan tarika pencil trick hai: pencil ko haath me '
          'seedha pakdo, uski nok se patthe tak ke tukde ko naapo, aur wahi tukda baar-baar '
          'gino - "sir do naap, dhad teen naap". Roshni ke liye teen cheezein dekhni hoti hain: '
          'ujala hissa (highlight), beech ka (mid-tone) aur sabse gehra (shadow). Sabse gehra '
          'hissa aankh me ek safed nishkul (white dot) chhodne se drawing jaan se bhar jaati hai.'),
    ('sol', 'Sawaal: Ghadi (table clock) dekhi nahi girne wali - usko dekhkar banane ka poora '
            'tarika likho.', '(1) Pehle 1 minute sirf dekho: woh gol hai, beech me chhote '
            'haath, aur neeche pair. (2) Halke pencil se poora gol aakar banao - halka kyunki '
            'pehla naap galat ho sakta hai. (3) Beech ka bindu dhoondho aur usse dono haath ka '
            'naap nikaalo. (4) Pencil se check karo: gol ka diameter kitne naap, aur haath uska '
            'kitna hissa. (5) Ab detail - ank, number. (6) Sabse aakhir me shading: roshni ki '
            'dishaa dekhkar ek taraf halka aur doosri taraf gehra. (7) Aakhir me negative space '
            'jaancho - clock ke aas-paas ki khaali jagah ka aakar sahi hai ya nahi.'),
    ('warn', 'Galti: pehli line hi gehri (dark) laga dena - phir galti mitaana mushkil ho jaata '
             'hai. Doosri galti: aankh se dekhe bina yaad se banaate jaana (symbol drawing) - '
             'har cheez ko "jaisa lagta hai" nahi, "jaisa hai" banana seekho. Teesri galti: '
             'kaagaz ke kinare tak naapo; drawing ko beech me rakhne se naap aasan hota hai.'),
    ('note', 'Yaad rakho: dekho 2 minute, banao 2 minute. Halki line - bada aakar - chhoti '
             'detail - phir shading. Roz sketchbook me 1 sketch - 30 din me sabki drawing badal '
             'jaayegi.'),
    ('quiz', 'Gesture drawing ka samay kitna hota hai?', '30 second se 2 minute - sirf chaal '
             'pakadni hoti hai.'),
    ('quiz', 'Negative space kya hai?', 'Cheez ke aas-paas ki khaali jagah - usko sahi banane '
             'se cheez bhi sahi banti hai.'),
    ('try', '5-din sketch challenge', 'Roz 5 minute - 1 din joota, 1 din kursi, 1 din apna '
            'haath, 1 din ped ka patta, 1 din paani ki bottle. Har sketch ke neeche tithi aur '
            'ek line likho ki kya sudharna hai.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Observation drawing me pehla kaam kya hota hai?', 'Dekhna - 1-2 minute cheez ko '
         'dhyan se dekhna, phir banane baithna.'),
        ('Halki line se shuru kyun karte hain?', 'Galti sudhaarne ke liye - gehri line baad me.'),
        ('Gesture drawing aur still life me farak batao.', 'Gesture me chaal (30 sec-2 min); '
         'still life me rakhi cheezon ka poora banao (30 min).'),
        ('Anupat naapne ki pencil trick likho.', 'Pencil ke ek tukde se naapo aur wahi tukda '
         'baar-baar gin kar hissa tay karo.'),
        ('Shading ke teen hisse likho.', 'Highlight (ujala), mid-tone (beech), shadow (gehra).'),
        ('Highlight ke saath white dot kyun chhodte hain?', 'Aankh ki chamak - drawing jaan se '
         'bhar jaati hai.'),
        ('Blind contour kya hota hai?', 'Bina kaagaz dekhe sirf kinara dekhkar banana.'),
        ('Roz sketchbook kyun zaroori hai?', 'Roz thoda-thoda abhyas se haath aur aankh dono '
         'train hote hain.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 11: Art - Painting Techniques
# --------------------------------------------------------------------------
DEEP[(9, 'school-extra', 'ch11-painting-techniques')] = [
    ('h2', '1. Rangon ki bhasha - teen buniyaadi tarike'),
    ('p', 'Painting me rang kaise chadhaana hai - yeh technique tay karti hai. Wash ek halka '
          'paani wala patal hai; isse aakash aur door ki cheezein saaf dikhti hain. Dry brush me '
          'brush ki nok par rang ka thoda rang chadhaate hain, jisse khurakdar (textured) prabhav '
          'aata hai - jaise purani deewar ya ped ki chhaal. Sgraffito me upar ka rang sookhne ke '
          'baad nok se kurak kar neeche ka rang dikhate hain - jaise lakdi ya patthar ka naqsha.'),
    ('p', 'Inke saath layering hoti hai: ek rang sookhne par doosra uske upar. Layering se rang '
          'gahra aur asli lagta hai. Sabse zaroori niyam: patli se moti taraf - pehle halke rang, '
          'phir gehre. Ek halka rang upar se neeche ki or (gradient) chalaya jaaye to aakash aur '
          'paani ki gehraai apne aap ban jaati hai.'),
    ('tbl', ['Technique', 'Kaise karte hain', 'Prabhav', 'Kahan use'],
     [['Wash', 'Brush bhigo kar halka rang', 'Saaf, paani wala', 'Aakash, samundar, dhoop'],
      ['Dry brush', 'Sookha brush, kam rang', 'Khurakdar/khas-khas', 'Ped, deewar, mitti'],
      ['Sgraffito', 'Upar ki part kurakna', 'neeche ka rang ubharta', 'Mitti ke bartan, patthar'],
      ['Layering', 'Ek par ek rang', 'Gahra aur jaan chhaant', 'kapde, phal'],
      ['Splatter', 'Brush se chheente', 'Bikhri boondein', 'Ghaas, ret, bhaav']]),
    ('h2', '2. Sanyojan aur rang-chakra'),
    ('p', 'Sanyojan (composition) ka matlab hai tasveer me cheezein kahan rakhi jaayein. Aasan '
          'niyam: mukhya cheez ko beech me theek nahi rakhna - usko "one-third" line par '
          'rakho, taaki aankh ghoome aur tasveer zinda lage. Roz ka praksh (light) bhi sochna '
          'hota hai: dhoop se aane wali roshni ki taraf cheezein halki, aur ulti taraf parchhaayi.'),
    ('p', 'Rang-chakra teen rangon ka khel hai: laal-peela-neela (mukhya rang), inhe milane se '
          'hijau, jamuni aur santri (doosra rang), aur kaale-safed se halke-gehre (teesra). '
          'Aapas me ulte rang (laal ke saamne hara) ek doosre ko roushan karte hain - isliye '
          'hari ghaas par laal phool khilta hua zyada sundar lagta hai.'),
    ('sol', 'Sawaal: Sunset ka drishya - aakash, suraj, ped aur paani - kaise banao? Batao '
            'kaun sa technique kahan lagega.', '(1) Kaagaz par pehla step: aakash ke liye '
            'upar halka peela, beech me santri, aur niche halka laal - teen wash. (2) Suraj ke '
            'liye safed-peela gol chhod do; chaaro taraf thoda gehra rang. (3) Paani ke liye '
            'upar se niche halka wash chalao, aur suraj ki tip ki roshni banaye rakho. (4) Ped '
            'ke liye dry brush se gehre bhure ka andhaar. (5) Neeche mitti me sgraffito se patti '
            'ka naqsha. (6) Sabse aakhir me - poori tasveer ko 5 minute door se dekho aur jahan '
            'zaroori lage, halka rang chadhao.'),
    ('warn', 'Galti: bina sookhe upar naya rang chadha dena - rang aapas me mil kar keechad '
             'ban jaate hain (muddy). Doosri galti: safed rang bina soche bahut chadhana - '
             'tasveer bujhi-bujhi lagti hai. Teesri galti: brush ko saaf kar ke doosre rang me '
             'na daalna - rang aapas me mil jaate hain.'),
    ('note', 'Yaad rakho: patli se moti, halke se gehre, aur sookhne ke baad hi agli layer. Brush '
             'ko baad me turant saaf karo warna baal sakht ho jaate hain.'),
    ('quiz', 'Wash technique ka prabhav kaisa hota hai?', 'Halka, paani wala aur saaf - door ki '
             'cheezon ke liye.'),
    ('quiz', 'Sgraffito kya hai?', 'Upar ka rang sookhne ke baad kurak kar neeche ka rang '
             'dikhaana.'),
    ('try', 'Technique sample sheet', 'Ek A4 page ko 5 hisson me baanto aur paanch teknik '
            '(wash, dry brush, sgraffito, layering, splatter) ka sample banao. Neeche unka naam '
            'likho.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Patli se moti taraf rang kyun chadhaate hain?', 'Pehle halke rang asaan hota hai; '
         'phir gehre rang se gehrai aati hai.'),
        ('Wash kis cheez ke liye best hai?', 'Aakash, paani aur dhoop.'),
        ('Dry brush se kaunsa prabhav aata hai?', 'Khurakdar/textured - jaise ped ki chhaal ya '
         'purani deewar.'),
        ('Layering me dhyan rakhne wali baat?', 'Ek layer sookhne ke baad hi agla rang chadhao.'),
        ('Rang-chakra ke teen mukhya rang likho.', 'Laal, peela, neela.'),
        ('Mukhya rang milane se kaunse rang bante hain?', 'Hijau, jamuni, santri (doosra rang).'),
        ('One-third niyam kyun lagate hain?', 'Tasveer ko jaan daalne ke liye - aankh ghoomti '
         'hai, niraas nahi hoti.'),
        ('Brush ki safai ke baare me ek niyam likho.', 'Kaam khatam hote hi turant dho lo; '
         'warna baal sakht ho jaate hain.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 12: Art - Indian Art Heritage and Appreciation
# --------------------------------------------------------------------------
DEEP[(9, 'school-extra', 'ch12-art-heritage')] = [
    ('h2', '1. Prachin chitrakala - Ajanta aur uske rahasya'),
    ('p', 'Ajanta ki gufaayein (Maharashtra) Bharat ki sabse purani bachi hui bhitti-chitra '
          '(wall painting) kala hai. Yahan ke chitr Jataka kathayein - Buddha ke poorv '
          'janmon ki kahaniyan - dikhate hain. Unme rang patthar se banate the, isliye '
          'saikdon saalaan baad bhi jeeta hain. Ellora ke chitr usse aage badhakar Shilpa '
          'aur Vishnu ki kathayein dikhate hain.'),
    ('p', 'Ajanta ki khaas baat "raudra" bhaav nahi, balki jeevan ki sundarta hai: khelte '
          'bachche, saaj-shringaar karti striyan, aur ped-paudhe. Isi se pata chalta hai ki '
          'sadiyon pehle bhi artist dhyan se dekhta tha aur asli chehre banaata tha.'),
    ('tbl', ['Shaili', 'Sthaan/Kaal', 'Khaas baat'],
     [['Ajanta', 'Maharashtra, 2nd sadi' , 'Jataka kathayein, bhitti-chitra, natural rang'],
      ['Mughal', 'Delhi/Agra, 16th sadi', 'Sookshm (miniyatur) chhavi, darbar aur shikaar'],
      ['Rajput', 'Rajasthan, 17th sadi', 'Krishna-leela aur kaavya ke drishya'],
      ['Pahadi (Kangra)', 'Himachal, 18th sadi', 'Kangra ka naazuk, prakruti ke rang'],
      ['Tanjore', 'Tamil Nadu', 'Sunehri pat, mandir ke devi-devta'],
      ['Mysore', 'Karnataka', 'Halke rang, maharaja ke bhavan ki shaili']]),
    ('h2', '2. Lok-kala aur sanrakshan'),
    ('p', 'Lok-kala (folk art) gaon-ghar se aati hai aur peedhiyon se aage badhti hai: '
          'Madhubani (Bihar, wall art), Warli (Maharashtra, safed lines), Pichwai '
          '(Nathdwara), Phad (Rajasthan ki katha-vachan patta), Kalamkari (Andhra), Patachitra '
          '(Odisha). Inme har cheez ka matlab hota hai - Warli me ghera mandir ya mela, '
          'Madhubani me machhli-paanch (jodi) sukh-samriddhi ka chinh.'),
    ('p', 'Sanrakshan (conservation) kyun zaroori hai? Kaagaz dhool, dhoop, nami aur keede se '
          'bigadta hai; rang uD jaate hain; purani painting ki layer chhatakti hai. Isliye '
          'museum me taapmaan aur nami niyantrit rehti hai, chitr ko kaanch ke peeche rakha '
          'jaata hai, aur asli ki jagah nakal (replica) aam logon ke liye rakhi jaati hai. '
          'Digital photo aur scan se bhi kala bachi rehti hai.'),
    ('sol', 'Sawaal: Ek purani haveli ki deewar par Madhubani chitr mile hain - report kaise '
            'likhoge aur sanrakshan ke liye kya karo?', '(1) Pehle photo khinchon - poori '
            'deewar, phir kisi ek naksh ka saaf chitra. (2) Likho: kahan hai, kaise mile, '
            'kis rang se bane hain, kya kathayein dikhai deti hain. (3) Aas-paas ki nami, dhoop '
            'aur keede ka naazara dekho. (4) Nami ka ilaaj: deewar ke aage-paas paani na'
            ' aane do, sooraj ki seedhi roshni rok do. (5) ASI ya local museum ki salah lo; '
            'khud se rang na chadhao. (6) Nakal (replica) banakar aam logon ko dikhao - asli '
            'ko bacha kar rakho. (7) Aakhir me suchi banao ki kis hafte kaun kaam hoga.'),
    ('warn', 'Galti: purane chitr par shampoo ya saabun se safai karna - rang aur layer chala '
             'jaata hai. Doosri galti: gili deewar par naya rang chadha dena. Teesri galti: '
             'sirf photo khinchein aur likhne ki jaankari bhool jaana - report adhoori reh '
             'jaati hai (sthaan, tithi, kaal aur shaili likhna zaroori hai).'),
    ('note', 'Yaad rakho: Ajanta-Jataka, Mughal-miniyatur, Rajput-Krishnaleela, Pahadi-Kangra, '
             'Tanjore-sunehri pat, Mysore-halke rang. Kala ko bachane ke teen haathi: roshni '
             'kam, nami kam, keede door.'),
    ('quiz', 'Ajanta ki chitrakala me kiski kathayein milti hain?', 'Jataka - Buddha ke poorv '
             'janm ki kahaniyan.'),
    ('quiz', 'Warli kala kis rajya ki hai aur rang kaise hote hain?', 'Maharashtra - safed '
             'lines, geeli mitti ke rang wali deewar par.'),
    ('try', 'Kala report', 'Apne ilaake ki kisi mandir, purani haveli ya kisi bhi cheez par 1 '
            'page report likho - photo chipkao, shaili batao, ek baat jo aapko chakit kar gayi '
            'woh likho, aur ek line sanrakshan par likho.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Ajanta ki chitrakala kya dikhati hai?', 'Jataka kathayein - Buddha ke poorv janm aur '
         'unka samay.'),
        ('Mughal aur Rajput shaili me farak batao.', 'Mughal me darbar aur miniyatur sookshm; '
         'Rajput me Krishna-leela aur kaavya ke drishya.'),
        ('Pahadi shaili ka doosra naam kya hai?', 'Kangra shaili - Himachal ki pahadiyon ki '
         'kala.'),
        ('Tanjore painting ki khaas baat likho.', 'Sunehri pat (gold foil) aur devi-devta ke '
         'chitr.'),
        ('Lok-kala ke teen udaharan do.', 'Madhubani (Bihar), Warli (Maharashtra), Kalamkari '
         '(Andhra).'),
        ('Sanrakshan kyun zaroori hai - do kaaran likho.', 'Dhoop/roshni se rang uD jaate hain; '
         'dhool-keede-nami se kaagaz aur deewar kharab hoti hai.'),
        ('Nami se cheez kaise bachate hain?', 'Taapmaan-umi niyantrit rakhna, paani ka rista '
         'rokna, sooraj ki seedhi roshni rokna.'),
        ('Kala ke sanrakshan me digital photo ka kya faayda hai?', 'Nakal (scan) hamesha ke '
         'liye bach jaati hai, chahe asli cheez na bache.'),
    ]),
]

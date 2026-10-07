#!/usr/bin/env python3
"""
deep_6_science_3.py - Class 6 Science, part 3.

Part 1-2 se aage: har chapter me ek gehra section, ek aur solved example,
FAQ, aur zyada abhyas (jawab ke saath). Yahi teenon parts milkar ek chapter ko
poore textbook jitna banaate hain.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Chapter 1
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch01-wonderful-world-of-science')] = [
    ('h2', '7. Vigyan kaise aage badhta hai: naap, model aur sabut'),
    ('p', 'Vigyan me sirf dekhna kaafi nahi - naapna bhi zaroori hai. "Ye bhaari hai" se kaam nahi chalta; '
          '"iska wazan 2 kilogram hai" se baat aage badhti hai. Isi liye vaigyanik maapak (units) istemal karte '
          'hain - lambai ke liye metre, wazan ke liye kilogram aur samay ke liye second. Jab sab ek hi maapak '
          'bolein, to poore vishw ke vaigyanik ek doosre ki khoj samajh sakte hain.'),
    ('p', 'Kabhi-kabhi cheez itni badi ya itni chhoti hoti hai ki seedha dekhna mushkil ho jaata hai - jaise '
          'prithvi ka ghoomna ya ek koshika. Aise samay vaigyanik model (naksha ya chhota roop) banate hain. '
          'Prithvi ka globe, solar system ka model aur koshika ka chart - ye sab model hain. Model se humara '
          'samajhna asaan hota hai, par yaad rakho: model asli cheez nahi hota, sirf uski tasveer hoti hai.'),
    ('p', 'Aur sabse badi baat - sabut (evidence). Ek hi prayog se koi baat "sahi" nahi ho jaati; doosre '
          'vaigyanik wahi prayog dohraate hain. Agar wahi nateeja aaye, tab baat pakki hoti hai. Isi liye '
          'vigyan me "maine suna hai" ya "sab kehte hain" ki koi jagah nahi hai.'),
    ('tbl', ['Vigyan ka kadam', 'Kaam', 'Udaharan'],
     [['Naap (measurement)', 'Sahi aankda lena', 'Paani 45 degree C tha'],
      ['Model', 'Naksha/chhota roop banana', 'Solar system ka model'],
      ['Sabut (evidence)', 'Prayog se jaanch', 'Test2 baar sahi nikla'],
      ['Dohrana (repeat)', 'Doosron ka same nateeja', 'Doosri class ne bhi parkha']]),
    ('eg', 'Ek bachche ne kaha: "Bhaari cheez hamesha pehle neeche girti hai." Is kathan ko test karne ke liye '
           'ek prayog likho.',
     '(1) Do gende lo - ek bhaari aur ek halka, dono ek hi aakar ke. (2) Dono ko ek hi oonchai se ek saath '
     '(same samay par) chhodo, kai baar. (3) Har baar samay naapo (ya video banao) aur likho kaun pehle gira. '
     '(4) Yaad rakho: sirf aakar aur oonchai same rakho, warna test fair nahi hai. (5) Agar har baar dono ek '
     'saath gire, to nateeja cheez "bhaari/halka" se nahi, bulki hawa ke pra-tirodh se juda hai.'),
    ('quiz', 'Vigyan me "model" ka kya kaam hai?', 'Cheez badi ya chhoti ho to uska chhota/naksha roop bana '
            'kar samajhna asaan karna - jaise globe.'),
    ('quiz', 'Ek hi prayog ka nateeja pakka kyun nahi maana jaata?', 'Kyunki galti ho sakti hai; doosron ke '
            'dohrane par nateeja pakka hota hai.'),
    ('try', 'Do Model banao', 'Ek gudde ki dori se 1 metre ka "metre scale" banao aur usse mez, copy aur kamre '
            'ki lambai naapo. Phir apne solar system ka ek model banao: ek bada gend sooraj, kuch chhote gend '
            'grah, aur unhe sahi doori ke kram me rakho. Dono ka nateeja copy me likho.'),
    ('ex', 'Aur abhyas: naap aur sabut', [
        ('Naap ke do maapak (units) ke naam likho.', 'Metre (lambai), kilogram (wazan), second (samay) - SI '
         'maapak.'),
        ('Vigyan me sabut kyun zaroori hai?', 'Kyunki bina sabut koi baat maan lena andaza hota hai; sabut se '
         'pata chalta hai ki baat sach hai ya nahi.'),
        ('Model ka ek fayda aur ek nukasan likho.', 'Fayda: badi cheez ko chhota kar ke samajhna asaan. '
         'Nukasan: model asli cheez jaisa bilkul nahi hota, isliye sirf usi par bharosa nahi karna chahiye.'),
        ('"Suni-sunai baat" vigyan me kyun nahi chalti?', 'Kyunki wo kisi prayog se jaanchi nahi gayi; vigyan me '
         'sirf test kiya hua nateeja chalta hai.'),
        ('Ek sawaal likho jiska jawaab tum khud ek hafte me test kar sakte ho.', 'Udaharan: "Baahar rakhe kapde '
         'chhaay se dhoop me jaldi sookhte hain?" - do jagah rakh kar samay naapo.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 2
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch02-diversity-living-world')] = [
    ('h2', '7. Vargeekaran ki seedhi aur pehchaan ki kunjee'),
    ('p', 'Vargeekaran sirf naam rakhna nahi, ek seedhi ki tarah kaam karta hai. Sabse bade samooh se shuru kar '
          'chhote-chhote samooh tak jaate hain aur ant me ek jeev tak pahunchte hain. Hamari class me bhi kuch '
          'aise hi hai: "Jaanwar" ek bada samooh hai, usme "pakshi" ek chhota samooh hai, usme "kabootar" ek aur '
          'chhota, aur phir "kabootar" ki alag-alag jaatiyan.'),
    ('p', 'Kisi anjaan paudhe ya jaanwar ko pehchanne ke liye vaigyanik "chaabi" (key) banate hain - ye haan/na '
          'waale sawaalon ki ek seedhi hoti hai. Jaise: "Pankh hain?" - haan to pakshi, nahi to aage; "Paanch se '
          'zyada tar hein?" - haan to kit, nahi to aur aage. Isi tarah pehchaan ki kunjee se hum shaam tak '
          'anjaan jeev ka naam pata kar lete hain.'),
    ('p', 'Vaigyanik anjaan jeevon ka record rakhne ke liye herbarium (sookhe paudhon ke nammoo), museum ke '
          'nammoo (sample), chitrakala aur field-notbook istemal karte hain. Har nammoo par jagah, tareekh aur '
          'kisne ikattha kiya - sab likha hota hai, taaki koi doosra bhi usi jaankari ko jaanch sake.'),
    ('tbl', ['Samooh', 'Udaharan', 'Khaas pehchaan'],
     [['Samooh: jaanwar', 'Kabootar, machhli, mendhak', 'Khud khana nahi banaate'],
      ['Samooh: pakshi', 'Kabootar, mor', 'Pankh, chonch'],
      ['Samooh: kit', 'Chinti, titli', '6 tar, 3 hisse'],
      ['Samooh: paudhe', 'Neem, gudhal', 'Khud khana banaate']]),
    ('eg', 'Char jaanwar diye hain: gaay, makadi, mendhak aur kabootar. Ek haan/na ki kunjee (key) bana kar '
           'sabko alag karo.',
     '(1) Pankh hain? Haan -> kabootar. Nahi -> aage. (2) 6 se zyada tar hain? Haan -> makadi (8 tar). '
     '(3) Paani me aande? Haan -> mendhak. (4) Doodh pilata hai? Haan -> gaay. (5) Isi tarah kunjee har baar '
     'ek sawaal poochhti hai aur ek jeev alag ho jaata hai.'),
    ('note', 'Bharat me jeev-vividhta ke chaar bade kshetr (hotspots) hain: pashchimi ghat, himalaya, '
             'indo-burma aur nikobar/andaman. Yahan aise jeev milte hain jo duniya me kahi aur nahi - ve '
             '"sira-matra" kehlate hain.'),
    ('quiz', 'Pehchaan ki kunjee (key) kaise kaam karti hai?', 'Haan/na waale sawaalon ki seedhi se - har sawaal '
            'par kuch jeev alag ho jaate hain.'),
    ('try', 'Aao kunjee banayein', 'Apne school ke medaan me milne wale 6 paudhon ko dekho. Unki patti, phool aur '
            'tane ki tulna karo. Haan/na sawaal likho taaki tumhara dost bina naam jaane unhe pehchaan sake.'),
    ('ex', 'Aur abhyas: vargeekaran', [
        ('Jaanwar aur paudhe ke beech ek bada farak likho.', 'Paudhe khana khud banate hain, jaanwar khana '
         'khaate hain.'),
        ('Herbarium kya hota hai?', 'Sookhae hue paudhon ka nammoo (sample) jisme jagah aur tareekh likhi hoti '
         'hai.'),
        ('Sira-matra (endemic) jeev ka matlab kya hai?', 'Wo jeev jo sirf ek hi kshetr me paaya jaata hai aur '
         'kahin aur nahi milta.'),
        ('Ek kit aur ek makadi me kya farak hai?', 'Kit ke 6 tar hote hain; makadi ke 8 tar hote hain (makadi '
         'kit nahi).'),
        ('Vargeekaran ka ek fayda likho.', 'Jeevon ko naam se pehchaan-na aur unke gun samajhna asaan ho jaata '
         'hai, chahe ve kisi bhi desh me hon.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 3
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch03-mindful-eating')] = [
    ('h2', '6. Bhojan ki samajhdari: kitna, kab aur kaise'),
    ('p', 'Sirf "achi cheez" khana hi kaafi nahi - kitna, kab aur kaise khaate ho, ye bhi utna hi zaroori hai. '
          'Subah nashta chhorna sabse aam galti hai: khali pet school jaane se dhyan nahi lagta, chakkar aate '
          'hain aur agla khana zyada khane se wazan badh jaata hai. Teenon samay ka khana samay par khaao, aur '
          'bich me hafaa-pe bhookh lage to phal ya mewa lo - chips/cola nahi.'),
    ('p', 'Dheere-dheere khaao aur achhe se chabao. Jaldi khaane se pet bhar jata hai par pachan bigadta hai, '
          'aur dhyan bhi nahi rehta ki kitna kha liya. Thali me pehle salad aur sabzi lo, phir anaj aur dal - '
          'isse bhookh bhi poori hoti hai aur poshan bhi.'),
    ('p', 'Khana kharab hone se bachao: khana dhak kar rakho, pakane se pehle haath dhoo, kadhai-chammach saaf, '
          'kaccha aur pakka alag rakho, aur katne wale phal/sabzi ko zyada der tak kata hua na chhodo. Baahar ke '
          'khule khane aur baraf wale sharbat se pet ki beemaari hoti hai, kyunki unme saaf paani aur safai ka '
          'pata nahi hota.'),
    ('tbl', ['Aadat', 'Asar', 'Behtar tarika'],
     [['Nashta chhodna', 'Dhyan kam, chakkar', 'Subah kuch zaroor khaao'],
      ['Jaldi-jaldi khana', 'Pachan kharab, zyada khana', 'Dheere chabao'],
      ['TV dekh kar khana', 'Kitna khaya pata nahi', 'Sirf khane par dhyan'],
      ['Baar-baar cold drinks', 'Motapa, daant kharab', 'Neebu-paani, lassi'],
      ['Khula khana', 'Kofta, ulti-dast', 'Dhak kar rakho, taaza khaao']]),
    ('sol', 'Ek bachcha roz subah bina nashte school jaata hai aur 11 baje thak jaata hai. Do kaaran batao aur '
            'hal batao.',
     '(1) Kaaran: raat ka khana 12 ghante purana ho jaata hai, isliye subah shareer ko urja nahi mili. '
     '(2) Kaaran: khali pet dhyan nahi lagta aur khoon me shakar (sugar) kam ho jaati hai - isliye thakan aur '
     'chakkar. (3) Hal: subah doodh-roti, poha, upma ya ek kela zaroor khaao; bhool jaao to kam se kam phal '
     'le lo.'),
    ('warn', 'Sirf "diet" ka naam lekar khana band kar dena sabse bura tareeka hai. Badhte bachchon ko roz '
             'urja, protein aur khaniz chahiye - kam khana se lambai ruk sakti hai aur beemaari se ladne ki '
             'shakti ghat jaati hai. Wazan kam karna ho to daktar se poochho.'),
    ('quiz', 'Khana chabane se kya fayda hota hai?', 'Khana chhota-chhota hota hai, lal-ras me mil kar pachna '
            'asaan hota hai aur pet jaldi bharta nahi.'),
    ('try', 'Nashta plan banao', 'Apne ghar me teen din ka nashta plan likho - har din me ek anaj, ek protein '
            'aur ek phal zaroor ho (jaise poha + doodh + kela). Teen din baad dekho kaunsa nashta tumhe school '
            'me zyada urja deta hai.'),
    ('ex', 'Aur abhyas: khaane ki aadatein', [
        ('Nashta chhodne se kya nuksan hota hai?', 'Dhyan kam lagta hai, thakan aur chakkar aate hain, aur '
         'agla khana zyada khane se wazan badh jaata hai.'),
        ('Khaana dhak kar kyun rakhna chahiye?', 'Makkhi, dhool aur bacteria se bachane ke liye - isse khana '
         'jaldi kharab nahi hota.'),
        ('Baahar ke khule sharbat me khatra kya hai?', 'Paani saaf nahi hota aur baraf me bacteria ho sakte '
         'hain, isliye ulti-dast ho sakti hai.'),
        ('Ek santulit nashta likho.', 'Poha/upma + ek katori dahi ya doodh + kela - anaj, protein aur phal '
         'teenon.'),
        ('Bhookh na lage to khana chhod dena kyun galat hai?', 'Kyunki shareer ko roz urja chahiye; bhookh na '
         'lagne ka kaaran bhi beemaari ho sakti hai, isliye daktar se poochho, khana band na karo.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 4
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch04-exploring-magnets')] = [
    ('h2', '8. Vidyut chumbak (electromagnet) aur chumbak ka bada parivaar'),
    ('p', 'Ab tak jo chumbak dekhe, wo sthayi (permanent) the - unki shakti khatam nahi hoti. Ek doosra chumbak '
          'bhi hota hai jo bijli se banta hai: taar ko keel par lapeto aur taar ke dono siron battery se jodo - '
          'keel chumbak ban jaayegi. Ise vidyut chumbak (electromagnet) kehte hain.'),
    ('p', 'Iska sabse bada fayda: dhara (current) band karo to chumbak ki shakti turant chali jaati hai. '
          'Isliye purane telephone, ghanti (bell), crane aur motor me vidyut chumbak lagte hain. Chumbak ki '
          'shakti badhane ke liye: dhara badhao, taar ke chakkar (turns) badhao, ya keel ki jagah loha ka '
          'mota taar lo.'),
    ('p', 'Chumbak hamare ghar me chhup kar kaam karta hai: fridge ka darwaza chipka rehta hai, speaker aur '
          'earphone me awaaz chumbak se hi banti hai, computer ki hard disk me data chumbakiya daag (magnetic '
          'marks) bankar likha jaata hai, aur train ke darwaze bina pakde band ho jaate hain. Bhagwan ke '
          'mandir-masjid ke gate par laga lohe ka taala bhi chumbak ki tarah hi pakadta hai (ha, wo taala '
          'khaas chumbak se khulta hai).'),
    ('tbl', ['Chumbak ka prakar', 'Kaise banta hai', 'Shakti', 'Udaharan'],
     [['Sthayi (permanent)', 'Loha khaas dhaatuon se', 'Bani rehti hai', 'Fridge magnet, sooi'],
      ['Vidyut (electromagnet)', 'Taar ke chakkar + bijli', 'Bijli se chalu-band', 'Bell, crane, motor'],
      ['Prakritik', 'Prakriti me milta hai', 'Kam', 'Lodestone (magnetite)']]),
    ('eg', 'Ek crane kabaad ke dher se lohe ka maal uthaata hai aur phir alag jagah girata hai. Uske paas kaunsa '
           'chumbak hoga aur kyun?',
     '(1) Uske paas vidyut chumbak (electromagnet) hoga, kyunki uski shakti bijli se chalu-band hoti hai. '
     '(2) Jab kabaad uthana ho - dhara chalu, loha chipak gaya. (3) Jab girana ho - dhara band, loha turant '
     'chhoot gaya. (4) Sthayi chumbak hota to loha chhipka reh jaata aur kabaad girana mushkil hota.'),
    ('note', 'Chumbak ki shakti ke teen badhane ke upay: (1) zyada dhara, (2) taar ke zyada chakkar (turns), '
             '(3) andar loha ka bada keel (core).'),
    ('warn', 'Vidyut chumbak banate samay bijli ke taar ko zyada der tak joda na rakho - taar garam ho jaata hai '
             'aur haath jal sakta hai. Bade dhara ke liye sirf teacher ke kehne par hi kaam karo.'),
    ('quiz', 'Vidyut chumbak ko sthayi chumbak se ek bada fayda kya hai?', 'Bijli band karte hi chumbak ka asar '
            'khatam ho jaata hai - isliye crane aur bell me kaam aata hai.'),
    ('try', 'Apni ghanti banao', 'Ek keel par 50 baar patla insulated taar lapeto. Uske siron ko ek purani '
            'battery se jodo aur keel ke paas pin/sooi laao. Dhara band karke phir dekho - sooi gir jaayegi. '
            'Ab chakkar 100 karke dekho: shakti badhi ya nahi?'),
    ('ex', 'Aur abhyas: vidyut chumbak', [
        ('Vidyut chumbak kaise banta hai?', 'Ek loha ke core par insulated taar ke chakkar lapeto aur taar ke '
         'siron ko battery se jodo - chumbak ban jaata hai.'),
        ('Vidyut chumbak ki shakti kaise badha sakte hain?', 'Zyada dhara dena, taar ke zyada chakkar, aur '
         'bada loha ka core - teenon se shakti badhti hai.'),
        ('Crane me vidyut chumbak kyun lagta hai?', 'Kyunki dhara band karte hi loha chhoot jaata hai - kabaad '
         'girana asaan hota hai.'),
        ('Ghar me chumbak ke do upyog likho.', 'Fridge ka darwaza band rakhna, aur speaker/earphone me awaaz '
         'paida karna (hard disk me data likhna bhi).'),
        ('Chumbak se door kya-kya rakhna chahiye?', 'Ghadi, mobile, TV aur ATM/debit card - chumbak inka kaam '
         'kharab kar sakta hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 5
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch05-measurement-length-motion')] = [
    ('h2', '5. Maapak badalna aur samay naapna'),
    ('p', 'Bade-chhote maap me badalne ke liye hum 10, 100 aur 1000 ka hisaab istemal karte hain: 1 km = 1000 m, '
          '1 m = 100 cm, 1 cm = 10 mm. Chhote se bade jaane me bhaag (divide) karte hain aur bade se chhote '
          'jaane me guna (multiply). Jaise 2500 m = 2.5 km (1000 se bhaag diya) aur 3.5 m = 350 cm (100 se guna '
          'kiya). Isi tarah 7500 g = 7.5 kg.'),
    ('p', 'Samay naapne ke liye ghadi, stopwatch aur purane samay me sooraj ki chhaayaa wali ghaadiyan istemal '
          'hoti thi. Ek jhoolte pendulum ke aage-peeche jhoolne ka samay hamesha lagbhag same rehta hai - isi '
          'khayal se purane "pendulam clock" bane. Aaj hum stopwatch se second aur millisecond tak naap sakte '
          'hain - daud, tair aur cricket me yahi kaam aata hai.'),
    ('p', 'Kabhi hume do cheezon ki ek saath lambai naapni hoti hai - jaise kamre ki lambai aur chaudai. Iske '
          'liye kisi ek jagah se naapo aur copy me likho, phir doosri jagah naapo. Bina likhe do baar naapna '
          'se galti ho jaati hai. Aur haan, har naap ke saath maapak likhna mat bhoolo - "2 m" aur "2 cm" me '
          'bahut farak hai!'),
    ('eg', 'Ek kamre ki lambai 4 m 25 cm hai aur chaudai 3 m hai. Iska perimeter (chaaron taraf ka ghera) kitna '
           'hoga?',
     '(1) Pehle same maapak me lao: 4 m 25 cm = 4.25 m. (2) Perimeter = 2 x (lambai + chaudai) = 2 x (4.25 + 3) '
     '= 2 x 7.25 = 14.5 m. (3) m me jawaab chahiye to 14 m 50 cm likho. (4) Check: chaar taraf ka jod - 4.25 + '
     '3 + 4.25 + 3 = 14.5 m sahi hai.'),
    ('quiz', '1 m 20 cm ko sirf metre me kaise likhenge?', '1.20 m (kyunki 20 cm = 20/100 m = 0.20 m).'),
    ('quiz', 'Pendulum wali ghaadi kis gun par chalti hai?', 'Pendulum ke har jhoolne ka samay lagbhag '
            'same rehne par.'),
    ('try', 'Apna stopwatch banao', 'Ek 30 cm ka dhaga, uske sira ek chhota sikka bandho aur ek tinku (stand) se '
            'latkao. Use 10 baar jhoolao aur ek dost stopwatch se samay naapo. Samay ko 10 se bhaag do - ye ek '
            'jhoolne ka samay hai. Ab dhaga lamba karke dekho: samay badha ya nahi?'),
    ('ex', 'Aur abhyas: maap aur samay', [
        ('3 km 500 m ko metre me likho.', '3500 m (3 x 1000 + 500).'),
        ('Ek 15 cm ki pencil aur 85 mm ka pen - kaun lamba hai?', 'Pencil (15 cm = 150 mm), pen 85 mm - matlab '
         'pencil 65 mm lambi hai.'),
        ('Ek ghante me kitne second hote hain?', '3600 second (60 x 60).'),
        ('Stopwatch kis kaam aata hai?', 'Bahut kam samay (second, millisecond) sahi-sahi naapne ke liye - '
         'daud aur khel me.'),
        ('Ek cheez ki lambai do baar alag kyun aa sakti hai?', 'Kyunki scale tirchha rakha gaya, aankh seedhi '
         'nahi thi (parallax), ya scale ka 0 nishaan vastu ke sira par nahi tha.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 6
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch06-materials-around-us')] = [
    ('h2', '6. Padarth badalna: mitti se bartan, ret se kaanch'),
    ('p', 'Padarth ko garam karke, mila kar ya thanda karke naye kaam ke liye badla jaata hai. Mitti ko '
          'gundha kar, aakar de kar, aag me pakaya jaata hai - narm mitti patthar jaisi mazboot ho jaati hai. '
          'Ret (silica), soda aur chuna ko bahut zyada garam karne par kaanch banta hai. Aur loye me thoda '
          'carbon milane par steel banta hai, jo loye se zyada mazboot hota hai.'),
    ('p', 'Kuch badlav wapas ho sakte hain (ulta kar sakte hain) - barf ka pighalna, cheeni ka paani me ghulna. '
          'Kuch badlav wapas nahi hote - mitti ka pakna, loye par zang lagana, doodh ka phatna. Vaigyanik inhe '
          'kram se ulat-palat (reversible) aur anulat-palat (irreversible) badlav kehte hain.'),
    ('p', 'Loye ko zang se bachane ke liye uspar paint, tel ya grease ki parat chadhai jaati hai; kabhi-kabhi '
          'uspar zinc ki patli parat chadhai jaati hai (jise galvanization kehte hain). Dhaatu ke bartan ko '
          'chalane ke baad sookha rakho - paani aur hawa dono mil kar zang tez karte hain.'),
    ('tbl', ['Badlav', 'Ulta ho sakta hai?', 'Udaharan'],
     [['Pighalna/jamna', 'Haan', 'Barf <-> paani'],
      ['Ghulna', 'Haan', 'Cheeni + paani (paani uda kar)'],
      ['Pakna', 'Nahi', 'Mitti ka katore'],
      ['Zang lagna', 'Nahi', 'Loye ki keel'],
      ['Doodh phatna', 'Nahi', 'Dahi/paneer galna']]),
    ('eg', 'Ek khalaasi ne loye ke taale ko baarish me chhod diya; kuchh dinon baad taala zang se jam gaya. '
           'Kaise bachata?',
     '(1) Zang paani aur hawa (oxygen) se lagta hai. (2) Bachaav: taale par tel ya grease ki parat lagao aur '
     'baahar rakhne se pehle sookha karo. (3) Sabse achha: rangua (paint) kiya hua ya zinc chadha (galvanised) '
     'taala lo. (4) Yaad rakho: zang wapas nahi hota - anulat-palat badlav hai.'),
    ('note', '3R yaad rakho: Reduce (kam istemal), Reuse (dobara istemal), Recycle (naya saamaan banana). '
             'Kachra alag karo: geela (sadne wala) aur sookha (plastic, kaanch, dhaatu, kagaz).'),
    ('quiz', 'Zang lagna konsa badlav hai?', 'Anulat-palat (irreversible) - zang ko wapas loha nahi bana '
            'sakte.'),
    ('try', 'Padarth ki pareeksha', 'Apne bag se 8 cheezein lo aur talika banao: naam, padarth, paani me '
            'ghulta/ghulta nahi, aur chumbak chipakta/nahi. Ant me likho: in 8 me se kaunsi cheez sabse zyada '
            'paani rokne wali hai?'),
    ('ex', 'Aur abhyas: badlav aur material', [
        ('Ulta hone wala (reversible) do udaharan likho.', 'Barf ka pighal kar paani banna aur cheeni ka '
         'paani me ghulna.'),
        ('Zang lagne se bachane ke do tarike likho.', 'Paint/tel ki parat chadhana aur zinc ki parat '
         '(galvanization); saaman sookha rakhna.'),
        ('Kaanch banana me kaunse padarth lagte hain?', 'Ret (silica), soda aur chuna - inhe bahut zyada garam '
         'karke kaanch banta hai.'),
        ('Ek padarth ka udaharan do jo achha vidyut chalak hai.', 'Taamba (copper) - isliye bijli ke taare me '
         'lagta hai.'),
        ('3R ka kya matlab hai?', 'Reduce (kam karo), Reuse (dobara use karo), Recycle (naya banao) - kachra '
         'kam karne ke liye.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 7
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch07-temperature')] = [
    ('h2', '5. Garmi kaise phailti hai aur hum khud ko kaise bachaate hain'),
    ('p', 'Garmi hamesha garam cheez se thandi cheez ki taraf jaati hai - ulta nahi. Chai ki keetli ko chhoo lo '
          'to haath garam ho jaata hai, kyunki garmi keetli se haath me aayi. Jab hum chai ko thanda hone dete '
          'hain, garmi chai se hawa me chali jaati hai. Isi liye garam cheez har samay thandi hoti rehti hai, '
          'aur thandi cheez garm cheez se garmi le kar garam hoti rehti hai.'),
    ('p', 'Sardi me hum oon (wool) ke kapde pehente hain. Oon khud garmi nahi deta - wo hamare shareer ki garmi '
          'ko bahar jaane se rokta hai. Isi tarah chamach ka mutha lakdi/plastic ka kyun hota hai? Kyunki wo '
          'tap ka ku-chaalak hai, isliye garam chamach ka danka phaail kar haath nahi jalaata.'),
    ('p', 'Mausam ki jaankari bhi taapman se aati hai. Max-min thermometer din ka sabse zyada aur sabse kam '
          'taapman yaad rakhta hai, jisse pata chalta hai ki raat kitni thandi thi. Panchayat aur TV mausam '
          'vibhag inhi aankdon se kisaanon ko batate hain ki beej kab bona hai.'),
    ('tbl', ['Cheez', 'Garmi kaise rokta hai', 'Udaharan'],
     [['Oon ke kapde', 'Hawa ki parat andar rokta hai', 'Sweater, shaal'],
      ['Thermos (flask)', 'Dohri deewar aur khaali jagah', 'Garam paani theek rakhna'],
      ['Lakdi/plastic ka mutha', 'Tap ka kharab chaalak', 'Garam patila uthana'],
      ['DHUP me safed kapde', 'Safed roshni wapas bhejta hai', 'Garmi me halke kapde']]),
    ('sol', 'Ek thermos me garam chai bharni hai. Kaise bharoge ki wo 4 ghante tak garam rahe?',
     '(1) Pehle thermos ke andar garam paani daal kar usko garam karo (5 minute), phir nikaal do - isse andar '
     'ki thandi hawa nikal jaayegi. (2) Ab chai bhar kar dhakkan turant band karo - juT (gap) na chhodo. '
     '(3) Beech-beech me mat kholo, warna garmi hawa me chali jaayegi. (4) Yaad rakho: thermos garmi "deta" '
     'nahi, "rokta" hai.'),
    ('quiz', 'Oon ke kapde garmi kyun dete hain?', 'Wo garmi nahi dete - hamare shareer ki garmi ko bahar '
            'jaane se rokte hain, isliye hum garm mehsoos karte hain.'),
    ('try', 'Thanda-garm test', 'Teen glass lo: ek me garam paani (sambhal kar), ek me tap ka paani aur ek me '
            'barf wala paani. Har glass me thermometer daal kar 1 minute baad padho aur likho. Phir 10 minute '
            'baad phir padho - kaunse glass ka taapman sabse zyada badla aur kyun?'),
    ('ex', 'Aur abhyas: taapman aur garmi', [
        ('Garmi kis taraf jaati hai?', 'Garam cheez se thandi cheez ki taraf - apne aap, bina bahar se kuch '
         'kiye.'),
        ('Thermos me chai garam kyun rehti hai?', 'Uske dohri deewar aur khaali (vacuum) jagah garmi ko bahar '
         'jaane se rokte hain.'),
        ('Mausam me max-min thermometer ka kya kaam hai?', 'Din ka sabse zyada aur sabse kam taapman yaad rakhna '
         '- mausam ki jaankari ke liye.'),
        ('Garam patila utthate samay kapde ka chhota tukda kyun pakadte hain?', 'Kyunki kapda tap ka ku-chaalak '
         'hai - isse haath nahi jalta.'),
        ('Taapman ko degree me likhna kyun zaroori hai?', 'Kyunki number akela adhoora hai; 37 degree C aur 37 '
         'degree F me bahut farak hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 8
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch08-states-of-water')] = [
    ('h2', '5. Baadal se nal tak: paani ka safar'),
    ('p', 'Baadal jab bhaari ho jaate hain, to paani boondon me girta hai - baarish, ole (hail) ya barf ke roop '
          'me. Girne wala paani kahin nadi me milta hai, kahin talab me thehrta hai aur kahin zameen me utar '
          'jaata hai. Zameen me soakh kar gaya paani bhoomigat jal (groundwater) ban jaata hai, jise kue, bore '
          'aur hand-pump se nikaala jaata hai.'),
    ('p', 'Ghar me aane wala paani peene se pehle saaf karna padta hai. Sabse aasan tarika ubaalna hai - paani '
          'ko 2-3 minute tak ubaalo, jisme keet-mar (germs) mar jaate hain. Filter (RO, candle wala) bhi isi '
          'kaam aata hai, aur kai jagah paani me chlorine ki goli daali jaati hai. Baarish ka paani peene ke '
          'liye theek hai, par usko bhi chhaan kar aur ubaal kar hi peena chahiye.'),
    ('p', 'Kabhi zyada baarish se baadh aati hai aur kabhi baarish na hone se sookha padta hai. Dono soorat me '
          'sabse zyada takleef aam aadmi ko hoti hai. Isliye paani ko sirf "istemal" nahi, "sambhal" kar '
          'chahiye - thoda-thoda bacha kar rakha paani hi mushkil ke waqt kaam aata hai.'),
    ('tbl', ['Sthiti', 'Paani ke roop ka badlav', 'Roz ka udaharan'],
     [['Dhoop me kapda sookhna', 'Drav -> gas (bhaap)', 'Evaporation'],
      ['Thande glass par boond', 'Gas -> drav', 'Sanghanan'],
      ['Freezer me barf', 'Drav -> thos', 'Jamna'],
      ['Holi se pehle barf', 'Thos -> drav', 'Pighalna'],
      ['Chai ki bhaap se chhanni geela', 'Gas -> drav', 'Sanghanan']]),
    ('eg', 'Ek thali me 100 ml paani dhoop me rakha. 2 ghante baad 60 ml bacha. Kya hua aur bache paani ko '
           'wapas pane ka tarika likho?',
     '(1) 40 ml paani bhaap ban kar hawa me chala gaya (evaporation) - ye bhaap dikh nahi takti. '
     '(2) Wapas paana hai to bhaap ko thanda karna padega - ek thanda plate uspar rakho, boondein jama ho '
     'jaayengi. (3) Nadi-talab ka paani bhi isi tarah chhann kar, ubaal kar peene layak banta hai.'),
    ('note', 'Peene ka paani (potable water) wahi hai jo saaf, rangheen, gandheen-free ho aur usme keet-mar na '
             'ho. Ubaalna sabse sasta aur bharosemand tarika hai - 2-3 minute ubaalna kaafi hai.'),
    ('warn', 'Talab-nadi ka paani bina ubaale kabhi na piyo, chahe wo kitna saaf dikhe - isme sookshm jeev '
             '(bacteria) hote hain jo aankh se nahi dikhte, aur ulti-dast ho sakti hai.'),
    ('quiz', 'Baarish ka paani peene se pehle kya karna chahiye?', 'Chhaan kar ubaalna - hawa ki dhool aur '
            'bacteria dono se bachne ke liye.'),
    ('try', 'Baadal banao', 'Ek saaf botal me thoda garam paani lo, uspar thanda plate rakho aur dekho plate ki '
            'neeche taraf boondein. Ye sanghanan hai. Ab batao: asli baadal me ye boondein kis cheez par '
            '(dhool ke kanon par) banti hain?'),
    ('ex', 'Aur abhyas: paani ka safar', [
        ('Baarish ka paani zameen me jaa kar kya banta hai?', 'Bhoomigat jal (groundwater), jo kue aur hand-pump '
         'se milta hai.'),
        ('Paani peene layak kaise banate hain?', 'Chhaan kar (filter) aur 2-3 minute ubaal kar; chlorine ki '
         'goli se bhi keet-mar marte hain.'),
        ('Sookha aur baadh dono ka ek-ek nuksan likho.', 'Sookha: fasal sookh jaati hai, paani nahi milta. '
         'Baadh: ghar-khet doob jaate hain, beemaariyan failti hain.'),
        ('Thande glass ke bahar boondein kahan se aati hain?', 'Hawa ki bhaap se - glass ke andar se nahi. Ye '
         'sanghanan hai.'),
        ('Paani bachaane ka ek aisa tarika likho jo paisa bhi bachaaye.', 'Leak hote nal/pipe turant theek '
         'karna - isse bekaar ka paani aur bill dono kam hote hain.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 9
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch09-separation-methods')] = [
    ('h2', '6. Ghar-ghar aur khet-khet me alag karne ke tarike'),
    ('p', 'Rasoi me hum roz kai mishran alag karte hain: chawal me se patthar haath se chunte hain, chai ko '
          'channi se chhaante hain, besan ko chhalni se chhaante hain, dahi ka makkhan mathne se nikalta hai, '
          'aur doodh se malai upar aane par chamach se le lete hain. Kheti me bhoosa soop se aur anaj dhaan '
          '(threshing) se alag hota hai.'),
    ('p', 'Paani saaf karne ke bade plant me bhi wahi purane sau paanch tarike bade roop me lagte hain: pehle '
          'chhalni (screening) se badi cheezein, phir hauda me thehr kar keechad neeche (sedimentation), phir '
          'ret-bajri ki paren se filter (filtration), aur ant me chlorine se keet-mar khatam. Isi saaf paani '
          'ko nal tak bheja jaata hai.'),
    ('p', 'Kuch mishran alag karna bahut mushkil hota hai - jaise paani me ghuli hui cheeni ya namak. Iske '
          'liye vashpan (evaporation) hi tarika hai: paani ko bhaap banne do, cheeni/namak neeche reh jaayega. '
          'Samudra ke khaare paani se namak isi tarah kyaari (salt pan) me banate hain - sooraj aur hawa se '
          'paani uda jaata hai aur namak bach jaata hai.'),
    ('tbl', ['Mishran', 'Alag karne ka tarika', 'Kyun'],
     [['Chawal + patthar', 'Haath se chunna', 'Bade aur alag dikhte hain'],
      ['Aata + chokar', 'Chhalni (sieving)', 'Kan ka aakar alag'],
      ['Geela paani + mitti', 'Sedimentation + filtration', 'Bhaari baith jaata hai, phir filter'],
      ['Namak + paani', 'Vashpan', 'Namak ghula hai, isliye filter nahi pakdega'],
      ['Dahi se makkhan', 'Mathan (churning)', 'Makkhan halka, upar aata hai'],
      ['Loha + ret', 'Chumbak', 'Loha chumbakiya hai']]),
    ('sol', 'Samudra ke paani se namak kaise banate hain? Char kadam likho.',
     '(1) Khaare paani ko chhichle (kyaari) me bharo - paani kam gehri rakho. (2) Sooraj aur hawa se paani '
     'bhaap ban kar udta rahega (evaporation). (3) Jab paani poora sookh jaaye, to neeche safed namak bach '
     'jaata hai. (4) Ise ikattha kar ke chhaan kar saaf kiya jaata hai (tatha namak me iodine milaakar '
     'khane layak banaya jaata hai).'),
    ('quiz', 'Doodh se malai kaise alag hoti hai?', 'Kuch der thehrne par halki malai upar aajaati hai (loading) '
            'aur chamach se alag ki jaati hai.'),
    ('try', 'Apna saaf paani banao', 'Ek glass me geela paani lo. Use 10 minute thehrne do (sedimentation), '
            'phir dhyaan se upar ka saaf paani doosre glass me utaaro (decantation). Ab kapde ke filter se '
            'guzaaro. Bolo: kis kadam me paani sabse zyada saaf hua?'),
    ('ex', 'Aur abhyas: alag karna', [
        ('Chawal me se kankad alag karne ka sabse aasan tarika kaunsa hai?', 'Haath se chunna (handpicking), '
         'kyunki kankad bade aur alag dikhte hain.'),
        ('Filtration kis mishran ke liye kaam aata hai?', 'Jisme ek padarth paani me ghula na ho - jaise ret, '
         'chai patti, chokar.'),
        ('Namak ko sandha (filter) karne se kyun nahi alag kar sakte?', 'Kyunki namak paani me ghul chuka hai '
         'aur filter ke suraakh se nikal jaata hai.'),
        ('Mathne (churning) se kya alag hota hai?', 'Dahi se makkhan/butter aur lassi - halka hissa alag ho '
         'jaata hai.'),
        ('Paani ke plant me sabse ant me kya daala jaata hai?', 'Chlorine (keet-mar dawa), taaki bacteria '
         'khatam ho jaayein.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 10
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch10-living-creatures')] = [
    ('h2', '6. Jeev ka safar: beej se poore jeev tak'),
    ('p', 'Kai jeev apne jeevan me aakar badalte hain - ise jeevan-chakra (life cycle) kehte hain. Titli ka '
          'safar: anda (egg) -> larva (caterpillar) -> pupa (koya) -> poora titli. Mendhak ka safar: paani me '
          'anda -> tadpole (jisme poonchh hoti hai) -> dheere-dheere pair bante hain -> poora mendhak. Isi tarah '
          'paudhe ka safar: beej -> ankur -> paudha -> phool -> phal -> naya beej.'),
    ('p', 'Beej ko ugne ke liye teen cheezein chahiye: paani, hawa (oxygen) aur sahi taapman. Zyadatar beejon '
          'ko roshni ki zaroorat nahi hoti - isliye beej mitti ke andar hi ugta hai! Jab beej ko paani milta '
          'hai, wo phool jaata hai aur jad (root) pehle neeche nikalta hai, phir ankura (shoot) upar aata hai. '
          'Jad paani aur poshan leta hai aur paudhe ko pakad kar rakhta hai; patte khana banate hain.'),
    ('p', 'Paudhe bhi ek jagah tike hote hue kai tarah se "gati" karte hain - jaise sooraj ki taraf jhukna '
          '(prakash-anuvarti gati) aur jad ka neeche-bhaav ki taraf jaana (gurutva-anuvarti gati). Chhui-mui '
          'ka patta chhoone par band hona samvedansheelta hai. Isse pata chalta hai ki paudhe saajiv hain, '
          'sirf "sajawat" nahi.'),
    ('tbl', ['Jeev', 'Chakra ke kadam', 'Khaas baat'],
     [['Titli', 'Anda -> larva -> pupa -> titli', 'Larva bahut khata hai'],
      ['Mendhak', 'Anda -> tadpole -> mendhak', 'Tadpole paani me, baad me zameen par'],
      ['Paudha', 'Beej -> ankur -> paudha -> phool -> phal', 'Jad pehle nikalta hai'],
      ['Murgi', 'Anda -> chick -> murgi', 'Anda aur doodh dono nahi']]),
    ('eg', 'Do beej liye: ek ko paani diya aur dhoop me rakha, doosre ko paani diya par band andhere kamre me '
           'rakha. 5 din baad kya hoga?',
     '(1) Dono me se ankur nikal sakta hai, kyunki beej ko ugne ke liye roshni zaroori nahi - paani aur hawa '
     'kaafi hai. (2) Par andhere me rakha paudha hara nahi hoga (peela), kyunki patte khana nahi bana '
     'paayenge. (3) Yaad rakho: beej ugne ke liye roshni nahi, par paudhe ke badhne aur khana banane ke liye '
     'roshni zaroori hai.'),
    ('note', 'Beej ke teen dost: paani, hawa (oxygen) aur sahi garmi. Isliye beej gehri mitti me daba kar '
             'rakhna theek nahi - usme hawa nahi pahunchti.'),
    ('quiz', 'Beej aura dheere-dheere kaunsa hissa pehle nikalta hai?', 'Jad (root) pehle neeche nikalta hai, '
            'phir ankura (shoot) upar aata hai.'),
    ('try', '6 din ka jeevan-chakra', 'Ek urad/chana ke beej ko geeli kapde me lapeto aur roz kann me snaan '
            'karte hue paani se geela rakho. Roz subah likho: lambai, rang, kitne patte. Din 6 par ek chart '
            'banao: din 1 se din 6 tak lambai ka graph.'),
    ('ex', 'Aur abhyas: jeev aur unka safar', [
        ('Jeevan-chakra kya hota hai? Ek udaharan do.', 'Ek jeev ke janm se lekar naye jeev banne tak ke kadam - '
         'jaise titli: anda, larva, pupa, titli.'),
        ('Beej ko ugne ke liye kya-kya chahiye?', 'Paani, hawa (oxygen) aur sahi taapman - roshni zaroori '
         'nahi.'),
        ('Mendhak ka baccha aur poora mendhak me kya farak hota hai?', 'Bacche (tadpole) me poonchh hoti hai aur '
         'wahan gills se saans leta hai; poore mendhak me pair hote hain aur phephde + twacha se saans leta '
         'hai.'),
        ('Paudhe me gati ka ek udaharan do.', 'Sooraj ki taraf jhukna ya chhui-mui ka patta chhoone par band '
         'hona.'),
        ('Jad (root) ka kya kaam hai?', 'Mitti me paudhe ko pakad kar rakhna, paani aur poshan lena.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 11
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch11-natures-treasures')] = [
    ('h2', '6. Sanrakshan ke andolan: chhote kadam, bada badlav'),
    ('p', 'Bharat me prakriti bachaane ke kayee andolan huye hain. 1970 ke dashak me uttarakhand ke vanon ko '
          'bachane ke liye gaonwalon ne ped se lipat kar unhe kaatne nahi diya - ise Chipko Andolan kehte hain. '
          '1980 me Project Tiger chala, jisse baagh ki ginti badhi. Van Mahotsav me har saal lakhon ped '
          'lagaye jaate hain. In sab ne dikhaya ki chhote-chhote kadam mil kar bada badlav laate hain.'),
    ('p', 'Aaj sabse zaroori baat hai "teen R": Reduce (kam karo), Reuse (dobara use karo), Recycle (naya '
          'banao). Iske saath kachra alag karo - geela kachra khaad (compost) banta hai, sookha kachra '
          'recycle hota hai. Plastic ki bhasa me kam karo, kapde ka thaila rakho, bottle har baar dobara '
          'bharo.'),
    ('p', 'Urja bachana bhi sanrakshan hai. Koyle aur petroleum se bijli banti hai, aur unka dhuaan hawa ko '
          'kharab karta hai. Bijli bachao: bina zaroorat pankha-light band karo, LED lagao, aur ghar me solar '
          'chulhe ya solar panel lagaao. Kheti me gobar ka gas plant (biogas) banaya jaata hai, jisse khaana '
          'banta hai aur khaad bhi milti hai.'),
    ('tbl', ['Andolan/tarika', 'Kya tha', 'Natija'],
     [['Chipko Andolan', 'Ped se lipat kar bachaana', 'Jungle katna ruka'],
      ['Project Tiger', 'Baagh ke kshetr sanrakshit', 'Baagh ki ginti badhi'],
      ['Rainwater harvesting', 'Baarish ka paani zameen me bhejna', 'Jal-star bharta hai'],
      ['Van Mahotsav', 'Har saal ped lagana', 'Hariyali aur chhaya']]),
    ('sol', 'Ek gaon me kue ka paani neeche ja raha hai. Gaonwalon ko teen upay batao.',
     '(1) Baarish ka paani chhat se tanki me ya zameen me bhejo (rainwater harvesting) - isse jal-star badhta '
     'hai. (2) Sinchai me drip/spray lagao, flood sinchai band karo - yahi paani zyada kaam aayega. (3) Khet '
     'ke kinare ped lagao aur jhadiyan rakho - isse paani zameen me soakh-ta hai aur mitti bhi nahi bahti.'),
    ('note', 'Sanrakshan ka asaan niyam: jitna le rahe ho, utna wapas bhi do - paani, mitti, jungle, sab ke '
             'liye. Isko sustainable istemal kehte hain.'),
    ('quiz', 'Chipko Andolan ka mool sandesh kya tha?', 'Jungle hamein zinda rakhte hain, isliye unhe bachana '
            'sabki zimmedari hai - ped kaatne ke badle bachane chahiye.'),
    ('try', 'Ghar ka kachra audit', 'Ek saptaah tak roz dekho ki ghar me kaunsa kachra sabse zyada nikla - '
            'geela ya sookha? Plastic ke kitne tukde? Ant me do tarike likho jinse agle saptaah ye ghat sake.'),
    ('ex', 'Aur abhyas: sanrakshan', [
        ('Chipko Andolan kis liye hua tha?', 'Vanon ko kaatne se bachane ke liye - logon ne ped se lipat kar '
         'unhe bachaya.'),
        ('Teen R ka kya matlab hai?', 'Reduce (kam karo), Reuse (dobara use karo), Recycle (naya banao).'),
        ('Geela kachra kaise kaam aata hai?', 'Use khaad (compost) bana kar khet me daala jaata hai, jisse '
         'mitti ki upjau shakti badhti hai.'),
        ('Bijli bachana sanrakshan kaise hai?', 'Bijli koyle se banti hai; kam bijli ka matlab kam koyla '
         'jalna, kam pradushan.'),
        ('Biogas ka ek fayda likho.', 'Gobar se gas banti hai - ise khane pakane me use karte hain aur bachi '
         'khaad khet me.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 12
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch12-beyond-earth')] = [
    ('h2', '6. Grahan, jaavar-bhaata aur chand ka ek hi chehra'),
    ('p', 'Chand hamare chaaron taraf ghoomta hai, par hamein uski sirf ek hi taraf dikhti hai. Kaaran: chand '
          'apni dhuri par bhi wahi samay (lagbhag 27 din) leta hai jitna prithvi ke chaaron taraf ek chakkar '
          'me - isliye doosri taraf hamesha chhupi rehti hai. Isi taraf ko "chand ka andhera hissa" kehte '
          'hain (us par bhi kabhi sooraj padta hai, par humse nahi dikhta).'),
    ('p', 'Prithvi ke chaaron taraf chand ka khinchav samundar ke paani ko bhi hilata hai - isse do baar '
          'paani chadhta aur do baar utarta hai. Ise jaavar-bhaata (tides) kehte hain. Isi khinchav se baarish '
          'aur mausam par bhi halka asar padta hai. Machhera log jaavar-bhaata dekh kar machhli pakadne ka '
          'samay tay karte hain.'),
    ('p', 'Suraj grahan (solar eclipse) amavasya ke din hota hai - jab chand sooraj aur prithvi ke beech aa '
          'jaata hai. Chand grahan (lunar eclipse) poornima ke din - jab prithvi sooraj aur chand ke beech. '
          'Har mahine grahan nahi hota, kyunki chand ka raasta thoda tirchha hai; isliye tino ek seedh me nahi '
          'aate.'),
    ('tbl', ['Ghatna', 'Kab', 'Kya hota hai'],
     [['Suraj grahan', 'Amavasya', 'Chand sooraj-prithvi ke beech'],
      ['Chand grahan', 'Poornima', 'Prithvi sooraj-chand ke beech'],
      ['Jaavar-bhaata', 'Din me do baar (lagbhag)', 'Chand ka khinchav samundar par'],
      ['Chand ki kalayein', 'Har 27 din', 'Roshni ka hissa badalta hai']]),
    ('eg', 'Ek bachche ne poonam ki raat chand dekha aur 7 din baad phir dekha. Ab chand ka aakar kaisa hoga '
           'aur kyun?',
     '(1) 7 din baad chand aadha ya usse kam dikhega (ghatata hua chand), lagbhag aadha aanchal. '
     '(2) Kaaran: chand ne apne raaste ka chauthai hissa tay kar liya hai, isliye sooraj ki roshni uske '
     'hamari taraf wale hisse par kam pad rahi hai. (3) Poornima --> aadha --> amavasya --> phir badhta '
     'chand, ye chakra har mahine dohrata hai.'),
    ('note', 'Antariksh me dooriyan itni badi hain ki sooraj ka prakaash hamein lagbhag 8 minute 20 second me '
             'pahunchta hai. Matlab jab hum sooraj dekhte hain, to hum usko bite hue samay me dekhte hain, ab '
             'ka nahi. Yeh soch vigyan ko aur bhi mazedaar bana deta hai.'),
    ('quiz', 'Chand ke sirf ek hi taraf hamein kyun dikhti hai?', 'Kyunki chand prithvi ka ek chakkar aur apni '
            'dhuri par ek chakkar, dono lagbhag same samay (27 din) me poora karta hai.'),
    ('try', 'Solar system ka model', 'Ek bade gend ko sooraj banao aur 8 chhote-chhote gend grah banao (ek '
            'befkar le lo). Sabko sahi kram me rakho - Budh se Varun tak. Ant me likho: kaunsa grah sabse '
            'paas tha aur kaun sabse door.'),
    ('ex', 'Aur abhyas: antariksh', [
        ('Chand ke do baar hi kyun dekh paate hain?', 'Kyunki chand ghoomte samay apni roshni wali satah ka '
         'hissa palat kar hamaari taraf karta hai; kuch raat wo bilkul andhera taraf hota hai.'),
        ('Suraj grahan nangi aankh se dekhna kyun mana hai?', 'Sooraj ki tez kiranein retina ko jala sati '
         'hain aur dikhna hamesha ke liye kam ho sakta hai.'),
        ('Jaavar-bhaata kis ke khinchav se hota hai?', 'Chand ke khinchav (gravity) se - isliye samundar ka '
         'paani chadhta-utarta hai.'),
        ('Grah aur taare me ek farak likho.', 'Taare khud roshni dete hain aur timtimate hain; grah sooraj ki '
         'roshni chamakte hain aur sthir lagte hain.'),
        ('ISRO ne chand par safal landing kab ki?', '23 August 2023 (Chandrayaan-3) - chand ke dakshin dhruv '
         'ke paas.'),
    ]),
]
